const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const dir=require("node:path").resolve(process.argv[2]);
(async()=>{
 const c=await chromium.launchPersistentContext("",{channel:"chromium",locale:"en-US",headless:true,args:["--disable-extensions-except="+dir,"--load-extension="+dir]});
 try{
  const p=await c.newPage();
  p.setDefaultTimeout(6000);
  p.on("pageerror",e=>console.error(e.message));
  await c.route(/^https?:/,r=>r.abort());
  await c.addInitScript(()=>{
    window.showDirectoryPicker=()=>navigator.storage.getDirectory();
    window.showSaveFilePicker=async()=>(await showDirectoryPicker()).getFileHandle("linked.json",{create:true});
    window.showOpenFilePicker=async()=>[await showSaveFilePicker()];
    window.disk=async()=>JSON.parse(await (await (await showSaveFilePicker()).getFile()).text());
  });
  await p.goto("chrome://newtab/");
  await p.waitForSelector("#query");
  await p.evaluate(()=>{
    commit({version:2,active:0,profiles:[{name:"Private profile",groups:[{type:"folder",name:"Private group",links:[{name:"Secret",url:"https://private.example/"}],color:0}]}]});
    jsonSync.settings();
  });
  await p.getByText("Create new JSON",{exact:true}).click();
  await p.waitForSelector('#jsonStatus[data-level="ok"]');
  await p.evaluate(()=>dailyCopies.settings());
  await p.click("#dailyPick");
  await p.waitForSelector("#dailyStop");
  await p.evaluate(async()=>{
    const cfg=await jsonSync.dailyConfig();
    const dir=await cfg.root.getDirectoryHandle(cfg.folder);
    const date=new Date(Date.now()-86400000).toLocaleDateString("sv-SE");
    const w=await (await dir.getFileHandle("polka-"+date+".json",{create:true})).createWritable();
    await w.write(raw); await w.close();
    cfg.files[date]=await jsonSync.fingerprint(raw);
    await jsonSync.dailyConfig(cfg);
    settings("data");
  });
  await p.getByText("Polka password",{exact:true}).click();
  const password="test password 127";
  await p.fill("#masterPass",password);
  await p.fill("#masterRepeat",password);
  await p.fill("#masterMinutes","1");
  await p.evaluate(()=>{
    const grants=new Set();
    window.requests=[];
    FileSystemHandle.prototype.queryPermission=async function(){return grants.has(this.kind)?"granted":"prompt";};
    FileSystemHandle.prototype.requestPermission=async function({mode}){
      requests.push([this.kind,this.name,mode]);
      if(requests.length===1) return "denied";
      grants.add(this.kind);
      return "granted";
    };
  });
  await p.click("#actions .primary");
  await p.waitForSelector("#error:not(:empty)");
  assert.match(await p.innerText("#error"),/linked.json/);
  assert.equal(await p.evaluate(async()=>!!(await disk()).polkaLocked),false);
  await p.evaluate(()=>{
    const request=FileSystemHandle.prototype.requestPermission;
    FileSystemHandle.prototype.requestPermission=async function(opts){
      const result=await request.call(this,opts);
      sessionStorage.setItem("requests",JSON.stringify(requests));
      return result;
    };
  });
  await p.click("#actions .primary");
  await p.waitForFunction(()=>window.polkaLock?.active && document.querySelector("#query") && !document.querySelector("dialog").open || document.querySelector("#error")?.textContent);
  assert.equal(await p.textContent("#error"),"");
  assert.deepEqual(await p.evaluate(()=>JSON.parse(sessionStorage.requests)),[
    ["file","linked.json","readwrite"],["file","linked.json","readwrite"],["directory","","readwrite"]]);
  assert(await p.evaluate(async()=>{
    const cfg=await jsonSync.dailyConfig();
    const dir=await cfg.root.getDirectoryHandle(cfg.folder);
    if(Object.keys(cfg.files).length!==2) return false;
    for(const date of Object.keys(cfg.files)){
      const t=await (await (await dir.getFileHandle("polka-"+date+".json")).getFile()).text();
      if(t.includes("Private") || !(await readBackup(t)).profiles[0].name.includes("Private"))return false;
    }
    return JSON.parse(raw).polkaLocked===1 && (await disk()).polkaLocked===1 && !JSON.stringify(localStorage).includes("private.example");
  }));
  await p.evaluate(async()=>{current().name="Office";commit();await jsonSync.flush();});
  assert.equal(await p.evaluate(async()=>(await guard.read(await disk())).profiles[0].name),"Office");
  const other=await c.newPage();
  other.setDefaultTimeout(5500);
  await other.goto("chrome://newtab/");
  await other.waitForSelector("#query");
  assert.equal(await other.evaluate(()=>current().name),"Office");
  await other.evaluate(()=>{guard.lock()});
  await p.waitForSelector("#unlockPassword");
  await other.waitForSelector("#unlockPassword");
  assert.equal(await p.locator("#groups").count(),0);
  assert(await p.evaluate(()=>Math.abs(document.querySelector("h1").offsetWidth-document.querySelector("form").clientWidth)<=1));
  await p.fill("#unlockPassword","incorrect");
  await p.click(".gateField button");
  assert.equal(await p.getAttribute("#unlockPassword","type"),"text");
  await p.press("#unlockPassword","Enter");
  await p.waitForSelector('[role=alert]:not(:empty)');
  assert.equal(await p.getAttribute("#unlockPassword","type"),"password");
  assert.equal(await p.inputValue("#unlockPassword"),"");
  assert.match(await p.innerText(".masterGate small"),/1 min/);
  await p.fill("#unlockPassword",password);
  await p.press("#unlockPassword","Enter");
  await p.waitForSelector("#query");
  await other.waitForSelector("#query");
  assert.equal(await p.evaluate(()=>current().name),"Office");
  const expiry=()=>p.evaluate(async()=>(await chrome.storage.session.get("polkaUnlock")).polkaUnlock.until);
  const old=await expiry();
  await other.waitForTimeout(1100);
  await other.mouse.move(222,221);
  await p.waitForFunction(async old=>(await chrome.storage.session.get("polkaUnlock")).polkaUnlock.until>old,old);
  await p.evaluate(async()=>{
    const s=(await chrome.storage.session.get("polkaUnlock")).polkaUnlock;
    s.until=Date.now()+300;
    await chrome.storage.session.set({polkaUnlock:s});
  });
  await p.waitForSelector("#unlockPassword");
  await other.waitForSelector("#unlockPassword");
  const picture=()=>p.evaluate(()=>document.querySelector("h1").style.getPropertyValue("--gate-scene"));
  const oldScene=await picture();
  assert.match(oldScene,/covers.*webp/);
  await p.reload();
  await p.waitForSelector("#unlockPassword");
  assert.notEqual(oldScene,await picture());
  await p.fill("#unlockPassword",password);
  await p.press("#unlockPassword","Enter");
  await p.waitForSelector("#query");
  await other.waitForSelector("#query");
  const title=p.locator(".top h3").first();
  const before=await title.boundingBox();
  await title.hover();
  assert.deepEqual(await title.boundingBox(),before);
  const add=await p.locator(".top .groupAdd").first().boundingBox();
  const edit=await p.locator(".top .editGroup").first().boundingBox();
  assert(Math.abs(edit.x-add.x-add.width-6)<1);
  await p.evaluate(()=>passwordSettings());
  await p.getByRole("button",{name:"Remove Polka password"}).click();
  await p.fill("#confirmMaster","wrong password");
  await p.click("#actions .primary");
  await p.waitForSelector("#error:not(:empty)");
  assert.equal(await p.evaluate(async()=>(await disk()).polkaLocked),1);
  const snapshot=await p.evaluate(async()=>{
    await dailyCopies.flush();
    const create=FileSystemFileHandle.prototype.createWritable;
    FileSystemFileHandle.prototype.createWritable=function(...args){
      if(this.name.startsWith("polka-")){
        FileSystemFileHandle.prototype.createWritable=create;
        throw Error("simulated daily failure");
      }
      return create.apply(this,args);
    };
    return disk();
  });
  await p.fill("#confirmMaster",password);
  await p.click("#actions .primary");
  await p.waitForFunction(()=>document.querySelector("#error")?.textContent==="simulated daily failure");
  assert.deepEqual(await p.evaluate(()=>disk()),snapshot);
  assert(await p.evaluate(()=>guard.active && JSON.parse(raw).polkaLocked===1));
  console.log("Failed backup write rolls linked JSON back PASS");
  await p.fill("#confirmMaster",password);
  await p.click("#actions .primary");
  await p.waitForFunction(()=>window.polkaLock && !polkaLock.active && document.querySelector("#query") && !document.querySelector("#confirmMaster") || document.querySelector("#error")?.textContent);
  assert.equal(await p.textContent("#error"),"");
  await other.waitForFunction(()=>window.polkaLock && !polkaLock.active && document.querySelector("#query"));
  assert(await p.evaluate(async()=>{
    const cfg=await jsonSync.dailyConfig();
    const dir=await cfg.root.getDirectoryHandle(cfg.folder);
    if(cfg.protected || (await chrome.storage.session.get("polkaUnlock")).polkaUnlock)return false;
    for(const date of Object.keys(cfg.files)){
      const t=await (await (await dir.getFileHandle("polka-"+date+".json")).getFile()).text();
      if(!JSON.parse(t).profiles || await jsonSync.fingerprint(t)!==cfg.files[date])return false;
    }
    return JSON.parse(raw).profiles[0].name==="Office" && (await disk()).profiles[0].name==="Office";
  }));
  await p.evaluate(async()=>{current().name="After removal";commit();await jsonSync.flush()});
  assert.equal(await p.evaluate(async()=>(await disk()).profiles[0].name),"After removal");
  console.log("Random cover, group spacing, password removal, session cleanup, daily files and resume PASS");
  console.log("Master password PASS: linked JSON, daily history, encrypted edits, two tabs, bad password, shared activity and expiry");
 }finally{await c.close()}
})();