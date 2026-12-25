const {chromium}=require("playwright"),dir=require("path").resolve(process.argv[2]);
(async()=>{const ctx=await chromium.launchPersistentContext("",{channel:"chromium",headless:true,args:["--disable-extensions-except="+dir,"--load-extension="+dir]});
try{
const p=await ctx.newPage();
await ctx.route(/^https?:/,r=>r.abort());
p.on("pageerror",e=>console.error(e.message));
await p.goto("chrome://newtab/");await p.waitForSelector("#query");
const c=await ctx.newCDPSession(p);await c.send("Performance.enable");
await p.evaluate(()=>{const groups=Array.from({length:5},(_,i)=>({name:"g"+i,type:"folder",color:0,links:Array.from({length:12},(_,j)=>({name:"link "+j,url:"https://example.org/"+i+"/"+j,color:0,emoji:"⭐"}))}));commit({version:2,language:"en",active:0,profiles:["A","B"].map(name=>({name,groups:structuredClone(groups)}))})});
await p.evaluate(()=>settings("data"));
const samples=[];for(let i=0;i<4;i++){
 await p.evaluate(async()=>{
 for(let k=0;k<15;k++){
 $("#pref-permissions").click();$("#pref-data").click();if(k%3===0)await new Promise(r=>requestAnimationFrame(r));
 }
 });
 await p.waitForTimeout(350);
 await c.send("HeapProfiler.collectGarbage");
 const mem=await c.send("Runtime.getHeapUsage");
 const counts=await c.send("Memory.getDOMCounters");
 samples.push(counts);
 console.log(15*(i+1),Math.round(mem.usedSize/1024),counts);
}
const first=samples[0],last=samples.at(-1);
if(last.nodes>first.nodes+100 || last.jsEventListeners>first.jsEventListeners+30)throw Error("Retained permissions panels");
}finally{await ctx.close()}})()