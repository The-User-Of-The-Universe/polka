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
 await p.evaluate(()=>{
   commit({version:2,active:0,randomCover:true,coverInterval:10,
     profiles:[{name:'Business',groups:[],cover:'covers/blausee.webp'},
       {name:'Removed pack',groups:[],cover:'covers/ve-02.webp'},
       {name:'Mountains',groups:[],cover:null}]});
 });
 await click('#changeCover');
 for (const id of ['CA','CH']) {
   await click('[data-code="'+id+'"]');
   p.once('dialog',d=>d.accept());
   await click('#removeCoverPack');
 }
 await click('#close');
 const ready=async()=>p.waitForFunction(()=>displayedPicture?.startsWith('covers/ba-') && displayedPicture===activeCover() && rotation?.owner===sharedPick);
 await ready();
 await p.reload();await p.waitForSelector('#query');await ready();
 const first=await p.evaluate(()=>displayedPicture);
 await p.waitForFunction(prev=>displayedPicture!==prev && displayedPicture?.startsWith('covers/ba-'),first,{timeout:14500});
 await p.evaluate(()=>switchProfile(1));await ready();
 await p.evaluate(()=>switchProfile(2));
 assert(await p.evaluate(()=>activeCover()===null && !rotation));
 await p.evaluate(()=>switchProfile(0));await ready();
 assert.equal(await p.evaluate(()=>current().cover),'covers/blausee.webp');
 await click('#changeCover');await click('#coverPacks');await click('[data-pack="CH"] button');
 await p.waitForFunction(()=>displayedPicture==='covers/blausee.webp' && !rotation);
 assert.deepEqual(errors,[]);
 console.log("Shared cover fallback and rotation PASS");
 }finally{await ctx.close()}
})()