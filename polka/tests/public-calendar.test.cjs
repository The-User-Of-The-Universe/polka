const {chromium}=require("playwright");
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),crypto=require("node:crypto"),assert=require("node:assert/strict");
const {execFileSync}=require("node:child_process");
(async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"polka-public-"));
  let browser;
  try{
    const key=crypto.generateKeyPairSync("rsa",{modulusLength:2048}).publicKey.export({type:"spki",format:"der"});
    const id=crypto.createHash("sha256").update(key).digest("hex").slice(0,32).replace(/./g,c=>"abcdefghijklmnop"[parseInt(c,16)]);
    for(const [file,value] of Object.entries({"extension-id":id,"public-key":key.toString("base64"),"client-id":"123456-publictest.apps.googleusercontent.com"}))
      fs.writeFileSync(path.join(dir,file+".txt"),value);
    execFileSync("python",["-B","-c",`
import sys,json
from pathlib import Path
from zipfile import ZipFile
sys.path.insert(0,"polka")
from package_calendar import package
folder=Path(sys.argv[1])
for store in (True,False):
    out=folder/"test.zip"
    package(Path("release/polka.zip"),out,folder,store)
    with ZipFile(out) as z:
        m=json.loads(z.read("manifest.json"))
        assert ("key" in m)!=store and "identity" in m["permissions"] and len(m["oauth2"]["scopes"])==2
        if not store:z.extractall(folder/"ext")
`,dir]);
    const ext=path.join(dir,"ext");
    browser=await chromium.launchPersistentContext("",{channel:"chromium",headless:true,args:["--disable-extensions-except="+ext,"--load-extension="+ext]});
    const p=await browser.newPage();p.setDefaultTimeout(6000);
    await p.route(/^https?:/,r=>r.abort());
    await p.goto("chrome://newtab/");await p.waitForSelector("#query");
    assert.equal(await p.evaluate(()=>chrome.runtime.id),id);
    await p.click("#expand");await p.click("#newAgenda");
    await p.waitForSelector(".gcConnect");
    assert.equal(await p.locator("#gcClient,.gcHelp,.gcSetup").count(),0);
    assert.equal(await p.evaluate(()=>typeof chrome.identity.getAuthToken),"function");
    console.log("Shared Chrome ID and calendar setup UI PASS");
  }finally{
    await browser?.close();fs.rmSync(dir,{recursive:true,force:true});
  }
})().catch(err=>{console.error(err);process.exitCode=1});
