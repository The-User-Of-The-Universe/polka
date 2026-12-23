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
  await p.setViewportSize({width:1874,height:1100});
  await p.evaluate(()=>{state.columns=5;state.theme="dark";state.night=true;commit()});
  await add("#newCharts","NASDAQ:MSFT,NASDAQ:TSLA,NASDAQ:NVDA,NASDAQ:GOOGL,NASDAQ:AMZN,NASDAQ:META");
  await start();await p.fill("#pfInitial","120.50");await p.fill("#pfRows","4");await save();await p.waitForSelector(".pfAdd");
  await p.evaluate(()=>{
    const g=current().groups[1];
    g.plugin.positions=["NASDAQ:AAPL","NASDAQ:MSFT","NYSE:IBM","NASDAQ:AMZN","NASDAQ:NVDA","SIX:NESN","NASDAQ:GOOGL"].map(symbol=>({symbol,qty:10,cost:130}));
    localStorage.setItem(key+".pf."+g.syncId,"yes");
    commit();
  });
  await p.waitForSelector(".pfSummary strong");
  const signatures=new Set();
  for(const period of ["1W","1M","3M","1Y","All","1D"]){
    await p.getByRole("button",{name:period,exact:true}).click();
    await p.waitForSelector('.pfBody[data-period="'+period+'"] .pfSummary strong',{timeout:18000});
    assert.equal(await p.locator(".pfBody .pfSpark").count(),8);
    if(process.env.TV_LIVE){
      const lines=await p.locator(".pfBody polyline").evaluateAll(lines=>lines.map(l=>l.getAttribute("points")));
      assert(lines.every(line=>!line.includes("NaN")));
      assert(!signatures.has(lines[0]));
      signatures.add(lines[0]);
    }
    const bounds=await p.locator("#groups article").evaluateAll(cs=>cs.map(c=>c.getBoundingClientRect().bottom));
    console.log(period,bounds,await p.locator(".pfSummary div").first().innerText());
    assert(Math.abs(bounds[0]-bounds[1])<1);
    if(period==="1Y")await p.locator("article:has(.pfBody)").screenshot({path:"build/periods.png"});
  }
  await p.getByRole("button",{name:"1M",exact:true}).click();
  await p.getByRole("button",{name:"1Y",exact:true}).click();
  await p.waitForSelector('.pfBody[data-period="1Y"] .pfSummary strong');
  assert.deepEqual(errors,[]);
  console.log("Portfolio periods PASS");
 }finally{await c.close();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
