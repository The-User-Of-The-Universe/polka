// App links are bookmark targets only. Keep urlOf() HTTP-only for network requests.
const appLinks=(()=>{
  const art={
    rustdesk:['#1877dc','<path d="M5 7h12v10H5z" fill="none" stroke="white" stroke-width="1.6"/><path d="M11 10h10v8H11z" fill="#1877dc" stroke="white" stroke-width="1.6"/><path d="M7 20h10" stroke="white" stroke-width="1.5"/>'],
    anydesk:['#e63a30','<path d="M2 12l7-7 7 7-7 7zM11 5h4l7 7-7 7h-4l7-7z"/>'],
    tg:['#198ec8','<path d="M4 11.2 19 5q1.5-.6 1.1 1.1l-2.4 12q-.2 1.5-1.7.6l-5.1-3.8q-.8-.5.1-1.3l5.3-5q.6-.7-.3-.2l-7.5 4.8-4.4-1q-1.4-.4-.1-1z"/>'],
    mailto:['#3876cf','<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 7l9 6 9-6" stroke="#3876cf" fill="none" stroke-width="1.6"/>'],
    tel:['#238951','<path d="M5 4h4l1 5-2 2q2 4 5 5l2-2 5 1v4q0 2-3 2Q5 18 3 7q0-3 2-3"/>'],
    vscode:['#106cb3','<path d="M3 8l2-2 5 4 7-7 4 2v14l-4 2-7-7-5 4-2-2 5-4zm9 4 5 4V8z" fill-rule="evenodd"/>']
  };
  function svg(key,size=22){
    const [color,path]=art[key];
    return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="white"><rect width="24" height="24" rx="6" fill="'+color+'"/>'+path+'</svg>';
  }
  const scheme=/^(rustdesk|anydesk|tg|mailto|tel|vscode):/i;
  function parse(input){
    const s=input.trim(),key=scheme.exec(s)?.[1].toLowerCase();
    if(!key)return null;
    const value=s.slice(key.length+1);
    const make=(name,detail,path=value)=>({key,name,detail,url:key+":"+path});
    let m;
    switch(key){
      case "rustdesk":
        m=/^\/\/(?:connection\/new\/)?([a-z0-9_][a-z0-9_.-]{0,63})$/i.exec(value);
        if(m && !m[1].includes(".."))return make("RustDesk",m[1],"//connection/new/"+m[1]);
        break;
      case "anydesk":
        if(/^(?:\d{1,20}|[a-z0-9][a-z0-9_.-]{0,99}@[a-z0-9][a-z0-9.-]{0,99})$/i.test(value))return make("AnyDesk",value);
        break;
      case "tg":
        m=/^\/\/resolve\?domain=([a-z0-9_]{1,32})$/i.exec(value);
        if(m)return make("Telegram","@"+m[1],"//resolve?domain="+m[1]);
        break;
      case "mailto":
        if(/^[a-z0-9._+'-]+@[a-z0-9.-]+\.[a-z]{2,63}$/i.test(value))return make(tr("appMail"),value);
        break;
      case "tel":{
        const number=value.replace(/[ ().-]/g,"");
        if(/^\+?\d{3,15}$/.test(number))return make(tr("appPhone"),number,number);
        break;
      }
      case "vscode":
        m=/^\/\/file(\/[^/].*)$/i.exec(value);
        if(m){
          let path;
          try{path=decodeURIComponent(m[1])}catch{break}
          if(/[\\?#%\x00-\x1f\x7f]/.test(path)||path.startsWith("//")||path.split("/").some(part=>part===".."||part==="."))break;
          return make("VS Code",path,"//file"+path.split("/").map(x=>encodeURIComponent(x).replaceAll("%3A",":")).join("/"));
        }
    }
    throw Error(tr("appInvalid"));
  }
  function bindHelp(trigger,tip,field){
    const rows=[
      ["rustdesk://","123456789"],["anydesk:","123456789"],["tg://resolve?domain=","telegram"],
      ["mailto:","name@example.org"],["tel:","+12025550123"],["vscode://file/","C:/Projects"]
    ].map(([prefix,sample])=>({...parse(prefix+sample),prefix,url:prefix+sample}));
    if(!tip.showPopover){
      tip.hidden=true;
      trigger.title=rows.map(r=>r.name+"  "+r.url).join("\n");
      return;
    }
    let pinned=false,timer;
    const status=document.createElement("small");
    status.setAttribute("role","status");
    status.textContent=tr("appRequired");
    tip.append(preferenceNode("strong",tr("appSupported")));
    for(const {key,name,prefix,url} of rows){
      const row=button("",()=>{
        tip.hidePopover();
        field.value=prefix;
        field.dispatchEvent(new Event("input",{bubbles:true}));
        field.focus();
        field.setSelectionRange(prefix.length,prefix.length);
      });
      row.setAttribute("aria-label",name+" · "+prefix);
      row.innerHTML=svg(key,16)+"<span>"+esc(name)+"</span><code>"+esc(url)+"</code>";
      tip.append(row);
    }
    tip.append(status);
    function show(){
      clearTimeout(timer);
      if(!tip.matches(":popover-open"))tip.showPopover();
      const r=trigger.getBoundingClientRect(), h=tip.offsetHeight;
      tip.style.left=Math.max(8,Math.min(innerWidth-tip.offsetWidth-8,r.left-12))+"px";
      tip.style.top=Math.max(8,Math.min(innerHeight-h-8,r.bottom+h+14<=innerHeight?r.bottom+6:r.top-h-6))+"px";
    }
    function leave(){
      clearTimeout(timer);
      timer=setTimeout(()=>{
        if(!pinned && !tip.matches(":hover,:focus-within") && !trigger.matches(":hover,:focus-visible"))tip.hidePopover();
      },180);
    }
    trigger.onmouseenter=show;
    // Escape restores focus to the trigger while Chrome is closing the popover.
    trigger.onfocus=e=>{if(!tip.contains(e.relatedTarget))show();};
    trigger.onmouseleave=trigger.onblur=tip.onmouseleave=leave;
    tip.onfocusout=leave;
    tip.onmouseenter=()=>clearTimeout(timer);
    trigger.onclick=()=>{
      if(pinned && tip.matches(":popover-open"))tip.hidePopover();
      else {show();pinned=true;}
    };
    tip.ontoggle=()=>{if(!tip.matches(":popover-open"))pinned=false;};
  }
  return {parse,svg,bindHelp,matches:s=>scheme.test(s.trim())};
})();
function bookmarkUrl(value){
  return appLinks.parse(value)?.url || urlOf(value);
}
