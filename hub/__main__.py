"""Run the Linux user installer directly from Polka-Hub.zip."""
import argparse
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import zipfile


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--foreground", action="store_true", help="run without systemd")
    parser.add_argument("--check", action="store_true", help="verify the package without installing")
    args = parser.parse_args()
    files = "server.py feeds.py hub.css hub.js deploy.py install-target-user.py probe.py run-user.sh install-user.sh polka-hub-user.service"
    with tempfile.TemporaryDirectory() as tmp:
        with zipfile.ZipFile(sys.argv[0]) as bundle:
            for member in ["dist/index.html", *("hub/" + f for f in files.split())]:
                bundle.extract(member, tmp)
        if args.check:
            print("Polka Hub installer files OK")
            return
        if not sys.platform.startswith("linux") or sys.version_info < (3, 10) or os.getuid() == 0:
            sys.exit("Run on Linux with Python 3.10+ as a regular user.")
        command = ["sh", "hub/install-user.sh"]
        if args.foreground:
            command.append("--no-service")
        result = subprocess.run(command, cwd=tmp)
        if result.returncode not in (0, 42):
            sys.exit(result.returncode)
    print("Default URL: http://127.0.0.1:8787/ (open through your SSH tunnel)")
    print("Admin password on Hub: grep '^POLKA_ADMIN=' ~/.config/polka-hub/hub.env")
    if args.foreground or result.returncode == 42:
        print("Running in foreground. Keep this terminal open.", flush=True)
        os.execlp("sh", "sh", str(Path.home() / ".local/share/polka-hub/hub/run-user.sh"))


if __name__ == "__main__":
    main()
