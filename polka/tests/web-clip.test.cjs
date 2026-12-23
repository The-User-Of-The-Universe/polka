const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),os=require("node:os");
(async()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"polka-clip-"));
 const dir=path.join(root,"extension");
 fs.cpSync(path.resolve(process.argv[2]),dir,{recursive:true});
 const file=path.join(dir,"manifest.json"),m=JSON.parse(fs.readFileSync(file));
 // Dedicated offline fixture. Exercise the real isolated-world picker on a test page.
 m.host_permissions=["https://example.org/*","https://github.com/*"];
 m.optional_permissions=m.optional_permissions.filter(x=>x!=="scripting");
 m.permissions.push("scripting");
 fs.writeFileSync(file,JSON.stringify(m));
 const c=await chromium.launchPersistentContext("",{channel:"chromium",headless:true,viewport:{width:1366,height:768},args:["--disable-extensions-except="+dir,"--load-extension="+dir]});
 try{
  const p=await c.newPage(),errors=[];
  p.setDefaultTimeout(6000);
  p.on("pageerror",e=>errors.push(e.message));
  let hits=0,bad=false;
  const fragment=process.argv[3]?fs.readFileSync(process.argv[3],"utf8"):
    '<article class="Box-row"><h2><a href="/a/b">a / b</a></h2><p>A test</p><form>hidden</form></article>'.repeat(21);
  const example='<main id="list"><article><h2>One</h2><a href="/abc">Open</a><form>hidden<input value="no"></form></article><article>Two</article></main>';
  await c.route(/^https?:/,r=>{
    const url=r.request().url();
    if(url==="https://example.org/")return r.fulfill({contentType:"text/html",body:example});
    if(url!=="https://github.com/trending")return r.abort();
    hits++;
    return r.fulfill({contentType:"text/html",body:bad?"<p>Gone</p>":fragment});
  });
  await p.goto("chrome://newtab/");await p.waitForSelector("#query");
  await p.evaluate(()=>{ chrome.permissions.request=async t=>chrome.permissions.contains(t) });
  const open=async()=>{await p.click("#expand");await p.click("#newclip")};
  await open();
  assert.equal(await p.locator("#clipPreset").count(),0);
  await p.fill("#tileSource","https://github.com/trending");
  assert.equal(await p.inputValue("#name"),"");
  assert.equal(await p.inputValue("#clipSelector"),"");
  await p.fill("#name","My feed");
  await p.fill("#clipSelector","article.Box-row");
  await p.fill("#clipLimit","50");
  const measure=()=>p.evaluate(()=>[dialog.scrollHeight-dialog.clientHeight,dialog.scrollWidth-dialog.clientWidth]);
  console.log("editor",await measure());
  await p.click("#clipTest");
  await p.waitForSelector("#clipPreview .clipBlock");
  assert.equal(await p.locator("#clipPreview .clipBlock").count(),21);
  assert.equal(await p.locator("#clipPreview form,#clipPreview input,#clipPreview svg").count(),0);
  console.log("preview",await measure());
  if(process.env.POLKA_SHOTS)await p.locator("dialog").screenshot({path:"build/clip-view.png"});
  await p.fill("#clipLimit","5");
  await p.click("#actions .primary");
  await p.waitForSelector(".webClip button");
  assert.equal(hits,1);
  await p.click(".webClip button");await p.waitForSelector(".tileBody .clipBlock");
  assert.equal(await p.locator(".tileBody .clipBlock").count(),5);
  assert.match(await p.locator(".clipBlock a").first().getAttribute("href"),/^https:\/\/github.com\//);
  assert(!await p.evaluate(()=>JSON.stringify(state).includes("authenticity_token")));
  if(process.env.POLKA_SHOTS)await p.locator(".dashboardTile").first().screenshot({path:"build/clip-result.png"});
  bad=true;await p.click(".tileFoot button:first-of-type");await p.waitForSelector(".clipError");
  assert.equal(await p.locator(".tileBody .clipBlock").count(),5);
  assert.equal(await p.locator(".tileBody .clipOffer button").count(),1);
  bad=false;await p.reload();await p.waitForSelector(".tileBody .clipBlock");
  await open();await p.fill("#tileSource","https://example.org/");
  const event=c.waitForEvent("page",{timeout:6500});
  await p.click("#clipPick");
  let site=await event;
  site.setDefaultTimeout(5500);
  await site.waitForLoadState();
  console.log("picker URL",site.url());
  if(site.url().includes("permissions.html")){
    const real=c.waitForEvent("page",{timeout:6000});
    await site.click("#actions .primary");
    site=await real;
    site.setDefaultTimeout(5000);
    console.log("site",site.url());
  }
  await site.waitForFunction(()=>document.body.children.length>=3,null,{timeout:6000});
  // Chrome can start the first navigation before Playwright attaches the fixture route.
  await site.evaluate(html=>{
    if(!document.querySelector("#list"))document.body.insertAdjacentHTML("afterbegin",html);
  },example);
  await site.hover("h2");await site.keyboard.press("ArrowUp");await site.keyboard.press("Enter");
  await p.waitForSelector("#clipPreview .clipBlock");
  assert(!/nth-of-type/.test(await p.inputValue("#clipSelector")));
  await p.click("#clipSimilar");
  assert.equal(await p.inputValue("#clipSelector"),"article");
  await p.waitForSelector("#clipPreview .clipBlock:nth-child(2)");
  assert(!(await p.innerText("#clipPreview")).includes("hidden"));
  assert.equal(await p.locator("#clipPreview a").first().getAttribute("href"),"https://example.org/abc");
  // A delayed DOM change only becomes visible after the user accepts the offer.
  await p.fill("#clipSelector","#lateBlock");
  const before=c.pages().length;
  await p.click("#clipTest");
  await p.waitForSelector("#clipPreview .clipOffer button");
  assert.equal(c.pages().length,before);
  assert.equal(await p.inputValue("#clipMode"),"static");
  await p.click("#clipPreview .clipOffer button");
  assert.equal(await p.inputValue("#clipPolicy"),"");
  await p.selectOption("#clipPolicy","existing");
  await p.fill("#clipSelector","#list");
  await p.click("#clipTest");
  await p.waitForSelector("#clipPreview .clipBlock");
  assert.equal(c.pages().length,before);
  assert(!site.isClosed());
  await site.close();
  await p.click("#clipTest");
  await p.waitForFunction(()=>document.querySelector("#error").textContent);
  assert.equal(c.pages().length,before-1);
  await p.fill("#clipSelector","#lateBlock");
  await p.selectOption("#clipPolicy","temporary");
  const popup=c.waitForEvent("page",{timeout:6000});
  await p.click("#clipTest");
  const temp=await popup;
  await temp.waitForLoadState("domcontentloaded");
  await temp.evaluate(()=>setTimeout(()=>{
    const node=document.createElement("article"); node.id="lateBlock";
    node.innerHTML='<a href="/sample">Latest</a><span hidden>Hidden</span><form>Private</form>';
    document.body.prepend(node);
  },700));
  await p.waitForSelector("#clipPreview .clipBlock",{timeout:10000});
  assert.equal(await p.innerText("#clipPreview .clipBlock"),"Latest");
  assert.equal(await p.inputValue("#clipMode"),"dynamic");
  assert.equal(await p.locator("#clipPreview a").getAttribute("href"),"https://example.org/sample");
  assert(temp.isClosed());
  await p.click("#actions .primary");
  assert(await p.evaluate(()=>current().groups.some(g=>g.plugin?.clip?.dynamic)));
  assert.equal(c.pages().length,before-1);
  assert.deepEqual(errors,[]);
  console.log("Web clip PASS: Trending, safe render, local consent, cache, reload, site picker and similar elements");
 }catch(e){
  const p=c.pages().find(t=>t.url()==="chrome://newtab/");
  if(p)console.log(await p.evaluate(()=>[document.querySelector("#error")?.textContent,document.querySelector("#clipSelector")?.value]));
  throw e;
 }finally{await c.close();fs.rmSync(root,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1});
