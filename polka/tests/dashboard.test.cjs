const {chromium, webkit} = require("playwright");
const assert = require("node:assert/strict");
const {pathToFileURL} = require("node:url");
const path = require("node:path");

async function test(engine) {
  const b = await engine.launch(engine===chromium && process.env.POLKA_CHROME ? {channel:"chrome"} : {});
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(5000);
    const errors = [];
    p.on("pageerror",e=>errors.push(e.message));
    let hits = 0;
    await p.route(/^https?:/, r=>{
      if (r.request().url() !== "https://dashboard.example/") return r.abort();
      hits++;
      return r.fulfill({contentType:"text/html",body:"<b>Sample</b>"});
    });
    await p.goto(pathToFileURL(path.resolve(__dirname,"../../dist/polka.html")).href);
    await p.click("#add");
    await p.waitForSelector("#url");
    assert.equal(await p.inputValue("#firstGroup"),"My links");
    await p.click("#close");
    assert.equal(await p.evaluate(()=>current().groups.length),0);
    await p.click("#add");
    await p.fill("#name","First folder");
    await p.fill("#url","/home/user");
    await p.click("#actions .primary");
    assert.equal(await p.evaluate(()=>current().groups[0].links[0].folder),true);
    await p.evaluate(()=>linkForm(current().groups[0],current().groups[0].links[0]));
    await p.fill("#url","https://example.org/");
    await p.click("#actions .primary");
    await p.reload();
    assert.equal(await p.evaluate(()=>current().groups[0].links[0].folder),undefined);
    assert.equal(await p.getAttribute(".row a","href"),"https://example.org/");
    const paths = await p.evaluate(()=>{
      commit({...state,language:"en",active:0,profiles:[{name:"Demo",groups:[
        {name:"Files",links:[],type:"folder",color:0}
      ]}]});
      return ["C:\\Test data\\x#y","/Users/alex","/home/alex/100%"].map(path=>folderUrl(folderUrl(path)));
    });
    assert.deepEqual(paths,["file:///C:/Test%20data/x%23y/","file:///Users/alex/","file:///home/alex/100%25/"]);
    for (const path of ["file://server/share","//server/share","../docs","javascript:alert(1)"]) {
      await assert.rejects(p.evaluate(input=>folderUrl(input),path));
    }
    assert.deepEqual(await p.evaluate(()=>{
      const path="C:\\Docs\\Книга #1 100%.docx";
      const old=folderUrl(path,true);
      return [folderPath(folderUrl(old)),folderPath(folderUrl(old,true)),folderPath(folderUrl(path))];
    }),["C:\\Docs\\Книга #1 100%.docx","C:\\Docs\\Книга #1 100%.docx\\","C:\\Docs\\Книга #1 100%.docx"]);
    const save = ()=>p.click("#actions .primary");
    await p.click("#expand");
    assert.equal(await p.locator("#newfolder").count(),0);
    await p.click("#newlink");
    await p.fill("#name","Documents");
    await p.fill("#url","https://example.org");
    assert(await p.locator(".folderHint").isHidden());
    await p.fill("#url","/home/user/Documents");
    assert(await p.locator(".folderHint").isVisible());
    await save();
    assert.equal(await p.getAttribute(".row a","href"),"file:///home/user/Documents/");
    await p.click("#expand");
    await p.click("#newtile");
    await p.fill("#name","Report");
    await p.fill("#tileSource","<script>alert(1)</script>");
    await save();
    assert(await p.textContent("#error"));
    await p.fill("#tileSource",'<p onclick="alert(1)">Safe</p>');
    await save();
    assert.equal(await p.getAttribute(".tileBody p","onclick"),null);
    await p.click("#expand");
    await p.click("#newtile");
    await p.fill("#name","Board");
    await p.fill("#tileSource",'<iframe src="https://dashboard.example/" allowfullscreen></iframe>');
    await p.fill("#tileTimer","10");
    await save();
    await p.reload();
    await p.waitForSelector(".tileBody button");
    assert.equal(hits,0);
    const response = ()=>p.waitForResponse("https://dashboard.example/");
    await Promise.all([response(),p.click(".tileBody button")]);
    assert.equal(await p.getAttribute(".tileBody iframe","sandbox"),"allow-scripts");
    await Promise.all([response(),p.click(".tileFoot button:first-of-type")]);
    await Promise.all([response(),p.evaluate(()=>{
      document.querySelector(".tileBody[data-next]").dataset.next="1";
      document.dispatchEvent(new Event("visibilitychange"));
    })]);
    await p.click(".tileFoot button:last-child");
    await p.reload();
    await p.waitForSelector(".tileBody button");
    assert.equal(hits,3);
    assert.equal(await p.evaluate(()=>current().groups[0].links[0].folder),true);
    assert.equal(await p.evaluate(()=>JSON.parse(raw).version),3);
    assert.equal(await p.evaluate(()=>JSON.parse(davTree.backup({
      ...state, version:2, profiles:[{name:"Tiles",groups:[current().groups[1]]}]
    })).version),3);
    await p.click("#settings");
    await p.click("#pref-permissions");
    await p.waitForSelector("#permissionGuide");
    await p.click('#permissionGroups [value="sites"]');
    await p.waitForSelector(".permissionsList:visible");
    assert.deepEqual(errors,[]);
    console.log(engine.name(),"folders, isolated dashboard, consent, refresh and JSON PASS");
  } finally { await b.close(); }
}
test(chromium).then(()=>test(webkit)).catch(e=>{console.error(e);process.exitCode=1});
