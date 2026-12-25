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
 await p.evaluate(()=>commit({version:2,active:0,randomCover:true,randomTheme:"CH",profiles:[{name:"Business",groups:[]}]}));
 await click('#changeCover');
 const choose=code=>click('#themeChoices input[value="'+code+'"]');
 await click('#randomSharedTheme');await choose('BA');
 assert.equal(await p.evaluate(()=>state.randomTheme),'CH,BA');

 await p.check('#randomProfile');
 await click('#randomProfileTheme');await choose('CA');await choose('BA');
 assert.equal(await p.evaluate(()=>current().randomTheme),'CA,BA');
 await p.reload();await p.waitForSelector('#query');await p.waitForFunction(()=>coverPacks.canRemove("BA"));
 const picks=()=>p.evaluate(()=>Array.from(new Set(Array.from({length:100},()=>{
   const owner=current().randomCover?current():sharedPick;
   return collectionOf(randomArtwork(owner,owner===sharedPick?state.randomTheme:owner.randomTheme,activeCover()));
 }))).sort());
 assert.deepEqual(await picks(),['BA','CA']);
 await click('#changeCover');await p.uncheck('#randomProfile');
 assert.deepEqual(await picks(),['BA','CH']);
 await click('#randomSharedTheme');await choose('');
 assert.deepEqual(await picks(),['BA','CA','CH']);
 for(const code of ['CH','CA','BA']){
   await click('[data-code="'+code+'"]');
   p.once("dialog",d=>d.accept());
   await click('#removeCoverPack');
   await p.waitForSelector('[data-code="'+code+'"]',{state:"detached"});
 }
 await click('#close');await p.waitForTimeout(650);
 const blank=async()=>{
   assert(await p.evaluate(()=>!artwork.size && !rotation && !activeCover() && document.querySelector('#scene canvas').hidden && document.querySelector('#cover').hidden));
 };
 await blank();
 await p.reload();await p.waitForSelector('#query');await blank();
 await click('#changeCover');await click('#coverPacks');await click('[data-pack="CH"] button');
 await p.waitForFunction(()=>displayedPicture && artwork.has(displayedPicture));
 assert.deepEqual(errors,[]);console.log("Multi-collection rotation, removal and restore PASS");
 }finally{await ctx.close()}
})()