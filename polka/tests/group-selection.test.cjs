const {chromium, webkit} = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const {pathToFileURL} = require("node:url");

async function run(engine) {
  const browser = await engine.launch(engine === chromium && process.env.POLKA_CHROME ? {channel:"chrome"} : {});
  try {
    const p = await browser.newPage({viewport:{width:1200,height:830}});
    p.setDefaultTimeout(3500);
    await p.route(/^https?:/, r => r.abort());
    const errors = [];
    p.on("pageerror", error => errors.push(error.message));
    await p.goto(pathToFileURL(path.resolve(__dirname,"../../dist/polka.html")).href);
    await p.evaluate(() => {
      const make = name => ({
        name, type:"folder",color:0,links:["First","Second"].map((title,i)=>({
          name:title,url:"https://example.org/"+name+i,color:0,fav:name!=="B" && !i
        }))
      });
      commit({...state, language:"en",active:0,profiles:[
        {name:"Office",groups:["A","B","C","D","E"].map(make)},
        {name:"Home",groups:[make("X")]}
      ]});
    });
    const cards = p.locator("#groups > article");
    const head = i => cards.nth(i).locator(".top");
    const click = (i,...modifiers) => head(i).locator("h3").click({modifiers});
    const selected = () => p.locator(".groupSelected h3").allTextContents();
    const groups = () => p.evaluate(()=>state.profiles.map(profile=>profile.groups.map(g=>g.name).join("")));
    await click(0,"Control");
    await click(2,"Shift");
    assert.deepEqual(await selected(),["A","B","C"]);
    const field = key => p.locator('.batchOptions input[name="'+key+'"]');
    assert.equal(await field("fav").evaluate(box=>box.indeterminate),true);
    await field("sortByUsage").check();
    await field("newWindow").check();
    await field("hideUrl").check();
    assert.equal(await p.locator('.row a[target="_blank"]').count(),6);
    assert.equal(await p.locator('.row em').count(),4);
    assert.deepEqual(await p.evaluate(()=>JSON.parse(raw).profiles[0].groups.map(g=>!!g.sortByUsage)),[true,true,true,false,false]);
    await field("sortByUsage").uncheck();
    await click(1,"Control");
    assert.deepEqual(await selected(),["A","C"]);
    await click(4,"Control","Shift");
    assert.deepEqual(await selected(),["A","B","C","D","E"]);
    await p.keyboard.press("Escape");
    assert.deepEqual(await selected(),[]);
    await head(2).locator(".glyph").click();
    await click(0,"Control");
    await head(2).dragTo(cards.last(),{targetPosition:{x:290,y:20}});
    assert.deepEqual(await groups(),["BDEAC","X"]);
    await click(1,"Control");
    await click(3,"Control");
    await head(1).dragTo(p.locator("#profiles [role=tab]").last());
    await p.reload();
    assert.deepEqual(await groups(),["BEC","XDA"]);
    assert.equal(await p.textContent("#activeName"),"Home");
    await click(1,"Control");
    await click(2,"Shift");
    await p.click("#groupActions button:first-of-type");
    await p.click("#actions .primary");
    assert.deepEqual(await groups(),["BECDA","X"]);
    await p.click("#favorites");
    await click(0,"Control");
    await click(1,"Shift");
    assert.deepEqual(await selected(),["E","C"]);
    await p.click("#groupActions .danger");
    assert.match(await p.textContent("#fields"),/all 4 links/);
    await p.keyboard.press("Escape");
    assert.deepEqual(await groups(),["BECDA","X"]);
    await p.click("#groupActions .danger");
    await p.click("#actions .primary");
    await p.reload();
    assert.deepEqual(await groups(),["BDA","X"]);
    assert.equal(await p.locator("#groupActions").count(),0);
    await click(0,"Control");
    await click(1,"Shift");
    await p.click("#groupActions .danger");
    await p.evaluate(()=>localStorage.setItem(key,raw+" "));
    await p.click("#actions .primary");
    assert.deepEqual(await groups(),["BDA","X"]);
    assert(await p.textContent("#error"));
    assert.deepEqual(errors,[]);
    console.log(engine.name(),"group selection PASS");
  } finally { await browser.close(); }
}
run(chromium).then(()=>run(webkit)).catch(error=>{console.error(error);process.exitCode=1});
