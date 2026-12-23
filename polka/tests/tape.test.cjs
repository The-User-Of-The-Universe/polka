const {chromium}=require("playwright"),path=require("node:path"),assert=require("node:assert/strict");
(async()=>{
 const dir=path.resolve(process.argv[2]);
 const c=await chromium.launchPersistentContext("",{channel:"chromium",headless:true,viewport:{width:1280,height:720},args:["--disable-extensions-except="+dir,"--load-extension="+dir]});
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
  const frame="#marketTape iframe",edit="#marketTape > button";
  const open=async(group=false)=>{await p.click("#expand");await p.click("#finance");await p.click(group?"#newCharts":"#newTicker")};
  const save=()=>p.click("#actions .primary");
  const symbols=async()=>JSON.parse(decodeURIComponent(new URL(await p.getAttribute(frame,"src")).hash.slice(1))).symbols.map(o=>o.proName);
  assert.equal(await p.locator(frame).count(),0);
  await open();
  for(const t of ["NASDAQ:AAPL","NASDAQ:NVDA","NASDAQ:MSFT","FX:USDCHF","BINANCE:BTCUSDT"])await p.click('#tvChoices [value="'+t+'"]');
  if(process.env.TV_LIVE)await p.locator("dialog").screenshot({path:"build/tv-settings.png"});
  assert(await p.evaluate(()=>dialog.scrollHeight<=dialog.clientHeight+1));
  await save();
  assert.equal((await symbols()).length,5);
  if(process.env.TV_LIVE){
    await p.frameLocator(frame).getByText("AAPL",{exact:true}).first().waitFor({timeout:15000});
    await p.waitForTimeout(3000);
    await p.screenshot({path:"build/tv-profile.png"});
  }
  await open(true);
  await p.fill("#name","Рынки");
  await p.fill("#tvSymbols","NASDAQ:AAPL, NASDAQ:NVDA, FX:USDCHF, BINANCE:BTCUSDT");
  await save();
  await p.waitForSelector(".tvCards iframe");
  assert.equal(await p.locator(".tvCards iframe").count(),4);
  await p.reload();await p.waitForSelector(".tvCards iframe");
  assert.equal(await p.locator(".tvCards iframe").count(),4);
  if(process.env.TV_LIVE){
    await p.setViewportSize({width:1440,height:980});
    await p.waitForTimeout(4000);
    await p.screenshot({path:"build/tv-groups.png"});
    await p.evaluate(()=>{state.theme="dark";state.night=true;render()});
    await p.waitForTimeout(3200);
    await p.click("#expand");await p.click("#finance");await p.screenshot({path:"build/tv-dark.png"});await p.keyboard.press("Escape");await p.keyboard.press("Escape");
  }
  await p.locator("article:has(.tvCards) .top").hover();await p.locator("article:has(.tvCards) .editGroup").click();
  await p.fill("#tvSymbols","NASDAQ:MSFT, FX:USDCHF");await save();
  await p.waitForSelector(".tvCards iframe");
  assert.equal(await p.locator(".tvCards iframe").count(),2);
  await open(true);
  await p.fill("#name","Second");await p.fill("#tvSymbols","NASDAQ:TSLA");await save();
  const lists=()=>p.evaluate(()=>current().groups.map(g=>g.plugin.symbols));
  const cards=p.locator(".tvCards");
  await p.locator('.tvGrip[title$="MSFT"]').dragTo(cards.nth(1),{targetPosition:{x:8,y:10}});
  assert.deepEqual(await lists(),[["FX:USDCHF"],["NASDAQ:MSFT","NASDAQ:TSLA"]]);
  await p.locator('.tvGrip[title$="TSLA"]').dragTo(cards.nth(1),{targetPosition:{x:8,y:10}});
  assert.deepEqual(await lists(),[["FX:USDCHF"],["NASDAQ:TSLA","NASDAQ:MSFT"]]);
  await p.locator('.tvGrip[title$="USDCHF"]').dragTo(cards.nth(1),{targetPosition:{x:8,y:10}});
  await p.reload();await p.waitForSelector(".tvGrip");
  assert.deepEqual(await lists(),[[],["FX:USDCHF","NASDAQ:TSLA","NASDAQ:MSFT"]]);
  await p.locator('.tvGrip[title$="USDCHF"]').dragTo(cards.first());
  assert.deepEqual(await lists(),[["FX:USDCHF"],["NASDAQ:TSLA","NASDAQ:MSFT"]]);
  const old=await p.locator(frame).elementHandle();
  await p.evaluate(()=>render());
  assert(await old.evaluate(f=>f.isConnected));
  await p.evaluate(()=>switchProfile(1));
  assert.equal(await p.locator(frame).count(),0);
  await open();await p.fill("#tvSymbols","SIX:NESN, fx:eurusd, SIX:NESN");
  await save();assert.deepEqual(await symbols(),["SIX:NESN","FX:EURUSD"]);
  await p.reload();await p.waitForSelector(frame);
  assert.deepEqual(await symbols(),["SIX:NESN","FX:EURUSD"]);
  await p.click(edit);await p.uncheck("#tvOn");await save();
  assert.equal(await p.locator(frame).count(),0);
  await p.evaluate(()=>switchProfile(0));assert.equal((await symbols()).length,5);
  await p.click(edit);await p.fill("#tvSymbols","1 2 3 4 5 6 7 8 9 10 11");await save();
  assert(await p.textContent("#error"));
  await p.fill("#tvSymbols","1 2 3 4 5 6 7 8 9 10");await save();
  assert.equal((await symbols()).length,10);
  for(const width of [375,1024,1440]){
    await p.setViewportSize({width,height:768});
    await p.click("#expand");await p.click("#finance");
    assert.equal(await p.isVisible("#financeBack"),width===375);
    if(width===375)await p.click("#financeBack");else await p.keyboard.press("Escape");
    assert(await p.isVisible("#finance"));await p.keyboard.press("Escape");
    assert(await p.evaluate(()=>{
      const bar=document.querySelector("#marketTape"),box=bar.getBoundingClientRect();
      return box.top>=document.querySelector("nav").getBoundingClientRect().bottom &&
        bar.scrollWidth<=bar.clientWidth+1 && box.bottom<=document.querySelector("#groups").getBoundingClientRect().top;
    }));
  }
  assert.deepEqual(errors,[]);
  console.log("TradingView per-profile selection, reload, limit, disable and layout PASS");
 }finally{await c.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
