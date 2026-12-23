const {chromium}=require("playwright"),path=require("node:path"),assert=require("node:assert/strict");
(async()=>{
 const fs=require("node:fs"),dir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"polka-heat-"));
 fs.cpSync(path.resolve(process.argv[2]),dir,{recursive:true});
 const manifest=path.join(dir,"manifest.json"),m=JSON.parse(fs.readFileSync(manifest));
 m.host_permissions=[...(m.host_permissions||[]),"https://query1.finance.yahoo.com/*"];
 fs.writeFileSync(manifest,JSON.stringify(m));
 const c=await chromium.launchPersistentContext("",{channel:"chromium",headless:true,viewport:{width:1380,height:1020},args:["--disable-extensions-except="+dir,"--load-extension="+dir]});
 try{
  const p=await c.newPage(),errors=[];
  p.setDefaultTimeout(6500);
  p.on("pageerror",e=>{console.error(e);errors.push(e.message)});
  const counts=new Map();
  p.on("request",request=>{
    const u=new URL(request.url());
    if(u.hostname==="query1.finance.yahoo.com"){
      const id=decodeURIComponent(u.pathname.split("/").pop());
      counts.set(id,(counts.get(id)||0)+1);
    }
  });
  if(!process.env.TV_LIVE)await p.route(/^https?:/,r=>{
    if(!r.request().url().includes("query1.finance.yahoo.com"))return r.abort();
    const symbol=decodeURIComponent(r.request().url().split("/chart/")[1].split("?")[0]);
    const [price,prev,currency]=symbol==="USDCHF=X"?[0.8,0.75,"CHF"]:symbol==="NESN.SW"?[50,49,"CHF"]:[100,90,"USD"];
    return r.fulfill({json:{chart:{result:[{meta:{regularMarketPrice:price,chartPreviousClose:prev,currency,regularMarketTime:1710000000},timestamp:[1,2,3],indicators:{quote:[{close:[prev,price,price]}]}}]}}});
  });
  await p.goto("chrome://newtab/");await p.waitForSelector("#query");
  await p.evaluate(async()=>{
    await window.polkaLocale.load("ru");
    commit({version:2,language:"ru",active:0,profiles:["Office","Home"].map(name=>({name,groups:[]}))});
  });
  const add=async(id,list)=>{
    await p.click("#expand");await p.click("#finance");await p.click(id);
    await p.fill("#tvSymbols",list);await p.click("#actions .primary");
  };
  const click=id=>p.click(id),save=()=>click("#actions .primary");
  const start=async()=>{await click("#expand");await click("#finance");await click("#newPortfolio")};
  await start();await p.fill("#name","Swiss");await p.check("#vaultEnabled");
  await p.fill("#pfRows","2");
  await p.fill("#vaultPass","testing password");await p.fill("#vaultRepeat","testing password");
  await p.locator("dialog").screenshot({path:"build/pf-pass.png"});
  await save();await p.waitForSelector(".vaultOpen");
  const unlock=async(pass)=>{await click(".vaultOpen");await p.fill("#vaultPass",pass);await save()};
  await unlock("wrong");await p.waitForFunction(()=>document.querySelector("#error").textContent.length>0);
  await p.fill("#vaultPass","testing password");await save();
  await click(".pfAdd");await p.fill("#pfSymbol","SIX:NESN");await p.fill("#pfQty","12.375");await p.fill("#pfCost","42.19");await save();
  await p.waitForSelector(".pfSummary button");
  assert(await p.evaluate(()=>!davTree.backup(state).includes("NESN")&&!davTree.backup(state).includes("12.375")&&!raw.includes("42.19")));
  await click(".pfSummary button");await p.waitForSelector(".pfSummary strong");
  await add("#newTicker","NASDAQ:AAPL, NASDAQ:MSFT");
  await p.click("#expand");await p.click("#finance");await p.click("#newCharts");
  await p.check("#tvYahoo");await p.fill("#tvSymbols","NYSE:IBM, NASDAQ:NVDA, SIX:NESN");await save();
  await p.waitForSelector(".sharedChart");
  await add("#newHeat","NASDAQ:NVDA");
  await click("#tvArrange");
  for(const sel of ["#marketTape .tvGrip",".tvRow .tvGrip",".heatCell"]){
    console.log(sel);await p.locator(sel).first().dragTo(p.locator(".pfBody"));
    await p.fill("#pfQty","2");await p.fill("#pfCost","80");await save();
    await p.waitForSelector(".pfSummary strong");
  }
  await p.waitForFunction(()=>document.querySelectorAll(".pfLine").length===4);
  assert.equal(await p.locator(".pfBody .pfGrid").count(),5);
  const height=await p.locator(".pfList").evaluate(el=>[el.clientHeight,el.scrollHeight]);
  assert(Math.abs(height[0]*2-height[1])<=1);
  await p.locator(".pfList").evaluate(el=>el.scrollTop=el.scrollHeight);
  assert(await p.locator(".pfList").evaluate(el=>el.scrollTop>0));
  await p.locator(".pfList").evaluate(el=>el.scrollTop=0);
  console.log(await p.locator(".pfSummary").innerText());
  if(!process.env.TV_LIVE)assert.match(await p.textContent(".pfSummary strong"),/1.098,75/);
  await p.locator("article:has(.pfBody)").screenshot({path:"build/portfolio.png"});
  assert.equal(counts.get("IBM"),1);
  assert.equal(counts.get("NVDA"),1);
  assert.equal(counts.get("NESN.SW"),1);
  assert.equal(counts.get("USDCHF=X"),1);
  console.log("Shared requests",Object.fromEntries(counts));
  if(!process.env.TV_LIVE){
    const tabs=await Promise.all([c.newPage(),c.newPage()]);
    let requests=0;
    for(const page of tabs)await page.route(/^https?:/,async r=>{
      if(!r.request().url().includes("query1.finance.yahoo.com"))return r.abort();
      requests++;
      await new Promise(resolve=>setTimeout(resolve,120));
      await r.fulfill({json:{chart:{result:[{meta:{regularMarketPrice:101,chartPreviousClose:100,currency:"USD"}}]}}});
    });
    await Promise.all(tabs.map(async page=>{await page.goto("chrome://newtab/");await page.waitForSelector("#query")}));
    const read=(page,symbol)=>page.evaluate(async s=>(await marketMap.quote(s)).price,symbol);
    assert.deepEqual(await Promise.all(tabs.map(page=>read(page,"NASDAQ:NVDA"))),[100,100]);
    assert.equal(requests,0);
    assert.deepEqual(await Promise.all(tabs.map(page=>read(page,"NASDAQ:INTC"))),[101,101]);
    assert.equal(requests,1);
    await Promise.all(tabs.map(page=>page.evaluate(()=>{const now=Date.now();Date.now=()=>now+61000})));
    await Promise.all(tabs.map(page=>read(page,"NASDAQ:INTC")));
    assert.equal(requests,2);
    await Promise.all(tabs.map(page=>page.close()));
    await p.bringToFront();
    console.log("Cross-tab hit, parallel miss and expiry PASS");
  }
  await click(".vaultLock");await p.waitForSelector(".vaultOpen");
  assert.equal(await p.locator(".pfLine").count(),0);
  await p.reload();await p.waitForSelector(".vaultOpen");await unlock("testing password");
  await p.waitForSelector(".pfSummary strong");assert.equal(await p.locator(".pfLine").count(),4);
  assert.equal(await p.locator(".pfList.scrollLinks").count(),1);
  await p.evaluate(()=>switchProfile(1));await p.evaluate(()=>switchProfile(0));await p.waitForSelector(".vaultOpen");
  await unlock("testing password");await p.waitForSelector(".pfBody");
  await p.hover("article:has(.pfBody) .top");await click("article:has(.pfBody) .editGroup");
  await p.uncheck("#vaultEnabled");await save();
  await p.waitForFunction(()=>current().groups[0].plugin?.view==="portfolio");
  assert(await p.evaluate(()=>current().groups[0].plugin.positions.length===4));
  await p.hover("article:has(.pfBody) .top");await click("article:has(.pfBody) .editGroup");
  await p.uncheck("#pfTrend");await p.uncheck("#pfCharts");await save();
  await p.waitForSelector(".pfSummary strong");
  assert.equal(await p.locator(".pfBody .pfSpark").count(),0);
  await click(".pfLine");await click(".pfRecord");await p.fill("#pfQty","3.5");await save();
  await p.waitForFunction(()=>current().groups[0].plugin.positions[0].qty===3.5);
  await click(".pfLine");await click(".pfRecord");await click("#actions .danger");await save();
  await p.waitForFunction(()=>current().groups[0].plugin.positions.length===3);
  assert.deepEqual(errors,[]);
  console.log("Portfolio tests PASS");
 }finally{await c.close();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});