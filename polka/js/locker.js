// Runs before any dashboard, popup, export or sync code. Only derived AES
// keys live in chrome.storage.session, never a password or decrypted backup.
window.polkaLock = (() => {
  const slot = "polka.v1." + JSON.parse(document.querySelector("#snapshot").textContent).id;
  const session = "polkaUnlock", prefs = slot+".lockMinutes";
  const encoder = new TextEncoder(), decoder = new TextDecoder("utf-8",{fatal:true});
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  function base64(buffer) {
    const a = new Uint8Array(buffer);
    let s = "";
    for (let i=0;i<a.length;i+=8192) s += String.fromCharCode(...a.subarray(i,i+8192));
    return btoa(s);
  }
  const random = size => crypto.getRandomValues(new Uint8Array(size));
  const isBox = x => x?.polkaLocked === 1;
  const minutes = () => Math.max(1,Math.min(1440,Number(localStorage.getItem(prefs)) || 10));
  const get = async () => (await chrome.storage.session.get(session))[session];
  let live, timer, initial, initialRaw, closing = false, lastUpdate = 0;
  const keys = new Map();
  function text(id) {
    const locale = window.polkaLocale;
    return locale.messages[id][["ru","en","de","fr","it","es","zh-CN"].indexOf(locale.active)];
  }
  async function derive(password,salt) {
    const input = await crypto.subtle.importKey("raw",encoder.encode(password),"PBKDF2",false,["deriveBits"]);
    return base64(await crypto.subtle.deriveBits({name:"PBKDF2",salt:bytes(salt),hash:"SHA-256",iterations:600000},input,256));
  }
  async function aes(secret) {
    if (!secret) throw Error(text("masterBad"));
    if (!keys.has(secret)) keys.set(secret,crypto.subtle.importKey("raw",bytes(secret),"AES-GCM",false,["encrypt","decrypt"]));
    return keys.get(secret);
  }
  function algorithm(iv,kind) {
    return {name:"AES-GCM",iv,additionalData:encoder.encode("polka:1:"+kind)};
  }
  async function unseal(box,kind,secret) {
    try {
      if (!isBox(box) || bytes(box.salt).length!==16 || bytes(box.iv).length!==12) throw Error();
      return JSON.parse(decoder.decode(await crypto.subtle.decrypt(algorithm(bytes(box.iv),kind),await aes(secret),bytes(box.data))));
    } catch { throw Error(text("masterBad")); }
  }
  async function seal(data,kind="json",s=live) {
    if (closing) throw Error(text("masterBad"));
    if (!s) return data;
    if (s.until<=Date.now() || closing) throw Error(text("masterBad"));
    const iv=random(12);
    const result=await crypto.subtle.encrypt(algorithm(iv,kind),await aes(s.secret),encoder.encode(JSON.stringify(data)));
    return {polkaLocked:1,salt:s.salt,iv:base64(iv),data:base64(result)};
  }
  async function auxiliary(salt) {
    if (!live || !/^[A-Za-z0-9+/]{22}==$/.test(salt)) return;
    const wrapped=localStorage.getItem(slot+".paired."+salt);
    if (!wrapped) return;
    return unseal(JSON.parse(wrapped),"paired:"+salt,live.secret);
  }
  async function read(data,kind="json",password) {
    if (!isBox(data)) return data;
    if (typeof data.salt!=="string" || data.salt.length!==24) throw Error(text("masterBad"));
    const secret = password !== undefined ? await derive(password,data.salt) :
      live?.salt===data.salt ? live.secret : await auxiliary(data.salt);
    return unseal(data,kind,secret);
  }
  function restart() {
    if (closing) return;
    closing=true;
    clearTimeout(timer);
    keys.clear();
    live=initial=null;
    document.body.hidden=true;
    document.body.inert=true;
    location.reload();
  }
  function plan() {
    clearTimeout(timer);
    timer=setTimeout(check,Math.max(1,live.until-Date.now()));
  }
  async function check() {
    if (!live || closing) return;
    if (Date.now()<live.until) return plan();
    document.documentElement.style.visibility="hidden";
    const current=await get().catch(()=>null);
    if (!current || current.until<=Date.now() || current.secret!==live?.secret) return restart();
    live=current;
    document.documentElement.style.visibility="";
    plan();
  }
  async function remember(s) {
    if (closing) return;
    s.until=Date.now()+minutes()*60000;
    await chrome.storage.session.set({[session]:s});
    await chrome.alarms.create(session,{when:s.until});
    live=s;
    plan();
  }
  async function lock() {
    document.documentElement.style.visibility="hidden";
    await navigator.locks.request(session,()=>chrome.storage.session.remove(session));
    restart();
  }
  function activity(e) {
    if (!live || !e.isTrusted) return;
    if (closing || Date.now()>=live.until) {
      e.stopImmediatePropagation();
      e.preventDefault();
      return check();
    }
    if (Date.now()-lastUpdate<1000) return;
    lastUpdate=Date.now();
    navigator.locks.request(session,async()=>{
      const s=await get();
      if (!s || s.secret!==live?.secret || s.until<=Date.now()) return restart();
      await remember(s);
    }).catch(restart);
  }
  async function gate() {
    const stored=localStorage.getItem(slot);
    let box;
    try {box=JSON.parse(stored);} catch {return;}
    if (!isBox(box)) return;
    if (typeof box.salt!=="string" || box.salt.length!==24) throw Error(text("masterBad"));
    const s=await get();
    if (s?.until>Date.now() && s.salt===box.salt) {
      try {
        initial=await unseal(box,"json",s.secret);
        if (stored!==localStorage.getItem(slot)) return gate();
        initialRaw=stored;
        live=s;
        plan();
        return;
      } catch {}
    }
    if (s && s.until<=Date.now()) await chrome.storage.session.remove(session);
    const popup=document.body.classList.contains("quickSave");
    document.body.replaceChildren();
    document.body.className="masterGate";
    document.body.classList.toggle("gatePopup",popup);
    document.documentElement.lang=window.polkaLocale.active;
    document.title=text("brand")+" · "+text("masterUnlock");
    const theme=matchMedia("(prefers-color-scheme: dark)");
    const updateTheme=()=>document.body.classList.toggle("night",theme.matches);
    updateTheme();
    theme.addEventListener("change",updateTheme);
    function glyph(path) {
      const ns="http://www.w3.org/2000/svg";
      const svg=document.createElementNS(ns,"svg");
      svg.setAttribute("viewBox","0 0 24 24");
      svg.setAttribute("aria-hidden","true");
      const shape=document.createElementNS(ns,"path");
      shape.setAttribute("d",path);
      svg.append(shape);
      return svg;
    }
    const form=document.createElement("form");
    const title=document.createElement("h1");
    const logo=new Image(38,38);
    logo.src="../icons/128.png";
    logo.alt="";
    title.append(logo,text("brand"));
    // Use public bundled landscapes only. Never read profile art before unlock.
    const swiss=["camping","cycling","garden","home-and-family","infrastructure",
      "marina","photography","railway","ski","sports","travel"];
    const canada=Object.keys(window.polkaLocale.messages)
      .filter(k=>/^art_ca-[a-z0-9-]+$/.test(k)).map(k=>k.slice(4));
    const last=localStorage.getItem(slot+".gateScene");
    const pool=(canada.length && Math.random()<0.5 ? canada : swiss).filter(k=>k!==last);
    const scene=pool[Math.floor(Math.random()*pool.length)] || "travel";
    try {localStorage.setItem(slot+".gateScene",scene);} catch {}
    title.style.setProperty("--gate-scene",'url("../covers/'+scene+'.webp")');
    const label=document.createElement("label");
    label.htmlFor="unlockPassword";
    label.textContent=text("masterTitle");
    const field=document.createElement("div");
    field.className="gateField";
    const input=document.createElement("input");
    input.type="password";
    input.required=true;
    input.id="unlockPassword";
    input.autocomplete="current-password";
    input.spellcheck=false;
    input.setAttribute("aria-describedby","gateError");
    const reveal=document.createElement("button");
    reveal.type="button";
    reveal.setAttribute("aria-controls",input.id);
    function visibility(show) {
      input.type=show?"text":"password";
      reveal.title=text(show?"gateHide":"gateShow");
      reveal.setAttribute("aria-label",reveal.title);
      reveal.replaceChildren(glyph(show ?
        "M3 3l18 18M10 5.3a11 11 0 0 1 12 6.7 17 17 0 0 1-3 4M6 6.8A16 16 0 0 0 2 12q5 10 15 5.8M10 10a3 3 0 0 0 4 4" :
        "M2 12Q12 -2 22 12Q12 26 2 12ZM15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0"));
    }
    visibility(false);
    reveal.onclick=()=>{visibility(input.type==="password");input.focus();};
    field.append(glyph("M7 10V7a5 5 0 1 1 10 0v3M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2ZM12 14v3"),input,reveal);
    const submit=document.createElement("button");
    submit.append(text("masterUnlock"),glyph("M4 12h16m-6-6 6 6-6 6"));
    submit.className="primary";
    const error=document.createElement("p");
    error.id="gateError";
    error.setAttribute("role","alert");
    input.oninput=()=>{error.textContent="";input.removeAttribute("aria-invalid");};
    const timerNote=document.createElement("small");
    timerNote.append(glyph("M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2"),
      text("gateIdle").replace("{0}",minutes()));
    form.append(title,label,field,error,submit,timerNote);
    document.body.append(form);
    document.body.hidden=false;
    input.focus();
    form.onsubmit=async e=>{
      e.preventDefault();
      if (submit.disabled) return;
      submit.disabled=reveal.disabled=input.readOnly=true;
      visibility(false);
      form.setAttribute("aria-busy","true");
      try {
        const secret=await derive(input.value,box.salt);
        input.value="";
        await unseal(box,"json",secret);
        await remember({secret,salt:box.salt});
        restart();
      } catch {
        input.value="";
        error.textContent=text("masterBad");
        input.setAttribute("aria-invalid","true");
        form.removeAttribute("aria-busy");
        submit.disabled=reveal.disabled=input.readOnly=false;
        input.focus();
      }
    };
    return new Promise(()=>{});
  }
  async function prepare(password,salt=base64(random(16))) {
    return {salt,secret:await derive(password,salt),until:Date.now()+600000};
  }
  async function unlockFile(box,password,kind="json") {
    const data=await read(box,kind,password);
    if (live && box.salt!==live.salt) {
      const wrapped=await seal(await derive(password,box.salt),"paired:"+box.salt);
      localStorage.setItem(slot+".paired."+box.salt,JSON.stringify(wrapped));
    }
    return data;
  }
  if (chrome.storage?.session) {
    chrome.storage.onChanged.addListener((changes,area)=>{
      if (area!=="session" || !changes[session]) return;
      const s=changes[session].newValue;
      if (!live) {
        if (s && document.querySelector("#unlockPassword") && !document.querySelector("#unlockPassword").form.querySelector("button.primary").disabled) restart();
        return;
      }
      if (s?.secret!==live.secret) return restart();
      live=s;
      plan();
    });
    for (const name of ["pointerdown","pointermove","keydown","wheel","input","touchstart"])
      window.addEventListener(name,activity,true);
    window.addEventListener("pageshow",check);
    window.addEventListener("focus",check);
    document.addEventListener("visibilitychange",check);
    window.addEventListener("storage",e=>{
      if (e.key!==slot) return;
      let box;
      try {box=JSON.parse(e.newValue);} catch {}
      if (isBox(box)!==!!live || (live && box.salt!==live.salt)) restart();
    });
  }
  async function disable() {
    clearTimeout(timer);
    closing=true;
    live=initial=initialRaw=null;
    keys.clear();
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith(slot+".paired.")) localStorage.removeItem(k);
    }
    localStorage.removeItem(prefs);
    try {
      await navigator.locks.request(session,async()=>{
        await chrome.storage.session.remove(session);
        await chrome.alarms.clear(session);
      });
    } finally { location.reload(); }
  }
  return {gate,read,seal,prepare,unlockFile,isBox,lock,minutes,disable,
    consume(){
      if (live && initialRaw!==localStorage.getItem(slot)) { restart(); throw Error(text("masterBad")); }
      const data=initial;
      initial=initialRaw=null;
      return data;
    },
    async enable(s,n){localStorage.setItem(prefs,String(n)); await remember(s || live);},
    async forSalt(data,salt,kind="json") {
      if (!salt || salt===live.salt) return seal(data,kind);
      return seal(data,kind,{...live,salt,secret:await auxiliary(salt)});
    },
    get active(){return !!live || closing;},
    get expired(){return closing || (live && Date.now()>=live.until);}};
})();
