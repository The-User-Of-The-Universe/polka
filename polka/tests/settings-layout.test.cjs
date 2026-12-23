const {chromium} = require("playwright");
const assert = require("node:assert/strict");
const dir = require("node:path").resolve(process.argv[2] || "build/local43/extension");
(async () => {
  const context = await chromium.launchPersistentContext("", {channel:"chromium",
    headless:true,args:["--disable-extensions-except="+dir,"--load-extension="+dir]});
  try {
    const p = await context.newPage();
    p.setDefaultTimeout(5000);
    await p.route(/^https?:/, r=>r.abort());
    await p.goto("chrome://newtab/");
    await p.waitForSelector("#query");
    const errors = [];
    for (const lang of ["en","ru","de","fr","it","es","zh-CN"]) {
      await p.evaluate(async lang => {
        document.querySelector("dialog").close();
        await window.polkaLocale.load(lang);
        state.language = lang;
        current().groups = [{name:"Folders",links:[],color:0,type:"folder"},
          {name:"Dashboard",syncId:"layout",color:0,type:"code",links:[],
           plugin:{view:"dashboard",version:1,source:"https://example.org/dashboard",height:220,seconds:0}}];
        render();
        settings();
      },lang);
      for (const [width,height] of [[1117,916],[1366,768],[1280,720],[1024,768]]) {
        await p.setViewportSize({width,height});
        const issues = await p.evaluate(async () => {
          const issues = [];
          const check = name => {
            for (const sel of ["#fields",".prefRail"]) {
              const el = document.querySelector(sel);
              const dy = el.scrollHeight-el.clientHeight, dx = el.scrollWidth-el.clientWidth;
              if (dy>1 || dx>1) issues.push(name+sel+" "+dx+"x"+dy);
            }
          };
          document.querySelector("dialog").close();
          document.querySelector("#expand").click();
          const menu = document.querySelector("#create");
          const bounds = menu.getBoundingClientRect();
          if (!bounds.height || bounds.left < 0 || bounds.bottom > innerHeight ||
              menu.scrollHeight > menu.clientHeight || menu.scrollWidth > menu.clientWidth) issues.push("add menu");
          closeMenus();
          settings();
          for (const b of document.querySelectorAll(".prefRail button")) {
            b.click();
            await new Promise(resolve=>setTimeout(resolve,15));
            check(b.id);
            if(b.id==="pref-permissions") {
              const tabs = document.querySelectorAll("#permissionGroups button");
              if(tabs.length!==4) throw Error("Missing permission categories");
              let navTop;
              for(let i=0;i<18 && document.querySelector("#guideNext");i++){
                await new Promise(r=>setTimeout(r,0));
                check("step "+i);
                const y=document.querySelector("#guideNext").getBoundingClientRect().top;
                navTop ??= y;
                if(Math.abs(navTop-y)>1) issues.push("step "+(i+1)+" buttons "+navTop+" to "+y);
                document.querySelector("#guideNext").click();
              }
              for(const t of tabs) {t.click(); check(t.value);}
            }
          }
          return issues;
        });
        if (issues.length) errors.push([lang,width,height,...issues]);
      }
    }
    await p.click("#pref-permissions");
    await p.click('#permissionGroups [value="sites"]');
    await p.locator(".permissionsList:visible .permissionHelp").first().hover();
    await p.waitForSelector(".permissionTip:popover-open");
    await p.mouse.move(0,0);
    await p.waitForSelector(".permissionTip:popover-open",{state:"hidden"});
    const toggle = p.locator(".permissionsList:visible section:last-child button");
    await toggle.click();
    await p.waitForSelector(".tileBody iframe");
    await toggle.click();
    assert.equal(await p.locator(".tileBody iframe").count(),0);
    await p.click('#permissionGroups [value="files"]');
    await p.click(".permissionsList:visible section:last-child > button");
    await p.waitForSelector("#url");
    console.log(JSON.stringify(errors));
    assert.equal(errors.length,0);
    console.log("Settings layout PASS, seven languages and four desktop viewports");
  } finally { await context.close(); }
})();