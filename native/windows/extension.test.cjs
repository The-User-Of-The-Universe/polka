// Isolated unpacked extension. Simulate Chrome's grant and messaging boundary.
const {chromium} = require("playwright");
const assert = require("node:assert/strict");
const dir = require("node:path").resolve(process.argv[2]);
(async()=>{
 const ctx=await chromium.launchPersistentContext("",{channel:"chromium",headless:true,
    args:["--disable-extensions-except="+dir,"--load-extension="+dir]});
 try {
  const p=await ctx.newPage();
  p.setDefaultTimeout(4000);
  await p.route(/^https?:/,r=>r.abort());
  await p.goto("chrome://newtab/");
  await p.waitForSelector("#query");
  await p.evaluate(()=>{
    current().groups=[{name:"Demo",color:0,type:"folder",links:[{name:"Local",folder:true,url:"file:///C:/Local%20Folder/"}]}];
    render();
    window.calls=[];
    const contains=chrome.permissions.contains.bind(chrome.permissions);
    chrome.permissions.contains=async obj=>obj.permissions?.includes("nativeMessaging") ? !!window.grant : contains(obj);
    chrome.permissions.request=async obj=>{calls.push(obj);return window.grant};
    chrome.permissions.remove=async ()=>true;
    chrome.tabs.create=async args=>calls.push(args.url);
    chrome.runtime.sendNativeMessage=async (host,msg)=>{calls.push([host,msg]);if(window.failure) throw Error(window.failure);return {ok:!window.unavailable}};
    settings("permissions");
  });
  const read=()=>p.evaluate(()=>calls.splice(0));
  const box=p.locator("#useExplorer");
  await p.click('#permissionGroups [value="files"]');
  assert(!await box.isChecked());
  await box.click();
  assert(!await box.isChecked());
  assert.deepEqual(await read(),[{permissions:["nativeMessaging"]}]);
  await p.evaluate(()=>{window.grant=true;window.failure="Specified native messaging host not found."});
  await box.click();
  await p.waitForSelector('[data-helper="helperMissing"]');
  assert(!await box.isChecked());
  assert.deepEqual(await read(),[{permissions:["nativeMessaging"]},["io.polka.explorer",{action:"ping"}]]);
  assert(await p.isVisible("#helperInfo"));
  assert.equal(await p.getAttribute("#helperInfo a","href"),"https://the-user-of-the-universe.github.io/polka/helper/");
  if(await p.evaluate(()=>chrome.runtime.id==="ddehfnejjmnjlnkchaghichgfbjejbap")) assert.equal(await p.locator("#installHelper").count(),0);
  if(await p.locator("#installHelper").count()){
    const [file]=await Promise.all([p.waitForEvent("download"),p.click("#installHelper")]);
    assert.equal(file.suggestedFilename(),"PolkaHelperSetup.exe");
    const fs=require("node:fs");
    assert.deepEqual(fs.readFileSync(await file.path()),fs.readFileSync(dir+"/newtab/PolkaHelperSetup.exe"));
  }else{
    assert.equal(await p.getAttribute(".helperActions a","href"),"https://the-user-of-the-universe.github.io/polka/helper/#download");
  }
  await p.evaluate(()=>{window.failure="Access to the specified native messaging host is forbidden.";window.dispatchEvent(new Event("focus"))});
  await p.waitForSelector('[data-helper="helperRepair"]');
  await p.evaluate(()=>{window.failure="";window.dispatchEvent(new Event("focus"))});
  await p.waitForSelector('[data-helper="helperReady"]');
  assert(await box.isChecked());
  assert(await p.locator(".helperActions").isHidden());
  assert(await p.isVisible("#helperInfo a"));
  assert.equal((await read()).length,2);
  await box.click();
  await box.click();
  assert(await box.isChecked());
  assert.deepEqual(await read(),[{permissions:["nativeMessaging"]},["io.polka.explorer",{action:"ping"}]]);
  await p.click("#close");
  await p.click(".row a");
  assert.deepEqual(await read(),[["io.polka.explorer",{action:"open",path:"C:\\Local Folder\\"}]]);
  await p.click("#add");
  await p.fill("#name","Ruler Contract");
  await p.fill("#url","C:\\Docs\\Ruler.docx\\");
  assert.equal(await p.locator("#appHint span").textContent(),"Ruler.docx");
  await p.click("#actions .primary");
  const doc=p.locator(".row a").filter({hasText:"Ruler Contract"});
  assert.equal(await doc.getAttribute("href"),"file:///C:/Docs/Ruler.docx");
  assert.deepEqual(await read(),[["io.polka.explorer",{action:"icon",extension:"docx"}]]);
  await doc.click();
  assert.deepEqual(await read(),[["io.polka.explorer",{action:"document",path:"C:\\Docs\\Ruler.docx"}]]);
  await p.evaluate(()=>{current().groups[0].links.splice(1);render();});
  await p.evaluate(()=>window.unavailable=true);
  await p.click(".row a");
  assert.equal((await read()).at(-1),"file:///C:/Local%20Folder/");
  await p.evaluate(()=>settings("permissions"));
  await p.click('#permissionGroups [value="files"]');
  await p.waitForSelector('[data-helper="explorerError"]');
  assert.deepEqual(await read(),[["io.polka.explorer",{action:"ping"}]]);
  await p.evaluate(()=>{window.unavailable=false;window.dispatchEvent(new Event("focus"))});
  await p.waitForSelector('[data-helper="helperReady"]');
  await read();
  await box.click();
  await p.click("#close");
  await p.click(".row a");
  assert.deepEqual(await read(),["file:///C:/Local%20Folder/"]);
  console.log("Folder toggle, denial, message, fallback and opt-out PASS");
 } finally { await ctx.close(); }
})();