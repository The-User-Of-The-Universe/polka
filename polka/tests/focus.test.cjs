const {chromium}=require("playwright"),assert=require("node:assert/strict");
const dir=require("node:path").resolve(process.argv[2]);
(async()=>{
 const c=await chromium.launchPersistentContext("",{channel:"chromium",headless:true,
  args:["--disable-extensions-except="+dir,"--load-extension="+dir]});
 try {
  const p=await c.newPage(),errors=[];
  p.setDefaultTimeout(4000);
  p.on("pageerror",e=>{console.error(e);errors.push(e)});
  await c.route(/^https?:/,r=>r.abort());
  await p.goto("chrome://newtab/");
  await p.waitForSelector("#query");
  await p.click("#hero h1");
  assert.equal(await p.evaluate(()=>document.activeElement.id==="query"),false);
  await p.click("#settings");
  await p.click("#pref-search");
  await p.check("#focusBlank");
  await p.reload();
  await p.waitForSelector("#query");
  await p.evaluate(()=>document.activeElement.blur());
  await p.click("#hero h1");
  await p.keyboard.type("test");
  assert.equal(await p.inputValue("#query"),"test");
  await p.click("#settings");
  await p.click("#pref-shortcuts");
  const binding=await p.evaluate(async()=>(await chrome.commands.getAll()).find(x=>x.name==="open-search").shortcut);
  console.log("Clean profile binding",binding);
  const key=p.locator(".browserKey kbd");
  await p.waitForFunction(()=>document.querySelector(".browserKey kbd").textContent!=="…");
  assert.equal(await key.innerText(),binding||"Unassigned");
  const desc=await p.evaluate(async()=>(await chrome.commands.getAll()).find(c=>c.name==="open-search").description);
  assert((await p.innerText(".browserKey p")).includes(desc));
  assert((await p.innerText(".browserKey button")).includes("Ctrl+T"));
  await p.evaluate(()=>{chrome.commands.getAll=async()=>[];window.dispatchEvent(new Event("focus"))});
  assert.equal(await key.innerText(),"Unassigned");
  const [settings]=await Promise.all([c.waitForEvent("page",{timeout:5000}),p.click(".browserKey button")]);
  await settings.waitForURL("chrome://extensions/shortcuts",{timeout:5000});
  await settings.close();
  await p.click("#pref-search");
  await p.uncheck("#focusBlank");
  await p.reload();
  await p.waitForSelector("#query");
  await p.click("#hero h1");
  assert.equal(await p.evaluate(()=>document.activeElement.id==="query"),false);
  assert.equal(errors.length,0);
  console.log("Search focus and Chrome shortcut settings PASS");
 }finally{await c.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
