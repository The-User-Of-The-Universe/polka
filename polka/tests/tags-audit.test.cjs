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
 await p.evaluate(()=>{current().groups=[];commit()});

 await click("#add");await fill("#name","Home");await fill("#url","https://example.org/a");await fill("#linkTags","Work, Doc, work, #Дом");await save();
 await p.waitForSelector(".linkTags");await p.reload();await p.waitForSelector(".linkTags");
 assert.equal(await p.innerText(".linkTags"),"#Work #Doc #Дом");
 await fill("#query","#wo #дом");assert.equal(await p.locator(".row > a").count(),1);
 await fill("#query","#none");assert.equal(await p.locator(".row > a").count(),0);
 await fill("#query","#");await click("#suggestions [role=option]");assert.equal(await p.locator(".row > a").count(),1);
 await fill("#query","");await p.hover("article .top");await click(".editGroup");
 const pics=p.locator(".sceneGrid img");
 await pics.first().scrollIntoViewIfNeeded();await pics.first().evaluate(i=>i.decode());
 await pics.first().click();const chosen=await p.inputValue("#groupTheme");
 assert(chosen.startsWith("covers/"));assert.equal(await p.locator('.sceneGrid [aria-pressed=true]').count(),1);
 await p.selectOption("#sceneCollection",{index:1});await pics.first().click();assert.notEqual(await p.inputValue("#groupTheme"),chosen);
 await save();await p.waitForSelector(".sceneHeader");
 console.log("Tags and thumbnails PASS");
 await p.evaluate(()=>{
 const g=current().groups[0];for(const path of ["b","c","d","e","a#fragment","f?token=x","g?item=1"]){
 g.links.push({name:path,url:"https://example.org/"+path,color:1});
 }
 g.links.push({name:"private",url:"https://192.168.1.1/",color:1});
 commit();settings("data");
 window.access=[];
 chrome.permissions.contains=async()=>false;
 chrome.permissions.request=async req=>{access.push(req.origins);return true};
 chrome.permissions.remove=async req=>{access.push(req.origins);return true};
 const real=window.fetch;window.visits=[];
 window.fetch=async(url,opts)=>{
 if(opts?.method!=="HEAD")return real(url,opts);
 visits.push([url,opts.credentials,opts.redirect]);
 const code={a:200,b:404,c:410,d:403,e:301}[url.at(-1)];
 return new Response(null,{status:code});
 };
 });
 await click("#auditLinks");assert.equal(await p.locator(".auditRows input").count(),6);assert.equal(await p.locator(".auditRows input:checked").count(),5);
 await save();await p.waitForSelector(".auditRows [data-state=ok]");
 assert.equal(await p.locator(".auditRows [data-state=missing]").count(),2);
 assert.equal(await p.locator(".auditRows [data-state=unknown]").count(),2);
 assert.deepEqual(await p.evaluate(()=>access),[["https://example.org/*"],["https://example.org/*"]]);
 assert(await p.evaluate(()=>visits.length===5 && visits.every(x=>x[1]==="omit"&&x[2]==="manual")));
 await click("#close");console.log("Link status, request scope and permission cleanup PASS");
 await click("#expand");await click("#finance");await click("#newTicker");await fill("#tvSymbols","NASDAQ:AAPL");await save();
 await click("#tvArrange");await fill("#tickerInput","TSLA nvda, aapl, FX:EURUSD tsla");await p.press("#tickerInput","Enter");
 assert.deepEqual(await p.evaluate(()=>current().tape.symbols),["NASDAQ:AAPL","NASDAQ:TSLA","NASDAQ:NVDA","FX:EURUSD"]);
 await fill("#tickerInput","A B C D E F G");assert(await p.locator(".tvQuick button").isDisabled());
 await p.reload();await p.waitForSelector("#tvArrange");assert.equal(await p.evaluate(()=>current().tape.symbols.length),4);
 console.log("Ticker list, duplicates and limit PASS");
 assert.deepEqual(errors,[]);
 }finally{await ctx.close()}
})()