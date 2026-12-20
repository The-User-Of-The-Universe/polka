const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict');
async function test(engine){
 const b=await engine.launch(engine===chromium?{channel:'chrome'}:{});
 try{
 const p=await b.newPage({viewport:{width:1300,height:820}});
 p.setDefaultTimeout(4000);await p.route(/^https?:/,r=>r.abort());
 await p.goto(require('url').pathToFileURL(require('path').resolve(__dirname,'../../dist/polka.html')).href);
 await p.evaluate(()=>{commit({...state,language:'ru',active:0,profiles:[{name:'Office',groups:[]}]});bookmarkImport()});
 await p.setInputFiles('#bookmarkFile',{name:'links.html',mimeType:'text/html',buffer:Buffer.from('<DL><DT><H3>Work</H3><DL><DT><A HREF="https://a.example">A</A><DT><H3>Dev</H3><DL><DT><A HREF="https://b.example">B</A></DL><DT><H3>Dup</H3><DL><DT><A HREF="https://b.example">B</A></DL></DL></DL>')});
 const submit=()=>p.click('#actions .primary');
 await p.selectOption('#sourceFolder','1');await p.check('#groupPerFolder');assert(await p.isDisabled('#targetGroup'));
 await submit();
 const groups=()=>p.evaluate(()=>current().groups.map(g=>[g.name,...g.links.map(l=>l.name)]));
 assert.deepEqual(await groups(),[['Work','A'],['Dev','B']]);
 await p.evaluate(()=>{
   bookmarkImport();
   const items=['C','D','E'].map(name=>({title:'Dev',children:[{title:name,url:'https://'+name+'.example'}]}));
   window.chrome=window.chrome||{};
   chrome.runtime={getManifest:()=>({permissions:['bookmarks']})};
   chrome.bookmarks={getTree:async()=>[{children:items}]};
   browserReader($('#bookmarkFile'),()=>true)
 });
 await p.click('#readBrowser');await p.selectOption('#sourceFolder','0');
 await p.locator('#reviewRows input').last().uncheck();await p.check('#groupPerFolder');await submit();
 assert.deepEqual(await groups(),[['Work','A'],['Dev','B'],['Dev (2)','C'],['Dev (3)','D']]);
 assert.equal(await p.locator('.badge .glyph').first().textContent(),'📁');
 await p.locator('.row').first().hover();
 await p.locator('.edit').first().click();
 await p.fill('#name','RustDesk [33]');
 await p.click('details:has(#glyphs) summary');
 await p.locator('#glyphs button').filter({hasText:'🚀'}).click();await submit();
 await p.reload();assert.equal(await p.locator('.badge .glyph').first().textContent(),'🚀');
 assert.equal(await p.locator('.badge').first().locator('img').count(),0);
 assert.equal(await p.locator('.row .statusPill').first().textContent(),'33');
 assert.equal(await p.evaluate(()=>current().groups[0].links[0].name),'RustDesk [33]');
 await p.locator('.top button').first().click();
 assert.equal(await p.locator('#glyphs button').count(),32);
 await p.fill('#name','Servers [.33]');
 await p.selectOption('#iconCategory','icTech');
 await p.locator('#glyphs button').filter({hasText:'💻'}).click();
 await submit();
 await p.reload();
 assert.equal(await p.locator('.top > .glyph').first().textContent(),'💻');
 assert.equal(await p.locator('h3 .statusPill').first().textContent(),'.33');
 await p.locator('.top button').first().click();
 await p.selectOption('#iconCategory','icLines');
 await p.click('#glyphs button[value="terminal"]');
 await submit();
 await p.reload();
 assert.equal(await p.evaluate(()=>current().groups[0].type),'terminal');
 assert.equal(await p.locator('.top > .glyph').first().locator('svg').count(),1);
 await p.setViewportSize({width:1136,height:938});
 await p.click('#settings');
 assert(await p.locator('#fields').evaluate(el=>el.scrollHeight===el.clientHeight));
 await p.click('#hubSettings');
 assert(await p.isVisible('.preferences #hubOrigin'));
 await p.click('#pref-appearance');
 assert.equal(await p.locator('#actions button').count(),0);
 await p.fill('#backgroundSaturation','370');
 const colors=()=>p.evaluate(()=>{const s=getComputedStyle(document.querySelector('article'));return [s.backgroundColor,s.color,s.opacity]});
 const a=await colors();await p.fill('#groupTransparency','35');const z=await colors();
 assert.notEqual(a[0],z[0]);assert.deepEqual(a.slice(1),z.slice(1));
 await p.reload();await p.click('#settings');assert.equal(await p.inputValue('#groupTransparency'),'35');
 await p.click('#resetColors');assert.equal(await p.inputValue('#groupTransparency'),'0');
 console.log(engine.name(),'folder groups, emoji and transparency PASS');
 }finally{await b.close()}
}
test(chromium).then(()=>test(webkit)).catch(error=>{console.error(error);process.exitCode=1});
