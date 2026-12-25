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
   await window.polkaLocale.load('ru');
   state.language='ru'; current().randomCover=false; current().cover="covers/blausee.webp";commit();
 });
 await p.waitForSelector('#cover[src$="blausee.webp"]',{state:'attached'});
 await p.waitForTimeout(650);
 const effect=value=>p.selectOption('#coverEffect',value);
 const scene=()=>p.locator('#scene').screenshot({animations:'disabled'});
 const original=await scene();
 await click('#changeCover');
 await effect('orton');
 const range=p.locator('#coverIntensity');
 const visible=()=>p.locator('#close').isVisible();
 const checkControls=async()=>{
   for(const selector of ['#coverIntensity','#coverEffect','.blurControl output'])
     assert(await p.locator(selector).evaluate(el=>el.checkVisibility({opacityProperty:true,visibilityProperty:true})));
 };
 const drag=async()=>{
   await range.scrollIntoViewIfNeeded();
   const rect=await range.boundingBox(),y=rect.y+rect.height/2;
   await p.mouse.move(rect.x+rect.width*.5,y);await p.mouse.down();
   await p.mouse.move(rect.x+rect.width*.83,y,{steps:5});
   assert.equal(await visible(),false);await checkControls();
   assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector("dialog"),'::backdrop').backdropFilter),'none');
   assert(Math.abs((await range.boundingBox()).y-rect.y)<1);

   const val=Number(await range.inputValue());
   assert(val>75);
   await p.mouse.up();
   assert.equal(await visible(),true);
   assert.equal(await p.evaluate(()=>state.coverIntensity),val);
   await range.focus();await p.keyboard.down('ArrowLeft');
   assert.equal(await visible(),false);await checkControls();
   await p.keyboard.up('ArrowLeft');
   assert.equal(await visible(),true);
 };
 await drag();await click('#close');await click('#settings');await click('.prefPreview button');
 await effect('dream');await drag();
 assert.deepEqual(errors,[]);
 console.log('Cover preview PASS');
 }finally{await ctx.close()}
})()