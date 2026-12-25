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
 const check=async(i,row,col)=>{
   assert.deepEqual(await card(i).evaluate(c=>[c.style.gridRowStart,c.style.gridColumnStart]),[String(row),String(col)]);
 };
 const start=async i=>{
   const box=await card(i).locator('.top h3').boundingBox();
   await p.mouse.move(box.x+5,box.y+8);
   await p.mouse.down();
   await p.mouse.move(box.x+35,box.y+8,{steps:6});
   await p.waitForSelector('.pinDrop');
 };
 const drop=async n=>{
   const cell=p.locator('.pinDrop').nth(n);
   const box=await cell.boundingBox();
   await p.mouse.move(box.x+box.width/2,box.y+25,{steps:8});
   await p.mouse.move(box.x+box.width/2,box.y+27);
   await p.waitForSelector('.pinDrop.dropTarget');
   await p.mouse.up();
   await p.waitForSelector('.pinDrop',{state:'detached'});
 };
 await start(8);
 assert.equal(await p.locator('.pinDrop').count(),6);
 await drop(0);
 await check(8,2,5);
 await p.reload();await p.waitForSelector('#groups article');
 await check(8,2,5);
 await start(8);await drop(0);await check(8,2,4);
 await start(8);await p.keyboard.press('Escape');await p.mouse.up();
 await p.waitForSelector('.pinDrop',{state:'detached'});
 await check(8,2,4);
 await p.evaluate(()=>{current().groups.push({name:"Last",type:"folder",color:0,links:[]});commit()});
 await card(1).locator('.top h3').dragTo(card(2),{targetPosition:{x:270,y:20}});
 assert.equal(await p.evaluate(()=>current().groups[2].name),'Card 1');
 assert.equal(await p.locator('.pinDrop').count(),0);
 await start(0);
 assert.equal(await p.locator('.pinDrop').count(),5);
 await drop(1);await check(0,3,2);
 await check(8,2,4);
 // Swap the anchors without changing the underlying order or unpinning either group.
 const order=await p.evaluate(()=>current().groups.map(g=>g.name));
 await card(8).locator('.top h3').dragTo(card(0),{targetPosition:{x:25,y:20}});
 await check(8,3,2);await check(0,2,4);
 await p.reload();await p.waitForSelector('#groups article');
 await check(8,3,2);await check(0,2,4);
 assert.deepEqual(await p.evaluate(()=>current().groups.map(g=>g.name)),order);
 await card(0).locator('.top .glyph').click();
 await card(0).locator('.top h3').dragTo(card(8),{targetPosition:{x:270,y:20}});
 await check(0,3,2);await check(8,2,4);
 // Dropping before a neighbour must unpin even when the array order stays the same.
 await card(0).locator('.top h3').dragTo(card(1),{targetPosition:{x:22,y:20}});
 await check(0,'','');
 assert.equal(await p.evaluate(()=>current().groups[0].name),'Card 0');
 await check(8,2,4);
 await card(8).locator('.top h3').dragTo(card(2),{targetPosition:{x:270,y:20}});
 await p.reload();await p.waitForSelector('#groups article');
 assert.equal(await p.evaluate(()=>current().groups[3].plugin.view),'agenda');
 await check(3,'','');
 assert.equal(await p.locator('[data-pin-row]').count(),0);
 await start(3);await drop(0);
 await card(3).locator('.top .glyph').click();
 await card(3).locator('.top h3').dragTo(card(0),{targetPosition:{x:25,y:20}});
 assert.equal(await p.evaluate(()=>current().groups[0].plugin.view),'agenda');
 await check(0,'','');
 assert.deepEqual(errors,[]);
 console.log('Group drag pin OK');
 }finally{await ctx.close()}
})()