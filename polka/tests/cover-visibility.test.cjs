const { chromium }=require("playwright");
const assert=require("node:assert/strict");
const dir=require("node:path").resolve(process.argv[2]);
(async()=>{
 const ctx=await chromium.launchPersistentContext("",{channel:"chromium",headless:true,args:["--disable-extensions-except="+dir,"--load-extension="+dir]});
 try {
 const p=await ctx.newPage(),errors=[];
 p.on("pageerror",e=>{errors.push(e.message);console.log(e.message)});
 p.setDefaultTimeout(3600);
 await ctx.route(/^https?:/,r=>r.abort());
 await p.goto("chrome://newtab/");
 await p.waitForSelector("#query");
 const click=x=>p.click(x),fill=(x,v)=>p.fill(x,v),save=()=>click("#actions .primary");
 await p.evaluate(async()=>{
   await window.polkaLocale.load("ru");
   commit({version:2,language:"ru",active:0,randomCover:true,randomTheme:"CH,CA",coverInterval:50,
      coverEffect:"dream",coverIntensity:68,profiles:[
      {name:"Office",groups:[]},{name:"Business",cover:"covers/blausee.webp",groups:[]},
      {name:"Travel",cover:null,groups:[]}]});
 });
 await p.waitForFunction(()=>rotation && displayedPicture);
 await click('#changeCover');await p.uncheck('#showCover');
 const off=async()=>{
   assert(!await p.isVisible('#scene'));
   assert(await p.isVisible('#query'));
   assert(await p.isVisible('#changeCover'));
   assert(await p.evaluate(()=>!rotation && !activeCover() && !document.querySelector('.oldScene')));
 };
 await off();
 await click('#close');await p.reload();await p.waitForSelector('#query');
 await off();
 for (const n of [1,2,0]) {await p.evaluate(i=>switchProfile(i),n);await off()}
 await click('#settings');await click('.prefPreview button');
 assert(!await p.isChecked('#showCover'));
 await p.check('#showCover');
 await p.waitForFunction(()=>rotation && displayedPicture);
 assert(await p.evaluate(()=>state.randomTheme==='CH,CA' && state.coverInterval===50 && state.coverEffect==='dream' && state.coverIntensity===68));
 await click('#close');
 await p.evaluate(()=>switchProfile(1));await p.waitForFunction(()=>displayedPicture==="covers/blausee.webp");
 await p.evaluate(()=>switchProfile(2));await p.waitForSelector('#scene canvas:visible');
 assert.deepEqual(errors,[]);
 console.log('Cover visibility PASS');
 }finally{await ctx.close()}
})()