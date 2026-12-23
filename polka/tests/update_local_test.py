import json
import sys
import tempfile
from pathlib import Path
from zipfile import ZipFile

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from update_local import install
from calendar_client import configure

with tempfile.TemporaryDirectory() as d:
    root=Path(d).resolve()
    target=root/"extension"
    target.mkdir()
    manifest=target/"manifest.json"
    old,new=root/"old.zip",root/"new.zip"
    for version,path in enumerate([old,new],1):
        m=dict(name="Polka",chrome_url_overrides={"newtab":"newtab/index.html"},version=str(version),permissions=["storage"]+(["alarms"] if version==2 else []))
        with ZipFile(path,"w") as z:
            z.writestr("manifest.json",json.dumps(m))
            z.writestr("index.html",str(version))
        if version==1:
            configure(m,"123456-demo.apps.googleusercontent.com")
            manifest.write_text(json.dumps(m))
            (target/"index.html").write_text("1")
    install(target,old,new)
    result=json.loads(manifest.read_bytes())
    assert result["version"]=="2" and result["permissions"]==["storage","alarms","identity"]
    assert result["oauth2"]["client_id"]=="123456-demo.apps.googleusercontent.com"
    assert len(result["oauth2"]["scopes"])==2
    assert old.read_bytes()==new.read_bytes()
    with ZipFile(old) as z:
        assert "oauth2" not in json.loads(z.read("manifest.json"))
    install(target,old,new)
    result["name"]="Different"
    manifest.write_text(json.dumps(result))
    try:
        install(target,old,new)
    except ValueError:
        assert json.loads(manifest.read_bytes())==result
    else:
        raise AssertionError("Unexpected local changes must stop the update")
