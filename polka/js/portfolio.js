// Position details remain in Polka. Only public symbols and FX pairs reach Yahoo.
const portfolio=(()=>{
  const currencies=["CHF","USD","EUR","RUB","GBP","JPY","CAD","CNY","HKD","AUD","INR","SEK","PLN"];
  const positive=n=>Number.isFinite(n)&&n>0&&n<=1e15;
  // Prices are in the instrument's quote units. Keep the undated opening
  // balance for legacy portfolios until the user supplies its purchase date.
  const rounded=n=>Number(n.toPrecision(14));
  function account(trades,visit){
    let qty=0,avg=null;
    for(const t of trades){
      if(t.side==="sell"){
        if(t.qty>qty)throw Error(tr("pfOversell"));
        const result=avg==null?null:(t.price-avg)*t.qty;
        qty=rounded(qty-t.qty);
        if(!qty)avg=null;
        visit?.(t,qty,result);
      }else{
        const next=rounded(qty+t.qty);
        if(!positive(next))throw Error(tr("pfInvalid"));
        avg=t.price==null || (qty && avg==null)?null:((avg||0)*qty+t.price*t.qty)/next;
        qty=next;
        visit?.(t,qty,null);
      }
    }
    return {qty,...(avg==null?{}:{cost:avg})};
  }
  function entries(r){
    return r.trades||[{side:"buy",at:0,qty:r.qty,price:r.cost??null}];
  }
  function holding(symbol,rows){
    if(!Array.isArray(rows)||!rows.length||rows.length>10000)throw Error(tr("badGroup"));
    const trades=rows.map(t=>{
      if(!["buy","sell"].includes(t?.side)||!Number.isSafeInteger(t.at)||t.at<0||t.at>253402300799||
        !positive(t.qty)||(!positive(t.price)&&!(t.side==="buy"&&t.price==null)))throw Error(tr("pfInvalid"));
      return {...(Number.isSafeInteger(t.order)?{order:t.order}:{}),side:t.side,at:t.at,qty:t.qty,price:t.price??null};
    }).sort(byTime);
    return {symbol,trades,...account(trades)};
  }
  function validate(p){
    if(p?.view!=="portfolio"||![1,2].includes(p.version)||!currencies.includes(p.base)||!Array.isArray(p.positions)||p.positions.length>100)throw Error(tr("badGroup"));
    const seen=new Set();
    const positions=p.positions.map(r=>{
      if(!marketTape.valid(r?.symbol)||seen.has(r.symbol))throw Error(tr("badGroup"));
      seen.add(r.symbol);
      if(r.trades!==undefined)return holding(r.symbol,r.trades);
      if(!positive(r.qty)||(r.cost!=null&&!positive(r.cost)))throw Error(tr("badGroup"));
      return {symbol:r.symbol,qty:r.qty,...(r.cost!=null?{cost:r.cost}:{})};
    });
    const cash=p.cash??[];
    if(!Array.isArray(cash)||cash.length>10000)throw Error(tr("badGroup"));
    const balances=cash.map(c=>{
      if(!currencies.includes(c?.currency)||!Number.isSafeInteger(c.at)||c.at<=0||c.at>253402300799||
        !(c.amount===0||positive(c.amount))||!Number.isSafeInteger(c.order))throw Error(tr("badGroup"));
      return {currency:c.currency,amount:c.amount,at:c.at,order:c.order};
    }).sort(byTime);
    return {view:"portfolio",...(cash.length?{cash:balances}:{}),version:cash.length||positions.some(r=>r.trades)?2:1,base:p.base,positions,...(Number.isInteger(p.rows)&&p.rows>0&&p.rows<=100?{rows:p.rows}:{}),charts:p.charts!==false,trend:p.trend!==false};
  }
  const content=g=>g.vault?vault.portfolio(g):g.plugin;
  function editor(g){
    const p=g?content(g):validate({view:"portfolio",version:1,base:"CHF",positions:[]});
    if(!p)return vault.unlock(g);
    modal(tr("pfTitle"),nameField(g||{name:tr("pfTitle")})+
      '<div class="pfSettings"><label>'+tr("pfBase")+'<select id="pfBase"></select></label>'+
      '<label>'+tr("pfRows")+'<input id="pfRows" type="number" min="0" max="100" step="1" placeholder="0 · '+tr("limit")+'"></label></div>'+
      (g?"":'<label>'+tr("pfInitial")+'<input id="pfInitial" type="number" step="any" min="0" max="1e15"></label>')+
      '<div class="pfOptions"><label><input type="checkbox" id="pfTrend">'+tr("pfTrend")+'</label>'+
      '<label><input type="checkbox" id="pfCharts">'+tr("pfCharts")+'</label></div>'+
      '<small>'+tr("pfPrivacy")+'</small>',()=>{
        if(g && content(g)!==p)throw Error(tr("otherTab"));
        const base=$("#pfBase").value;
        const cash=!g&&$("#pfInitial").value?[{at:nowSeconds(),currency:base,amount:$("#pfInitial").valueAsNumber,order:1}]:p.cash;
        vault.savePortfolio(g,titleValue(),validate({...p,cash,base,rows:$("#pfRows").valueAsNumber,charts:$("#pfCharts").checked,trend:$("#pfTrend").checked}),$("#vaultEnabled").checked);
      },tr("save"),g?()=>confirmChange(tr("delGroup"),g.name,()=>{
        current().groups=current().groups.filter(item=>item!==g);
        commit();
      }):null);
    for(const c of currencies)$("#pfBase").add(new Option(c,c,false,c===p.base));
    $("#pfRows").value=p.rows||"";
    $("#pfCharts").checked=p.charts;
    $("#pfTrend").checked=p.trend;
    vault.options(g,true);
  }
  function localDate(seconds){
    const date=new Date(seconds*1000);
    return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,19);
  }
  const nowSeconds=()=>Math.floor(Date.now()/1000);
  const byTime=(a,b)=>a.at-b.at||(a.order||0)-(b.order||0);
  function nextOrder(p){
    let n=0;
    for(const r of p.positions)for(const t of entries(r))n=Math.max(n,t.order||0);
    for(const t of p.cash||[])n=Math.max(n,t.order||0);
    return n+1;
  }
  function cashEditor(g,index){
    const p=content(g);
    if(!p)return;
    const old=p.cash?.[index];
    function save(item){
      if(content(g)!==p)throw Error(tr("otherTab"));
      const cash=(p.cash||[]).slice();
      if(old)cash.splice(index,1,...(item?[item]:[]));
      else cash.push(item);
      vault.savePortfolio(g,g.name,validate({...p,cash}),!!g.vault);
    }
    modal(tr("pfCash"),'<div class="pfSettings"><label>'+tr("pfCash")+'<input id="pfAmount" type="number" min="0" max="1e15" step="any" required></label>'+
      '<label>'+tr("pfCurrency")+'<select id="pfCurrency"></select></label></div>'+
      '<label>'+tr("pfDate")+'<input id="pfDate" type="datetime-local" step="1" required></label><small>'+tr("pfCashHint")+'</small>',()=>{
        const at=Date.parse($("#pfDate").value)/1000;
        if(at>nowSeconds())throw Error(tr("pfFuture"));
        save({at,currency:$("#pfCurrency").value,amount:$("#pfAmount").valueAsNumber,order:old?.order??nextOrder(p)});
      },tr("save"),old?()=>{
        confirmChange(tr("delete"),old.currency+" "+old.amount,()=>save(null));
        dialog.dataset.private="";
      }:null);
    dialog.dataset.private="";
    for(const c of currencies)$("#pfCurrency").add(new Option(c,c,false,c===(old?.currency||p.base)));
    $("#pfDate").value=localDate(old?.at||nowSeconds());
    $("#pfAmount").value=old?.amount??"";
    $("#pfAmount").focus();
  }
  function journal(g,filter="",page=0){
    const p=content(g);
    if(!p)return;
    modal(tr("pfJournal")+(filter?" · "+filter:""),'<div id="pfLog"></div><small>'+tr("pfLogHelp")+'</small>');
    dialog.dataset.private="";
    const records=[];
    for(const r of p.positions){
      if(filter && filter!==r.symbol)continue;
      let index=0;
      account(entries(r),(t,balance,result)=>records.push({symbol:r.symbol,index:index++,t,balance,result}));
    }
    if(!filter)p.cash?.forEach((t,index)=>records.push({t,index}));
    records.reverse().sort((a,b)=>byTime(b.t,a.t));
    const log=$("#pfLog");
    const fmt=n=>n.toLocaleString(language,{maximumFractionDigits:10});
    for(const {symbol,index,t,balance,result} of records.slice(page*5,page*5+5)){
      if(!symbol){
        const item=button(tr("pfCash"),()=>cashEditor(g,index),"","pfRecord");
        const head=preferenceNode("span");
        head.append(preferenceNode("b",tr("pfCash")),preferenceNode("small",new Date(t.at*1000).toLocaleString(language)));
        item.replaceChildren(head,preferenceNode("b",t.currency+" "+fmt(t.amount)));
        log.append(item);
        continue;
      }
      const b=button(symbol,()=>position(g,symbol,index),"","pfRecord");
      const head=preferenceNode("span"),tail=preferenceNode("span");
      head.append(preferenceNode("b",symbol+" · "+tr(t.side==="buy"?"pfBuy":"pfSell")),
        preferenceNode("small",t.at?new Date(t.at*1000).toLocaleString(language):tr("pfOpening")));
      tail.append(preferenceNode("b",fmt(t.qty)+" × "+(t.price==null?"-":fmt(t.price))),
        preferenceNode("small",(t.price==null?"":fmt(t.qty*t.price)+" · ")+tr("pfBalance")+" "+fmt(balance)));
      if(result!=null)tail.append(preferenceNode("small","P/L "+fmt(result),tone(result)));
      b.replaceChildren(head,tail);
      log.append(b);
    }
    if(records.length>5){
      const nav=preferenceNode("div","","pfNav");
      const prev=button("‹",()=>journal(g,filter,page-1)),next=button("›",()=>journal(g,filter,page+1));
      prev.disabled=!page;next.disabled=(page+1)*5>=records.length;
      nav.append(prev,preferenceNode("span",(page+1)+" / "+Math.ceil(records.length/5)),next);
      fields.append(nav);
    }
    if(filter)actions.append(button(tr("pfJournal"),()=>journal(g)));
    else actions.append(button(tr("pfCash"),()=>cashEditor(g),"","pfSetCash"));
    actions.append(button(tr("pfBuy"),()=>position(g,filter),"","primary"));
    if(p.positions.some(r=>r.qty && (!filter||r.symbol===filter)))
      actions.append(button(tr("pfSell"),()=>position(g,filter,undefined,"sell")));
  }
  function position(g,symbol="",index,side="buy"){
    const p=content(g);
    if(!p)return;
    const old=p.positions.find(r=>r.symbol===symbol);
    const editing=index!==undefined,trade=editing?entries(old)[index]:null;
    function save(ticker,next){
      if(content(g)!==p)throw Error(tr("otherTab"));
      const found=p.positions.find(r=>r.symbol===ticker);
      const list=found?entries(found).slice():[];
      if(next)next.order=editing?trade.order||0:nextOrder(p);
      if(editing)list.splice(index,1,...(next?[next]:[]));
      else list.push(next);
      const positions=p.positions.slice();
      if(!list.length)positions.splice(positions.indexOf(found),1);
      else positions[found?positions.indexOf(found):positions.length]=holding(ticker,list);
      vault.savePortfolio(g,g.name,validate({...p,version:2,positions}),!!g.vault);
    }
    modal(tr("pfTitle")+" · "+displayName(g),
      '<div class="pfSettings"><label>'+tr("pfSymbol")+'<input id="pfSymbol" required maxlength="55" list="pfSymbols" autocomplete="off" placeholder="NASDAQ:AAPL"></label><datalist id="pfSymbols"></datalist>'+
      '<label>'+tr("pfTrade")+'<select id="pfSide"><option value="buy">'+tr("pfBuy")+'</option><option value="sell">'+tr("pfSell")+'</option></select></label></div>'+
      '<label>'+tr("pfDate")+'<input id="pfDate" type="datetime-local" step="1"></label>'+
      '<div class="pfSettings"><label>'+tr("pfQty")+'<input id="pfQty" type="number" min="0" step="any" required autocomplete="off"></label>'+
      '<label>'+tr("pfPrice")+'<input id="pfCost" type="number" min="0" step="any" autocomplete="off"></label></div>'+
      '<small id="pfBalance"></small><small>'+tr("pfCostHint")+'</small>',()=>{
        const ticker=marketTape.normalize($("#pfSymbol").value.trim().toUpperCase());
        const qty=$("#pfQty").valueAsNumber,cost=$("#pfCost").valueAsNumber;
        const at=$("#pfDate").value?new Date($("#pfDate").value).getTime()/1000:0;
        const action=$("#pfSide").value;
        if(!marketTape.valid(ticker)||!positive(qty)||(!Number.isNaN(cost)&&!positive(cost))||
          (at&&!positive(cost))||(!at&&(action==="sell"||trade?.at!==0)))throw Error(tr("pfInvalid"));
        if(at>Date.now()/1000)throw Error(tr("pfFuture"));
        save(ticker,{side:action,qty,at,price:cost||null});
      },tr("save"),editing?()=>{
        confirmChange(tr("delete"),symbol+" · "+trade.qty+" × "+(trade.price??"-"),()=>save(symbol,null));
        dialog.dataset.private="";
      }:null);
    dialog.dataset.private="";
    const input=$("#pfSymbol"),date=$("#pfDate"),select=$("#pfSide");
    for(const r of p.positions)$("#pfSymbols").append(new Option(r.symbol,r.symbol));
    input.value=symbol;
    input.readOnly=editing;
    select.value=trade?.side||side;
    date.required=trade?.at!==0;
    if(date.required)date.value=localDate(trade?.at||Math.floor(Date.now()/1000));
    if(trade){
      $("#pfQty").value=trade.qty;
      $("#pfCost").value=trade.price??"";
    }
    function info(){
      const r=p.positions.find(item=>item.symbol===marketTape.normalize(input.value.trim().toUpperCase()));
      $("#pfBalance").textContent=(r?tr("pfBalance")+" "+r.qty+(r.cost?" · Ø "+Number(r.cost.toPrecision(8)):""):"")+(trade?.at===0?" · "+tr("pfOpening"):"");
      $("#pfCost").required=!!date.value||select.value==="sell";
    }
    date.oninput=input.oninput=select.onchange=info;
    info();
    if(symbol)$("#pfQty").focus();
  }
  // Values in London are commonly quoted in pence. Convert to pounds first.
  const selectedPeriod=new WeakMap();
  async function value(row,base,active,period){
    const q=await marketMap.quote(row.symbol,period);
    if(!q||!active())return null;
    const currency=q.currency==="GBp"?"GBP":q.currency;
    if(currency!=="USDT"&&!/^[A-Z]{3}$/.test(currency||""))return null;
    const fx=currency===base?{price:1,previous:1,points:[]}:await marketMap.quote("FX:"+currency+base,period);
    if(!fx||!(fx.price>0))return null;
    const factor=row.qty/(q.currency==="GBp"?100:1);
    const amount=q.price*factor*fx.price,previous=q.previous*factor*fx.previous;
    return {q,fx,row,currency,unit:q.currency==="GBp"?0.01:1,amount,previous,gain:row.cost==null?null:(q.price-row.cost)*factor*fx.price};
  }
  // Replay cash and securities on the same timeline. An absolute broker
  // balance reconciles prior flows, even when older trades are entered later.
  function series(items,period,checks,rates){
    const daily=period==="1D",events=new Map(),wallets=new Map();
    function event(t,state,field,v){
      if(!events.has(t))events.set(t,[]);
      events.get(t).push([state,field,v]);
    }
    let start=Infinity,first=Infinity;
    for(const [currency,fx] of rates){
      const w={amount:0,rate:daily||!fx.points.length?fx.previous:null,fx};
      wallets.set(currency,w);
      for(const [t,v] of fx.points){
        start=Math.min(start,t);
        event(t,w,"rate",v);
      }
    }
    for(const c of checks){
      first=Math.min(first,c.at);
      event(c.at,wallets.get(c.currency),"cash",c);
    }
    const states=items.map(({q,row,unit,currency})=>{
      const wallet=wallets.get(currency);
      const s={price:daily?q.previous:null,qty:0,unit,wallet};
      for(const [t,v] of q.points){
        start=Math.min(start,t);
        event(t,s,"price",v);
      }
      account(entries(row),(trade,qty)=>{
        first=Math.min(first,trade.at);
        event(trade.at,s,"qty",qty);
        if(trade.at&&trade.price!=null){
          event(trade.at,s,"price",trade.price);
          event(trade.at,wallet,"cash",{order:trade.order,change:(trade.side==="sell"?1:-1)*trade.price*trade.qty*unit});
        }
      });
      return s;
    });
    const out=[],funds=[...wallets.values()];
    function record(){
      if(funds.some(w=>w.amount&&w.rate==null)||states.some(s=>s.qty&&(s.price==null||s.wallet.rate==null)))return;
      const cash=funds.reduce((n,w)=>n+w.amount*w.rate,0);
      out.push(states.reduce((n,s)=>n+s.price*s.wallet.rate*s.qty*s.unit,cash));
    }
    let begun=false;
    for(const t of [...events.keys()].sort((a,b)=>a-b)){
      if(!begun && t>=start && t>=first){
        begun=true;
        if(daily && t>first)record();
      }
      const changes=[];
      for(const [s,field,v] of events.get(t)){
        if(field==="cash")changes.push([s,v]);
        else if(t>=start || field==="qty")s[field]=v;
      }
      changes.sort((a,b)=>(a[1].order||0)-(b[1].order||0));
      for(const [w,c] of changes)w.amount=c.amount??Math.max(0,rounded(w.amount+c.change));
      if(begun)record();
    }
    const cash=funds.reduce((n,w)=>n+w.amount*w.fx.price,0);
    out.push(items.reduce((n,x)=>n+x.amount,cash));
    return {history:out,cash,wallets};
  }
  function spark(values,wide=false){
    const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");
    const w=wide?300:74,h=wide?56:30;
    svg.setAttribute("viewBox","0 0 "+w+" "+h);
    svg.setAttribute("preserveAspectRatio","none");
    svg.setAttribute("aria-hidden","true");
    svg.setAttribute("class","pfSpark "+(wide?"wide ":"")+tone(values.at(-1)-values[0]));
    const lo=Math.min(...values),range=Math.max(...values)-lo;
    const grid=document.createElementNS(ns,"path");
    const columns=wide?10:5,rows=wide?4:3;
    let path="";
    for(let i=1;i<columns;i++)path+="M"+(w*i/columns)+" 0V"+h;
    for(let i=1;i<rows;i++)path+="M0 "+(h*i/rows)+"H"+w;
    grid.setAttribute("d",path);
    grid.setAttribute("class","pfGrid");
    svg.append(grid);
    const line=document.createElementNS(ns,"polyline");
    line.setAttribute("points",values.map((v,i)=>[w*i/(values.length-1),range?h-3-(h-6)*(v-lo)/range:h/2].join(",")).join(" "));
    svg.append(line);
    return svg;
  }
  const tone=n=>n>0?"pfUp":n<0?"pfDown":"";
  function mount(card,g,p=g.plugin){
    const top=card.querySelector(".top"),host=preferenceNode("div","","pfBody");
    const held=p.positions.filter(r=>r.qty>0);
    top.querySelector("small").textContent=held.length;
    const add=()=>position(g);
    top.insertBefore(button(tr("add"),add,"plus","groupAdd"),top.querySelector(".vaultLock,.editGroup"));
    card.append(host);
    let pending,revision=0,period=selectedPeriod.get(g)||'1D';
    const active=()=>card.isConnected && content(g)===p && !document.querySelector(".masterGate:not([hidden])");
    const node=preferenceNode;
    const fxMoney=new Intl.NumberFormat(language,{maximumFractionDigits:2,minimumFractionDigits:2});
    const format=n=>fxMoney.format(n);
    const plus=n=>(n>0?"+":"")+format(n);
    function delta(n,start){
      return plus(n)+(start>0?" ("+plus(n/start*100)+"%)":"");
    }
    let observer;
    function draw(all,rates=new Map()){
      const values=all.filter((x,i)=>p.positions[i].qty>0);
      const scroll=host.querySelector(".pfList")?.scrollTop||0;
      observer?.disconnect();
      host.replaceChildren();
      const full=all.every(Boolean)&&(p.cash||[]).every(c=>rates.get(c.currency)?.price>0);
      host.dataset.period=period;
      host.removeAttribute("aria-busy");
      const count=Math.min(p.rows||values.length,values.length);
      host.style.setProperty("--pf-visible",count);
      host.classList.toggle("pfAligned",!!count && full && p.trend);
      const summary=node("div","","pfSummary");
      const sum=field=>values.reduce((a,x)=>a+x[field],0);
      if(full && (all.length||p.cash)){
        const {history,cash,wallets}=series(all,period,p.cash||[],rates);
        const total=sum("amount")+cash,before=history[0];
        summary.append(node("strong",p.base+" "+format(total)));
        if(cash||p.cash){
          const line=node("div",tr("pfCash")+" · "+format(cash)+" "+p.base,"pfCash");
          line.title=[...wallets].map(([cur,w])=>cur+" "+format(w.amount)).join(" · ");
          summary.append(line);
        }
        if(history.length>1)summary.append(node("div",(period==="1D"?tr("pfDay"):period)+" · "+delta(total-before,before),tone(total-before)));
        else summary.append(node("small",tr("pfMissing")));
        if(values.length&&values.every(x=>x.gain!==null)){
          const gain=sum("gain");
          const earned=node("div",tr("pfOpenGain")+" · "+delta(gain,sum("amount")-gain),tone(gain));
          earned.title=tr("pfCostHint");
          summary.append(earned);
        }
        if(p.trend&&history.length>1){
          summary.append(spark(history,true));
          summary.title=tr("pfValue");
        }
      }else if(all.length||p.cash)summary.append(node("small",tr("pfMissing")));
      if(all.length && (p.charts||p.trend)){
        const periods=node("div","","pfPeriods");
        for(const option of marketMap.periods){
          const b=button(option,()=>{
            if(period===option)return;
            selectedPeriod.set(g,option);
            period=option;
            for(const item of periods.children)item.setAttribute("aria-pressed",String(item===b));
            host.setAttribute("aria-busy","true");
            refresh();
          });
          b.setAttribute("aria-pressed",String(option===period));
          periods.append(b);
        }
        host.append(periods);
      }
      if(all.length||p.cash)host.append(summary);
      const list=node("div","","pfList"),rows=node("div","","pfRows");
      list.append(rows);
      for(const [i,r] of held.entries()){
        const x=values[i],line=button(r.symbol,()=>journal(g,r.symbol),"","pfLine");
        line.replaceChildren();
        const left=node("span"),right=node("span");
        left.append(node("b",r.symbol.split(":").pop()),node("small",r.qty+(x?" × "+Number(x.q.price.toPrecision(7))+" "+x.q.currency:"")));
        right.append(node("b",x?format(x.amount)+" "+p.base:"-"));
        if(x){
          right.append(node("small",plus(x.q.change)+"%",tone(x.q.change)));
          if(x.gain!==null)right.append(node("small","P/L "+plus(x.gain),tone(x.gain)));
          line.title+=" · "+new Date(x.q.time*1000).toLocaleString(language);
        }
        line.append(left);
        if(x&&p.charts&&x.q.points.length)line.append(spark([x.q.previous,...x.q.points.map(pair=>pair[1]),x.q.price]));
        line.append(right);
        rows.append(line);
      }
      host.append(list);
      if(p.rows && p.rows<held.length){
        list.classList.add("scrollLinks");
        list.tabIndex=0;
        list.setAttribute("aria-label",tr("pfRows"));
        const resize=()=>{list.style.maxHeight=rows.getBoundingClientRect().height*p.rows/held.length+"px"};
        resize();
        list.scrollTop=scroll;
        observer=new ResizeObserver(resize);
        observer.observe(rows);
      }
      const tools=node("div","","pfTools");
      tools.append(button(tr("pfAdd"),add,"","pfAdd"));
      tools.append(button(tr("pfJournal"),()=>journal(g),"calendar","pfJournal"));
      host.append(tools);
      if(all.length)host.append(node("small","Yahoo Finance · "+new Date().toLocaleTimeString(language),"pfFoot"));
    }
    function drag(e){
      if(!marketTape.dragged()||!active())return;
      e.preventDefault();
      e.dataTransfer.dropEffect="copy";
      card.classList.add("tvDrop");
    }
    card.addEventListener("dragover",drag);
    card.addEventListener("dragleave",e=>{if(!card.contains(e.relatedTarget))card.classList.remove("tvDrop")});
    card.addEventListener("drop",e=>{
      const symbol=marketTape.dragged();
      if(!symbol||!active())return;
      e.preventDefault();e.stopPropagation();marketTape.stopMove();
      position(g,symbol);
    });
    const cashCurrencies=[...new Set((p.cash||[]).map(c=>c.currency))];
    const fixed={price:1,previous:1,points:[]};
    if(!p.positions.length&&cashCurrencies.every(c=>c===p.base)){draw([],new Map([[p.base,fixed]]));return;}
    const access={origins:[marketMap.origin+"/*"]};
    const approval=key+".pf."+g.syncId;
    async function promptAccess(){
      try{
        await webClip.grant(marketMap.origin);
        if(!active())return;
        localStorage.setItem(approval,"yes");
        refresh();
      }catch{if(active())warn(tr("permDenied"));}
    }
    async function refresh(){
      if(!active())return;
      clearTimeout(pending);
      const run=++revision;
      const valid=()=>run===revision && active();
      if(!document.hidden){
        let ok=false;
        try {ok=localStorage.getItem(approval)==="yes" && await chrome.permissions.contains(access)}catch{}
        if(!valid())return;
        if(!ok){
          draw(p.positions.map(()=>null));
          host.querySelector(".pfSummary").replaceChildren(node("small",tr("pfPrivacy")),button(tr("grantAccess"),promptAccess));
          return;
        }
        const values=await Promise.all(p.positions.map(r=>value(r,p.base,valid,period)));
        if(!valid())return;
        const rates=new Map(values.filter(Boolean).map(x=>[x.currency,x.fx]));
        for(const c of cashCurrencies){
          if(!rates.has(c))rates.set(c,c===p.base?fixed:await marketMap.quote("FX:"+c+p.base,period));
          if(!valid())return;
        }
        draw(values,rates);
      }
      pending=setTimeout(refresh,60000);
    }
    const cleanup=new MutationObserver(()=>{
      if(!card.isConnected){
        clearTimeout(pending);
        observer?.disconnect();
        cleanup.disconnect();
      }
    });
    cleanup.observe($("#groups"),{childList:true});
    queueMicrotask(refresh);
  }
  function charts(container,g,handle,quotes){
    container.replaceChildren();
    g.plugin.symbols.forEach((symbol,i)=>{
      const q=quotes[i];
      const row=preferenceNode("div","","tvRow");
      const body=preferenceNode("div","","sharedChart");
      const info=preferenceNode("span");
      info.append(preferenceNode("b",symbol.split(":").pop()));
      if(q){
        info.append(preferenceNode("div",(q.derived?"≈ ":"")+Number(q.price.toPrecision(7))+" "+q.currency),
          preferenceNode("small",plusPercent(q.change),tone(q.change)));
        body.title=symbol+" · Yahoo Finance · "+new Date(q.time*1000).toLocaleString(language);
      }else{
        info.append(preferenceNode("div",tr("noQuote")));
        body.title=symbol==="OANDA:XAUUSD"?tr("goldSwap"):tr("noQuote");
      }
      body.append(info);
      if(q?.points.length)body.append(spark([q.previous,...q.points.map(pair=>pair[1]),q.price]));
      body.append(preferenceNode("small",q?.derived?"≈ Yahoo Finance":"Yahoo Finance"));
      row.append(handle(g,symbol),body);
      container.append(row);
    });
  }
  function plusPercent(change){
    return (change>0?"+":"")+change.toFixed(2)+"%";
  }
  return {validate,editor,mount,charts};
})();
