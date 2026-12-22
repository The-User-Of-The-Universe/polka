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
    chrome.permissions.request=async obj=>{calls.push(obj);return window.grant};
    chrome.permissions.remove=async ()=>true;
    chrome.tabs.create=async args=>calls.push(args.url);
    chrome.runtime.sendNativeMessage=async (host,msg)=>{calls.push([host,msg]);return {ok:!window.unavailable}};
    settings("permissions");
  });
  const read=()=>p.evaluate(()=>calls.splice(0));
  const box=p.locator("#useExplorer");
  await p.click('#permissionGroups [value="files"]');
  assert(!await box.isChecked());
  await box.click();
  assert(!await box.isChecked());
  assert.deepEqual(await read(),[{permissions:["nativeMessaging"]}]);
  await p.evaluate(()=>window.grant=true);
  await box.click();
  assert(await box.isChecked());
  assert.deepEqual(await read(),[{permissions:["nativeMessaging"]},["io.polka.explorer",{action:"ping"}]]);
  await p.click("#close");
  await p.click(".row a");
  assert.deepEqual(await read(),[["io.polka.explorer",{action:"open",path:"C:\\Local Folder\\"}]]);
  await p.evaluate(()=>window.unavailable=true);
  await p.click(".row a");
  assert.equal((await read()).at(-1),"file:///C:/Local%20Folder/");
  await p.evaluate(()=>settings("permissions"));
  await p.click('#permissionGroups [value="files"]');
  await box.click();
  await p.click("#close");
  await p.click(".row a");
  assert.deepEqual(await read(),["file:///C:/Local%20Folder/"]);
  console.log("Folder toggle, denial, message, fallback and opt-out PASS");
 } finally { await ctx.close(); }
})();