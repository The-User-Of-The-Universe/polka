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
 await p.setViewportSize({width:1837,height:1000});
 await p.evaluate(()=>{
   state.columns=5;
   current().groups=Array.from({length:9},(_,i)=>({name:'Card '+i,type:'folder',links:[],color:0}));
   current().groups[8].plugin={view:"agenda",version:1,rows:4,days:2};
   commit();
 });
 const card=i=>p.locator('#groups > article').nth(i);
 const open=async i=>{await card(i).locator('.top > .glyph').click();await click('#pinGroup')};
 const pin=async(i,n)=>{await open(i);await p.locator('#pinBoard button').nth(n).click();await save()};
 const check=async(i,row,col)=>{
   assert.deepEqual(await card(i).evaluate(c=>[c.style.gridRowStart,c.style.gridColumnStart]),[String(row),String(col)]);
 };
 await pin(8,9);
 await check(8,2,5);
 await p.reload();await p.waitForSelector('#groups article');
 await check(8,2,5);
 await open(0);
 assert(await p.locator('#pinBoard button').nth(9).isDisabled());
 await p.locator('#pinBoard button').nth(7).click();await save();
 await check(0,2,3);
 await p.evaluate(()=>{current().groups.push(...current().groups.slice(1,6).map(g=>({...g,name:'New '+g.name})));commit()});
 await check(8,2,5);
 await p.setViewportSize({width:1100,height:900});
 await p.waitForFunction(()=>document.querySelectorAll('#groups article')[8].style.gridColumnStart==='3');
 const rect=await card(8).boundingBox(), other=await card(0).boundingBox();
 assert(rect.y!==other.y);await check(8,2,3);
 await p.setViewportSize({width:1837,height:1000});
 await p.waitForFunction(()=>document.querySelectorAll('#groups article')[8].style.gridColumnStart==='5');
 await p.evaluate(()=>{current().groups=[current().groups[8]];commit()});
 await check(0,2,5);
 await fill('#query','Card');await p.waitForSelector('#groups article:not([data-pin-row])');
 await fill('#query','');await p.waitForSelector('[data-pin-row]');
 await open(0);await click('#unpinGroup');
 await check(0,'','');
 assert.deepEqual(errors,[]);
 console.log('Group pin OK');
 }finally{await ctx.close()}
})()