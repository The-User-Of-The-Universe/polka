const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{const b=await chromium.launch({channel:'chromium'});
try{const p=await b.newPage();let issues=[];p.on('pageerror',e=>issues.push(e.message));
for(const lang of ['','ru/','de/','es/','it/','fr/','zh/']){
for(const name of ['index','privacy','terms','changes']){
const f=lang+name+'.html';
await p.goto(require('node:url').pathToFileURL(path.resolve('build/pages',f)).href);
assert.equal(await p.locator('html').getAttribute('lang'),lang.slice(0,-1)||'en');
if(name==='index')assert((await p.innerText('h1')).includes(({'':'Your bookmarks','ru/':'Твои закладки','de/':'Deine Lesezeichen','es/':'Tus favoritos','it/':'I tuoi preferiti','fr/':'Vos favoris','zh/':'你的书签'})[lang]));
for(const width of [360,900,1440]){
 await p.setViewportSize({width,height:850});
 if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))issues.push([f,width]);
 if(!lang&&name=='index'&&width!==900)await p.screenshot({path:'build/polka-site-'+width+'.png'});
}
for(const a of await p.locator('a').evaluateAll(ns=>ns.map(n=>n.href).filter(x=>x.startsWith('file:'))))assert(fs.existsSync(require('node:url').fileURLToPath(a)),a);
if(name==='index'){
 await p.locator('.switch button').last().click();
 await p.locator('.view').evaluate(n=>n.decode());
 await p.locator('#guide summary').first().click();
}}
}assert.deepEqual(issues,[]);console.log('28 pages, 84 viewport checks PASS')}finally{await b.close()}})()