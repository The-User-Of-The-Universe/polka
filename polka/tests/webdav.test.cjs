const {chromium} = require("playwright");
const path = require("node:path");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const tree = vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../js/dav-tree.js"),"utf8")+"\ndavTree",{crypto,polkaVersion:require("../../package.json").version});
const link = name => ({name,url:"https://"+name+".example/",emoji:"⭐",color:0});
const group = {name:"Work",type:"folder",color:0,links:[link("one"),link("two")]};
const profiles = [{name:"First",groups:[group]},{name:"Other",groups:[]}];
tree.identify(profiles);
{
  const local = structuredClone(profiles);
  Object.assign(local[0].groups[0].links[0],{demo:false,fav:false,hideUrl:true,newWindow:false});
  local[0].groups[0].links[1].color = 2;
  const packed = JSON.parse(tree.backup({version:2,active:0,profiles:local}));
  assert.equal(packed.version,2);
  assert.equal(packed.polkaVersion,require("../../package.json").version);
  const [one,two] = packed.profiles[0].groups[0].links;
  for (const key of ["color","demo","fav","newWindow"]) assert(!Object.hasOwn(one,key));
  assert(one.hideUrl && one.syncId && two.color === 2);
  assert.equal(local[0].groups[0].links[0].demo,false);
  one.color = 0;
  assert.equal(tree.merge([],local,packed.profiles).conflicts,0);
}

const copy = value => JSON.parse(JSON.stringify(value));
const left = copy(profiles), right = copy(profiles);
left[1].groups.push(left[0].groups.pop());
right[0].groups[0].links[1].name = "edited";
const moved = tree.merge(profiles,left,right).profiles;
assert.equal(moved[1].groups[0].links[1].name,"edited");
assert.equal(moved[0].groups.length,0);
left[1].groups = [];
const recovered = tree.merge(profiles,left,right).profiles;
assert.equal(recovered[0].groups[0].links.length,1);
assert.equal(recovered[0].groups[0].links[0].name,"edited");
const links = data => data.profiles[0].groups[0].links;
const names = data => links(data).map(l=>l.name).sort();
const contexts = [],errors=[];
let file,version=0,race=false,drop=false,weak=false,offline=false,puts=0,stale=0;
async function serve(route) {
  const req = route.request();
  if (!req.url().startsWith("https://dav.example/")) return route.abort();
  assert.equal(req.url(),"https://dav.example/dir/polka-sync.json");
  if (offline) return route.abort();
  const headers = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*",
    "Access-Control-Allow-Methods":"GET,PUT,OPTIONS","Access-Control-Expose-Headers":"ETag"};
  const reply = (status, body="") => route.fulfill({status,body,headers});
  if (req.method()==="OPTIONS") return reply(204);
  assert.equal(req.headers().authorization,"Basic "+Buffer.from("qa:fake-password").toString("base64"));
  if (req.method()==="GET") {
    headers.ETag = (weak?'W/':'')+'"'+version+'"';
    if (file && req.headers()["if-none-match"] === headers.ETag) return reply(304);
    return file ? reply(200,JSON.stringify(file)) : reply(404);
  }
  assert.equal(req.method(),"PUT");
  if(race){
    race=false;
    links(file).push({...link("race"),syncId:crypto.randomUUID()});
    version++;
  }
  if(file && req.headers()["if-match"]!=='"'+version+'"') {
    stale++;
    return reply(412);
  }
  if(!file) assert.equal(req.headers()["if-none-match"],"*");
  puts++;
  assert(!req.postData().includes("fake-password"));
  file = req.postDataJSON();
  version++;
  if(drop){drop=false;return route.abort()}
  return reply(201);
}
async function client(initial){
  const dir=path.resolve(process.argv[2 + contexts.length] || process.argv[2]);
  const context=await chromium.launchPersistentContext("",{channel:"chromium",headless:true,
    args:["--disable-extensions-except="+dir,"--load-extension="+dir]});
  contexts.push(context);
  const p=await context.newPage();
  p.setDefaultTimeout(6000);
  p.on("pageerror",e=>errors.push(e.message));
  await p.route(/^https?:/,serve);
  await p.addInitScript(()=>{
    if (globalThis.chrome?.permissions) {
      chrome.permissions.contains=chrome.permissions.request=async()=>true;
    }
  });
  await p.goto("chrome://newtab/");
  await p.waitForSelector("#query");
  if(initial) await p.evaluate(profiles=>commit({version:2,active:0,profiles}),initial);
  await p.click("#settings");
  await p.click("#pref-data");
  if (!process.argv[3]) {
    assert.equal(await p.locator("#fields > :last-child").innerText(),"WebDAV · Nextcloud");
  }
  await p.getByRole("button",{name:"WebDAV · Nextcloud",exact:true}).click();
  await p.fill('#fields input[type="url"]',"https://dav.example/dir/");
  await p.fill('#fields input[type="text"]',"qa");
  await p.fill('#fields input[type="password"]',"fake-password");
  await p.click("#actions .primary");
  await p.waitForSelector("#davInfo + small");
  assert(!await p.evaluate(()=>JSON.stringify(localStorage).includes("fake-password")));
  await p.click("#close");
  return p;
}
const sync = p=>p.evaluate(()=>webDav.run(true));
const read = p=>p.evaluate(()=>JSON.parse(JSON.stringify(state)));
const edit = (p,name)=>p.evaluate(name=>{
  current().groups[0].links.push({name,url:"https://"+name+".example/",color:0,emoji:"⭐"});
  commit();
},name);
(async()=>{
 try {
   Object.assign(links({profiles})[0],{fav:false,hideUrl:false,newWindow:false,demo:false});
   const a=await client(profiles);
   assert(file,"Missing WebDAV upload");
   assert.equal(file.polkaVersion,require("../../package.json").version);
   delete file.polkaVersion; // Simulate a legacy writer.
   const b=await client();
   assert.deepEqual(names(await read(b)),["one","two"]);
   // An older client may have an explicit false in its base. Removing that
   // field on an unrelated write must not conflict with a pending favorite.
   await a.evaluate(()=>{current().groups[0].links[0].fav=true;commit()});
   await b.evaluate(()=>{current().groups[0].links[1].hideUrl=true;commit()});
   await sync(b);await sync(a);await sync(b);
   assert.deepEqual(names(file),["one","two"]);
   assert.equal(links(file)[0].fav,true);
   assert.equal(links(file)[1].hideUrl,true);
   for (const page of [a,b]) {
     await page.evaluate(()=>{current().groups[0].links[0].fav=false;commit()});
   }
   await sync(b);await sync(a);await sync(b);
   assert.deepEqual(names(file),["one","two"]);
   assert(!links(file)[0].fav);
   const settled=puts;
   await sync(a);await sync(b);
   assert.equal(puts,settled);
   await edit(a,"three");
   await b.evaluate(()=>{current().groups[0].links.shift();commit()});
   await sync(a);await sync(b);await sync(a);
   assert.deepEqual(names(file),["three","two"]);
   assert.deepEqual(names(await read(a)),names(file));
   await edit(a,"four"); race=true; await sync(a);
   assert.equal(stale,1);
   assert.deepEqual(names(file),["four","race","three","two"]);
   await sync(b);
   await a.evaluate(()=>{current().groups[0].links[0].name="left";commit()});
   await b.evaluate(()=>{current().groups[0].links[0].name="right";commit()});
   await sync(a);await sync(b);await sync(a);
   assert(names(file).includes("left") && names(file).includes("right"));
   const n=puts;
   await sync(a);await sync(b);
   assert.equal(puts,n);
   await edit(a,"offline");offline=true;await sync(a);offline=false;
   assert.equal(puts,n);
   drop=true;await sync(a);
   assert.equal(puts,n+1);
   await sync(a);await sync(b);
   assert.equal(names(file).filter(x=>x==="offline").length,1);
   assert.deepEqual(names(await read(b)),names(file));
   weak=true;await edit(b,"later");await sync(b);
   assert.equal(puts,n+1);
   weak=false;await sync(b);
   assert(names(file).includes("later"));
   await sync(a);
   offline=true;
   await edit(b,"offline-restart");
   await sync(b);
   await b.reload();
   await b.waitForSelector('#davStatus[data-level="error"]');
   // Let the startup sync finish before simulating a network reconnect.
   await b.evaluate(() => navigator.locks.request("polka-json:/newtab/index.html|" + key, () => {}));
   assert(names(await read(b)).includes("offline-restart"));
   offline=false;
   await a.evaluate(()=>{current().groups[0].links.pop();commit()});
   await sync(a);
   await sync(b);
   await sync(a);
   assert.deepEqual(names(await read(a)),names(await read(b)));
   assert(names(file).includes("offline-restart"));
   assert(!names(file).includes("later"));
   const beforeLock = names(file);
   await a.hover(".top");
   await a.click(".editGroup");
   await a.selectOption("#groupTheme","covers/ski.webp");
   await a.check("#vaultEnabled");
   await a.fill("#vaultPass","testing-private-group");
   await a.fill("#vaultRepeat","testing-private-group");
   await a.click("#actions .primary");
   await a.waitForSelector(".vaultOpen");
   await sync(a);await sync(b);
   assert.equal(links(file).length,0);
   assert(!JSON.stringify(file).includes("offline-restart"));
   await b.click(".vaultOpen");
   await b.fill("#vaultPass","testing-private-group");
   await b.click("#actions .primary");
   await b.waitForSelector(".privateRow");
   assert.equal(await b.locator(".privateRow").count(),beforeLock.length);
   assert.equal(await b.locator(".sceneHeader").count(),1);
   const legacyDoc=structuredClone(file);
   await a.evaluate(()=>{
     current().groups.push({name:"Board",type:"code",color:1,links:[],
       plugin:{version:1,view:"dashboard",height:240,seconds:0,source:"<p>Board</p>"}});
     commit();
   });
   await sync(a);
   assert.equal(file.polkaDav,2);
   await sync(b);
   assert.equal((await read(b)).profiles[0].groups.at(-1).plugin.view,"dashboard");
   const upgraded=file, priorPuts=puts;
   file=legacyDoc;version++;
   await sync(b);
   assert.equal(puts,priorPuts);
   assert.match(await b.innerText("#davStatus"),/Older format/);
   assert.equal((await read(b)).profiles[0].groups.at(-1).plugin.view,"dashboard");
   file=upgraded;version++;
   await sync(b);
   const saved=file;
   file=null;await sync(a);
   assert.equal(file,null);
   file=saved;
   if (!process.argv[3]) {
     await sync(a); await sync(b);
     for (const page of [a,b]) {
       await page.evaluate(async()=>{
         const password="test shared password";
         const s=await guard.prepare(password);
         await jsonSync.protect(s,password,10);
       });
       assert.equal(file.polkaLocked,1);
       assert(!JSON.stringify(file).includes("https://"));
     }
     await b.evaluate(()=>{
       current().groups.push({name:"Protected changes",type:"folder",color:0,links:[{name:"protected",url:"https://protected.example/",color:0}]});
       commit();
     });
     await sync(b); await sync(a);
     assert.equal((await read(a)).profiles[0].groups.at(-1).links[0].name,"protected");
     assert.equal(file.polkaLocked,1);
     for(const page of [a,b]){
       await page.evaluate(()=>{removePassword()});
       await page.fill("#confirmMaster","test shared password");
       await page.click("#actions .primary");
       await page.waitForFunction(()=>window.polkaLock && !polkaLock.active && document.querySelector("#query") && !document.querySelector("#confirmMaster") || document.querySelector("#error")?.textContent);
       assert.equal(await page.textContent("#error"),"");
       assert.equal(file.profiles[0].groups.at(-1).links[0].name,"protected");
     }
     await sync(a);await sync(b);
     assert(!file.polkaLocked);
   }
   assert.deepEqual(errors,[]);
   console.log("WebDAV two clients, conditional writes, conflicts, offline recovery and missing files PASS");
 }finally{for(const context of contexts) await context.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
