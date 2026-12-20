"""Polka Hub. Start one Uvicorn worker, see INSTALL.md."""
import asyncio
import base64
import contextlib
import hashlib
import ipaddress
import json
import logging
import os
import re
import secrets
import sqlite3
import tempfile
import time
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, HTMLResponse, Response

from deploy import installer
from feeds import FeedCache, SUGGESTIONS, suggestions

ROOT = Path(__file__).resolve().parent
STATIC = ROOT / "static" if (ROOT / "static").is_dir() else ROOT
DATA = Path(os.getenv("POLKA_DATA", "/var/lib/polka-hub")).resolve()
INTERVAL = 300
MAX_PARALLEL = 5
COOKIE = "polka_session"
sessions = {}
feed_cache = FeedCache()
log = logging.getLogger("uvicorn.error")


def now():
    return int(time.time())


@contextlib.contextmanager
def db():
    with contextlib.closing(sqlite3.connect(DATA / "hub.sqlite")) as conn:
        conn.row_factory = sqlite3.Row
        with conn:
            yield conn


def validate(data):
    if not isinstance(data, dict):
        raise ValueError
    name, host, user, pin = (data[k].strip() for k in ("name", "host", "user", "pin"))
    if not (1 <= len(name) <= 64 and name.isprintable()):
        raise ValueError
    if not re.fullmatch(r"[A-Za-z0-9_][A-Za-z0-9._-]{0,63}", user) or user == "root":
        raise ValueError
    if not 1 <= len(host) <= 253 or "%" in host:
        raise ValueError
    try:
        host = str(ipaddress.ip_address(host))
    except ValueError:
        if not all(re.fullmatch(r"[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?", x)
                   for x in host.split(".")):
            raise ValueError
    port = data["port"]
    if type(port) is not int or not 1 <= port <= 65535:
        raise ValueError
    kind, value, *_ = pin.split()
    raw = base64.b64decode(value, validate=True)
    if kind != "ssh-ed25519" or len(raw) != 51 or not raw.startswith(b"\0\0\0\x0bssh-ed25519\0\0\0 "):
        raise ValueError
    return name, host, user, port, kind + " " + value


def parse(payload):
    data = json.loads(payload)
    cpu = data["cpu"]
    if type(cpu) not in (int, float) or not 0 <= cpu <= 100:
        raise ValueError
    result = {"cpu": round(cpu, 1)}
    for key in ("ram_used", "ram_total", "disk_used", "disk_total", "uptime"):
        value = data[key]
        if type(value) is not int or not 0 <= value < 2**53:
            raise ValueError
        result[key] = value
    for key in ("ram", "disk"):
        if not result[key + "_total"] or result[key + "_used"] > result[key + "_total"]:
            raise ValueError
    return json.dumps(result)


class SSHFailure(ConnectionError):
    pass


def ssh_reason(message):
    message = message.lower()
    for marker, code in (
        (b"host key verification failed", "pin"),
        (b"remote host identification has changed", "pin"),
        (b"permission denied (", "auth"),
        (b"could not resolve hostname", "dns"),
        (b"connection refused", "port"),
        (b"no route to host", "route"),
        (b"network is unreachable", "route"),
        (b"timed out", "timeout"),
        (b"polka-metrics", "invalid"),
        (b"probe.py", "invalid"),
    ):
        if marker in message:
            return code
    return "ssh"


async def read_diagnostics(stream):
    first = bytearray()
    while chunk := await stream.read(4096):
        first.extend(chunk[:8192 - len(first)])
    return bytes(first)


async def collect(row):
    # A fixed host alias binds this one connection to the supplied public key.
    with tempfile.TemporaryDirectory() as tmp:
        known = Path(tmp) / "known_hosts"
        known.write_text("polka-target " + row["pin"] + "\n", encoding="ascii")
        proc = await asyncio.create_subprocess_exec(
            "ssh", "-F", "none", "-T", "-o", "BatchMode=yes", "-o", "IdentitiesOnly=yes",
            "-o", "IdentityAgent=none", "-o", "ConnectTimeout=8",
            "-o", "StrictHostKeyChecking=yes", "-o", "HostKeyAlias=polka-target",
            "-o", "GlobalKnownHostsFile=none", "-o", "HostKeyAlgorithms=ssh-ed25519",
            "-o", 'UserKnownHostsFile="' + known.as_posix() + '"',
            "-i", str(DATA / "id_ed25519"), "-p", str(row["port"]), "-l", row["user"],
            row["host"], "/usr/local/bin/polka-metrics",
            stdin=asyncio.subprocess.DEVNULL, stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE, limit=8192,
            env={**{k: v for k, v in os.environ.items() if not k.startswith(("POLKA_", "APCA_"))},
                 "LC_ALL": "C"})
        diagnostics = asyncio.create_task(read_diagnostics(proc.stderr))
        try:
            line = await proc.stdout.readline()
            errors = await diagnostics
            if await proc.wait() != 0:
                raise SSHFailure(ssh_reason(errors))
            return parse(line)
        finally:
            diagnostics.cancel()
            await asyncio.gather(diagnostics, return_exceptions=True)
            if proc.returncode is None:
                with contextlib.suppress(ProcessLookupError):
                    proc.kill()
                await asyncio.gather(proc.stdout.read(), proc.stderr.read())
                await proc.wait()


async def poll(row):
    result, error = None, None
    try:
        result = await asyncio.wait_for(collect(row), timeout=20)
    except asyncio.TimeoutError:
        error = "timeout"
    except (ValueError, KeyError, TypeError, IndexError):
        error = "invalid"
    except SSHFailure as exc:
        error = str(exc)
    except OSError:
        error = "ssh"
    except Exception:
        log.exception("Poll failed for %s", row["id"])
        error = "failed"
    ts = now()
    with db() as c:
        # Ignore results from an old configuration, including deleted hosts.
        c.execute("""UPDATE hosts SET checked=?, error=?, metrics=coalesce(?, metrics),
                   updated=CASE WHEN ? IS NULL THEN updated ELSE ? END, due=?
                   WHERE id=? AND revision=?""",
                  (ts, error, result, result, ts, row["started"] + INTERVAL,
                   row["id"], row["revision"]))


async def scheduler():
    jobs = {}
    try:
        while True:
            try:
                for uid, task in list(jobs.items()):
                    if task.done():
                        del jobs[uid]
                        task.result()
                with db() as c:
                    for row in c.execute("SELECT * FROM hosts WHERE due<=? ORDER BY due", (now(),)):
                        if len(jobs) >= MAX_PARALLEL:
                            break
                        if row["id"] not in jobs:
                            jobs[row["id"]] = asyncio.create_task(poll(dict(row, started=now())))
            except Exception:
                log.exception("Scheduler error")
            await asyncio.sleep(1)
    finally:
        for task in jobs.values():
            task.cancel()
        await asyncio.gather(*jobs.values(), return_exceptions=True)


@contextlib.asynccontextmanager
async def lifespan(app):
    admin, viewer = (os.environ["POLKA_" + x] for x in ("ADMIN", "VIEWER"))
    if min(len(admin), len(viewer)) < 20 or admin == viewer:
        raise RuntimeError("Set distinct random credentials")
    if not (DATA / "id_ed25519").is_file():
        raise RuntimeError("Hub SSH key missing")
    with db() as c:
        c.execute("""CREATE TABLE IF NOT EXISTS tokens(
        id TEXT PRIMARY KEY, name TEXT NOT NULL, digest TEXT UNIQUE, expires INTEGER)""")
        c.execute("""CREATE TABLE IF NOT EXISTS hosts(
        id TEXT PRIMARY KEY, name TEXT, host TEXT, user TEXT, port INTEGER, pin TEXT,
        revision INTEGER DEFAULT 0, due INTEGER DEFAULT 0,
        checked INTEGER, updated INTEGER, error TEXT, metrics TEXT)""")
    task = asyncio.create_task(scheduler())
    try:
        yield
    finally:
        task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await task
        sessions.clear()


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware("http")
async def protect(request: Request, call_next):
    remote = request.url.path in ("/api/public/v1/status", "/api/public/v1/plugin")
    if remote and request.method == "OPTIONS":
        response = Response(status_code=204)
    elif request.method != "GET" and request.headers.get("x-polka") != "1":
        return HTMLResponse("", status_code=403)
    else:
        response = await call_next(request)
    if remote:
        response.headers.update({"Access-Control-Allow-Origin": "*",
                                 "Access-Control-Allow-Headers": "Authorization, X-Polka, Content-Type",
                                 "Access-Control-Allow-Methods": "GET, POST, OPTIONS"})
    response.headers.update({"Cache-Control": "no-store", "X-Frame-Options": "DENY",
                             "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer",
                             "Content-Security-Policy": "frame-ancestors 'none'; base-uri 'none'"})
    return response


def access(request, admin=False):
    if request.url.path.startswith("/api/public/"):
        scheme, _, token = request.headers.get("authorization", "").partition(" ")
        if scheme.lower() != "bearer" or not token or admin:
            raise HTTPException(401)
        with db() as c:
            digest = hashlib.sha256(token.encode()).hexdigest()
            if c.execute("SELECT 1 FROM tokens WHERE digest=? AND expires>?", (digest, now())).fetchone():
                return "viewer"
        raise HTTPException(401)
    role, expiry = sessions.get(request.cookies.get(COOKIE), ("", 0))
    if expiry <= now():
        raise HTTPException(401)
    if admin and role != "admin":
        raise HTTPException(403)
    return role


@app.post("/api/v1/login")
async def login(request: Request):
    key = await request.body()
    for role in ("admin", "viewer"):
        if secrets.compare_digest(key, os.environ["POLKA_" + role.upper()].encode()):
            break
    else:
        raise HTTPException(401)
    for sid, (_, exp) in list(sessions.items()):
        if exp <= now():
            sessions.pop(sid)
    sessions.pop(request.cookies.get(COOKIE), None)
    token = secrets.token_urlsafe(32)
    sessions[token] = (role, now() + 86400)
    response = HTMLResponse("")
    response.set_cookie(COOKIE, token, max_age=86400, httponly=True, samesite="strict",
                        secure=request.url.hostname not in ("127.0.0.1", "localhost", "::1"))
    return response


@app.post("/api/v1/logout")
async def logout(request: Request):
    sessions.pop(request.cookies.get(COOKIE), None)
    response = HTMLResponse("")
    response.delete_cookie(COOKIE)
    return response


@app.get("/api/v1/tokens")
async def list_tokens(request: Request):
    access(request, admin=True)
    with db() as c:
        return [dict(r) for r in c.execute("SELECT id,name,expires FROM tokens ORDER BY expires DESC")]


@app.post("/api/v1/tokens")
async def issue_token(request: Request):
    access(request, admin=True)
    name = (await request.body()).decode("utf-8", "replace").strip()
    if not name.isprintable() or not 1 <= len(name) <= 64:
        raise HTTPException(400)
    token = "polka_" + secrets.token_urlsafe(32)
    expiry = now() + 30 * 86400
    with db() as c:
        c.execute("INSERT INTO tokens VALUES(?,?,?,?)",
                  (secrets.token_hex(12), name, hashlib.sha256(token.encode()).hexdigest(), expiry))
    return {"token": token, "expires": expiry}


@app.delete("/api/v1/tokens/{uid}")
async def revoke_token(uid: str, request: Request):
    access(request, admin=True)
    with db() as c:
        if not c.execute("DELETE FROM tokens WHERE id=?", (uid,)).rowcount:
            raise HTTPException(404)
    return {"ok": True}


@app.get("/api/public/v1/status")
@app.get("/api/v1/status")
async def status(request: Request):
    role = access(request)
    with db() as c:
        hosts = []
        for row in c.execute("SELECT * FROM hosts ORDER BY name COLLATE NOCASE"):
            item = {k: row[k] for k in ("id", "name", "checked", "updated", "error")}
            if role == "admin":
                item["pending"] = row["due"] <= now()
            elif item["error"]:
                item["error"] = "failed"
            item["metrics"] = json.loads(row["metrics"]) if row["metrics"] else None
            hosts.append(item)
        return {"hosts": hosts, "role": role, "now": now(), "interval": INTERVAL}


@app.get("/api/v1/hosts")
async def hosts(request: Request):
    access(request, admin=True)
    with db() as c:
        return [dict(r) for r in c.execute("SELECT id,name,host,user,port,pin FROM hosts")]


@app.post("/api/public/v1/plugin")
@app.post("/api/v1/plugin")
async def plugin(request: Request):
    access(request)
    try:
        params = await request.json()
        source, symbols = params["source"], params.get("symbols", "")
        if not isinstance(source, str) or not isinstance(symbols, str):
            raise ValueError()
    except (ValueError, TypeError, KeyError):
        raise HTTPException(400)
    try:
        return await feed_cache.get(DATA, source, symbols)
    except LookupError:
        raise HTTPException(503, "Source not configured")
    except Exception:
        raise HTTPException(502, "Source unavailable")


@app.post("/api/v1/suggest")
async def suggest(request: Request):
    access(request)
    try:
        data = await request.json()
        engine, text = data["engine"], data["text"]
        if (not isinstance(engine, str) or engine not in SUGGESTIONS or
                not isinstance(text, str) or not 2 <= len(text.strip()) <= 160 or
                not text.isprintable()):
            raise ValueError
    except (TypeError, ValueError, KeyError):
        raise HTTPException(400)
    try:
        return await asyncio.to_thread(suggestions, engine, text)
    except (OSError, ValueError):
        return []


@app.get("/api/v1/collector.py")
async def collector(request: Request):
    access(request, admin=True)
    try:
        content = installer(DATA / "id_ed25519.pub")
    except (ValueError, OSError):
        raise HTTPException(503, "Check Hub installer files and public key")
    return Response(content, media_type="application/octet-stream",
                    headers={"Content-Disposition": 'attachment; filename="polka-collector.py"'})


@app.post("/api/v1/hosts")
async def save(request: Request):
    access(request, admin=True)
    try:
        data = await request.json()
        values = validate(data)
        uid = data.get("id")
        if uid is not None and not isinstance(uid, str):
            raise ValueError
    except (ValueError, KeyError, AttributeError, TypeError):
        raise HTTPException(400)
    with db() as c:
        if uid:
            if not c.execute("""UPDATE hosts SET name=?,host=?,user=?,port=?,pin=?,
                revision=revision+1,due=0,metrics=NULL,error=NULL,updated=NULL,checked=NULL
                WHERE id=?""", (*values, uid)).rowcount:
                raise HTTPException(404)
        else:
            uid = secrets.token_hex(12)
            c.execute("INSERT INTO hosts(name, host, user, port, pin, id) VALUES(?,?,?,?,?,?)",
                      (*values, uid))
    return {"id": uid}


@app.post("/api/v1/hosts/{uid}/check", status_code=202)
async def check_host(uid: str, request: Request):
    access(request, admin=True)
    with db() as c:
        if not c.execute("UPDATE hosts SET due=0 WHERE id=?", (uid,)).rowcount:
            raise HTTPException(404)
    return {"queued": True}


@app.delete("/api/v1/hosts/{uid}")
async def remove(uid: str, request: Request):
    access(request, admin=True)
    with db() as c:
        if not c.execute("DELETE FROM hosts WHERE id=?", (uid,)).rowcount:
            raise HTTPException(404)
    return {"ok": True}


@app.get("/css/style.css")
async def dashboard_css():
    return FileResponse(ROOT.parent / "dist/css/style.css", media_type="text/css")


@app.get("/js/polka.js")
async def dashboard_js():
    return FileResponse(ROOT.parent / "dist/js/polka.js", media_type="text/javascript")


@app.get("/icons/32.png")
async def dashboard_icon():
    return FileResponse(ROOT.parent / "dist/icons/32.png", media_type="image/png")


@app.get("/covers/{name}")
@app.get("/previews/{name}")
async def cover(request: Request, name: str):
    category = "previews" if request.url.path.startswith("/previews/") else "covers"
    if not re.fullmatch(r"[a-z0-9-]+[.]webp", name):
        raise HTTPException(404)
    image = ROOT.parent / "dist" / category / name
    if not image.is_file():
        raise HTTPException(404)
    return FileResponse(image, media_type="image/webp")


@app.get("/hub.js")
async def script():
    return FileResponse(STATIC / "hub.js", media_type="text/javascript")


@app.get("/hub.css")
async def css():
    return FileResponse(STATIC / "hub.css", media_type="text/css")


@app.get("/")
async def home():
    html = (ROOT.parent / "dist/index.html").read_text(encoding="utf-8")
    html = html.replace("connect-src https:", "connect-src 'self' https:", 1)
    return HTMLResponse(html.replace("<body>", '<body><meta data-hub name="polka-hosted">', 1))
