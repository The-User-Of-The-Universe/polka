"""Local integration tests. No external targets or production credentials."""
import asyncio
import base64
import json
import os
import secrets
import socket
import tempfile
import threading
import time
import unittest
from pathlib import Path
from unittest.mock import patch
from types import SimpleNamespace

import paramiko
import uvicorn
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

import sys

HUB = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(HUB), str(HUB / "collector")]

import probe
import server
import deploy
import feeds


class Plugins(unittest.TestCase):
    def test_suggestions(self):
        with patch.object(feeds, "read", return_value=json.dumps(["q", ["one", None, "two"]])) as read:
            for engine, (base, param) in feeds.SUGGESTIONS.items():
                self.assertEqual(feeds.suggestions(engine, "C++ & CSS"), ["one", "two"])
                self.assertEqual(read.call_args.args[0], base + param + "=C%2B%2B+%26+CSS")
            with self.assertRaises(KeyError):
                feeds.suggestions("unconfigured", "q")
            self.assertEqual(read.call_count, 3)

    def test_sources(self):
        async def run(folder):
            cache = feeds.FeedCache()
            with patch.object(feeds, "read", return_value="<rss/>") as reader:
                await asyncio.gather(*(cache.get(folder, "finance", "") for _ in range(3)))
                self.assertEqual(reader.call_count, 1)
                with self.assertRaises(ValueError):
                    await cache.get(folder, "https://example.org", "")
                with self.assertRaises(ValueError):
                    await cache.get(folder, "stocks", "BAD TICKER")
            snapshot = {"MSFT":{"latestQuote":{"bp":10, "ap":11},"latestTrade":{"p":10.5},
                                "dailyBar":{"v":1980}}}
            with patch.object(feeds,"read",return_value=json.dumps(snapshot)), \
                 patch.dict(os.environ,APCA_API_KEY_ID="test",APCA_API_SECRET_KEY="test"):
                result=await cache.get(folder,"stocks","MSFT,AAPL")
                first,missing=json.loads(result["body"])
                self.assertEqual([first[k] for k in ("bid","ask","last","volume")],[10,11,10.5,1980])
                self.assertIsNone(missing["bid"])
        with tempfile.TemporaryDirectory() as tmp:
            asyncio.run(run(Path(tmp)))


class UserMode(unittest.TestCase):
    def test_bundle(self):
        with tempfile.TemporaryDirectory() as tmp:
            key = keypair(Path(tmp) / "test")
            public = Path(tmp) / "test.pub"
            line = "ssh-ed25519 " + key.get_base64()
            public.write_text(line + " unused-comment")
            program = deploy.installer(public)
            self.assertNotIn(b"unused-comment", program)
            env = {"__name__": "bundle"}
            exec(compile(program, "polka-collector.py", "exec"), env)
            self.assertEqual(env["BUNDLE"], (line, Path(probe.__file__).read_bytes()))
            path = "/home/test/.local/share/polka-probe/probe.py"
            before = b"# existing entry without final newline"
            entry = env["addition"](before, line, path)
            self.assertTrue(entry.startswith(b'\nrestrict,command="/usr/bin/python3 -I '))
            self.assertEqual(env["addition"](before + entry, line, path), b"")
            with self.assertRaises(ValueError):
                env["addition"](line.encode(), line, path)
            with self.assertRaises(ValueError):
                env["install"](Path(tmp), 0, *env["BUNDLE"])
            with patch.object(sys, "argv", ["deploy.py", "demo.user@host.example", "-p", "2200",
                                             "--public-key", str(public)]), \
                    patch.object(deploy.subprocess, "run", return_value=SimpleNamespace(returncode=0)) as run:
                with self.assertRaises(SystemExit) as stop:
                    deploy.main()
                self.assertEqual(stop.exception.code, 0)
                self.assertEqual(run.call_args.kwargs["input"], program)
                expected = "ask" if sys.stdin.isatty() else "yes"
                self.assertIn("StrictHostKeyChecking=" + expected, run.call_args.args[0])
                for tty, flags, policy in [(True, [], "ask"), (False, [], "yes"), (True, ["--strict"], "yes")]:
                    with patch.object(sys.stdin, "isatty", return_value=tty), patch.object(sys, "argv", sys.argv + flags):
                        with self.assertRaises(SystemExit):
                            deploy.main()
                        cmd = run.call_args.args[0]
                        self.assertIn("StrictHostKeyChecking=" + policy, cmd)
                        self.assertIn("HostKeyAlgorithms=ssh-ed25519", cmd)
                        self.assertEqual(run.call_args.kwargs["input"], program)

    @unittest.skipUnless(sys.platform.startswith("linux") and os.getuid() != 0, "unprivileged Linux only")
    def test_install_in_temporary_home(self):
        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp)
            pair = keypair(home / "fixture")
            public = home / "test.pub"
            public.write_text("ssh-ed25519 " + pair.get_base64())
            env = {"__name__": "bundle"}
            exec(deploy.installer(public), env)
            ssh = home / ".ssh"
            ssh.mkdir(mode=0o700)
            auth = ssh / "authorized_keys"
            auth.write_bytes(b"# existing entry")
            auth.chmod(0o600)
            for _ in range(2):
                env["install"](home, os.getuid(), *env["BUNDLE"])
            self.assertTrue(auth.read_bytes().startswith(b"# existing entry\nrestrict,"))
            self.assertEqual(auth.read_bytes().count(b"polka-hub"), 1)
            self.assertTrue((home / ".local/share/polka-probe/probe.py").is_file())

SAMPLE = dict(cpu=23.5, ram_used=2**30, ram_total=4*2**30,
              disk_used=19*2**30, disk_total=80*2**30, uptime=777)


def keypair(path):
    key = Ed25519PrivateKey.generate()
    path.write_bytes(key.private_bytes(serialization.Encoding.PEM,
                                       serialization.PrivateFormat.OpenSSH,
                                       serialization.NoEncryption()))
    path.chmod(0o600)
    if os.name == "nt":
        import subprocess
        owner = subprocess.check_output(["whoami"], text=True).strip()
        subprocess.run(["icacls", str(path), "/inheritance:r", "/grant:r", owner+":F"],
                       check=True, stdout=subprocess.DEVNULL)
    return paramiko.Ed25519Key.from_private_key_file(str(path))


class Target(paramiko.ServerInterface):
    def __init__(self, client):
        self.client = client
        self.ready = threading.Event()

    def check_auth_publickey(self, username, key):
        if username == "polka" and key == self.client:
            return paramiko.AUTH_SUCCESSFUL
        return paramiko.AUTH_FAILED

    def get_allowed_auths(self, username):
        return "publickey"

    def check_channel_request(self, kind, chanid):
        return paramiko.OPEN_SUCCEEDED if kind == "session" else 1

    def check_channel_exec_request(self, channel, command):
        if command == b"/usr/local/bin/polka-metrics":
            self.ready.set()
            return True
        return False


def target(sock, key, client):
    while True:
        try:
            conn, _ = sock.accept()
        except OSError:
            return
        with paramiko.Transport(conn) as transport:
            transport.add_server_key(key)
            endpoint = Target(client)
            try:
                transport.start_server(server=endpoint)
                channel = transport.accept(6)
                if channel and endpoint.ready.wait(5):
                    channel.sendall(json.dumps(SAMPLE).encode() + b"\n")
                    channel.send_exit_status(0)
                    channel.close()
                    transport.join(1)
            except (EOFError, OSError, paramiko.SSHException):
                pass


def local():
    with tempfile.TemporaryDirectory() as tmp, socket.socket() as ssh, socket.socket() as web:
        server.DATA = Path(tmp)
        client = keypair(server.DATA / "id_ed25519")
        (server.DATA / "id_ed25519.pub").write_text("ssh-ed25519 " + client.get_base64() + " fixture-comment")
        key = keypair(server.DATA / "mock")
        ssh.bind(("127.0.0.1", 0))
        ssh.listen()
        web.bind(("127.0.0.1", 0))
        threading.Thread(target=target, args=(ssh, key, client), daemon=True).start()
        os.environ.update(POLKA_ADMIN=secrets.token_hex(20), POLKA_VIEWER=secrets.token_hex(20))
        print(json.dumps(dict(admin=os.environ["POLKA_ADMIN"], viewer=os.environ["POLKA_VIEWER"],
                              url="http://127.0.0.1:" + str(web.getsockname()[1]),
                              port=ssh.getsockname()[1], pin="ssh-ed25519 " + key.get_base64(),
                              wrong="ssh-ed25519 " + client.get_base64())), flush=True)
        service = uvicorn.Server(uvicorn.Config(server.app, log_level="warning"))
        def stop():
            input()
            service.should_exit = True
        threading.Thread(target=stop, daemon=True).start()
        service.run(sockets=[web])


class Metrics(unittest.TestCase):
    def test_validation(self):
        self.assertEqual(json.loads(server.parse(json.dumps(SAMPLE))), SAMPLE)
        for field, value in [("ram_total", 0), ("cpu", float("nan")), ("disk_used", -1)]:
            with self.assertRaises(ValueError):
                server.parse(json.dumps({**SAMPLE, field: value}))
        pin = "ssh-ed25519 " + base64.b64encode(b"\0\0\0\x0bssh-ed25519\0\0\0 " + bytes(32)).decode()
        valid = dict(name="test", host="192.0.2.8", user="polka", port=22, pin=pin)
        server.validate(valid)
        for field, value in [("user","root"), ("port",0), ("host","bad host"), ("pin","invalid")]:
            with self.assertRaises(ValueError):
                server.validate({**valid, field:value})

    def test_linux(self):
        fixtures = {"/proc/meminfo":"MemTotal: 8192 kB\nMemAvailable: 4096 kB",
                    "/proc/uptime":"320.0 0.0", "/proc/stat":"cpu 10 0 0 30 0 0 0 0"}
        disk = SimpleNamespace(f_blocks=40, f_bfree=30, f_frsize=100)
        with patch.object(probe, "read", lambda p:fixtures[str(p).replace("\\","/")]), \
                patch.object(os, "statvfs", return_value=disk, create=True), \
                patch.object(time, "sleep"), patch.object(Path, "is_file", return_value=False):
            with patch.object(probe, "cpu", side_effect=[(40,30),(80,60)]):
                result = probe.sample()
                self.assertEqual((result["cpu"], result["ram_used"], result["disk_used"]), (25,4194304,1000))
            fixtures.update({"/sys/fs/cgroup/memory.max":"2097152",
                             "/sys/fs/cgroup/memory.current":"1500",
                             "/sys/fs/cgroup/memory.stat":"inactive_file 200",
                             "/sys/fs/cgroup/cpu.max":"200000 100000",
                             "/sys/fs/cgroup/cpu.stat":"usage_usec 2000"})
            with patch.object(Path, "is_file",return_value=True), \
                    patch.object(os,"sched_getaffinity",return_value={0,1},create=True), \
                    patch.object(time,"monotonic",side_effect=[0,1]):
                result = probe.sample()
                self.assertEqual((result["ram_used"],result["ram_total"]), (1300,2097152))

    def test_cadence_and_stale(self):
        async def run():
            with tempfile.TemporaryDirectory() as tmp, patch.object(server, "DATA", Path(tmp)), \
                    patch.dict(os.environ, POLKA_ADMIN="a"*32,POLKA_VIEWER="b"*32):
                (Path(tmp)/"id_ed25519").touch()
                async with server.lifespan(server.app):
                    with server.db() as c:
                        c.execute("INSERT INTO hosts(id,due) VALUES('test',9999999999)")
                    row = dict(started=100, id="test", revision=0)
                    with patch.object(server,"collect",return_value=json.dumps(SAMPLE)):
                        await server.poll(row)
                    with patch.object(server,"collect",side_effect=ConnectionError):
                        await server.poll(dict(row,started=400))
                    with server.db() as c:
                        r=c.execute("SELECT * FROM hosts").fetchone()
                        self.assertEqual((r["due"],r["error"],json.loads(r["metrics"])),(700,"ssh",SAMPLE))
        asyncio.run(run())


if __name__ == "__main__":
    import sys
    if "--local" in sys.argv:
        local()
    else:
        unittest.main()
