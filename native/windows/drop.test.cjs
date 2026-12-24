const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const dir=path.resolve(process.argv[2]);
(async()=>{
 const fs=require('node:fs'),tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'polka-drop-'));
 const files=['Мой #1.docx','photos.pdf','data.zip'].map(n=>path.join(tmp,n));
 fs.writeFileSync(files[0],'doc');fs.mkdirSync(files[1]);fs.writeFileSync(files[2],'zip');
 const ctx=await chromium.launchPersistentContext('',{channel:'chromium',headless:true,args:['--disable-extensions-except='+dir,'--load-extension='+dir]});
 try{
 const p=await ctx.newPage(),errors=[];
 p.on('pageerror',err=>{errors.push(err.message);console.log(err.message)});
 await p.route(/^https?:/,r=>r.abort());
 p.setDefaultTimeout(4000);
 await p.goto('chrome://newtab/');
 await p.waitForSelector('#query');
 await p.evaluate(()=>{
  current().groups=[{name:'Local',color:0,type:'folder',links:[]}];
  localStorage.setItem(key+'.explorer','on');
  window.calls=[];
  chrome.runtime.sendNativeMessage=async(host,m)=>{
   calls.push(m);
   if(m.action==='icon')return {ok:true,png:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='};
   if(m.action==='resolveDrop')return {ok:true,items:[{path:'C:\\Docs\\Мой #1.docx',directory:false},{path:'C:\\Docs\\photos.pdf',directory:true},{path:'C:\\Docs\\data.zip',directory:false} ]};
   return {ok:true};
  };
  render();
 });
 const cdp=await ctx.newCDPSession(p);
 async function drop(x,y){
 const data={items:[],files,dragOperationsMask:1};
 for(const type of ['dragEnter','dragOver','drop'])await cdp.send('Input.dispatchDragEvent',{type,x,y,data});

 }
 const box=await p.locator('#groups article').first().boundingBox();
 await drop(box.x+20,box.y+20);
 await p.getByRole('button',{name:'Allow access',exact:true}).click();
 const sent=await p.evaluate(()=>JSON.parse(calls[0].selection));
 assert.equal(sent[0].size,3);assert.equal(sent[1].directory,true);assert(sent[0].modified>0);
 await p.waitForSelector('.badge img.loaded');
 assert.equal(await p.locator('.badge img.loaded').evaluate(el=>getComputedStyle(el).opacity),'1');
 const urls=await p.locator('.row a').evaluateAll(els=>els.map(a=>a.href));
 assert.deepEqual(urls,['file:///C:/Docs/%D0%9C%D0%BE%D0%B9%20%231.docx','file:///C:/Docs/photos.pdf/','file:///C:/Docs/data.zip']);
 await p.locator('.row a').last().click();
 assert.equal(await p.evaluate(()=>calls.at(-1).action),'reveal');
 await drop(15,12);
 await p.waitForSelector('#groups article:nth-of-type(2)');
 await p.reload();
 await p.waitForSelector('.row a');
 assert.equal(await p.locator('.row a').count(),6);
 await p.evaluate(()=>localStorage.removeItem(key+'.explorer'));
 await drop(15,12);
 await p.waitForSelector('dialog textarea');
 await p.fill('dialog textarea',files.join('\n'));
 await p.click('#actions .primary');
 assert.equal(await p.locator('.row a').count(),9);
 assert.deepEqual(errors,[]);
 console.log('Drop groups, documents, directory, duplicate, reveal, icon, reload PASS');
 }finally{await ctx.close()}
})();