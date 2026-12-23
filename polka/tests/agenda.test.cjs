const {chromium}=require("playwright"),path=require("node:path"),assert=require("node:assert/strict");
(async()=>{
 const fs=require("node:fs"),dir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"polka-agenda-"));
 fs.cpSync(path.resolve(process.argv[2]),dir,{recursive:true});
 const manifest=path.join(dir,"manifest.json"),m=JSON.parse(fs.readFileSync(manifest));
 // Simulate first launch even when the source extension is already configured.
 delete m.oauth2;
 delete m.key;
 delete m.update_url;
 m.permissions=m.permissions.filter(permission=>permission!=="identity");
 m.host_permissions=[...(m.host_permissions||[]),"https://www.googleapis.com/*"];
 fs.writeFileSync(manifest,JSON.stringify(m));
 const c=await chromium.launchPersistentContext("",{channel:"chromium",headless:true,viewport:{width:1380,height:1020},args:["--disable-extensions-except="+dir,"--load-extension="+dir]});
 try{
  const p=await c.newPage(),errors=[];
  p.setDefaultTimeout(6500);
  p.on("pageerror",e=>{console.error(e);errors.push(e.message)});
  const instant=Date.now();
  const allDay=new Date(instant);
  allDay.setDate(allDay.getDate()+3);
  const localDay=d=>[d.getFullYear(),d.getMonth()+1,d.getDate()];
  const isoDay=d=>localDay(d).map(v=>String(v).padStart(2,"0")).join("-");
  let rejection="";
  await p.route(/^https?:/,r=>{
    const u=new URL(r.request().url());
    if(u.hostname!=="www.googleapis.com")return r.abort();
    const list=u.pathname.endsWith("/calendarList");
    if(r.request().method()==="OPTIONS")return r.fulfill({headers:{"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization"}});
    if(rejection&&list)return r.fulfill({status:403,headers:{"Access-Control-Allow-Origin":"*"},json:{
      error:{message:"private-account-info",details:[{reason:rejection}],errors:[{reason:"forbidden"}]}
    }});
    const items=list?[{id:"private@example.org",summary:"Office",primary:true},...Array.from({length:5},(_,i)=>({id:"extra"+i,summary:"Calendar "+i})),{id:"team",summary:"Group"}]:
    Array.from({length:5},(_,i)=>({id:String(i),summary:"Planning "+i,htmlLink:"https://calendar.google.com/event?eid=1",hangoutLink:"https://meet.google.com/abc-defg-hij",start:{dateTime:new Date(instant+600000*(i+1)).toISOString()},end:{dateTime:new Date(instant+660000*(i+1)).toISOString()}}));
    if(!list)items[4]={id:"all-day",summary:"All day",start:{date:isoDay(allDay)},end:{date:isoDay(new Date(allDay.getFullYear(),allDay.getMonth(),allDay.getDate()+1))}};
    return r.fulfill({json:{items},headers:{"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization"}});
  });
  await p.goto("chrome://newtab/");await p.waitForSelector("#query");
  const mock=()=>p.evaluate(()=>{
    Object.defineProperty(chrome,"identity",{value:{getAuthToken:async()=>({token:"test"})},configurable:true});
    const real=chrome.runtime.getManifest();
    chrome.runtime.getManifest=()=>({...real,oauth2:{client_id:"test"}});
  });
  await p.click("#expand");await p.click("#newAgenda");
  const guide=await p.getAttribute("#fields .gcHelp","href");
  assert(guide.includes("/newtab/calendar-help.html#"));
  const help=await c.newPage();
  await help.goto(guide);
  for(const lang of ["ru","en"]){
    const section=help.locator("#"+lang);
    assert.equal(await section.locator("article").count(),10);
    assert.equal(await section.locator(".scope").count(),2);
    for(const term of ["Page not viewable for organizations","Enabled APIs","No rows to display","SERVICE_DISABLED","ACCESS_TOKEN_SCOPE_INSUFFICIENT"])
      assert((await section.innerText()).includes(term));
  }
  assert(await help.evaluate(()=>[...document.querySelectorAll('a[href^="#"]')].every(a=>document.getElementById(a.hash.slice(1)))));
  assert(await help.locator('#ru a[href*="/auth/clients"]').count());
  await help.setViewportSize({width:360,height:720});
  assert(await help.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await help.close();
  await p.bringToFront();
  const update=p.locator("#actions .primary"),manual=p.locator(".gcActions button");
  assert.equal(await p.locator(".gcActions button:visible").count(),0);
  assert.equal(await p.getByText("Update manifest.json",{exact:true}).count(),0);
  await p.fill("#gcClient","invalid");
  assert(await manual.isHidden());
  await update.click();
  assert(await manual.isHidden());
  await p.fill("#gcClient","123456-test.apps.googleusercontent.com");
  await p.evaluate(()=>{window.showOpenFilePicker=async()=>{throw new DOMException("Cancel","AbortError")}});
  await update.click();
  assert(await manual.isHidden());
  await p.evaluate(()=>{window.showOpenFilePicker=async()=>{throw new DOMException("Denied","NotAllowedError")}});
  await p.click("#actions .primary");
  assert(await manual.isVisible());
  assert.match(await p.innerText(".gcSetup [role=status]"),/NotAllowedError/);
  assert.equal(await p.inputValue("#gcClient"),"123456-test.apps.googleusercontent.com");
  await p.evaluate(()=>{
    let value="";
    window.showOpenFilePicker=async()=>[{
      name:"manifest.json",getFile:async()=>new Blob([value||await (await fetch(chrome.runtime.getURL("manifest.json"))).text()]),
      createWritable:async()=>({write:async s=>{value=s},close:async()=>{window.testManifest=JSON.parse(value)}})
    }];
  });
  await p.click("#actions .primary");
  await p.waitForFunction(()=>window.testManifest);
  await p.waitForSelector("dialog",{state:"hidden"});
  await p.waitForSelector(".gcList");
  assert.match(await p.innerText(".gcList"),/chrome:\/\/extensions/);
  assert(await p.evaluate(()=>window.testManifest.permissions.includes("identity")&&window.testManifest.oauth2.scopes.length===2&&!JSON.stringify(state).includes("apps.googleusercontent.com")));
  await p.reload();await p.waitForSelector("#query");
  await mock();
  await p.evaluate(async()=>{
    await window.polkaLocale.load("ru");
    commit({version:2,language:"ru",active:0,profiles:["Office","Home"].map(name=>({name,groups:[]}))});
  });
  const click=id=>p.click(id);
  await click("#expand");await click("#newAgenda");
  await p.selectOption("#groupTheme","covers/ca-niagara.webp");
  await p.selectOption("#gcRows","2");await p.selectOption("#gcDays","7");
  await p.evaluate(()=>{chrome.identity.getAuthToken=async()=>{throw Error("invalid_scope test-private-value")}});
  await click(".gcConnect");
  await p.waitForFunction(()=>document.querySelector("#gcChoices").textContent.includes("invalid_scope"));
  assert(!(await p.innerText("#gcChoices")).includes("test-private-value"));
  await p.evaluate(()=>{chrome.identity.getAuthToken=async({scopes})=>{
    if(scopes.join(" ")!=="https://www.googleapis.com/auth/calendar.calendarlist.readonly https://www.googleapis.com/auth/calendar.events.readonly")throw Error("invalid_scope");
    return {token:"test"};
  }});
  await p.evaluate(()=>{chrome.identity.removeCachedAuthToken=async()=>{window.cacheReset=true}});
  for(const reason of ["SERVICE_DISABLED","ACCESS_TOKEN_SCOPE_INSUFFICIENT","domainPolicy","rateLimitExceeded","private-unknown-code"]){
    rejection=reason;
    await click(".gcConnect");
    await p.waitForFunction(()=>!document.querySelector(".gcConnect").disabled);
    const msg=await p.innerText("#gcChoices");
    assert(msg.includes("calendarList.list · HTTP 403"));
    assert(msg.includes(reason.startsWith("private")?"forbidden":reason));
    assert(!msg.includes("private"));
    if(reason==="SERVICE_DISABLED")assert((await p.getAttribute("#gcChoices a","href")).includes("calendar-json.googleapis.com"));
  }
  assert(await p.evaluate(()=>window.cacheReset));
  rejection="";
  await click(".gcConnect");await p.waitForSelector("#gcChoices input");
  const pager=p.locator(".gcPager");
  const position=()=>pager.evaluate(n=>[...n.children].map(b=>{const r=b.getBoundingClientRect();return [r.x,r.y+r.height/2]}));
  const first=await position();
  assert(first.every(([x,y],i)=>Math.abs(y-first[0][1])<1 && (!i||x>first[i-1][0])));
  assert(await pager.locator(".gcPrev").isDisabled());
  await click(".gcPager .gcNext");
  assert.deepEqual(await position(),first);
  assert(await pager.locator(".gcNext").isDisabled());
  await p.locator("#gcChoices input").last().check();
  await click(".gcPager .gcPrev");
  assert(await p.locator("#gcChoices input").first().isChecked());
  await click(".gcPager .gcNext");
  assert(await p.locator("#gcChoices input").last().isChecked());
  assert(await p.locator("#fields").evaluate(n=>n.scrollHeight<=n.clientHeight+1));
  await click("#actions .primary");await p.waitForSelector(".gcRow");
  assert.equal(await p.innerText("article:has(.gcBody) .top small"),"5");
  assert.equal(await p.locator(".gcRow").count(),2);
  assert.equal(await p.locator(".gcInfo a").first().getAttribute("href"),"https://meet.google.com/abc-defg-hij");
  const dayLink=p.locator(".gcRow small a").first();
  const dayURL=d=>"https://calendar.google.com/calendar/r/day/"+localDay(d).join("/");
  assert.equal(await dayLink.getAttribute("href"),dayURL(new Date(instant+600000)));
  assert.equal(await dayLink.getAttribute("target"),"_blank");
  assert.equal(await p.locator(".gcRow>a").first().getAttribute("href"),"https://calendar.google.com/event?eid=1");
  assert.equal(await p.locator(".gcBody").evaluate(n=>n.offsetHeight),190);
  await p.locator(".gcFoot button").nth(1).click();assert.match(await p.innerText(".gcList"),/Planning 2/);
  assert.equal(await p.evaluate(()=>JSON.stringify(state).includes("private@example.org")),false);
  assert(await p.locator(".gcBody").evaluate(n=>[n,...n.querySelectorAll(".gcList,.gcRow,.gcFoot")].every(e=>e.scrollHeight<=e.clientHeight+1)));
  await p.locator("article:has(.gcBody)").screenshot({path:"build/agenda.png"});
  await p.locator(".gcFoot .gcNext").click();
  assert.equal(await dayLink.getAttribute("href"),dayURL(allDay));
  await p.reload();await p.waitForSelector(".gcBody");await mock();await p.evaluate(()=>commit());await p.waitForSelector(".gcRow");
  await p.locator("article:has(.gcBody) .top").hover();await click(".editGroup");
  assert.equal(await p.inputValue("#groupTheme"),"covers/ca-niagara.webp");
  assert.equal(await p.locator("article:has(.gcBody) .sceneHeader").count(),1);
  await p.selectOption("#groupTheme","");
  await p.locator("#gcActions button").last().click();await click("#actions .primary");await p.waitForSelector(".gcList button");
  assert.equal(await p.locator(".gcRow").count(),0);
  assert.equal(await p.locator("article:has(.gcBody) .sceneHeader").count(),0);
  assert.deepEqual(errors,[]);
  console.log("Calendar PASS");
 }finally{await c.close();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
