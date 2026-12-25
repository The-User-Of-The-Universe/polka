// Keep quote data out of synced profiles. Only the chosen symbols are persistent.
const marketMap=(()=>{
  const origin="https://query1.finance.yahoo.com";
  const names={"TSE:7203":"Toyota","TSE:6758":"Sony","TWSE:2330":"TSMC","KRX:005930":"Samsung Electronics","HKEX:700":"Tencent","HKEX:9988":"Alibaba"};
  const cache=new Map();
  function yahoo(symbol){
    if(symbol==="COMEX:GC1!")return "GC=F";
    if(!symbol.includes(":"))return symbol;
    const [market,id]=symbol.split(":");
    if(["NASDAQ","NYSE","AMEX","NYSEARCA"].includes(market))return id.replace(".","-");
    if(market==="HKEX")return id.padStart(4,"0")+".HK";
    if(market==="EURONEXT")return {ASML:"ASML.AS",MC:"MC.PA"}[id]||null;
    const suffix={TSE:".T",TWSE:".TW",KRX:".KS",XETR:".DE",LSE:".L"}[market];
    if(suffix)return id+suffix;
    if(market==="SIX")return id+".SW";
    if(market==="MOEX")return id+".ME";
    if(["FX","FX_IDC","OANDA"].includes(market) && /^[A-Z]{6}$/.test(id))return id+"=X";
    if(["BINANCE","COINBASE","KRAKEN"].includes(market))return id.replace(/(USDT|USD|EUR|BTC|GBP)$/,"-$1");
    return null;
  }
  // A lock per Yahoo symbol coalesces simultaneous new tabs, without blocking
  // unrelated symbols. Store the original expiry even on a cross-tab hit.
  const indexKey="polka.quotes.v1";
  async function storeQuote(name,entry){
    const session=chrome.storage.session;
    await navigator.locks.request(indexKey,async()=>{
      const index=(await session.get(indexKey))[indexKey]||{};
      const now=Date.now(),remove=[];
      delete index[name];
      for(const id of Object.keys(index)){
        if(index[id]<=now || Object.keys(index).length>=150){
          remove.push(id);
          delete index[id];
        }
      }
      if(remove.length)await session.remove(remove);
      index[name]=entry.until;
      await session.set({[indexKey]:index,[name]:entry});
    });
  }
  const periods={"1D":"5m&range=1d","1W":"30m&range=5d","1M":"1d&range=1mo","3M":"1d&range=3mo","1Y":"1d&range=1y","All":"1mo&range=max"};
  async function shared(id,period,token){
    const fetchEntry=async()=>{
      const value=await download(id,period);
      return {value,until:Date.now()+(value?60000:10000)};
    };
    if(!globalThis.chrome?.storage?.session || !navigator.locks)return fetchEntry();
    const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token));
    const name=indexKey+"."+(chrome.extension?.inIncognitoContext?"private.":"normal.")+
      Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
    return navigator.locks.request(name,async()=>{
      const saved=await chrome.storage.session.get(name).catch(()=>({}));
      if(saved[name]?.until>Date.now())return saved[name];
      const entry=await fetchEntry();
      try {await storeQuote(name,entry)}catch{} // Keep the tab usable if session storage is full.
      return entry;
    });
  }
  // Combine legs at the last known quote, never using a later exchange rate.
  async function cross(left,right,currency,divide){
    const [a,b]=await Promise.all([left,right]);
    if(!a||!b||!(b.price>0&&b.previous>0))return null;
    const combine=(x,y)=>divide?x/y:x*y;
    const price=combine(a.price,b.price),previous=combine(a.previous,b.previous);
    const points=[];
    let j=0,rate;
    for(const [at,v] of a.points){
      while(j<b.points.length&&b.points[j][0]<=at)rate=b.points[j++][1];
      if(rate>0)points.push([at,combine(v,rate)]);
    }
    return {price,previous,currency,points,change:100*(price-previous)/previous,time:Math.min(a.time,b.time),derived:true};
  }
  function quote(symbol,period='1D'){
    if(!Object.hasOwn(periods,period))return null;
    const pair=/^(?:(?:BINANCE|COINBASE|KRAKEN):)?([A-Z0-9]+)USDT$/.exec(symbol);
    if(pair)return cross(quote(pair[1]+"-USD",period),quote("USDT-USD",period),"USDT",true);
    if(/^FX:USDT[A-Z]{3}$/.test(symbol)){
      const base=symbol.slice(-3),usd=quote("USDT-USD",period);
      return base==="USD"?usd:cross(usd,quote("FX:USD"+base,period),base,false);
    }
    if(symbol==="OANDA:XAUUSD")return null;
    const id=yahoo(symbol);
    if(!id)return null;
    if(id==="CHFRUB=X")return francRuble(period);
    return cached(id,period);
  }
  // Yahoo sometimes returns just the latest tick for daily/monthly CHF/RUB.
  // Use only simultaneous closes, starting at the first common observation.
  async function francRuble(period){
    const direct=await cached("CHFRUB=X",period);
    if(direct?.points.length>=2)return direct;
    const [rub,chf]=await Promise.all([quote("FX:USDRUB",period),quote("FX:USDCHF",period)]);
    if(!rub||!chf)return null;
    const rates=new Map(chf.points),points=[];
    for(const [at,value] of rub.points){
      const rate=rates.get(at);
      if(value>0&&rate>0)points.push([at,value/rate]);
    }
    if(points.length<2)return null;
    const previous=period==="1D"?rub.previous/chf.previous:points[0][1];
    const price=direct?.price??rub.price/chf.price;
    if(!Number.isFinite(price)||price<=0)return null;
    return {price,previous,currency:"RUB",points,change:100*(price-previous)/previous,
      time:direct?.time??Math.min(rub.time,chf.time),derived:true};
  }
  function cached(id,period){
    const token=period==='1D'?id:id+'@'+period;
    const last=cache.get(token);
    if(last && Date.now()<last.until)return last.request;
    const entry={until:Infinity};
    entry.request=shared(id,period,token).then(result=>{
      entry.until=result.until;
      return result.value;
    }).catch(()=>{cache.delete(token);return null});
    cache.set(token,entry);
    if(cache.size>150)cache.delete(cache.keys().next().value);
    return entry.request;
  }
  function download(id,period){
    return fetch(origin+"/v8/finance/chart/"+encodeURIComponent(id)+"?interval="+periods[period],{
      credentials:"omit",referrerPolicy:"no-referrer",redirect:"error",signal:AbortSignal.timeout(10000)
    }).then(async response=>{
      if(!response.ok) return null;
      const result=(await response.json()).chart.result[0],m=result.meta;
      const price=m.regularMarketPrice;
      const close=result.indicators?.quote?.[0]?.close;
      const points=(result.timestamp||[]).map((time,i)=>[time,close?.[i]]).filter(pair=>Number.isFinite(pair[1]));
      const previous=period==="1D"?m.chartPreviousClose:points[0]?.[1];
      if(!Number.isFinite(price)||!Number.isFinite(previous)||previous<=0)return null;
      return {price,previous,points,currency:m.currency,change:100*(price-previous)/previous,time:m.regularMarketTime};
    }).catch(()=>null);
  }
  // Recursively divide the longer axis, keeping the two weights near equal.
  function layout(rows,w,h){
    if(rows.length===1)return rows[0].cell;
    const sum=rows.reduce((n,r)=>n+r.weight,0);
    let left=rows[0].weight,i=1;
    while(i<rows.length-1 && left+rows[i].weight/2<sum/2)left+=rows[i++].weight;
    const f=left/sum,wide=w>=h;
    const box=preferenceNode("div","","heatSplit");
    box.style.flexDirection=wide?"row":"column";
    for(const [items,size] of [[rows.slice(0,i),f],[rows.slice(i),1-f]]){
      const child=layout(items,wide?w*size:w,wide?h:h*size);
      child.style.flex=size+" 1 0";
      box.append(child);
    }
    return box;
  }
  const ranges=new WeakMap();
  async function mount(container,g,handle){
    const symbols=g.plugin.symbols;
    const title=preferenceNode("div","Yahoo Finance · Δ %");
    const footer=preferenceNode("div","","heatFoot");
    const map=preferenceNode("div","","heatMap");
    // Size the whole block, including the provider line, in chart rows.
    const rows=Math.max(2,Math.min(5,Math.ceil(symbols.length/2)),Math.ceil(symbols.length/4.5));
    container.style.setProperty("--chart-rows",rows);
    footer.append(title);
    container.replaceChildren(map,footer);
    const notice=tr(g.plugin.heat?"heatNotice":"chartCache");
    let period=g.plugin.history?ranges.get(g)||"1D":"1D",run=0;
    const bar=preferenceNode("div","","pfPeriods tvPeriods");
    function select(value){
      period=value;
      ranges.set(g,value);
      for(const b of bar.children)b.setAttribute("aria-pressed",String(b.textContent===value));
      container.setAttribute("aria-busy","true");
      refresh();
    }
    function controls(){
      if(!g.plugin.history||bar.isConnected)return;
      if(!bar.children.length)for(const value of Object.keys(periods)){
        const b=button(value,()=>{if(period!==value)select(value)});
        b.setAttribute("aria-pressed",String(period===value));
        bar.append(b);
      }
      container.before(bar);
      container.style.setProperty("--tv-count",symbols.length);
    }
    const access={origins:[origin+"/*"]};
    async function refresh(){
      if(!container.isConnected)return;
      delete container.dataset.next;
      const revision=++run;
      const permitted=await chrome.permissions.contains(access);
      if(!container.isConnected||revision!==run)return;
      if(!permitted){
        bar.remove();
        container.removeAttribute("aria-busy");
        container.replaceChildren(map,footer);
        map.replaceChildren(preferenceNode("p",notice),button(tr("grantAccess"),enable));
        return;
      }
      if(!document.hidden && !document.querySelector(".masterGate:not([hidden])")){
        const quotes=await Promise.all(symbols.map(symbol=>quote(symbol,period)));
        if(!container.isConnected||revision!==run)return;
        controls();
        container.removeAttribute("aria-busy");
        container.dataset.period=period;
        if(!g.plugin.heat){
          if(!document.body.classList.contains("tvMoving"))portfolio.charts(container,g,handle,quotes);
        }else if(!document.body.classList.contains("tvMoving")){
          const max=Math.max(0.001,...quotes.map(q=>Math.abs(q?.change||0)));
          const rows=symbols.map((s,i)=>{
            const q=quotes[i],v=q?.change||0,size=Math.abs(v)/max;
            const cell=handle(g,s);
            cell.className="heatCell";
            const delta=q?(v>0?"+":"")+v.toFixed(2)+"%":"-";
            cell.replaceChildren(preferenceNode("b",s.split(":").pop()),preferenceNode("span",delta));
            cell.style.background=v?"hsl("+(v>0?154:355)+" 72% "+(23+size*17)+"%)":"#475465";
            cell.title=(names[s]?names[s]+" · ":"")+s+" · "+delta+(q?" · "+q.price+" "+(q.currency||"")+(q.time?" · "+new Date(q.time*1000).toLocaleString(language):""):"");
            return {cell,weight:(symbols.length>15?0.42:0.24)+size};
          }).sort((a,b)=>b.weight-a.weight);
          map.replaceChildren(layout(rows,map.clientWidth||320,map.clientHeight));
          title.textContent="Yahoo Finance · Δ % · "+new Date().toLocaleTimeString(language,{hour:"2-digit",minute:"2-digit"});
        }
      }
      container.dataset.next=String(Date.now()+60000);
      dashboard.schedule();
    }
    async function enable(){
      try{
        await webClip.grant(origin);
        if(container.isConnected){map.replaceChildren();refresh();}
      }catch{title.textContent=tr("permDenied");}
    }
    container.tick=()=>{
      if(Date.now()>=Number(container.dataset.next)) refresh();
    };
    let allowed=false;
    try {allowed=await chrome.permissions.contains(access)}catch{}
    if(!container.isConnected)return;
    if(allowed)return refresh();

    map.append(preferenceNode("p",notice),button(tr("grantAccess"),enable));
  }
  return {mount,quote,origin,periods:Object.keys(periods)};
})();
