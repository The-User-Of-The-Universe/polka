const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const dir=require("node:path").resolve(process.argv[2]);
(async()=>{
 const c=await chromium.launchPersistentContext("",{locale:"ru-RU",channel:"chromium",headless:true,args:["--disable-extensions-except="+dir,"--load-extension="+dir]});
 try{
  const p=await c.newPage();
  p.setDefaultTimeout(5000);
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  await p.route(/^https?:/,r=>r.abort());
  await p.goto("chrome://newtab/");
  await p.waitForSelector("#query");
  await p.evaluate(()=>{
    commit({version:2,active:0,profiles:["One","Two","Three"].map((name,i)=>({name,groups:[],cover:i===2?"covers/ski.webp":undefined}))});
  });
  await p.click("#changeCover");
  await p.check("#randomShared");
  await p.click("#randomSharedTheme");
  await p.click('#themeChoices input[value="CA"]');
  const setIntervalSeconds=async seconds=>p.locator("#coverInterval").evaluate((el,n)=>{
    el.value=n;el.dispatchEvent(new Event("input"));el.dispatchEvent(new Event("change"));
  },seconds);
  await setIntervalSeconds(10);
  await p.locator("dialog").screenshot({path:"build/timer.png"});
  await p.reload();await p.waitForSelector("#query");
  assert.equal(await p.evaluate(()=>state.coverInterval),10);
  const before=await p.evaluate(()=>activeCover());
  await p.waitForFunction(old=>displayedPicture && displayedPicture!==old && displayedPicture===activeCover(),before,{timeout:14500});
  assert(await p.evaluate(()=>activeCover().startsWith("covers/ca-")));
  await p.evaluate(()=>switchProfile(2));
  assert(await p.evaluate(()=>!rotation && activeCover()==="covers/ski.webp"));
  await p.evaluate(()=>switchProfile(0));
  await p.click("#changeCover");await setIntervalSeconds(0);
  assert(await p.evaluate(()=>!rotation && !state.coverInterval));
  assert.deepEqual(errors,[]);
  console.log("Cover timer passed");
 }finally{await c.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
