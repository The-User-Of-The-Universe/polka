const {chromium}=require("playwright"),path=require("node:path"),assert=require("node:assert/strict");
(async()=>{
 const fs=require("node:fs"),dir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"polka-migration-"));
 fs.cpSync(path.resolve(process.argv[2]),dir,{recursive:true});
 // Exercise the public ID in a disposable copy only.
 if (process.argv[3]) {
   const file=path.join(dir,"manifest.json"), manifest=JSON.parse(fs.readFileSync(file));
   manifest.key=fs.readFileSync(process.argv[3],"utf8").replace(/-----[^-]+-----|\s/g,"");
   fs.writeFileSync(file,JSON.stringify(manifest));
 }
 const c=await chromium.launchPersistentContext("",{channel:"chromium",headless:true,viewport:{width:1380,height:1020},args:["--disable-extensions-except="+dir,"--load-extension="+dir]});
 try{
  const p=await c.newPage(),errors=[];
  p.setDefaultTimeout(6500);
  p.on("pageerror",e=>{console.error(e);errors.push(e.message)});
  await p.route(/^https?:/,r=>r.abort());
  await p.goto("chrome://newtab/");await p.waitForSelector(".migStart");
  if (process.argv[3]) assert.equal(await p.evaluate(()=>chrome.runtime.id),"ddehfnejjmnjlnkchaghichgfbjejbap");
  const fixture=await p.evaluate(()=>davTree.backup(check({version:2,active:0,columns:4,profiles:[
    {name:"Office",groups:[{name:"News",type:"folder",color:1,links:[{name:"Example",url:"https://example.com"}]}]},
    {name:"Home",groups:[]}]})));
  const encrypted=await p.evaluate(async text=>JSON.stringify(await guard.seal(JSON.parse(text),"json",await guard.prepare("test-pass"))),fixture);
  const choose=text=>p.setInputFiles("#migrationFile",{name:"test.json",mimeType:"application/json",buffer:Buffer.from(text)});
  const submit=()=>p.click('dialog button[type=submit]');
  await p.click(".migStart");await choose("invalid");await p.waitForSelector("#error:not(:empty)");
  await choose(fixture);await p.waitForSelector("#migReview");
  await p.keyboard.press("Escape");
  assert.equal(await p.evaluate(()=>localStorage.getItem(key)),null);
  await p.click(".migStart");await choose(fixture);await p.waitForSelector("#migReview");
  await p.evaluate(()=>localStorage.setItem(key,"existing"));
  await submit();await p.waitForSelector("#error:not(:empty)");
  assert.equal(await p.evaluate(()=>localStorage.getItem(key)),"existing");
  await p.evaluate(()=>{localStorage.removeItem(key);dialog.close()});
  await p.click(".migStart");await choose(fixture);await p.waitForSelector("#migReview");
  await Promise.all([p.waitForEvent("load"),submit()]);await p.waitForSelector("#query");
  assert.deepEqual(await p.evaluate(()=>[state.profiles.length,state.columns,state.profiles[0].groups[0].links[0].name]),[2,4,"Example"]);
  assert.equal(await p.locator(".migStart").count(),0);
  await p.evaluate(()=>localStorage.removeItem(key));await p.reload();
  await p.click(".migStart");await choose(encrypted);await p.fill("#migPassword","wrong");await submit();
  await p.waitForSelector("#error:not(:empty)");assert.equal(await p.evaluate(()=>localStorage.getItem(key)),null);
  await p.fill("#migPassword","test-pass");await submit();await p.waitForSelector("#migReview");
  await Promise.all([p.waitForEvent("load"),submit()]);await p.waitForSelector("#unlockPassword");
  assert(await p.evaluate(box=>Object.values(localStorage).includes(box)&&!JSON.stringify(localStorage).includes("Example"),encrypted));
  await p.fill("#unlockPassword","test-pass");await p.press("#unlockPassword","Enter");await p.waitForSelector("#query");
  assert.equal(await p.evaluate(()=>state.profiles[0].name),"Office");
  assert.deepEqual(errors,[]);console.log("Migration PASS");
 }finally{await c.close();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
