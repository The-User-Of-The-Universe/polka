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
 await fill('#coverIntensity','80');

 await click('#close');
 const orton=await scene();
 assert(!original.equals(orton));
 await click('#changeCover');await effect('dream');
 await click('#close');
 const dream=await scene();
 assert(!orton.equals(dream));
 await p.reload(); await click('#changeCover');
 assert.equal(await p.inputValue('#coverEffect'),'dream');
 assert.equal(await p.inputValue('#coverIntensity'),'80');
 await fill('#coverIntensity','0');
 assert(!await p.evaluate(()=>document.querySelector('#scene').style.filter.includes('url')));
 await fill('#coverIntensity','100');
 await effect('blur');
 assert.match(await p.evaluate(()=>document.querySelector('#scene').style.filter),/blur\(5px\)/);
 await effect('none');
 assert(await p.isDisabled('#coverIntensity'));
 await p.setViewportSize({width:390,height:780});
 await effect('dream');
 assert(await p.locator('#fields').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 assert.equal(await p.locator('#coverOrton').count(),1);
 assert.equal(await p.locator('#sampleOrton').count(),1);
 await p.evaluate(()=>{const old={...state,coverBlur:2.7};delete old.coverEffect;delete old.coverIntensity;localStorage.setItem(key,JSON.stringify(old))});
 await p.reload();await click('#changeCover');
 assert.equal(await p.inputValue('#coverEffect'),'blur');
 assert.equal(await p.inputValue('#coverIntensity'),'54');
 assert.deepEqual(errors,[]);
 console.log("Cover effects PASS",original.length,orton.length,dream.length);
 }finally{await ctx.close()}
})()