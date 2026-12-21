const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
async function run(engine) {
  const b = await engine.launch(engine === chromium && process.env.POLKA_CHROME ? { channel:"chrome" } : {});
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(4000);
    await p.route(/^https?:/, r => r.abort());
    await p.goto(pathToFileURL(path.resolve(__dirname, "../../dist/polka.html")).href);
    await p.evaluate(() => {
      const group = names => ({name:names,type:"folder",color:0,
        links:[...names].map(name=>({name,url:"https://example.org/"+name,color:1}))});
      commit({...state,active:0,profiles:[{name:"Work",groups:[group("ABC"),group("DE")]},
        {name:"Home",groups:[group("X")]},{name:"Empty",groups:[]}]});
    });
    const rows = p.locator(".row");
    const click = (i, ...modifiers) => rows.nth(i).locator("a").click({modifiers});
    const submit = () => p.click("#actions .primary");
    const names = () => p.evaluate(()=>state.profiles.map(p=>p.groups.map(g=>g.links.map(l=>l.name).join(""))));
    await p.fill("#query","example.org");
    assert.equal(await rows.count(),6);
    assert.deepEqual(await p.locator(".resultProfile").allTextContents(),["Work","Work","Home"]);
    await p.fill("#query","example.org/X");
    assert.equal(await rows.count(),1);
    assert.match(await p.locator("#match-0").innerText(),/Home/);
    assert.equal(await p.evaluate(()=>state.active),0);
    await p.evaluate(() => {
      document.querySelector(".row a").addEventListener("click", event => {
        event.preventDefault();
        document.body.dataset.opened = event.currentTarget.href;
      }, {once:true});
    });
    await p.press("#query","Enter");
    assert.equal(await p.getAttribute("body","data-opened"),"https://example.org/X");
    await p.fill("#query","example.org/X");
    await rows.first().hover();
    await rows.first().locator(".edit").click();
    assert.equal(await p.locator("#group option:checked").textContent(),"X");
    await submit();
    assert.deepEqual(await names(),[["ABC","DE"],["X"],[]]);
    await p.fill("#query","");
    assert.equal(await rows.count(),5);
    await click(1,"Control");
    await click(3,"Shift");
    assert.equal(await p.locator(".linkSelected").count(),3);
    assert.equal(await p.evaluate(()=>usage("https://example.org/B")),0);
    assert.equal(await p.locator(".batchOptions input").count(),3);
    for (const key of ["fav","hideUrl","newWindow"]) {
      await p.check('.batchOptions input[name="'+key+'"]');
    }
    assert.equal(await p.locator('.linkSelected a[target="_blank"]').count(),3);
    assert.equal(await p.locator('.linkSelected em').count(),0);
    assert.equal(await p.locator('.row button.on').count(),3);
    assert.equal(await p.locator('.row em').count(),2);
    await p.uncheck('.batchOptions input[name="fav"]');
    assert.equal(await p.locator('.row button.on').count(),0);
    await p.keyboard.press("Escape");
    await click(2,"Control");
    await click(0,"Control");
    await rows.first().dragTo(rows.last(),{targetPosition:{x:30,y:5}});
    assert.deepEqual(await names(),[["B","DACE"],["X"],[]]);
    await rows.first().locator(".badge").click();
    await click(2,"Control");
    await rows.first().dragTo(p.locator("#profiles [role=tab]").nth(1));
    assert.equal(await p.inputValue("#linkProfile"),"1");
    await submit();
    await p.reload();
    assert.deepEqual(await names(),[["","DCE"],["XBA"],[]]);
    await click(0,"Control");
    await click(1,"Shift");
    await p.click("#groupActions .danger");
    await p.keyboard.press("Escape");
    assert.equal(await rows.count(),3);
    await p.click("#groupActions .danger");
    await submit();
    assert.deepEqual(await names(),[["","DCE"],["A"],[]]);
    await click(0,"Control");
    await p.click("#groupActions button:first-of-type");
    await p.selectOption("#linkProfile","2");
    await p.fill("#fields input","New group");
    await submit();
    assert.deepEqual(await names(),[["","DCE"],[""],["A"]]);
    await p.fill("#query","example.org");
    await click(0,"Control");
    await click(1,"Control");
    await p.click("#groupActions .danger");
    await submit();
    assert.deepEqual(await names(),[["","CE"],[""],[""]]);
    await p.fill("#query","example.org");
    await p.hover(".top");
    await p.click(".top .editGroup");
    assert.equal(await p.inputValue("#destination"),"Work");
    await p.click("#actions .danger");
    await submit();
    assert.deepEqual(await names(),[[""],[""],[""]]);
    console.log(engine.name(),"link selection and global search PASS");
  } finally {await b.close();}
}
run(chromium).then(()=>run(webkit)).catch(e=>{console.error(e);process.exitCode=1});
