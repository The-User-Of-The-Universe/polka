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
    const [price,prev,currency]=symbol==="USDT-USD"?[0.99,0.98,"USD"]:symbol==="USDCHF=X"?[0.8,0.75,"CHF"]:symbol==="NESN.SW"?[50,49,"CHF"]:[100,90,"USD"];
    const sparse=symbol==="CHFRUB=X"&&!/range=(1d|5d)$/.test(r.request().url());
    return r.fulfill({json:{chart:{result:[{meta:{regularMarketPrice:sparse?105:price,chartPreviousClose:prev,currency,regularMarketTime:1710000000},timestamp:sparse?[3]:[1,2,3],indicators:{quote:[{close:sparse?[105]:symbol==="USDCHF=X"?[null,prev,price]:[prev,prev,price]}]}}]}}});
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
  const list="FX_IDC:USDRUB,FX_IDC:EURRUB,FX_IDC:CHFRUB,FX:USDCHF,FX:EURCHF,FX:EURUSD";
  await click("#expand");await click("#finance");await click("#newCharts");
  await p.check("#tvHistory");await p.fill("#tvSymbols",list);
  await save();await p.waitForSelector(".sharedChart",{timeout:25000});
  for(const period of ["1D","1W","1M","3M","All","1Y"]){
    await p.getByRole("button",{name:period,exact:true}).click();
    await p.waitForSelector('.tvCards[data-period="'+period+'"]',{timeout:25000});
    const q=await p.evaluate(period=>marketMap.quote("FX_IDC:CHFRUB",period),period);
    console.log(period,q?.points.length,q?.derived?"cross":"direct");
    assert(q&&q.points.length>=2&&Number.isFinite(q.change));
    if(!process.env.TV_LIVE&&period!=="1D"&&period!=="1W"){
      assert.deepEqual(q.points,[[2,90/0.75],[3,100/0.8]]);
      assert.equal(q.previous,120);assert.equal(q.price,105);assert.equal(q.change,-12.5);
    }
    if(!process.env.TV_LIVE&&period==="1W")assert(!q.derived);
  }
  await p.locator("article:has(.sharedChart)").screenshot({path:"build/chfrub.png"});
  assert.deepEqual(errors,[]);
 }finally{await c.close();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
