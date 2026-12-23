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
  p.on("pageerror",e=>errors.push(e.message));
  if(!process.env.TV_LIVE)await p.route(/^https?:/,r=>r.abort());
  await p.goto("chrome://newtab/");await p.waitForSelector("#query");
  await p.evaluate(async()=>{
    await window.polkaLocale.load("ru");
    commit({version:2,language:"ru",active:0,profiles:["Office","Home"].map(name=>({name,groups:[]}))});
  });
  const add=async(id,list)=>{
    await p.click("#expand");await p.click("#finance");await p.click(id);
    await p.fill("#tvSymbols",list);await p.click("#actions .primary");
  };
  await p.click("#expand");await p.click("#finance");await p.click("#newHeat");
  await p.fill("#tvSymbols","NASDAQ:AAPL");
  await p.click("#world25");
  assert.equal(await p.textContent("#tvCount"),"25 / 25");
  await p.click("#world25");
  assert.equal(await p.inputValue("#tvSymbols"),"NASDAQ:AAPL");
  await p.click("#world25");await p.click("#actions .primary");
  await p.waitForSelector(".heatCell",{timeout:20000});
  assert.equal(await p.locator(".heatCell").count(),25);
  if(process.env.TV_LIVE){
    console.log(await p.locator(".heatCell").evaluateAll(c=>c.filter(e=>e.innerText.endsWith("-") || [...e.children].some(k=>k.scrollWidth>k.clientWidth+1)).map(e=>e.innerText)));
    await p.locator("article:has(.heatMap)").screenshot({path:"build/world25.png"});
  }
  await p.reload();await p.waitForSelector("#query");
  assert.equal(await p.evaluate(()=>current().groups[0].plugin.symbols.length),25);
  await p.setViewportSize({width:1471,height:1100});
  await p.evaluate(()=>{state.columns=4;state.theme="dark";state.night=true;commit()});
  await add("#newCharts","NASDAQ:MSFT,NASDAQ:TSLA,NASDAQ:NVDA,NASDAQ:GOOGL,NASDAQ:AMZN,NASDAQ:META");
  await add("#newCharts","BINANCE:BTCUSDT,BINANCE:ETHUSDT,OANDA:XAUUSD");
  await add("#newCharts","FX_IDC:USDRUB,FX_IDC:EURRUB,FX_IDC:CHFRUB,FX:USDCHF,FX:EURCHF,FX:EURUSD");
  await p.evaluate(()=>{
    const groups=current().groups;
    groups.push(groups.shift());
    groups.forEach((g,i)=>g.name=["Shares","Crypto","FX","Market"][i]);
    commit();
  });
  await p.waitForSelector(".heatCell",{timeout:20000});
  await p.waitForSelector(".tvRow");
  const bottoms=await p.locator("#groups article").evaluateAll(cards=>cards.map(c=>c.getBoundingClientRect().bottom));
  console.log("Card bottoms",bottoms);
  assert.equal(bottoms[0],bottoms[3]);
  assert.equal(bottoms[2],bottoms[3]);
  if(process.env.TV_LIVE){
    await p.waitForTimeout(2500);
    await p.locator("#groups").screenshot({path:"build/finance-aligned.png"});
  }
  await p.evaluate(()=>{current().groups=[];commit()});
  await add("#newTicker","NASDAQ:AAPL, NASDAQ:MSFT, SIX:NESN");
  await add("#newCharts","NYSE:IBM, FX:USDCHF, FX:RUBUSD");
  assert(await p.locator('.tvRow iframe[title="FX_IDC:RUBUSD"]').count());
  await add("#newHeat","NASDAQ:GOOGL, NASDAQ:NVDA, NASDAQ:TSLA, NASDAQ:AMZN, NASDAQ:META, SIX:NESN, FX_IDC:USDRUB, COINBASE:BTCUSD");
  await p.waitForSelector(".heatCell");
  console.log(await p.locator(".heatCell").allTextContents());
  if(process.env.TV_LIVE){
    await p.waitForTimeout(1500);
    await p.screenshot({path:"build/finance-map.png"});
    assert(await p.locator(".heatCell span").evaluateAll(els=>els.some(el=>el.innerText.includes("%"))));
  }
  await p.click("#tvArrange");
  const tape=p.locator("#marketTape");
  const group=p.locator("article:has(.tvRow)");
  const heat=p.locator("article:has(.heatMap)");
  await tape.locator(".tvGrip").first().dragTo(group,{targetPosition:{x:15,y:30}});
  const data=()=>p.evaluate(()=>[current().tape.symbols,...current().groups.map(g=>g.plugin.symbols)]);
  assert.equal((await data())[1][0],"NASDAQ:AAPL");
  await group.locator(".tvGrip").first().dragTo(tape);
  assert.equal((await data())[0][2],"NASDAQ:AAPL");
  await tape.locator(".tvGrip").first().dragTo(heat);
  await p.locator(".tvCards button").first().click();
  await p.waitForSelector(".heatCell");
  assert.equal((await data())[2].length,9);
  await heat.locator(".heatCell").first().dragTo(group,{targetPosition:{x:10,y:20}});
  assert.equal((await data())[1].length,4);
  const saved=await data();
  await p.reload();await p.waitForSelector("#query");
  assert.deepEqual(await data(),saved);
  assert.deepEqual(errors,[]);
  console.log("Map + tape + chart transfers PASS");
 }finally{await c.close();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});