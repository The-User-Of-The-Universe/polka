const {chromium}=require("playwright"),path=require("node:path"),assert=require("node:assert/strict");
(async()=>{
 const fs=require("node:fs"),dir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"polka-app-links-"));
 fs.cpSync(path.resolve(process.argv[2]),dir,{recursive:true});
 const c=await chromium.launchPersistentContext("",{channel:"chromium",headless:true,viewport:{width:1380,height:1020},args:["--disable-extensions-except="+dir,"--load-extension="+dir]});
 try{
  const p=await c.newPage(),errors=[];
  p.setDefaultTimeout(6500);
  p.on("pageerror",e=>{console.error(e);errors.push(e.message)});
  await p.route(/^https?:/,r=>r.abort());
  await p.goto("chrome://newtab/");await p.waitForSelector(".migStart");
  const requests=[];
  p.on("request",r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
  const records=[
    ["rustdesk://Office_01","rustdesk://connection/new/Office_01","RustDesk"],
    ["anydesk:123456789","anydesk:123456789","AnyDesk"],
    ["tg://resolve?domain=telegram","tg://resolve?domain=telegram","Telegram"],
    ["mailto:test@example.org","mailto:test@example.org","Email"],
    ["tel:+41 44 555 1234","tel:+41445551234","Phone"],
    ["vscode://file/C:/My Projects/Полка","vscode://file/C:/My%20Projects/%D0%9F%D0%BE%D0%BB%D0%BA%D0%B0","VS Code"]
  ];
  await p.click("#add");
  const tip=p.locator("#appExamples"),info=p.locator("#appInfo");
  await info.hover();
  await tip.waitFor();
  assert.deepEqual(await tip.locator("code").evaluateAll(nodes=>nodes.map(n=>appLinks.parse(n.textContent).key)),["rustdesk","anydesk","tg","mailto","tel","vscode"]);
  await info.click();
  await tip.locator("code").first().hover();
  assert.equal(await tip.locator("code").first().evaluate(n=>{
    const selection=getSelection();
    selection.selectAllChildren(n);
    return selection.toString();
  }),"rustdesk://123456789");
  const prefixes=["rustdesk://","anydesk:","tg://resolve?domain=","mailto:","tel:","vscode://file/"];
  for(const [i,prefix] of prefixes.entries()){
    await info.hover();
    await tip.locator("code").nth(i).click();
    assert(await tip.isHidden());
    assert.deepEqual(await p.locator("#url").evaluate(el=>[el.value,document.activeElement===el,el.selectionStart,el.selectionEnd]),[prefix,true,prefix.length,prefix.length]);
  }
  await p.fill("#url","");
  await p.mouse.move(1,1);
  await p.setViewportSize({width:360,height:600});
  await p.focus("#name");
  await p.keyboard.press("Tab");
  await tip.waitFor();
  assert(await tip.evaluate(n=>n.scrollWidth<=n.clientWidth && n.getBoundingClientRect().right<=innerWidth));
  await p.keyboard.press("Escape");
  await p.click("#close");
  await p.setViewportSize({width:1380,height:1020});
  for(const [input,url,name] of records){
    await p.click("#add");await p.fill("#url",input);
    assert.equal(await p.getAttribute("#name","placeholder"),name);
    assert.equal(await p.locator("#appHint svg").count(),1);
    assert(!await p.isVisible("#newWindow"));
    await p.click("#actions .primary");
    const a=p.locator(".row>a").last();
    assert.equal(await a.getAttribute("href"),url);
    assert.equal(await a.locator(".badge svg").count(),1);
    assert.equal(await a.locator("img").count(),0);
  }
  await p.reload();await p.waitForSelector(".row>a");
  assert.deepEqual(await p.locator(".row>a").evaluateAll(ns=>ns.map(a=>a.href)),records.map(r=>r[1]));
  assert.equal(await p.evaluate(()=>JSON.parse(davTree.backup(state)).version),3);
  assert.equal(await p.evaluate(()=>check(JSON.parse(davTree.backup(state))).profiles[0].groups[0].links.length),6);
  await p.locator(".row").first().hover();await p.locator(".row .edit").first().click();
  await p.fill("#url","rustdesk://connection/new/123456789?password=invalid");
  await p.click("#actions .primary");
  assert(await p.isVisible("#error"));
  await p.fill("#url","rustdesk://connection/new/123456789");await p.fill("#name","Office");await p.click("#actions .primary");
  await p.fill("#query","Office");
  assert.equal(await p.locator(".row>a").first().getAttribute("href"),"rustdesk://connection/new/123456789");
  assert.equal(await p.locator(".row>a").count(),1);
  assert.deepEqual(await p.evaluate(()=>["javascript:alert(1)","tg://proxy?server=invalid","anydesk://register-license?key=test","vscode://extension/foo","vscode://file/%2Fserver","tel:123#","mailto:x@y.com?bcc=z@a.com","rustdesk://connection/new/1?key=test"].filter(s=>{try{bookmarkUrl(s);return true}catch{return false}})),[]);
  assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
  console.log("App links PASS");
 }finally{await c.close();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
