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
 await p.evaluate(async()=>{await window.polkaLocale.load('ru');state.language='ru';render();settings()});
 const search=v=>fill('#prefFilter',v);
 await search('TIMEOUT');

 assert(await p.isVisible('#idleMinutes'));
 assert(!await p.isVisible('#separateProfiles'));
 assert(await p.isVisible('#enablePreviews'));
 await fill('#idleMinutes','15');await p.press('#idleMinutes','Tab');
 await search('qqxyzz');
 assert(await p.isVisible('#fields > [role=status]'));
 await search('таймаут');
 assert(await p.isVisible('#previewDelay'));
 assert(await p.isDisabled('#previewDelay'));
 await search('blur');
 assert(await p.isVisible('#panelBlur'));
 assert(!await p.isVisible('#profileHue'));
 await click('.prefPreview button');
 await click('#prefBack');
 assert.equal(await p.inputValue('#prefFilter'),'blur');
 await p.press('#prefFilter','Escape');
 assert(await p.isVisible('#columns'));
 await click('#pref-tabs');
 assert.equal(await p.inputValue('#idleMinutes'),'15');
 await search('duplicates');
 assert(await p.isVisible('#findDuplicates'));
 await click('#pref-data');
 assert.equal(await p.inputValue('#prefFilter'),'');
 await search('timeout');
 await p.press('#prefFilter','Enter');
 assert(await p.isVisible('#idleMinutes'));
 await search('');
 assert(await p.isVisible('#auditLinks'));
 await p.setViewportSize({width:390,height:740});
 await search('таймаут');
 assert(await p.isVisible('#idleMinutes'));
 assert(await p.locator('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth));
 assert.deepEqual(errors,[]);
 console.log('Settings search OK');
 }finally{await ctx.close()}
})()