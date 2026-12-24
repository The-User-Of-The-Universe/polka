  function publicPageUrl(url) {
    const host = url.hostname.replace(/\.$/, "");
    return url.protocol === "https:" && !url.username && !url.password &&
      !url.port &&
      /^[a-z0-9.-]+\.[a-z][a-z0-9-]+$/i.test(host) &&
      !/\.(localhost|local|lan|home|internal|intranet|corp|private|test|invalid|example|arpa|onion|localdomain|localnet|mesh|ts\.net)$/i
        .test(host) &&
      !/[?&](?:key|api_?key|token|password|secret|access_token|signature|auth|code)=/i
        .test(url.search);
  }

// Public web clips. Persist the recipe only, never store the downloaded document.
const webClip=(()=>{
  const rows="article.Box-row";
  const cache=new Map(), jobs=new Map();
  const fail=message=>{throw Error(tr(message));};
  function address(input) {
    const u=new URL(urlOf(input));
    if (!publicPageUrl(u)) fail("clipPublic");
    u.hash="";
    return u.href;
  }
  function validate(p) {
    const {selector,limit,layout}=p;
    if(typeof selector!=="string" || !selector.trim() || selector.length>512 ||
       !Number.isInteger(limit) || limit<1 || limit>50 || !["reader","structure"].includes(layout)) fail("clipInvalid");
    try { document.createDocumentFragment().querySelector(selector); } catch {fail("clipInvalid");}
    if(p.policy!==undefined && !["existing","temporary"].includes(p.policy))fail("clipInvalid");
    return {selector:selector.trim(),limit,layout,...(p.dynamic===true?{dynamic:true,...(p.policy?{policy:p.policy}:{})}:{})};
  }
  function access(url,picker=false){
    return {origins:[new URL(url).origin+"/*"],...(picker?{permissions:["scripting"]}:{})};
  }
  async function grant(url,picker=false,dynamicMode=false,feed=false){
    if(!onlineHints.extension) fail("clipExtension");
    const target=access(url,picker || dynamicMode);
    let granted;
    try {
      granted=await chrome.permissions.request(target);
    } catch {
      if(await chrome.permissions.contains(target)) return;
      // Some new-tab contexts cannot show a permission prompt. Keep the editor
      // open and obtain the grant in an ordinary packaged extension page.
      const page=new URL(chrome.runtime.getURL("newtab/permissions.html"));
      page.search=new URLSearchParams({feature:"clip",feed:feed?"1":"0",origin:new URL(url).origin,pick:picker?"1":"0",dynamic:dynamicMode?"1":"0"});
      const tab=await chrome.tabs.create({url:page.href});
      await new Promise(resolve=>{
        const done=id=>{if(id!==tab.id)return;clearTimeout(timer);chrome.tabs.onRemoved.removeListener(done);resolve();};
        const timer=setTimeout(()=>done(tab.id),90000);
        chrome.tabs.onRemoved.addListener(done);
      });
      granted=await chrome.permissions.contains(target);
    }
    if(!granted) fail("permDenied");
  }
  function permission(params){
    const feed=params.get("feed")==="1";
    const dynamicMode=!feed && params.get("dynamic")==="1";
    const url=address(params.get("origin")), picker=!feed && params.get("pick")==="1";
    const heat=new URL(url).hostname==="query1.finance.yahoo.com" && !picker && !dynamicMode;
    modal(tr(feed?"newsFeed":heat?"heatTitle":"clipTitle"),"");
    if(feed) fields.append(preferenceNode("p",tr("feedAccess",new URL(url).hostname)));
    else fields.append(preferenceNode("p",tr(heat?"heatNotice":dynamicMode?"clipReuseInfo":picker?"clipPickHelp":"clipPublic")),preferenceNode("code",new URL(url).origin));
    actions.append(button(tr("grantAccess"),async()=>{
      try {
        if(await chrome.permissions.request(access(url,picker || dynamicMode))) return window.close();
      } catch {}
      $("#error").textContent=tr("permDenied");
    },"","primary"));
    dialog.addEventListener("close",()=>window.close(),{once:true});
  }
  async function page(url){
    const response=await fetch(url,{credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",
      cache:"no-store",signal:AbortSignal.timeout(15000)});
    if(!response.ok || !/^text\/html\b/i.test(response.headers.get("content-type")||"") || !response.body) fail("clipFailed");
    const reader=response.body.getReader(),decoder=new TextDecoder();
    let html="",size=0;
    try {
      for(;;){
        const {done,value}=await reader.read();
        if(done)break;
        if((size+=value.length)>4000000)fail("clipFailed");
        html+=decoder.decode(value,{stream:true});
      }
    } finally {await reader.cancel().catch(()=>{});}
    const template=document.createElement("template");
    template.innerHTML=html+decoder.decode();
    // A template strips the outer html/body tags. Restore them for copied CSS paths.
    const wrapper=template.content.ownerDocument.createDocumentFragment();
    const htmlNode=template.content.ownerDocument.createElement("html"),body=template.content.ownerDocument.createElement("body");
    body.append(template.content);
    htmlNode.append(body);
    wrapper.append(htmlNode);
    return wrapper;
  }
  function link(el,url){
    const raw=el?.getAttribute("href");
    if(!raw || raw.startsWith("#"))return;
    try {
      const to=new URL(raw,url);
      if(!/^https?:$/.test(to.protocol) || to.username || to.password)return;
      const a=document.createElement("a");
      a.href=to.href;a.target="_blank";a.rel="noopener noreferrer";
      return a;
    } catch {}
  }
  const omit="title,head,script,style,noscript,template,form,input,select,textarea,button,iframe,object,embed,canvas,svg,dialog,[hidden],[aria-hidden=true]";
  const safeTags=new Set("ul ol li div article section p h1 h2 h3 h4 h5 h6 table tbody thead tr td th b strong em br blockquote pre code time span small".split(" "));
  function extract(root,p,items=root.querySelectorAll(p.clip.selector)){
    const fragment=document.createDocumentFragment();
    const github=new URL(p.source).hostname==="github.com" && p.clip.layout==="reader";
    let count=0,budget=6000,chars=60000;
    function copy(node,dest,depth){
      if(--budget<0 || depth>40 || chars<=0)return;
      if(node.nodeType===3){
        const value=node.data.replace(/\s+/g," ").slice(0,chars);
        dest.append(value);chars-=value.length;return;
      }
      if(node.nodeType!==1 || node.matches(omit))return;
      const tag=node.localName;
      const target=tag==="a"?link(node,p.source):safeTags.has(tag)?document.createElement(tag):null;
      for(const child of node.childNodes){
        copy(child,target||dest,depth+1);
        if(budget<=0 || chars<=0)break;
      }
      if(target && (tag==="br" || target.textContent.trim()))dest.append(target);
    }
    for(const item of items){
      if(item.closest(omit))continue;
      const block=preferenceNode("div","","clipBlock");
      const heading=github && item.matches(rows) && item.querySelector(":scope > h2 a[href]");
      const repo=heading && link(heading,p.source);
      if(repo){
        repo.textContent=heading.textContent.replace(/\s+/g," ").trim();
        const description=item.querySelector(":scope > p")?.textContent.trim();
        const lang=item.querySelector("[itemprop=programmingLanguage]")?.textContent.trim();
        const stars=item.querySelector('a[href$="/stargazers"]')?.textContent.trim();
        const today=item.querySelector("span.float-sm-right")?.textContent.trim();
        block.append(repo);
        if(description)block.append(preferenceNode("p",description));
        block.append(preferenceNode("small",[lang,stars && "★ "+stars,today].filter(Boolean).join("  ·  ")));
      } else copy(item,block,0);
      if(block.textContent.trim()){fragment.append(block);count++;}
      if(count>=p.clip.limit || budget<=0 || chars<=0)break;
    }
    if(!count)fail("clipMissing");
    return fragment;
  }
  // Runs only on a user-opened tab. Return selectors, never the user's page.
  function selectOnPage(instructions,origin){
    if(location.origin!==origin || !document.body)return null;
    return new Promise(resolve=>{
      const outline=document.createElement("div"),tip=document.createElement("div");
      outline.style.cssText="position:fixed!important;z-index:2147483646!important;pointer-events:none!important;outline:3px solid #00b89e!important;background:#00b89e22!important";
      tip.style.cssText="position:fixed!important;z-index:2147483647!important;pointer-events:none!important;top:10px;left:50%;transform:translateX(-50%);border-radius:12px;padding:12px 20px;background:#102f2d;color:white;font:15px/1.4 system-ui;box-shadow:0 4px 16px #0003";
      tip.textContent=instructions;
      document.body.append(outline,tip);
      const controller=new AbortController(),opts={capture:true,signal:controller.signal};
      const timeout=setTimeout(()=>finish(null),120000);
      let base,selected;
      function finish(value){
        clearTimeout(timeout);controller.abort();outline.remove();tip.remove();resolve(value);
      }
      function show(el){
        if(!el || el===document.documentElement)return;
        selected=el;
        const r=el.getBoundingClientRect();
        Object.assign(outline.style,{top:r.top+"px",left:r.left+"px",width:r.width+"px",height:r.height+"px"});
      }
      // Prefer names that describe content. Ignore framework IDs, state and layout utilities.
      const stable=s=>/^[a-zA-Z_][\w-]{0,55}$/.test(s) &&
        !/(?:\d{4}|[a-f\d]{8}|^(?:css|sc|ember|react|vue|radix|headlessui|generated)[-_]|\b(?:active|hidden|selected|hover|focus|disabled|loading|expanded|open)\b|^(?:tmp-|js-|d-|flex-|col-|text-|color-|p[trblxy]?-\d|m[trblxy]?-\d|f\d$))/i.test(s);
      const semantic=/^(article|li|tr|section|main|aside|h[1-6]|time)$/;
      const memo=new WeakMap();
      function names(el){
        if(memo.has(el))return memo.get(el);
        const tag=CSS.escape(el.localName),list=[];
        if(stable(el.id))list.push("#"+CSS.escape(el.id));
        for(const attr of ["data-testid","data-test","itemprop","role"]){
          const v=el.getAttribute(attr);
          if(v && stable(v))list.push(tag+"["+attr+'="'+v+'"]');
        }
        const cls=Array.from(el.classList).filter(stable).slice(0,4).map(c=>"."+CSS.escape(c));
        const prefix=tag==="div" || tag==="span" ? "" : tag;
        if(cls.length>1)list.push(prefix+cls[0]+cls[1]);
        for(const c of cls)list.push(prefix+c);
        if(semantic.test(tag) || !list.length || tag==="a")list.push(tag);
        memo.set(el,list);
        return list;
      }
      function matches(css,wanted){
        if(css.length>512)return false;
        const found=document.querySelectorAll(css);
        return found.length===wanted.length && wanted.every((el,i)=>found[i]===el);
      }
      function siblings(el){
        const all=Array.from(el.parentElement.children).filter(n=>n.localName===el.localName);
        if(all.length<2)return;
        let best;
        for(const css of names(el)){
          if(css.startsWith("#") || (css===el.localName && !semantic.test(css) && names(el).length>1))continue;
          const group=all.filter(n=>n.matches(css));
          if(group.length<2)continue;
          if(!best || group.length>best.group.length && css!==el.localName)best={css,group};
        }
        return best;
      }
      function short(el,wanted,choices){
        const candidates=choices||names(el);
        for(const css of candidates)if(matches(css,wanted))return css;
        for(let a=el.parentElement,depth=0;a && a!==document.body && depth<7;a=a.parentElement,depth++){
          for(const parent of names(a)){
            if(parent==="div" || parent==="span")continue;
            for(const tail of candidates){
              const css=parent+" "+tail;
              if(matches(css,wanted))return css;
            }
          }
        }
        return "";
      }
      function related(el){
        for(let row=el,depth=0;row && row!==document.body && depth<6;row=row.parentElement,depth++){
          const family=siblings(row);
          if(!family)continue;
          const {group,css}=family;
          if(row===el){
            const many=short(el,group,[css]);
            if(many)return {many,group,row};
          } else {
            for(const part of names(el).filter(n=>!n.startsWith("#"))){
              const groupItems=group.map(n=>n.querySelectorAll(part));
              if(groupItems.some(items=>items.length>1))continue;
              const targets=groupItems.flatMap(items=>Array.from(items));
              if(targets.length<2 || !targets.includes(el))continue;
              const many=short(row,targets,[part,css+" "+part]);
              if(many)return {many,group:targets,row};
            }
          }
        }
      }
      function single(el){
        const exact=short(el,[el]);
        if(exact)return exact;
        const parts=[];
        for(let n=el;n && n!==document.body;n=n.parentElement){
          const parent=n.parentElement;
          const css=names(n).find(s=>!s.startsWith("#")) || CSS.escape(n.localName);
          const peers=Array.from(parent.children).filter(x=>x.matches(css));
          const index=peers.indexOf(n)+1;
          parts.unshift(peers.length>1?":nth-child("+index+" of "+css+")":css);
          if(n!==el && peers.length>1){
            for(const part of names(el)){
              const compact=parts[0]+" "+part;
              if(matches(compact,[el]))return compact;
            }
          }
          const tail=parts.join(" > ");
          if(matches(tail,[el]))return tail;
          const anchor=short(parent,[parent]);
          if(anchor && matches(anchor+" "+tail,[el]))return anchor+" "+tail;
          if(tail.length>490)break;
        }
        return "";
      }
      function choose(){
        if(!selected || selected===document.body || !selected.isConnected || !selected.parentElement)return;
        // A list container represents its repeated cards. Keep an individual
        // click singular and offer the entire set independently.
        let list="";
        if(/^(div|section|ul|ol|tbody|main)$/.test(selected.localName)){
          const children=Array.from(selected.children);
          for(const child of children.slice(0,6)){
            const set=siblings(child);
            if(!set || set.group.length<children.length/2 || !/^(article|li|tr)$/.test(child.localName) &&
              (set.css===child.localName || !child.querySelector("a[href],h2,h3")))continue;
            list=short(child,set.group,[set.css]);
            if(list)break;
          }
        }
        const many=list?"":related(selected)?.many || "";
        const one=list || single(selected);
        finish(one?[one,many]:null);
      }
      window.addEventListener("mousemove",e=>{
        if(base!==e.target){base=e.target;show(base);}
      },opts);
      window.addEventListener("scroll",()=>show(selected),opts);
      window.addEventListener("click",e=>{
        e.preventDefault();e.stopImmediatePropagation();
        if(!selected || e.target!==base)show(e.target);
        choose();
      },opts);
      window.addEventListener("keydown",e=>{
        if(!["Escape","ArrowUp","ArrowDown","Enter"].includes(e.key))return;
        e.preventDefault();e.stopImmediatePropagation();
        if(e.key==="Escape")finish(null);
        else if(e.key==="Enter")choose();
        else if(e.key==="ArrowUp" && selected?.parentElement!==document.body)show(selected?.parentElement);
        else if(e.key==="ArrowDown")show(base);
      },opts);
    });
  }
  async function findOpen(url){
    const tabs=await chrome.tabs.query({url:new URL(url).origin+"/*"});
    const exact=t=>!t.discarded && !t.pendingUrl && t.url?.split("#")[0]===url;
    const home=await chrome.tabs.getCurrent();
    return tabs.find(t=>exact(t) && t.windowId===home?.windowId) || tabs.find(exact);
  }
  async function pick(url,existingOnly){
    const home=await chrome.tabs.getCurrent();
    const existing=await findOpen(url);
    if(!existing && existingOnly)fail("clipClosed");
    const tab=existing || await chrome.tabs.create({url});
    if(existing){
      await chrome.tabs.update(tab.id,{active:true});
      if(home && home.windowId!==tab.windowId)await chrome.windows.update(tab.windowId,{focused:true});
    }
    try {
      for(let i=0;i<150;i++){
        const current=await chrome.tabs.get(tab.id);
        if(current.status==="complete" && current.url && current.url!=="about:blank")break;
        await new Promise(r=>setTimeout(r,150));
      }
      const [out]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:selectOnPage,args:[tr("clipInstructions"),new URL(url).origin]});
      return out.result;
    } finally {
      if(home?.id)await chrome.tabs.update(home.id,{active:true}).catch(()=>{});
      if(existing && home && home.windowId!==tab.windowId)await chrome.windows.update(home.windowId,{focused:true}).catch(()=>{});
    }
  }
  // Executed in the extension's isolated world in the temporary tab. Return
  // bounded visible text and web links, not page markup, controls or storage.
  function visibleBlocks(url,selector,limit,skip,tags){
    if(location.href.split("#")[0]!==url)return null;
    const result=[];
    let nodes=5000,chars=60000;
    function read(el,depth){
      if(--nodes<0 || depth>36 || chars<=0)return;
      if(el.nodeType===3){
        const text=el.data.replace(/\s+/g," ").slice(0,chars);
        chars-=text.length;
        return text;
      }
      if(el.nodeType!==1 || el.matches(skip) || el.isContentEditable ||
        el.checkVisibility?.({visibilityProperty:true,opacityProperty:true})===false && getComputedStyle(el).display!=="contents")return;
      const tag=el.localName;
      const href=tag==="a" && /^https?:$/.test(el.protocol) ? el.href : "";
      const out=[href?"a":tags.includes(tag)?tag:"span",href];
      for(const child of el.childNodes){
        const data=read(child,depth+1);
        if(data)out.push(data);
        if(nodes<=0 || chars<=0)break;
      }
      return out;
    }
    for(const item of document.querySelectorAll(selector)){
      if(item.closest(skip) || !item.getClientRects().length)continue;
      const before=chars,data=read(item,0);
      if(data && chars<before)result.push(data);
      if(result.length>=limit || nodes<=0 || chars<=0)break;
    }
    return result;
  }
  function rebuild(blocks){
    const doc=document.createElement("template").content.ownerDocument;
    function node(item){
      if(typeof item==="string")return doc.createTextNode(item);
      const [tag,href,...children]=item;
      const el=doc.createElement(safeTags.has(tag)||tag==="a"?tag:"span");
      if(tag==="a" && href)el.setAttribute("href",href);
      for(const child of children)el.append(node(child));
      return el;
    }
    return blocks.map(node);
  }
  async function dynamic(p,active){
    const {source,clip}=p;
    const existing=await findOpen(source);
    if(!existing && clip.policy==="existing")fail("clipClosed");
    if(!active())fail("clipFailed");
    const tab=existing || await chrome.tabs.create({url:source,active:false});
    let owned=true;
    const keep=info=>{if(info.tabId===tab.id)owned=false;};
    const close=async()=>{
      if(!owned)return;
      owned=false;
      await chrome.tabs.remove(tab.id).catch(()=>{});
    };
    if(!existing)chrome.tabs.onActivated.addListener(keep);
    if(!existing)window.addEventListener("pagehide",close,{once:true});
    const until=Date.now()+20000;
    let matched=false,previous="";
    try {
      while(Date.now()<until && active() && owned){
        await new Promise(resolve=>setTimeout(resolve,400));
        const info=await chrome.tabs.get(tab.id);
        if(!existing && (info.active || info.pinned)){owned=false;break;}
        if(info.url?.split("#")[0]!==source || !active() || !owned)continue;
        let blocks;
        try {
          const [response]=await chrome.scripting.executeScript({
            target:{tabId:tab.id},func:visibleBlocks,
            args:[source,clip.selector,clip.limit,omit,Array.from(safeTags)]
          });
          blocks=response?.result;
        } catch {continue;} // A navigation may replace the document during load.
        if(!blocks || !owned || !active())continue;
        matched=true;
        if(!blocks.length){previous="";continue;}
        const signature=JSON.stringify(blocks);
        if(signature===previous || Date.now()+500>=until)return extract(null,p,rebuild(blocks));
        previous=signature;
      }
      fail(matched?"clipMissing":"clipFailed");
    } finally {
      chrome.tabs.onActivated.removeListener(keep);
      window.removeEventListener("pagehide",close);
      if(!existing)await close();
    }
  }
  function readClip(p,active){
    if(p.clip.dynamic)return dynamic(p,active);
    return page(p.source).then(root=>extract(root,p));
  }
  function suggest(parent,choose){
    const offer=preferenceNode("div","","clipOffer");
    offer.append(preferenceNode("p",tr("clipReuseInfo")),button(tr("clipTry"),choose));
    parent.append(offer);
  }
  function info(clip){
    return tr(clip.policy==="existing"?"clipExistingInfo":clip.policy==="temporary"?"clipDynamicInfo":"clipReuseInfo");
  }
  function options(){
    const dynamic=$("#clipMode").value==="dynamic",policy=$("#clipPolicy").value;
    if(dynamic && !policy)fail("clipChooseTab");
    return validate({dynamic,policy:policy || undefined,selector:$("#clipSelector").value,limit:$("#clipLimit").valueAsNumber,layout:$("#clipLayout").value});
  }
  function controls(old){
    const source=$("#tileSource"),selector=$("#clipSelector"),status=$("#clipStatus");
    const layout=$("#clipLayout"),limit=$("#clipLimit"),name=$("#name");
    source.rows=1;source.placeholder="https://…";
    selector.value=old?.clip.selector || "";
    limit.value=old?.clip.limit || 10;
    layout.value=old?.clip.layout || "reader";
    const preview=$("#clipPreview");
    preview.dataset.hint=tr("clipTest");
    preview.classList.add("reader");
    const mode=$("#clipMode"),hint=fields.querySelector(".clipControls > small");
    mode.value=old?.clip.dynamic?"dynamic":"static";
    const policy=$("#clipPolicy");
    policy.value=old?.clip.dynamic?old.clip.policy || "temporary":"";
    let revision=0;
    let suggestedName="";
    const clear=()=>{
      revision++;
      preview.replaceChildren();status.textContent="";$("#error").textContent="";
      const dynamic=mode.value==="dynamic";
      policy.parentElement.hidden=!dynamic;
      policy.required=dynamic;
      hint.textContent=dynamic?info({policy:policy.value}):tr("clipPickHelp");

    };
    clear();
    source.oninput=selector.oninput=()=>{
      $("#clipSimilar").hidden=true;
      clear();
    };
    policy.onchange=mode.onchange=layout.onchange=limit.oninput=clear;
    async function run(action){
      const b=action==="pick"?$("#clipPick"):$("#clipTest");
      const token=++revision;
      const active=()=>token===revision && source.isConnected && dialog.open;
      b.disabled=true;
      $("#error").textContent="";
      let attempted=false;
      try{
        const url=address(source.value);
        const dynamicMode=mode.value==="dynamic";
        if(dynamicMode && !policy.value){policy.focus();fail("clipChooseTab");}
        if(action==="pick"){
          await grant(url,true);
          if(!active())return;
          const result=await pick(url,dynamicMode && policy.value==="existing");
          if(!result || !active())return;
          selector.value=result[0];
          if(!name.value || name.value===suggestedName)name.value=suggestedName=new URL(url).hostname;
          const similar=$("#clipSimilar");
          similar.hidden=!result[1];
          similar.onclick=()=>{selector.value=result[1];run("preview");};
        } else {
          options();
          await grant(url,false,dynamicMode);
        }
        if(!active())return;
        const clip=options();
        status.textContent=dynamicMode?tr("clipWait"):"…";
        preview.replaceChildren();
        attempted=true;
        const result=await readClip({source:url,clip},active);
        if(!active())return;
        status.textContent="";
        preview.className="webClip "+clip.layout;
        preview.append(result);
      }catch(err){
        if(active()){
          status.textContent="";
          if(attempted && mode.value==="static"){
            preview.replaceChildren(preferenceNode("p",errorText(err)));
            suggest(preview,()=>{mode.value="dynamic";clear();policy.focus();});
          } else $("#error").textContent=attempted && err.message===tr("clipMissing")?tr("clipRecheck"):errorText(err);
        }
      }finally{b.disabled=false;}
    }
    $("#clipPick").onclick=()=>run("pick");
    $("#clipTest").onclick=()=>run("preview");
  }
  function errorText(e){
    return ["clipChooseTab","clipClosed","clipMissing","clipInvalid","clipExtension","clipPublic","permDenied"].map(trKey=>tr(trKey)).includes(e.message)?e.message:tr("clipFailed");
  }
  function mount(g,body,foot,external,reschedule,consent){
    const p=g.plugin,url=p.source,id=JSON.stringify(p);
    body.classList.add("webClip",p.clip.layout);
    let generation=0;
    function prompt(msg){
      generation++;
      delete body.dataset.next;
      reschedule();
      const allow=button(tr("tileAllow"),async()=>{
        allow.disabled=true;
        try {
          await grant(url,false,p.clip.dynamic);
          if(!body.isConnected)return;
          consent(g,true);
          load(false);
        } catch(err){prompt(errorText(err));}
      });
      body.replaceChildren(preferenceNode("p",p.clip.dynamic?info(p.clip):tr("clipPublic")),preferenceNode("code",url),allow);
      if(msg)body.prepend(preferenceNode("small",msg,"clipError"));
      foot.replaceChildren(external);
    }
    async function load(force){
      const token=++generation;
      delete body.dataset.next;
      foot.replaceChildren(external,button(tr("pluginRefresh"),()=>load(true),"prefUpdate"),button(tr("tileStop"),()=>{
        cache.delete(id);consent(g,false);prompt();
      },"close"));
      const cached=cache.get(id);
      if(cached)body.replaceChildren(cached.data.cloneNode(true));
      else body.textContent="…";
      try{
        if(!onlineHints.extension || !await chrome.permissions.contains(access(url,p.clip.dynamic)))return token===generation && prompt();
        if(token!==generation || !body.isConnected)return;
        if(!force && cached && (!p.seconds || Date.now()<cached.time+p.seconds*1000)) {
          if(p.seconds)body.dataset.next=String(cached.time+p.seconds*1000);
          return;
        }
        if(!jobs.has(id))jobs.set(id,readClip(p,()=>body.isConnected && consent(g) && p===g.plugin).finally(()=>jobs.delete(id)));
        const data=await jobs.get(id);
        if(token!==generation || !body.isConnected)return;
        if(cache.size>=24)cache.delete(cache.keys().next().value);
        cache.set(id,{data,time:Date.now()});
        body.replaceChildren(data.cloneNode(true));
      } catch(err){
        if(token!==generation || !body.isConnected)return;
        if(!cached)body.replaceChildren();
        body.querySelector(".clipOffer")?.remove();
        const message=p.clip.dynamic && err.message===tr("clipMissing") ? tr("clipRecheck") : errorText(err);
        const notice=preferenceNode("div","","clipOffer");
        notice.append(preferenceNode("small",message,"clipError"));
        if(!p.clip.dynamic)suggest(notice,()=>{
          dashboard.editor(g);
          $("#clipMode").value="dynamic";
          $("#clipMode").dispatchEvent(new Event("change"));
          $("#clipPolicy").focus();
        });
        body.prepend(notice);
      }finally{
        if(token===generation && p.seconds && !body.dataset.next)body.dataset.next=String(Date.now()+p.seconds*1000);
        reschedule();
      }
    }
    body.tick=()=>{if(Date.now()>=Number(body.dataset.next))load(true);};
    if(consent(g))queueMicrotask(()=>load(false));else prompt();
  }
  return {controls,options,validate,address,mount,permission,info,grant};
})();
