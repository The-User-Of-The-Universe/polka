"""Build the standalone installer and the optional local development variant."""
import os
import subprocess
from pathlib import Path

src = Path(__file__).resolve().parent
out = src.parents[1] / "build" / "helper"
out.mkdir(parents=True, exist_ok=True)
compiler = Path(os.environ["WINDIR"]) / "Microsoft.NET/Framework/v4.0.30319/csc.exe"
args = [compiler, "/nologo", "/optimize+", "/reference:System.Web.Extensions.dll", "/reference:System.Drawing.dll", "/reference:Microsoft.CSharp.dll"]
host = out / "PolkaExplorer.exe"
subprocess.run([*args, "/out:" + str(host), src / "PolkaExplorer.cs"], check=True)
for local in (False, True):
    dest = out / ("PolkaHelperLocal.exe" if local else "PolkaHelperSetup.exe")
    subprocess.run([*args, "/target:winexe", "/reference:System.Windows.Forms.dll",
                    "/resource:" + str(host) + ",PolkaExplorer.exe",
                    "/out:" + str(dest), *(["/define:LOCAL"] if local else []),
                    src / "Setup.cs"], check=True)
    print(dest)
