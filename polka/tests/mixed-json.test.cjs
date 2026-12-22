// Pass the unpacked current and 0.1.42 packages. Each test browser has
// its own OPFS file and IndexedDB. Copying bytes simulates Nextcloud delivery.
const {chromium} = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const contexts = [];
const disk = p=>p.evaluate(()=>window.readDisk());
const deliver = (p,text)=>p.evaluate(text=>window.writeDisk(text),text);
const sync = p=>p.evaluate(()=>jsonSync.flush());
async function browser(root) {
  const dir = path.resolve(root);
  const c = await chromium.launchPersistentContext("",{channel:"chromium",locale:"en-US",
    headless:true,args:["--disable-extensions-except="+dir,"--load-extension="+dir]});
  contexts.push(c);
  const p = await c.newPage();
  p.setDefaultTimeout(5000);
  await p.route(/^https?:/, r=>r.abort());
  await p.addInitScript(()=>{
    window.showSaveFilePicker = async ()=>(await navigator.storage.getDirectory()).getFileHandle("shared.json",{create:true});
    window.showOpenFilePicker = async ()=>[await showSaveFilePicker()];
    window.readDisk = async ()=>(await (await showSaveFilePicker()).getFile()).text();
    window.writeDisk = async text=>{
      const w = await (await showSaveFilePicker()).createWritable();
      await w.write(text);
      await w.close();
    };
  });
  await p.goto("chrome://newtab/");
  await p.waitForSelector("#query");
  await deliver(p,JSON.stringify({version:2,active:0,profiles:[{name:"Work",groups:[
    {name:"Links",color:0,type:"folder",links:[]}
  ]}]}));
  await p.evaluate(()=>jsonSync.settings());
  await p.getByRole("button",{name:"Connect existing JSON",exact:true}).click();
  await p.click("#actions .primary");
  await p.waitForSelector('#jsonStatus[data-level="ok"]:visible');
  return p;
}
(async()=>{
  try {
    const modern = await browser(process.argv[2]);
    const legacy = await browser(process.argv[3]);
    assert.equal(await legacy.evaluate(()=>polkaVersion),"0.1.42");
    await modern.evaluate(()=>{current().name="Shared";commit()});
    await sync(modern);
    const regular = await disk(modern);
    assert.equal(JSON.parse(regular).version,2);
    await deliver(legacy,regular);
    await sync(legacy);
    assert.equal(await legacy.evaluate(()=>current().name),"Shared");
    await modern.evaluate(()=>{
      current().groups[0].links.push({folder:true,name:"Files",url:"file:///C:/Projects/",color:0});
      commit();
    });
    await sync(modern);
    const folder = await disk(modern);
    assert.equal(JSON.parse(folder).version,3);
    await deliver(legacy,folder);
    await legacy.evaluate(()=>{current().name="Pending on old PC";commit()});
    assert(await sync(legacy));
    assert.equal(await disk(legacy),folder);
    await modern.evaluate(()=>{
      current().groups.push({type:"code",name:"Board",links:[],color:2,
        plugin:{view:"dashboard",version:1,height:220,seconds:0,source:"<p>Board</p>"}});
      commit();
    });
    await sync(modern);
    const complete = await disk(modern);
    await deliver(legacy,complete);
    await legacy.reload();
    await legacy.waitForSelector("#query");
    assert(await sync(legacy));
    assert.equal(await disk(legacy),complete);
    await deliver(modern,regular);
    await modern.reload();
    await modern.waitForSelector("#query");
    assert.match(await sync(modern),/Older format/);
    assert.equal(await modern.evaluate(()=>current().groups[1].plugin.source),"<p>Board</p>");
    assert(await modern.evaluate(()=>current().groups[0].links[0].folder));
    assert.equal(await disk(modern),regular);
    await deliver(modern,complete);
    assert.equal(await sync(modern),"");
    await modern.evaluate(()=>{current().groups=[];commit()});
    assert.equal(await sync(modern),"");
    assert.equal(JSON.parse(await disk(modern)).version,3);
    const upgrade=await browser(process.argv[2]);
    const initial=await disk(upgrade);
    await upgrade.evaluate(async()=>{
      const db=await new Promise(r=>{const q=indexedDB.open("polka-files");q.onsuccess=()=>r(q.result)});
      const tx=db.transaction("links","readwrite"),store=tx.objectStore("links");
      const id="/newtab/index.html|"+key,q=store.get(id);
      q.onsuccess=()=>{const data=q.result;delete data.decisions;store.put(data,id)};
      await new Promise(r=>tx.oncomplete=r);
      localStorage.removeItem(key+".edited");
    });
    const incoming=JSON.parse(initial);
    incoming.profiles.push({name:"Other",groups:[{name:"Extra",type:"folder",color:0,links:[{name:"New",url:"https://example.org/"}]}]});
    await deliver(upgrade,JSON.stringify(incoming));
    await upgrade.reload();
    await upgrade.waitForSelector(".jsonChoices");
    assert.match(await upgrade.innerText(".jsonChoices"),/profiles: 0 .*Time unknown/);
    assert.match(await upgrade.innerText(".jsonChoices"),/profiles: 1 .*Modified: .*\d/);
    assert(await upgrade.evaluate(()=>fields.scrollHeight<=fields.clientHeight+1));
    await upgrade.check('.jsonChoices [value="local"]');
    incoming.profiles[1].name="Changed again";
    await deliver(upgrade,JSON.stringify(incoming));
    await upgrade.click("#actions .primary");
    await upgrade.waitForSelector("#error:not(:empty)");
    assert.equal(await disk(upgrade),JSON.stringify(incoming));
    await upgrade.reload();
    await upgrade.check('.jsonChoices [value="local"]');
    await upgrade.click("#actions .primary");
    await upgrade.waitForSelector('#jsonStatus[data-level="ok"]');
    assert.equal(JSON.parse(await disk(upgrade)).profiles.length,1);
    await upgrade.reload();
    await upgrade.waitForSelector('#jsonStatus[data-level="ok"]');
    assert.equal(await upgrade.locator(".jsonChoices").count(),0);
    console.log("Upgrade, multi-profile counts, concurrent remote edit and keep local PASS");
    const union=await browser(process.argv[2]);
    const src=JSON.parse(await disk(union));
    src.profiles[0].groups[0].links.push({name:"Remote title",url:"https://a.test/"},{name:"Only file",url:"https://b.test/"},{name:"Duplicate",url:"https://b.test/"});
    src.profiles[0].groups.push({name:"Extra",type:"folder",color:0,links:[{name:"Same elsewhere",url:"https://a.test/"}]});
    src.profiles.push({name:"Second",groups:[structuredClone(src.profiles[0].groups[1])]});
    await deliver(union,JSON.stringify(src));
    await union.evaluate(async()=>{
      current().groups[0].links.push({name:"Local title",url:"https://a.test/",fav:true,color:0},{name:"Only browser",url:"https://c.test/",color:0});
      commit(); await jsonSync.flush();
    });
    await union.reload();
    await union.click(".jsonChoices > button");
    assert.match(await union.innerText(".jsonDiff"),/Only file|Only browser/);
    assert.match(await union.innerText(".jsonDiff"),/Local title/);
    await union.click(".jsonDiff button:last-child");
    assert.match(await union.innerText(".jsonDiff"),/Second/);
    await union.click(".jsonChoices > button");
    await union.check('.jsonChoices [value="merge"]');
    await union.click("#actions .primary");
    await union.waitForSelector('#jsonStatus[data-level="ok"]');
    const combined=JSON.parse(await disk(union));
    assert.deepEqual(combined.profiles[0].groups[0].links.map(l=>l.name),["Local title","Only browser","Only file"]);
    assert(combined.profiles[0].groups[0].links[0].fav);
    assert.equal(combined.profiles[0].groups[1].links.length,1);
    assert.equal(combined.profiles[1].groups[0].links.length,1);
    await union.reload();
    await union.waitForSelector('#jsonStatus[data-level="ok"]');
    assert.equal(await union.evaluate(()=>current().groups[0].links.length),3);
    console.log("Merge, differences, per-group URLs and restart PASS");
    const manual=await browser(process.argv[2]);
    await manual.evaluate(()=>passwordSettings());
    const changed=JSON.parse(await disk(manual));
    changed.profiles[0].name="External";
    await deliver(manual,JSON.stringify(changed));
    await manual.fill("#masterPass","sample test only");
    await manual.fill("#masterRepeat","sample test only");
    await manual.click("#actions .primary");
    await manual.waitForSelector("#keepCurrent");
    changed.profiles[0].name="External again";
    await deliver(manual,JSON.stringify(changed));
    await manual.click("#keepCurrent");
    await manual.waitForSelector("#error:not(:empty)");
    assert.equal(await disk(manual),JSON.stringify(changed));
    await manual.click("#actions .primary");
    await manual.click("#keepCurrent");
    await manual.waitForFunction(()=>window.polkaLock?.active && document.querySelector("#query") && !document.querySelector("dialog").open);
    assert.equal(await manual.evaluate(async()=> (await guard.read(JSON.parse(await readDisk()))).profiles[0].name),"Work");
    await manual.evaluate(()=>jsonSync.settings());
    await manual.getByText(/Download previous file/).waitFor();
    assert.equal(await manual.evaluate(async()=>{
      const db=await new Promise(r=>{const q=indexedDB.open("polka-files");q.onsuccess=()=>r(q.result)});
      const copies=await new Promise(r=>{const q=db.transaction("links").objectStore("links").get("previous:/newtab/index.html|"+key);q.onsuccess=()=>r(q.result)});
      return copies.length===1 && copies[0].box.polkaLocked && (await guard.read(copies[0].box)).profiles[0].name;
    }),"External again");
    console.log("Explicit local overwrite, second external edit and encrypted recovery PASS");
    const second=await browser(process.argv[2]);
    const protect=page=>page.evaluate(async()=>{
      const password="sample test only";
      await jsonSync.protect(await guard.prepare(password),password,10);
    });
    await protect(modern);
    const sealed=await disk(modern);
    assert.equal(JSON.parse(sealed).polkaLocked,1);
    await deliver(legacy,sealed);
    assert(await sync(legacy));
    assert.equal(await disk(legacy),sealed);
    const conflict=await browser(process.argv[2]);
    await deliver(conflict,sealed);
    await conflict.evaluate(async()=>{
      current().name="Unsent work";
      commit();
      const get=FileSystemFileHandle.prototype.getFile;
      window.attempts=0;
      FileSystemFileHandle.prototype.getFile=function(){
        if(++attempts===1) throw new DOMException("replaced","InvalidStateError");
        return get.call(this);
      };
      await jsonSync.flush();
    });
    await conflict.waitForSelector("#incomingJSON");
    assert.match(await conflict.innerText("#incomingJSON"),/Which version/);
    await conflict.fill("#unlockPassword","sample test only");
    await conflict.press("#unlockPassword","Enter");
    await conflict.check('.jsonChoices [value="file"]');
    await conflict.click("#incomingJSON button.primary");
    await conflict.waitForSelector("#query");
    assert.equal(await disk(conflict),sealed);
    await conflict.evaluate(()=>jsonSync.settings());
    await conflict.getByText(/Download pre-sync/).waitFor();
    assert.equal(await conflict.evaluate(async()=>{
      const db=await new Promise(r=>{const q=indexedDB.open("polka-files");q.onsuccess=()=>r(q.result)});
      const copy=await new Promise(r=>{const q=db.transaction("links").objectStore("links").get("recovery:/newtab/index.html|"+key);q.onsuccess=()=>r(q.result)});
      return copy.polkaLocked && (await guard.read(copy)).profiles[0].name;
    }),"Unsent work");
    const secure=await browser(process.argv[2]);
    const secureFile=await manual.evaluate(()=>readDisk());
    await deliver(secure,secureFile);
    await secure.evaluate(async()=>{
      current().groups[0].links.push({name:"Private merge",url:"https://merge.test/",color:0});
      commit(); await jsonSync.flush();
    });
    await secure.fill("#unlockPassword","sample test only");
    await secure.press("#unlockPassword","Enter");
    await secure.check('.jsonChoices [value="merge"]');
    await secure.click("#incomingJSON button.primary");
    await secure.waitForSelector("#query");
    assert.equal(await secure.evaluate(()=>current().groups[0].links[0].name),"Private merge");
    assert(!(await disk(secure)).includes("Private merge"));
    assert.equal(await secure.evaluate(async()=> (await guard.read(JSON.parse(await readDisk()))).profiles[0].groups[0].links[0].name),"Private merge");
    console.log("Encrypted merge PASS");
    for (const [page,slot,expected] of [[conflict,"recovery","Unsent work"],[manual,"previous","External again"]]) {
      await page.evaluate(()=>removePassword());
      await page.fill("#confirmMaster","sample test only");
      await page.click("#actions .primary");
      await page.waitForFunction(()=>window.polkaLock && !polkaLock.active && document.querySelector("#query"));
      assert.equal(await page.evaluate(async s=>{
        const db=await new Promise(r=>{const q=indexedDB.open("polka-files");q.onsuccess=()=>r(q.result)});
        const copy=await new Promise(r=>{const q=db.transaction("links").objectStore("links").get(s+":/newtab/index.html|"+key);q.onsuccess=()=>r(q.result)});
        return (s==="previous"?copy[0].box:copy).profiles[0].name;
      },slot),expected);
    }
    console.log("Decrypted local and external conflict copies PASS");
    await deliver(second,sealed);
    await second.reload();
    await second.waitForSelector("#incomingJSON #unlockPassword");
    await second.press("#unlockPassword","Escape");
    assert(!await second.isVisible("#query"));
    await second.fill("#unlockPassword","wrong password");
    await second.press("#unlockPassword","Enter");
    await second.waitForSelector("#incomingJSON [role=alert]:not(:empty)");
    assert.equal(await disk(second),sealed);
    await second.fill("#unlockPassword","sample test only");
    await second.press("#unlockPassword","Enter");
    await second.waitForSelector("#query");
    assert.equal(await disk(second),sealed);
    await second.evaluate(()=>{current().name="Office protected";commit()});
    assert.equal(await sync(second),"");
    const returned=await disk(second);
    assert(!returned.includes("Office protected"));
    await deliver(modern,returned);
    assert.equal(await sync(modern),"");
    assert.equal(await modern.evaluate(()=>current().name),"Office protected");
    await deliver(modern,regular);
    assert.match(await sync(modern),/Older format/);
    assert.equal(await modern.evaluate(()=>current().name),"Office protected");
    console.log("Password migration between two clients, legacy refusal and plaintext rollback PASS");
    console.log("Mixed versions PASS: ordinary JSON, legacy refusal, pending edits, restart, rollback, recovery and last deletion");
  } finally { for(const c of contexts) await c.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});