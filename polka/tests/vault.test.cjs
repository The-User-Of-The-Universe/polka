const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict");
const url = require("node:url").pathToFileURL(require("node:path").resolve(__dirname,"../../dist/polka.html")).href;

async function test(engine) {
  const browser = await engine.launch(engine === chromium && process.env.POLKA_CHROME ? {channel:"chrome"} : {});
  const p = await browser.newPage();
  try {
    p.setDefaultTimeout(5000);
    p.on("pageerror",console.error);
    await p.route(/^https?:/,r=>r.abort());
    await p.goto(url);
    await p.evaluate(()=>commit({...state,language:"en",active:0,profiles:[
      {name:"Work",groups:[{type:"folder",color:0,name:"Secrets",links:[
        {name:"confidential-abc",url:"https://secret-abc.example/",color:0}
      ]}]},{name:"Home",groups:[]}
    ]}));
    const submit = ()=>p.click("#actions .primary");
    const edit = async()=>{
      await p.hover("#activeName");
      await p.click(".editProfile");
    };
    await edit();
    await p.click('#glyphs button[value="folder"]');
    await submit();
    await p.waitForSelector("#activeName .profileIcon svg");
    await edit();
    await p.selectOption("#iconCategory",{index:1});
    await p.locator("#glyphs button").nth(1).click();
    await submit();
    await p.reload();
    assert(await p.locator("#activeName .profileIcon").textContent());
    assert.equal(await p.evaluate(()=>JSON.parse(davTree.backup(state)).profiles[0].emoji),await p.evaluate(()=>current().emoji));
    const password = "example-long-password";
    await p.hover(".top");
    await p.click(".editGroup");
    await p.selectOption("#groupTheme","covers/ca-yukon.webp");
    await p.check("#vaultEnabled");
    await p.fill("#vaultPass",password);
    await p.fill("#vaultRepeat",password);
    await submit();
    await p.waitForSelector(".vaultOpen");
    const sealed = async()=>{
      const saved = await p.evaluate(()=>JSON.stringify([raw,state,davTree.backup(state),davTree.forServer(state.profiles,[])]));
      assert.doesNotMatch(saved,/confidential-abc|secret-abc|private-second|example-long-password/);
    };
    await sealed();
    await p.reload();
    await p.waitForSelector(".sceneHeader");
    assert(await p.evaluate(()=>getComputedStyle(document.querySelector(".sceneHeader"))
      .backgroundImage.includes(new URL("previews/ca-yukon.webp",document.baseURI).href)));
    assert.equal(await p.evaluate(()=>current().groups[0].scene),"covers/ca-yukon.webp");
    const unlock = async(wrong=false)=>{
      await p.click(".vaultOpen");
      if (wrong) {
        await p.fill("#vaultPass","wrong-password");
        await submit();
        await p.waitForFunction(()=>!!document.querySelector("#error").textContent);
        assert.equal(await p.locator(".privateRow").count(),0);
      }
      await p.fill("#vaultPass",password);
      await submit();
      await p.waitForSelector(".privateRow");
    };
    await unlock(true);
    await sealed();
    await p.hover(".top");
    await p.click(".groupAdd");
    await p.fill("#name","private-second");
    await p.fill("#url","https://private-second.example/");
    await submit();
    await p.waitForSelector(".privateRow + .privateRow");
    await sealed();
    await p.evaluate(()=>{switchProfile(1);switchProfile(0)});
    await p.waitForSelector(".vaultOpen");
    await unlock();
    await p.evaluate(()=>{
      const now=Date.now;
      Date.now=()=>now()+301000;
      document.dispatchEvent(new Event("visibilitychange"));
      Date.now=now;
    });
    await p.waitForSelector(".vaultOpen");
    await unlock();
    await p.hover(".top");
    await p.click(".editGroup");
    await p.uncheck("#vaultEnabled");
    await submit();
    await p.waitForSelector("article .row");
    assert.deepEqual(await p.evaluate(()=>current().groups[0].links.map(l=>l.name)),["confidential-abc","private-second"]);
    await p.hover(".top");
    await p.click(".editGroup");
    await p.check("#vaultEnabled");
    for (const pin of ["123","0427"]) {
      await p.fill("#vaultPass",pin);
      await p.fill("#vaultRepeat",pin);
      await submit();
      if (pin.length === 3) {
        assert(await p.isVisible("#vaultPass"));
        assert(!await p.evaluate(()=>current().groups[0].vault));
      }
    }
    await p.waitForSelector(".vaultOpen");
    await p.reload();
    await p.click(".vaultOpen");
    await p.fill("#vaultPass","0427");
    await submit();
    await p.waitForSelector(".privateRow + .privateRow");
    console.log(engine.name(),"vault + profile icons PASS");
  } catch(e) {
    console.error(await p.locator("#error").textContent());
    throw e;
  } finally { await browser.close(); }
}
(async()=>{await test(chromium);await test(webkit)})();
