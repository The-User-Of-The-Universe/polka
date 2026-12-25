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
   const db=await new Promise((resolve,reject)=>{
     const req=indexedDB.open("polka-cover-packs",1);
     req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
   });
   const full=new Blob([Uint8Array.from(atob(packCatalog.BA.sample),c=>c.charCodeAt(0))],{type:"image/webp"});
   await new Promise((resolve,reject)=>{
     const tx=db.transaction("packs","readwrite");
     tx.objectStore("packs").put({code:"BA",sha:packCatalog.BA.sha,images:Array(20).fill({full,small:full})});
     tx.oncomplete=resolve;tx.onabort=reject;
   });
   db.close();
 });
 await p.reload();
 await p.waitForSelector("#query");await p.waitForFunction(()=>coverPacks.canRemove("BA"));
 await click('#settings');await click('.prefPreview button');
 await click('[data-code="CH"]');assert(await p.isVisible('#removeCoverPack'));
 await click('[data-code="BA"]');
 const bin='#removeCoverPack';
 await p.press('[data-code="BA"]','End');
 assert(await p.isVisible(bin));
 assert.equal(await p.locator('.coverGallery button').count(),20);
 await p.locator(bin).scrollIntoViewIfNeeded();

 p.once("dialog",async d=>{assert.match(d.message(),/Barnaul/);await d.dismiss()});
 await click(bin);assert(await p.isVisible('[data-code="BA"]'));
 p.once("dialog",async d=>d.accept());
 await click(bin);
 await p.waitForSelector('[data-code="BA"]',{state:"detached"});
 assert.equal(await p.locator('.randomScope option[value="BA"]').count(),0);
 assert(await p.isVisible('.coverGallery button:first-child'));
 await click('#coverPacks');
 assert.equal(await p.locator('[data-pack="BA"] button').innerText(),"Install");
 await p.reload();await click('#changeCover');
 assert.equal(await p.locator('[data-code="BA"]').count(),0);
 await p.evaluate(()=>{current().cover="covers/blausee.webp";current().randomCover=false;commit()});
 await click('#changeCover');await click('[data-code="CH"]');
 p.once('dialog',async d=>{assert.match(d.message(),/Hide/);await d.accept()});await click(bin);
 assert(!await p.isVisible('[data-code="CH"]'));
 assert(await p.evaluate(()=>activeCover().startsWith('covers/ca-')));
 assert(!await p.evaluate(()=>artwork.has('covers/blausee.webp')));
 await p.reload();await click('#changeCover');
 assert(!await p.isVisible('[data-code="CH"]'));
 await click('[data-code="CA"]');p.once('dialog',d=>d.accept());await click(bin);
 assert.equal(await p.evaluate(()=>randomArtwork(current())),null);
 await click('#coverPacks');
 await click('[data-pack="CH"] button');
 assert.equal(await p.evaluate(()=>activeCover()),'covers/blausee.webp');
 await click('[data-pack="CA"] button');
 await click('#actions button');
 assert(await p.isVisible('[data-code="CH"]'));
 assert(await p.isVisible('[data-code="CA"]'));
 assert.deepEqual(errors,[]);
 console.log("Cover removal PASS");
 }finally{await ctx.close()}
})()