// Each profile owns its symbols. Permission to load the external widget stays local.
const marketTape=(()=>{
  const choices=["NASDAQ:AAPL","NASDAQ:MSFT","NASDAQ:NVDA","NASDAQ:TSLA","NASDAQ:GOOGL",
    "NASDAQ:AMZN","NASDAQ:META","NYSE:IBM","SIX:NESN","SIX:ROG","SIX:NOVN","SIX:UBSG",
    "FX:USDCHF","FX:EURCHF","FX:EURUSD","BINANCE:BTCUSDT","BINANCE:ETHUSDT","OANDA:XAUUSD"];
  const rubPairs=["FX_IDC:USDRUB","FX_IDC:EURRUB","FX_IDC:CHFRUB","FX_IDC:CNYRUB","FX_IDC:RUBUSD"];
  const normalize=s=>s==="FX:RUBUSD"?"FX_IDC:RUBUSD":s;
  const world=[
    "NASDAQ:AAPL","NASDAQ:MSFT","NASDAQ:NVDA","NASDAQ:GOOGL","NASDAQ:AMZN",
    "NASDAQ:META","NASDAQ:TSLA","NYSE:JPM","NYSE:LLY","NYSE:XOM",
    "SIX:NESN","SIX:NOVN","SIX:UBSG","SIX:ZURN","SIX:ABBN",
    "TSE:7203","TSE:6758","TWSE:2330","KRX:005930","HKEX:700","HKEX:9988",
    "EURONEXT:ASML","XETR:SAP","EURONEXT:MC","LSE:SHEL"
  ];
  const approved=new Set();
  const valid=s=>typeof s==="string" && /^(?:[A-Z0-9_]{1,24}:)?[A-Z0-9][A-Z0-9_.!-]{0,29}$/.test(s);
  function check(profile){
    const t=profile.tape;
    if(!t || !Array.isArray(t.symbols) || t.symbols.length>10 || !t.symbols.every(valid)){
      delete profile.tape;
      return;
    }
    profile.tape={enabled:t.enabled===true,symbols:[...new Set(t.symbols.map(normalize))]};
  }
  async function permission(symbols,allow,kind="tape"){
    const list=(kind==="tape"?"":kind+":")+symbols.join(",");
    if(allow)approved.add(list);
    if(approved.has(list) && !allow)return true;
    try {
      const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(list));
      const id=key+".tv."+Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,"0")).join("");
      if(allow)localStorage.setItem(id,"yes");
      return localStorage.getItem(id)==="yes";
    }catch{return approved.has(list);}
  }
  function validate(p){
    if(p.version!==1 || !Array.isArray(p.symbols) || p.symbols.length>(p.heat===true?25:10) || !p.symbols.every(valid))throw Error(tr(p.heat?"heatInvalid":"tvInvalid"));
    return {view:"tradingview",version:1,...(p.history===true?{history:true}:{}),...(p.heat===true?{heat:true}:p.yahoo===true?{yahoo:true}:{}),symbols:[...new Set(p.symbols.map(normalize))]};
  }
  function widget(type,config,title,locale){
    const frame=document.createElement("iframe");
    frame.title=title;
    frame.referrerPolicy="no-referrer";
    frame.setAttribute("sandbox","allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox");
    frame.src="https://www.tradingview-widget.com/embed-widget/"+type+"/?locale="+encodeURIComponent(locale)+"#"+encodeURIComponent(JSON.stringify(config));
    return frame;
  }
  const data=g=>g.plugin || g;
  const kind=g=>g.plugin ? (g.plugin.heat?"heat":"group") : "tape";
  const provider=g=>kind(g)==="group" && usesYahoo(g)?"yahoo":kind(g);
  const usesYahoo=g=>!!(g.plugin?.history || g.plugin?.heat || g.plugin?.yahoo);
  const present=g=>current().tape===g || current().groups.includes(g);
  let moving;
  function stopMove(){
    moving=null;
    document.body.classList.remove("tvMoving");
    document.querySelectorAll(".tvDrop").forEach(el=>el.classList.remove("tvDrop","tvBelow"));
  }
  function grip(g,symbol){
    const handle=preferenceNode("span","⠿","tvGrip");
    handle.title=tr("moveGroups")+" · "+symbol;
    handle.draggable=true;
    handle.ondragstart=e=>{
      moving={g,symbol};
      e.dataTransfer.effectAllowed="copyMove";
      e.dataTransfer.setData("text/plain",symbol);
      document.body.classList.add("tvMoving");
    };
    handle.ondragend=stopMove;
    return handle;
  }
  function acceptMoves(card,container,g){
    function place(e){
      if(!moving)return;
      const {g:source,symbol}=moving;
      const list=data(g).symbols;
      if(!present(source)||!present(g)||
        !data(source).symbols.includes(symbol)||
        (source!==g && (list.length>=(kind(g)==="heat"?25:10) || list.includes(symbol))))return;
      if(kind(g)!=="group")return source===g ? undefined : list.length;
      const rows=Array.from(container.children);
      const index=rows.findIndex(row=>{
        const rect=row.getBoundingClientRect();
        return e.clientY<rect.top+rect.height/2;
      });
      return index<0?list.length:index;
    }
    card.addEventListener("dragover",e=>{
      const i=place(e);
      if(i===undefined)return;
      e.preventDefault();
      e.dataTransfer.dropEffect="move";
      const row=kind(g)==="group" ? container.children[i] || container.lastElementChild || container : card;
      if(moving.mark!==row)moving.mark?.classList.remove("tvDrop","tvBelow");
      moving.mark=row;
      row.classList.add("tvDrop");
      row.classList.toggle("tvBelow",i===data(g).symbols.length);
    });
    card.addEventListener("dragleave",e=>{
      if(moving && !card.contains(e.relatedTarget) && card.contains(moving.mark||null))
        moving.mark.classList.remove("tvDrop","tvBelow");
    });
    card.addEventListener("drop",e=>{
      const i=place(e);
      if(i===undefined)return;
      e.preventDefault();
      const {g:source,symbol}=moving;
      stopMove();
      const from=data(source).symbols,to=data(g).symbols;
      const old=from.indexOf(symbol);
      const index=source===g && old<i?i-1:i;
      if(source===g && old===index)return;
      from.splice(old,1);
      to.splice(index,0,symbol);
      if(from.length)permission(from,true,provider(source));
      // Moving across providers requires consent to share the new list.
      if(usesYahoo(source)===usesYahoo(g))permission(to,true,provider(g));
      commit();
    });
  }
  function mount(card,g){
    const {symbols}=g.plugin;
    const container=preferenceNode("div","","tvCards");
    card.querySelector(".top small").textContent=symbols.length;
    card.append(container);
    const heat=g.plugin.heat;
    if(!symbols.length){
      acceptMoves(card,container,g);
      container.append(button(tr("add")+" · "+tr(heat?"heatTitle":"tvGroup"),()=>editor(g)));
      return;
    }
    const load=()=>{
      if(!container.isConnected)return;
      container.replaceChildren();
      acceptMoves(card,container,g);
      if(usesYahoo(g))return marketMap.mount(container,g,grip);
      for(const symbol of symbols){
        const frame=widget("mini-symbol-overview",{
          symbol,width:"100%",height:"100%",dateRange:"1D",isTransparent:false,noTimeScale:true,
          colorTheme:document.body.classList.contains("night")?"dark":"light",chartOnly:false
        },symbol,language==="zh-CN"?"zh_CN":language);
        frame.loading="lazy";
        const row=preferenceNode("div","","tvRow");
        row.append(grip(g,symbol),frame);
        container.append(row);
      }
    };
    permission(symbols,false,provider(g)).then(ok=>{
      if(!container.isConnected)return;
      if(ok)return load();
      container.append(preferenceNode("p",symbols.join(", ")),preferenceNode("p",tr(heat?"heatNotice":usesYahoo(g)?"chartCache":"tvNotice")),
        button(tr("tileAllow"),()=>{permission(symbols,true,provider(g));load()}));
    });
  }
  function editor(g,group=!!g,heat=!!g?.plugin?.heat){
    const limit=heat?25:10;
    const profile=current(),old=group?g?.plugin:profile.tape;
    modal(tr(heat?"heatTitle":group?"tvGroup":"tvTitle"),'<div class="tvConfig">'+(group?nameField(g || {name:heat?tr("heatTitle"):"TradingView"}):'<label class="tvToggle"><span></span><input type="checkbox" id="tvOn"></label>')+
      (group?'<label class="tvToggle">'+tr("tvHistory")+'<input id="tvHistory" type="checkbox"></label>':"")+
      (group&&!heat?'<label class="tvToggle">Yahoo Finance · '+tr("pfTitle")+'<input id="tvYahoo" type="checkbox"></label>':"")+
      '<label>'+tr("tickers")+'<textarea id="tvSymbols" rows="3" maxlength="600" placeholder="NASDAQ:AAPL, SIX:NESN, FX:USDCHF"></textarea></label>'+
      '<div class="tvCaption"><span>'+tr(heat?"heatChoices":"tvChoices")+'</span><output id="tvCount"></output></div>'+
      '<div id="tvChoices"></div><small>'+tr(heat?"heatNotice":"tvNotice")+'</small></div>',()=>{
        if(profile!==current())return;
        const symbols=read();
        if(group){
          if(!symbols.length)throw Error(tr(heat?'heatInvalid':'tvInvalid'));
          const plugin=validate({version:1,symbols,heat,history:$("#tvHistory").checked,yahoo:!!$('#tvYahoo')?.checked}),name=titleValue();
          if(g)Object.assign(g,{name,plugin});
          else profile.groups.push({syncId:crypto.randomUUID(),name,plugin,type:"wallet",color:2,links:[]});
          permission(symbols,true,provider({plugin}));
          resetView();
          commit();
          return;
        }
        if((on.checked && !symbols.length)||symbols.length>10 || !symbols.every(valid))throw Error(tr("tvInvalid"));
        if(!symbols.length)delete profile.tape;
        else profile.tape={enabled:on.checked,symbols};
        if(on.checked)permission(symbols,true);
        commit();
      },tr("save"),g?()=>confirmChange(tr("delGroup"),g.name,()=>{
        if(profile.groups.includes(g))profile.groups.splice(profile.groups.indexOf(g),1);
        commit();
      }):null);
    const on=$("#tvOn"),input=$("#tvSymbols"),list=$("#tvChoices");
    const history=$("#tvHistory");
    if(history)history.checked=!!old?.history;
    const yahoo=$("#tvYahoo");
    const gold=button(tr("goldSwap"),()=>{
      input.value=read().map(s=>s==="OANDA:XAUUSD"?"COMEX:GC1!":s).join(", ");
      sync();
    });
    gold.id="goldSwap";
    input.parentElement.after(gold);
    history?.addEventListener("change",sync);
    yahoo?.addEventListener("change",sync);
    if(yahoo){
      yahoo.checked=!!old?.yahoo;
      yahoo.onchange=history.onchange=()=>{
        yahoo.closest("label").hidden=history.checked;
        $(".tvConfig small").textContent=tr(history.checked||yahoo.checked?"chartCache":"tvNotice");
      };
      yahoo.onchange();
    }
    if(on)$(".tvToggle span").textContent=tr("tvShow")+" · "+displayName(profile);
    if(on)on.checked=old?.enabled ?? true;
    input.value=old?.symbols.join(", ") || "";
    const read=()=>[...new Set(input.value.toUpperCase().split(/[,;\s]+/).filter(Boolean).map(normalize))];
    function sync(){
      const values=read();
      gold.hidden=!(heat||history?.checked||yahoo?.checked)||!values.includes("OANDA:XAUUSD");
      $("#tvCount").textContent=values.length+" / "+limit;
      for(const b of list.children){
        const picked=values.includes(b.value);
        b.setAttribute("aria-pressed",String(picked));
        b.disabled=!picked && values.length>=limit;
      }
      $("#error").textContent=values.length>limit?tr(heat?"heatInvalid":"tvInvalid"):"";
    }
    const presets=heat?choices.filter(s=>!["SIX:ROG","OANDA:XAUUSD","BINANCE:BTCUSDT","BINANCE:ETHUSDT"].includes(s)).concat("SIX:ROP","COINBASE:BTCUSD","COINBASE:ETHUSD"):choices;
    for(const symbol of [...presets,...rubPairs]){
      const b=button(symbol.split(":")[1],()=>{
        const values=read();
        input.value=(values.includes(symbol)?values.filter(v=>v!==symbol):values.concat(symbol)).join(", ");
        sync();
      });
      b.value=b.title=symbol;
      list.append(b);
    }
    if(heat){
      let previous=null;
      const fill=button(tr("world25"),()=>{
        if(previous===null){
          previous=input.value;
          input.value=world.join(", ");
          fill.textContent=tr("worldUndo");
        }else{
          input.value=previous;
          previous=null;
          fill.textContent=tr("world25");
        }
        sync();
      });
      fill.id="world25";
      $("#tvCount").before(fill);
    }
    input.oninput=sync;
    sync();
  }
  const knownTickers=new Map([...choices,...rubPairs,...world].map(s=>[s.split(":")[1],s]));
  function quickTickers(t){
    const box=preferenceNode("div","","tvQuick");
    const input=document.createElement("input");
    input.id="tickerInput";
    input.autocomplete="off";
    input.spellcheck=false;
    input.placeholder="TSLA NVDA, MSFT";
    input.title=tr("tickerQuick");
    input.setAttribute("aria-label",input.title);
    const feedback=preferenceNode("small");
    feedback.setAttribute("role","status");
    const submit=button(tr("tickerQuick"),add,"plus");
    const canonical=s=>normalize(knownTickers.get(s) || s);
    function draft(){
      const seen=new Set(t.symbols.map(canonical));
      const extra=[];
      for(const word of input.value.toUpperCase().split(/[,;\s]+/).filter(Boolean)){
        const symbol=canonical(word);
        if(!seen.has(symbol))extra.push(symbol);
        seen.add(symbol);
      }
      return extra;
    }
    function count(){
      const extra=draft();
      const total=t.symbols.length+extra.length;
      const bad=extra.find(s=>!valid(s));
      const duplicate=input.value.trim() && !extra.length;
      feedback.textContent=bad ? tr("tvInvalid") : duplicate ? tr("tickerExists") : total+" / 10";
      submit.disabled=!!bad || !extra.length || total>10;
      input.setAttribute("aria-invalid",String(!!bad || total>10));
    }
    function add(){
      count();
      if(submit.disabled || !box.isConnected || current().tape!==t)return;
      t.symbols.push(...draft());
      permission(t.symbols,true);
      expanded=true;
      commit();
      $("#tickerInput")?.focus();
    }
    input.oninput=count;
    input.onkeydown=e=>{
      e.stopPropagation();
      if(e.key==="Enter" && !e.isComposing){e.preventDefault();add()}
      if(e.key==="Escape"){input.value="";count()}
    };
    box.append(input,feedback,submit);
    count();
    return box;
  }
  let rendered="",shownTape,expanded=false;
  function show(night){
    const t=current()?.tape;
    let bar=$("#marketTape");
    if(!t?.enabled){
      shownTape=undefined;expanded=false;
      bar?.remove();rendered="";return;
    }
    const locale=language==="zh-CN"?"zh_CN":language;
    const signature=JSON.stringify([locale,night,t.symbols]);
    if(bar && shownTape===t && rendered===signature)return;
    if(shownTape!==t)expanded=false;
    shownTape=t;
    rendered=signature;
    bar?.remove();
    bar=preferenceNode("div");
    bar.id="marketTape";
    $("main > nav").after(bar);
    const slot=preferenceNode("div","","tvSlot");
    bar.replaceChildren(slot,button(tr("tvTitle"),()=>editor(),"edit"));
    const load=()=>{
      if(!slot.isConnected)return;
      acceptMoves(bar,bar,t);
      if(!t.symbols.length){
        bar.classList.add("arrange");
        slot.replaceChildren(preferenceNode("span",tr("tvTitle")),quickTickers(t));
        return;
      }
      const toggle=button(tr("tvMove"),()=>{expanded=!expanded;draw()}, "grid");
      toggle.id="tvArrange";
      bar.append(toggle);
      function draw(){
        toggle.setAttribute("aria-pressed",String(expanded));
        bar.classList.toggle("arrange",expanded);
        if(expanded){
          slot.replaceChildren(...t.symbols.map(symbol=>{
            const chip=grip(t,symbol);
            chip.textContent="⠿ "+symbol.split(":").pop();
            return chip;
          }),quickTickers(t));
        }else slot.replaceChildren(frame);
      }
      const config={
        symbols:t.symbols.map(proName=>({proName,title:proName.split(":").pop()})),
        showSymbolLogo:true,colorTheme:night?"dark":"light",displayMode:"regular",
        width:"100%",height:44,utm_medium:"widget",utm_campaign:"ticker-tape"
      };
      const frame=widget("ticker-tape",config,tr("tvTitle"),locale);
      draw();
    };
    if(!t.symbols.length)return load();
    permission(t.symbols).then(ok=>{
      if(!slot.isConnected)return;
      if(ok)return load();
      const allow=button(tr("tileAllow"),()=>{permission(t.symbols,true);load();});
      const note=preferenceNode("span",tr("tvTitle")+" · "+t.symbols.map(s=>s.split(":").pop()).join(", "));
      note.title=tr("tvNotice");
      slot.append(note,allow);
    });
  }
  return {editor,check,show,validate,mount,stopMove,dragged:()=>moving?.symbol,valid,normalize};
})();
