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
  await p.evaluate(()=>commit({...state,language:"en",active:0,profiles:[
    {name:"Work",shortcut:"Alt+1",groups:[{type:"folder",color:0,name:"Tools",links:[
      {name:"Find",searchBox:true,url:"https://example.org/?q={query}",shortcut:"Ctrl+Shift+G",color:0}
    ]}]},
    {name:"Home",shortcut:"Alt+2",groups:[{type:"folder",color:0,name:"Daily",links:[
      {name:"Site",url:"https://example.org/",shortcut:"Alt+T",color:0}
    ]}]}
  ]}));
  const restored=await p.evaluate(async()=>{
    const data=check(await readBackup(await protectedJSON(davTree.compactState(state))));
    return data.profiles.map(profile=>[profile.shortcut,profile.groups[0].links[0].shortcut]);
  });
  assert.deepEqual(restored,[["Alt+1","Ctrl+Shift+G"],["Alt+2","Alt+T"]]);
  const open=async()=>{await p.click("#settings");await p.click("#pref-shortcuts")};
  const save=()=>p.click("#actions .primary");
  await open();
  const sections=p.locator(".shortcutList section");
  assert.equal(await sections.count(),2);
  const keys=p.locator(".keyChange");
  assert.deepEqual(await keys.allTextContents(),["Alt+1","Ctrl+Shift+G","Alt+2","Alt+T"]);
  await keys.nth(2).click();
  await p.keyboard.press("Control+Shift+KeyG");
  await save();
  assert(await p.isVisible("#error"));
  await p.locator("#linkKey").press("Shift+Alt+KeyH");
  await save();
  assert.equal(await keys.nth(2).innerText(),"Alt+Shift+H");
  await keys.nth(3).click();
  await p.keyboard.press("Control+Shift+KeyG");
  await save();
  assert.equal(await keys.nth(3).innerText(),"Ctrl+Shift+G");
  await p.locator(".keyRemove").last().click();
  await save();
  assert.equal(await keys.count(),3);
  await p.locator(".keyRemove").first().click();
  await save();
  assert.equal(await keys.first().innerText(),"Assign");
  await p.reload();
  await open();
  assert.deepEqual(await keys.allTextContents(),["Assign","Ctrl+Shift+G","Alt+Shift+H"]);
  assert.equal(await p.evaluate(()=>state.profiles[1].groups[0].links[0].name),"Site");
  const showAll=p.locator("#keyShowAll");
  const fold=p.locator(".shortcutTools button");
  const work=sections.first().locator(".keyProfileToggle");
  await work.click();
  assert.equal(await work.getAttribute("aria-expanded"),"false");
  await showAll.check();
  assert.equal(await sections.first().locator(".keyBody").isVisible(),false);
  const home=sections.last();
  const daily=home.locator(".keyGroupToggle");
  await daily.click();
  assert.equal(await home.locator(".keyGroupLinks").isVisible(),false);
  await fold.click();
  assert.equal(await p.locator(".keyBody:visible").count(),0);
  await fold.click();
  assert.equal(await p.locator(".keyBody:visible").count(),2);
  assert.equal(await daily.getAttribute("aria-expanded"),"false");
  await daily.click();
  await work.click();
  const site=home.locator(".keyGroupLinks .keyChange");
  assert.equal(await site.innerText(),"Assign");
  await site.click();
  await p.keyboard.press("Alt+Shift+KeyH");
  await save();
  assert(await p.isVisible("#error"));
  await p.locator("#linkKey").press("Alt+Digit7");
  await save();
  assert.equal(await site.innerText(),"Alt+7");
  assert.equal(await work.getAttribute("aria-expanded"),"false");
  assert(await showAll.isChecked());
  await showAll.uncheck();
  assert.equal(await home.locator(".keyBody .keyChange").innerText(),"Alt+7");
  await p.reload();
  await open();
  assert(!await showAll.isChecked());
  assert.equal(await home.locator(".keyBody .keyChange").innerText(),"Alt+7");
  await showAll.check();
  await p.setViewportSize({width:375,height:700});
  assert(await p.evaluate(()=>fields.scrollWidth<=fields.clientWidth+1));
  await p.setViewportSize({width:1280,height:800});
  await p.click("#close");
  await p.hover(".top");
  await p.click(".editGroup");
  await p.check("#vaultEnabled");
  await p.fill("#vaultPass","test-password");
  await p.fill("#vaultRepeat","test-password");
  await save();
  await p.waitForSelector(".vaultOpen");
  await open();
  await showAll.check();
  assert.equal(await p.locator(".shortcutList").getByText("Find").count(),0);
  await p.click("#close");
  async function unlock(){
    await p.click(".vaultOpen");
    await p.fill("#vaultPass","test-password");
    await save();
    await p.waitForSelector(".privateRow");
  }
  await unlock();
  await open();
  await keys.nth(1).click();
  await p.keyboard.press("Alt+Digit3");
  await save();
  await p.waitForSelector(".keyChange:text-is('Alt+3')");
  assert(!await p.evaluate(()=>davTree.backup(state).includes("Alt+3")));
  await p.reload();
  await unlock();
  assert.equal(await p.getAttribute(".privateRow","data-shortcut"),"Alt+3");
  assert.deepEqual(errors,[]);
  console.log("Profile, link, conflict, removal, persistence and private shortcuts PASS");
 }finally{await c.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
