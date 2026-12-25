// Only the encrypted envelope belongs to state. Decrypted rows live in this tab.
const vault = (() => {
  const sessions = new Map();
  const minimumLength = 4;
  const idle = 5 * 60 * 1000;
  let last = 0, timer, revision = 0;
  const encode = bytes => {
    let s = "";
    for (const byte of new Uint8Array(bytes)) s += String.fromCharCode(byte);
    return btoa(s);
  };
  const decode = text => Uint8Array.from(atob(text), ch => ch.charCodeAt(0));
  // Version 1 fixes the KDF parameters. Never use a work factor supplied by a file.
  async function derive(password, salt) {
    const material = await crypto.subtle.importKey("raw",
      new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({name:"PBKDF2", salt, iterations:600000, hash:"SHA-256"},
      material, {name:"AES-GCM", length:256}, false, ["encrypt","decrypt"]);
  }
  async function seal(links, key, salt) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const bytes = new TextEncoder().encode(JSON.stringify(links));
    const data = await crypto.subtle.encrypt({name:"AES-GCM",iv}, key, bytes);
    return {v:1, salt, iv:encode(iv), data:encode(data),
      ...(Array.isArray(links) ? (links.some(link => link.folder === true || appLinks.matches(link.url))?{format:3}:{}) : {format:3,portfolio:true})};
  }
  function clearDialog() {
    if (!dialog.hasAttribute("data-private")) return;
    dialog.removeAttribute("data-private");
    fields.replaceChildren();
    actions.replaceChildren();
    $("form").onsubmit = null;
  }
  dialog.addEventListener("close", () => { if (!dialog.open) clearDialog(); });
  function closeAll() {
    revision++;
    sessions.clear();
    clearTimeout(timer);
    if (dialog.hasAttribute("data-private")) {
      clearDialog();
      dialog.close();
    }
  }
  function expire() {
    const remaining = idle - (Date.now() - last);
    if (remaining > 0) {
      clearTimeout(timer);
      timer = setTimeout(expire,remaining);
      return;
    }
    closeAll();
    render();
  }
  function activity(e) {
    if (!sessions.size || !e.isTrusted) return;
    if (Date.now() - last >= idle) {
      e.preventDefault();
      e.stopImmediatePropagation();
      expire();
    } else last = Date.now();
  }
  for (const event of ["pointerdown","pointermove","keydown","wheel","click"]) {
    document.addEventListener(event, activity, true);
  }
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && sessions.size) expire();
  });
  window.addEventListener("pagehide", () => {
    const redraw = sessions.size;
    closeAll();
    if (redraw) render();
  });
  function sync() {
    for (const [g,session] of sessions) {
      if (!current().groups.includes(g) || g.vault !== session.envelope) sessions.delete(g);
    }
    if (!sessions.size) clearTimeout(timer);
  }
  async function submit(work) {
    const save = $("#actions .primary");
    if (!save || save.disabled) return;
    const stamp = revision;
    save.disabled = true;
    const valid = () => dialog.open && save.isConnected && stamp === revision;
    try {
      if (!globalThis.crypto?.subtle) throw Error(tr("vaultUnavailable"));
      await work(valid);
    } catch (error) {
      if (valid()) $("#error").textContent = error.message;
    } finally {
      save.disabled = false;
    }
  }
  function unlock(g) {
    modal(tr("vaultOpen") + " · " + displayName(g),
      '<label>'+tr("vaultPass")+'<input type="password" required id="vaultPass" autocomplete="off"></label>',
      () => submit(async valid => {
        const box = g.vault;
        let key, list;
        try {
          key = await derive($("#vaultPass").value, decode(box.salt));
          const bytes = await crypto.subtle.decrypt({name:"AES-GCM",iv:decode(box.iv)},key,decode(box.data));
          list = JSON.parse(new TextDecoder().decode(bytes));
          const {vault, ...metadata} = g;
          if(box.portfolio===true)list=portfolio.validate(list);
          else checkProfile({name:"private",groups:[{...metadata,links:list}]});
        } catch {
          throw Error(tr("vaultError"));
        }
        if (!valid() || !current().groups.includes(g) || box !== g.vault) return;
        sessions.set(g,{key,list,envelope:box});
        last = Date.now();
        expire();
        clearDialog();
        dialog.close();
        render();
      }),tr("vaultOpen"));
    dialog.dataset.private = "";
  }
  function advice(){
    return '<small class="passwordAdvice">'+tr("passwordAdvice")+'<span>AES-256-GCM · PBKDF2-SHA256 · '+(600000).toLocaleString(language)+'</span></small>';
  }
  function options(g,finance=false) {
    const on = !!g?.vault;
    const label = preferenceNode("label",tr("vaultGroup"));
    const toggle = document.createElement("input");
    toggle.type = "checkbox";
    toggle.id = "vaultEnabled";
    toggle.checked = on;
    toggle.disabled = on && !sessions.has(g);
    label.prepend(toggle," ");
    const details = preferenceNode("div","","vaultOptions");
    const info = preferenceNode("small",tr(on ? (finance?"pfPlain":"vaultPlain") : "vaultHint"));
    details.append(info);
    if (!on) {
      details.insertAdjacentHTML("beforeend",advice());
      for (const id of ["vaultPass","vaultRepeat"]) {
        const row = preferenceNode("label",tr(id));
        const input = document.createElement("input");
        Object.assign(input,{id,type:"password",minLength:minimumLength});
        input.autocomplete = "new-password";
        row.append(input);
        details.append(row);
      }
    }
    toggle.onchange = () => {
      details.hidden = toggle.checked === on;
      for (const input of details.querySelectorAll("input")) input.disabled = details.hidden;
      if (!details.hidden) details.querySelector("input")?.focus();
    };
    toggle.onchange();
    fields.append(label,details);
    dialog.dataset.private = "";
  }
  function change(g, save) {
    if ($("#vaultEnabled").checked === !!g?.vault) return save();
    if (g?.vault) {
      const session = sessions.get(g);
      if (!session) throw Error(tr("vaultOpen"));
      return save({vault:undefined, links:session.list});
    }
    return submit(async valid => {
      const password = $("#vaultPass").value;
      if (Array.from(password.trim()).length < minimumLength || password !== $("#vaultRepeat").value) throw Error(tr("vaultHint"));
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const key = await derive(password,salt);
      const box = await seal(g?.links || [], key, encode(salt));
      if (valid()) save({vault:box, links:[], demo:false});
    });
  }
  function update(g, old, item, onSaved) {
    const session = sessions.get(g);
    if (!session) return;
    const list = session.list.slice();
    if (old) {
      const i = list.indexOf(old);
      if (i < 0) return;
      if (item) list[i] = {...old,...item,demo:false};
      else list.splice(i,1);
    } else list.push({...item,color:g.color});
    submit(async valid => {
      const box = await seal(list,session.key,session.envelope.salt);
      if (!valid() || sessions.get(g) !== session || !current().groups.includes(g)) return;
      const previous = g.vault;
      g.vault = box;
      try { await saveLocal(state); }
      catch (err) { g.vault = previous; throw err; }
      session.envelope = box;
      session.list = list;
      jsonSync.changed();
      if(onSaved){
        render();
        if(valid())onSaved();
        return;
      }
      clearDialog();
      dialog.close();
      render();
    });
  }
  // Persist only the envelope for a locked portfolio, even while editing it.
  function savePortfolio(g,name,plugin,secure){
    const profile=current(),session=sessions.get(g);
    return submit(async valid=>{
      if(g?.vault && !session)throw Error(tr("vaultOpen"));
      let box;
      if(secure){
        let key=session?.key,salt=session?.envelope.salt;
        if(!key){
          const password=$("#vaultPass").value;
          if(Array.from(password.trim()).length<minimumLength || password!==$("#vaultRepeat").value)throw Error(tr("vaultHint"));
          const bytes=crypto.getRandomValues(new Uint8Array(16));
          key=await derive(password,bytes);
          salt=encode(bytes);
        }
        box=await seal(plugin,key,salt);
      }
      if(!valid() || profile!==current() || (g && (!profile.groups.includes(g)||sessions.get(g)!==session)))return;
      const next={...(g||{syncId:crypto.randomUUID(),type:"wallet",color:2,links:[]}),name};
      delete next.plugin;
      delete next.vault;
      if(box)next.vault=box;
      else next.plugin=plugin;
      const groups=g?profile.groups.map(item=>item===g?next:item):profile.groups.concat(next);
      await saveLocal({...state,profiles:state.profiles.map(p=>p===profile?{...profile,groups}:p)});
      profile.groups=groups;
      if(session && box && sessions.get(g)===session){
        sessions.delete(g);
        sessions.set(next,{...session,list:plugin,envelope:box});
      }
      jsonSync.changed();
      if(valid()){clearDialog();dialog.close();}
      render();
    });
  }
  function mount(g,card,top) {
    const session = sessions.get(g);
    const count = top.querySelector("small");
    if (!session) {
      count.remove();
      const open = settingAction(tr("vaultOpen"),()=>unlock(g),"lock");
      open.className = "vaultOpen";
      card.append(open);
      return;
    }
    count.textContent = session.list.length;
    const lock = button(tr("vaultLock"),()=>{ sessions.delete(g);sync();render(); },"lock","vaultLock");
    top.insertBefore(lock,top.querySelector(".editGroup"));
    if(g.vault.portfolio)return portfolio.mount(card,g,session.list);
    const filter=$("#query").value.trim().toLowerCase();
    const shown=filter.startsWith("#") ? session.list.filter(l=>tagMatch(l,filter)) : session.list;
    count.textContent=shown.length;
    for (const link of shown) {
      const row = preferenceNode("div","","row privateRow");
      const a = document.createElement("a");
      a.href = link.url;
      a.rel = "noopener noreferrer";
      a.draggable = false;
      const app=appLinks.parse(link.url);
      if (!app && link.newWindow) a.target = "_blank";
      const title = preferenceNode("b",displayName(link));
      if (!link.hideUrl) title.append(preferenceNode("em",link.folder === true ? folderPath(link.url) : app ? app.detail : new URL(link.url).host));
      const badge=preferenceNode("span",link.emoji || "🔒","badge");
      if(app && !link.emoji)badge.innerHTML=appLinks.svg(app.key);
      a.append(badge,title);
      if (link.folder === true) bindFolder(a,link);
      row.append(link.searchBox===true ? searchBookmarks.mount(link) : a,button(tr("edit"),()=>linkForm(g,link),"edit","edit"),
        button(tr("delete"),()=>removeLink(g,link),"trash","removeLink"));
      showLinkTags(row.firstElementChild,link);
      linkKeys.bind(row,link);
      card.append(row);
    }
  }
  return {advice,sync,options,change,mount,update,clearDialog,savePortfolio,unlock,portfolio:g=>sessions.get(g)?.list,openLinks:g=>g.vault.portfolio ? [] : sessions.get(g)?.list || [],open:g=>sessions.has(g)};
})();
