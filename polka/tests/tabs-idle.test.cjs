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

 await p.evaluate(()=>commit({version:2,active:0,language:'en',profiles:['One','Two'].map(name=>({name,groups:[]}))}));
 await p.evaluate(()=>settings("tabs"));
 assert.equal(await p.inputValue("#idleMinutes"),"0");
 await click("#separateProfiles");await fill("#idleMinutes","1");await p.locator("#idleMinutes").blur();await click("#close");
 const second=await ctx.newPage();
 await second.goto("chrome://newtab/");await second.waitForSelector("#query");
 await second.evaluate(()=>switchProfile(1));await second.reload();await second.waitForSelector("#query");
 assert.equal(await second.evaluate(()=>state.active),1);
 await second.evaluate(()=>{current().groups.push({name:"Edited",type:"folder",color:0,links:[]});commit()});
 await p.waitForFunction(()=>state.profiles[1].groups.length===1);
 assert.equal(await p.evaluate(()=>state.active),0);
 console.log("Two tabs independent, reload + data updates PASS");
 const protectedPage=await ctx.newPage();
 await protectedPage.goto("chrome://newtab/");await protectedPage.fill("#query","do not close");
 await second.bringToFront();
 console.log(await p.evaluate(async()=>[document.hidden,tabOptions.dashboardTab,location.pathname,(await chrome.tabs.getCurrent()).active,$("#warning").textContent]));
 await p.waitForEvent("close",{timeout:82000});
 await second.waitForTimeout(2500);assert(!protectedPage.isClosed() && !second.isClosed());console.log("Real idle tab closed, drafts and active tab protected PASS");
 }finally{await ctx.close()}
})()