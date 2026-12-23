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
    const [price,prev,currency]=symbol==="USDCHF=X"?[0.8,0.75,"CHF"]:symbol==="NESN.SW"?[50,49,"CHF"]:[100,r.request().url().endsWith("range=1d")?90:80,"USD"];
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
  await p.setViewportSize({width:1874,height:1100});
  const symbols="NASDAQ:MSFT,NASDAQ:NVDA,NASDAQ:GOOGL,NASDAQ:AMZN,NASDAQ:AAPL,NASDAQ:META";
  await add("#newCharts",symbols);
  for(const id of ["#newCharts","#newHeat"]){
    await click("#expand");await click("#finance");await click(id);
    await p.check("#tvHistory");await p.fill("#tvSymbols",id==="#newHeat"?symbols+",NYSE:IBM":symbols);
    await save();
  }
  const group=p.locator("article:has(.sharedChart)"),heat=p.locator("article:has(.heatCell)");
  await p.waitForSelector(".sharedChart");await p.waitForSelector(".heatCell");
  const bounds=await p.locator("article:has(.tvCards)").evaluateAll(nodes=>nodes.map(n=>n.offsetHeight));
  console.log(bounds);
  await group.screenshot({path:"build/history.png"});
  for(const period of ["1W","1M","3M","1Y","All","1D"]){
    await group.getByRole("button",{name:period,exact:true}).click();
    await p.waitForSelector('article:has(.sharedChart) .tvCards[data-period="'+period+'"]');
    assert.equal(await group.locator(".pfSpark").count(),6);
    assert.equal(await heat.locator(".tvCards").getAttribute("data-period"),"1D");
    assert.match(await group.locator(".sharedChart").first().innerText(),period==="1D"?/11.11%/:/25.00%/);
  }
  await heat.getByRole("button",{name:"1Y",exact:true}).click();
  await p.waitForSelector('article:has(.heatCell) .tvCards[data-period="1Y"]');
  assert.match(await heat.locator(".heatCell").first().innerText(),/25.00%/);
  assert(Math.abs(bounds[0]-bounds[1])<1);
  await p.reload();await p.waitForSelector(".sharedChart");assert.equal(await p.locator(".tvPeriods").count(),2);
  assert.deepEqual(errors,[]);
  console.log("Group periods PASS");
 }finally{await c.close();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
