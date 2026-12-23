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
  await start();await p.selectOption("#pfBase","USD");await save();
  const trade=async(side,qty,price,day)=>{
    await click(".pfAdd");
    await p.fill("#pfSymbol","NASDAQ:AAPL");await p.selectOption("#pfSide",side);
    await p.fill("#pfQty",String(qty));await p.fill("#pfCost",String(price));
    await p.fill("#pfDate",day+"T12:00");
    await save();
  };
  const amount=async(selector)=>Number((await p.innerText(selector)).replace(/[^\d,.-]/g,"").replace(",","."));
  const check=async(total,cash)=>{
    await p.waitForSelector(".pfCash");
    assert.equal(await amount(".pfSummary strong"),total);
    assert.equal(await amount(".pfCash"),cash);
  };
  const row=()=>p.evaluate(()=>current().groups[0].plugin.positions[0]);
  await trade("buy",10,80,"2025-01-06");
  await click(".pfSummary button");await p.waitForSelector(".pfSummary strong");
  await trade("buy",5,110,"2025-02-05");await p.waitForSelector(".pfSummary strong");
  assert.equal((await row()).cost,90);
  await trade("sell",4,120,"2025-03-04");await p.waitForSelector(".pfSummary strong");
  await check(1580,480);
  assert.equal((await row()).qty,11);assert.equal((await row()).cost,90);
  await click(".pfJournal");assert.match(await p.innerText("#pfLog"),/P\/L 120/);
  await p.locator("dialog").screenshot({path:"build/trade-log.png"});
  await p.keyboard.press("Escape");
  await trade("sell",11,113,"2025-01-07");
  assert(await p.textContent("#error"));await p.keyboard.press("Escape");
  await trade("sell",11,130,"2025-04-04");await p.waitForSelector(".pfSummary strong");
  await check(1910,1910);
  assert.equal((await row()).qty,0);assert.equal(await p.locator(".pfLine").count(),0);
  await trade("buy",3.1,95,"2025-05-12");await p.waitForSelector(".pfSummary strong");
  await check(1925.50,1615.50);
  assert.equal((await row()).cost,95);
  await p.reload();await p.waitForSelector(".pfLine");
  assert.equal((await row()).trades.length,5);
  await click(".pfLine");await p.locator(".pfRecord").first().click();await p.fill("#pfQty","2.2");await save();
  await p.waitForSelector(".pfLine");assert.equal((await row()).qty,2.2);
  await check(1921,1701);
  await click(".pfJournal");await click(".pfSetCash");
  await p.fill("#pfAmount","500");await p.fill("#pfDate","2025-06-01T12:00");await save();
  await check(720,500);
  await trade("buy",1,100,"2025-05-25");await check(820,500);
  await click(".pfAdd");await p.fill("#pfSymbol","NASDAQ:MSFT");
  await p.fill("#pfQty","2");await p.fill("#pfCost","80");await p.fill("#pfDate","2025-06-02T12:00");
  await save();await check(860,340);
  await p.reload();await check(860,340);
  await click(".pfJournal");await p.locator(".pfRecord").nth(1).click();
  await p.fill("#pfAmount","60");await save();await check(520,0);
  await p.evaluate(()=>{const g=current().groups[0];g.plugin.positions=[{symbol:"NASDAQ:IBM",qty:10,cost:70}];commit()});
  await p.waitForSelector(".pfLine");await click(".pfLine");
  await p.locator(".pfRecord").first().click();
  assert.equal(await p.inputValue("#pfDate"),"");
  await p.fill("#pfDate","2024-02-15T12:00");await save();await p.waitForSelector(".pfLine");
  assert((await row()).trades[0].at>0);
  await start();await p.fill("#pfInitial","123.45");await save();
  await p.waitForFunction(()=>[...document.querySelectorAll(".pfSummary strong")].some(e=>e.innerText.includes("123,45")));
  await p.locator(".pfJournal").last().click();await click(".pfSetCash");
  await p.selectOption("#pfCurrency","USD");await p.fill("#pfAmount","100");await save();
  await p.locator(".pfSummary button").last().click();
  await p.waitForFunction(()=>[...document.querySelectorAll(".pfSummary strong")].some(e=>e.innerText.includes("203,45")));
  assert.deepEqual(errors,[]);
  console.log("Trade journal, cost, oversell, closure, reopening and migration PASS");
 }finally{await c.close();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});