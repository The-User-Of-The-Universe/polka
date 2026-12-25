// Event details and OAuth tokens are never serialized into Polka data.
const agenda=(()=>{
  const api="https://www.googleapis.com/calendar/v3/";
  const title="Google Calendar",node=(...args)=>preferenceNode(...args);
  const pageArrow=(forward,action)=>button(tr(forward?"guideNext":"back"),action,"down",forward?"gcNext":"gcPrev");
  const local=id=>key+".agenda."+id;
  const scopes=["calendar.calendarlist.readonly","calendar.events.readonly"].map(s=>"https://www.googleapis.com/auth/"+s);
  // Only surface known reason codes. Google messages may contain account or project details.
  const hints=new Map([
    ["SERVICE_DISABLED","gcEnableApi"],["accessNotConfigured","gcEnableApi"],
    ["ACCESS_TOKEN_SCOPE_INSUFFICIENT","gcScope"],["insufficientPermissions","gcScope"],
    ["domainPolicy","gcPolicy"],["ORG_RESTRICTION_VIOLATION","gcPolicy"],
    ["rateLimitExceeded","gcQuota"],["userRateLimitExceeded","gcQuota"],["quotaExceeded","gcQuota"],
    ["RATE_LIMIT_EXCEEDED","gcQuota"],["dailyLimitExceeded","gcQuota"],["forbidden","gcForbidden"]
  ]);
  async function apiFailure(res,token,path){
    const err=Error(String(res.status));
    err.endpoint=path==="users/me/calendarList"?"calendarList.list":"events.list";
    try{
      const {error}=await res.json();
      const codes=[...(error?.details||[]),...(error?.errors||[])].map(item=>item?.reason);
      err.reason=codes.find(code=>hints.has(code));
    }catch{}
    if(res.status===401||hints.get(err.reason)==="gcScope"){
      try{await chrome.identity.removeCachedAuthToken({token})}catch{}
    }
    return err;
  }
  function failure(err){
    if(err?.endpoint){
      if(sharedClient()&&["gcEnableApi","gcForbidden"].includes(hints.get(err.reason)||"gcForbidden")&&err.message==="403")return tr("gcPublisher")+" ("+(err.reason||"HTTP 403")+")";
      const hint=hints.get(err.reason)||(err.message==="403"?"gcForbidden":"gcError");
      return tr(hint)+" ("+[err.endpoint,"HTTP "+err.message,err.reason].filter(Boolean).join(" · ")+")";
    }
    const msg=String(err?.message||"");
    const code=/invalid.scope|invalid oauth2 scope/i.test(msg)?"invalid_scope":
      /invalid.client|bad client|client ID/i.test(msg)?"invalid_client":
      /not signed in|sign.in required/i.test(msg)?"Chrome sign-in":
      /denied|not granted|cancel/i.test(msg)?"access_denied":
      /^[45]\d\d$/.test(msg)?"Calendar API · HTTP "+msg:"";
    return tr("gcError")+(code?" ("+code+")":"");
  }
  const configured=()=>!!globalThis.chrome?.identity?.getAuthToken && !!chrome.runtime.getManifest().oauth2?.client_id;
  function sharedClient(){
    const manifest=globalThis.chrome?.runtime?.getManifest?.();
    return !!(manifest?.oauth2?.client_id && (manifest.key||manifest.update_url));
  }
  function validate(p){
    if(p.version!==1||!Number.isInteger(p.rows)||p.rows<2||p.rows>12||![1,2,7].includes(p.days))throw Error(tr("badGroup"));
    return {view:"agenda",version:1,rows:p.rows,days:p.days};
  }
  function selection(id){
    try{
      const list=JSON.parse(localStorage.getItem(local(id)));
      if(Array.isArray(list)&&list.length&&list.every(x=>typeof x==="string"))return list;
    }catch{}
    return [];
  }
  async function auth(interactive){
    const result=await chrome.identity.getAuthToken({interactive,scopes});
    if(!result?.token)throw Error(tr("gcLogin"));
    return result.token;
  }
  async function pages(token,path,params,signal){
    const rows=[];
    let pageToken="";
    do{
      const query=new URLSearchParams(params);
      if(pageToken)query.set("pageToken",pageToken);
      const res=await fetch(api+path+"?"+query,{headers:{Authorization:"Bearer "+token},signal,credentials:"omit",redirect:"error",cache:"no-store"});
      if(!res.ok)throw await apiFailure(res,token,path);
      const data=await res.json();
      rows.push(...(data.items||[]));
      pageToken=data.nextPageToken;
    }while(pageToken);
    return rows;
  }
  function guide(){
    const a=node("a",tr("gcHelp")+" ↗","gcHelp");
    a.href=chrome.runtime.getURL("newtab/calendar-help.html")+(language==="ru"?"#ru":"#en");
    a.target="_blank";
    a.rel="noopener noreferrer";
    return a;
  }
  let reloadPending=false;
  function clientSetup(bar){
    const runtime=globalThis.chrome?.runtime;
    if(!runtime?.id||runtime.getManifest().update_url||runtime.getManifest().name!=="Polka")return;
    const details=node("details","","gcSetup"),label=node("label","OAuth Client ID"),input=node("input");
    input.id="gcClient";input.autocomplete="off";input.spellcheck=false;
    input.placeholder="123456789-….apps.googleusercontent.com";
    label.append(input);
    const result=node("small");
    result.setAttribute("role","status");
    const actions=node("div","","gcActions");
    function configure(manifest){
      if(manifest.name!=="Polka"||manifest.manifest_version!==3||manifest.chrome_url_overrides?.newtab!=="newtab/index.html"||
        manifest.version!==runtime.getManifest().version||manifest.update_url)throw Error();
      if(!manifest.permissions.includes("identity"))manifest.permissions.push("identity");
      manifest.oauth2={client_id:input.value.trim(),scopes};
      return JSON.stringify(manifest,null,2)+"\n";
    }
    const manual=button("↓ manifest.json",()=>apply(false));
    manual.hidden=!!window.showOpenFilePicker;
    async function apply(write){
      if(input.readOnly)return;
      delete details.dataset.updated;
      result.textContent="";
      if(!/^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(input.value.trim())){
        input.focus();result.textContent=tr("gcBad");return;
      }
      for(const b of actions.children)b.disabled=true;
      input.readOnly=true;
      let picking=write,problem="gcFileError";
      try{
        const file=write?(await showOpenFilePicker({multiple:false,types:[{description:"manifest.json",accept:{"application/json":[".json"]}}]}))[0]:null;
        picking=false;
        const response=await fetch(runtime.getURL("manifest.json"),{cache:"no-store"});
        if(!response.ok)throw Error();
        const source=await response.text(),updated=configure(JSON.parse(source));
        if(!details.isConnected||!dialog.open)return;
        if(file){
          const original=await file.getFile();
          if(file.name!=="manifest.json"||original.size>100000)throw Error();
          const before=await original.text();
          if(JSON.stringify(JSON.parse(before))!==JSON.stringify(JSON.parse(source)))throw Error();
          problem="gcWriteFailed";
          if(file.requestPermission&&await file.requestPermission({mode:"readwrite"})!=="granted")
            throw new DOMException("Permission denied","NotAllowedError");
          const writer=await file.createWritable();
          try{
            problem="gcChanged";
            if(!details.isConnected||!dialog.open||await (await file.getFile()).text()!==before)throw Error();
            problem="gcWriteFailed";
            await writer.write(updated);
            await writer.close();
            if(await (await file.getFile()).text()!==updated)throw Error();
          }catch(err){await writer.abort().catch(()=>{});throw err}
        }else download("manifest.json","application/json",updated);
        input.value="";
        result.textContent=tr(write?"gcPending":"gcReplace");
        if(write){
          reloadPending=true;
          details.dataset.updated="true";
          manual.hidden=true;
        }
        return write;
      }catch(err){
        if(picking&&err.name==="AbortError")return;
        manual.hidden=false;
        if(["NotAllowedError","SecurityError","NoModificationAllowedError"].includes(err.name))problem="gcDenied";
        if(err.name==="NotReadableError")problem="gcChanged";
        result.textContent=tr(problem)+(["Error","SyntaxError"].includes(err.name)?"":" ("+err.name+")");
      }
      finally{input.readOnly=false;for(const b of actions.children)b.disabled=false}
    }
    actions.append(manual);
    details.open=!configured();
    details.append(node("summary","Google Cloud · Extension ID · "+runtime.id),label,actions,result);
    bar.after(details);
    return ()=>apply(!!window.showOpenFilePicker);
  }
  function editor(g){
    const p=g?.plugin||{rows:4,days:2},id=g?.syncId||crypto.randomUUID();
    let chosen=selection(id),page=0,updateClient;
    modal(title,nameField(g||{name:title})+
      '<div class="pfSettings"><label>'+tr("gcSize")+'<select id="gcRows"></select></label><label>'+tr("gcRange")+'<select id="gcDays"></select></label></div>'+
      '<small>'+tr(configured()?"gcNotice":"gcGuide")+'</small><div id="gcActions"></div><div id="gcChoices"></div>',()=>{
        const name=titleValue(),plugin=validate({version:1,rows:+$("#gcRows").value,days:+$("#gcDays").value});
        const client=$("#gcClient");
        if(client?.readOnly)return;
        if(client?.value.trim()&&updateClient){
          client.closest("details").open=true;
          updateClient().then(ok=>{
            if(ok&&client.isConnected&&dialog.open)$("form").requestSubmit();
          });
          return;
        }
        if(chosen.length)localStorage.setItem(local(id),JSON.stringify(chosen));
        else localStorage.removeItem(local(id));
        const scene=selectedScene();
        if(g)Object.assign(g,{name,plugin,syncId:id,scene});
        else current().groups.push({syncId:id,name,plugin,scene,type:"calendar",color:2,links:[]});
        resetView();commit();
      },tr("save"),g?()=>confirmChange(tr("delGroup"),g.name,()=>{
        current().groups.splice(current().groups.indexOf(g),1);
        localStorage.removeItem(local(id));commit();
      }):null);
    for(let i=2;i<=12;i++)$("#gcRows").add(new Option(String(i),i,false,i===p.rows));
    for(const days of [1,2,7])$("#gcDays").add(new Option(tr("gcDays"+days),days,false,days===p.days));
    dialog.dataset.private="";
    const area=$("#gcChoices"),bar=$("#gcActions");
    const selectedScene=scenePicker(g?.scene);
    const sceneLabel=$("#groupTheme").closest("label");
    sceneLabel.classList.add("gcScene");
    bar.before(sceneLabel,sceneLabel.nextElementSibling);
    if(!sharedClient()){
      if(globalThis.chrome?.runtime?.id)bar.before(guide());
      updateClient=clientSetup(bar);
    }
    if(!configured())return;
    const clear=button(tr("gcOff"),()=>{chosen=[];area.replaceChildren();clear.hidden=true});
    clear.hidden=!chosen.length;
    const connect=button(tr(sharedClient()&&!chosen.length?"gcConnectGoogle":"gcLogin"),async()=>{
      connect.disabled=true;
      try{
        const token=await auth(true);
        const calendars=(await pages(token,"users/me/calendarList",{minAccessRole:"reader",maxResults:250})).filter(c=>c.id&&!c.deleted);
        if(!area.isConnected||!dialog.open)return;
        if(!calendars.length)throw Error();
        chosen=chosen.filter(x=>calendars.some(c=>c.id===x));
        if(!chosen.length)chosen=[(calendars.find(c=>c.primary)||calendars[0]).id];
        clear.hidden=false;page=0;
        function paint(){
          const rows=node("div","","gcCalendarRows");
          area.replaceChildren(rows);
          for(const c of calendars.slice(page*5,page*5+5)){
            const label=node("label"),box=node("input");
            box.type="checkbox";box.checked=chosen.includes(c.id);
            box.onchange=()=>{chosen=chosen.filter(v=>v!==c.id);if(box.checked)chosen.push(c.id)};
            label.append(box,node("span",c.summaryOverride||c.summary||c.id));
            rows.append(label);
          }
          if(calendars.length>5){
            const prev=pageArrow(false,()=>{page--;paint()}),next=pageArrow(true,()=>{page++;paint()});
            prev.disabled=!page;next.disabled=(page+1)*5>=calendars.length;
            rows.classList.add("paged");
            const pager=node("div","","gcPager");
            const counter=node("span",(page+1)+" / "+Math.ceil(calendars.length/5));
            counter.setAttribute("aria-live","polite");
            pager.append(prev,counter,next);
            area.append(pager);
          }
        }
        paint();
      }catch(err){
        area.textContent=failure(err);
        if(!sharedClient()&&(hints.get(err.reason)==="gcEnableApi"||err.message==="403"&&!err.reason)){
          area.append(node("br"),link("Google Calendar API ↗","https://console.cloud.google.com/apis/library/calendar-json.googleapis.com","console.cloud.google.com"));
        }
      }
      finally{connect.disabled=false}
    },"","gcConnect");
    bar.append(connect,clear);
  }
  function link(text,url,host){
    const a=node("a",text);
    try{
      const u=new URL(url);
      if(u.protocol==="https:"&&u.hostname===host){a.href=u.href;a.target="_blank";a.rel="noopener noreferrer"}
    }catch{}
    return a;
  }
  function mount(card,g){
    const p=g.plugin,ids=selection(g.syncId),count=card.querySelector(".top small");
    const body=node("div","","gcBody"),list=node("div","","gcList"),foot=node("div","","gcFoot");
    body.style.setProperty("--gc-rows",p.rows);
    count.hidden=true;
    body.append(list,foot);card.append(body);
    const open=link(title,"https://calendar.google.com/calendar/u/0/r","calendar.google.com");
    const controller=new AbortController(),signal=controller.signal;
    let events=[],page=0,busy=false,timer,last=0,partial=false;
    const nav=node("div"),prev=pageArrow(false,()=>{page--;paint()}),next=pageArrow(true,()=>{page++;paint()});
    const refresh=button("↻",()=>load());
    refresh.title=tr("gcRefresh");
    nav.append(prev,next,refresh);foot.append(open,nav);
    function status(message,action){
      count.hidden=true;list.replaceChildren(node("small",message));
      prev.hidden=next.hidden=true;
      if(action)list.append(button(tr(configured()?"gcLogin":"gcStart"),()=>editor(g)));
    }
    if(reloadPending){status(tr("gcPending"),false);nav.remove();return;}
    if(!configured()||!ids.length){
      status(tr(configured()?"gcNotice":"gcSetup"),true);
      nav.remove();
      if(globalThis.chrome?.runtime?.id&&!sharedClient())foot.append(guide());
      if(!configured()&&globalThis.chrome?.runtime?.id){
        fetch(chrome.runtime.getURL("manifest.json"),{cache:"no-store"}).then(r=>r.json()).then(m=>{
          if(m.oauth2?.client_id&&m.permissions?.includes("identity"))status(tr("gcPending"),false);
        }).catch(()=>{});
      }
      return;
    }
    const clock=d=>d.toLocaleTimeString(language,{hour:"2-digit",minute:"2-digit"});
    const stamp=d=>d.toLocaleDateString(language,{weekday:"short",day:"numeric",month:"short"});
    function paint(){
      if(!events.length)return status(partial||tr("gcEmpty"),!!partial);
      count.hidden=false;count.textContent=String(events.length)+(partial?" ⚠":"");
      count.title=partial||"";
      page=Math.min(page,Math.ceil(events.length/p.rows)-1);
      prev.hidden=next.hidden=events.length<=p.rows;
      prev.disabled=!page;next.disabled=(page+1)*p.rows>=events.length;
      list.replaceChildren();
      for(const e of events.slice(page*p.rows,page*p.rows+p.rows)){
        const row=node("div","","gcRow"),start=new Date(e.when),mins=Math.ceil((e.when-Date.now())/60000);
        const tag=node("small",stamp(start)+" · "+(e.start.date?tr("gcAll"):clock(start)+" – "+clock(new Date(e.until))));
        const day=[start.getFullYear(),start.getMonth()+1,start.getDate()].join("/");
        const dateLink=link(tag.textContent,"https://calendar.google.com/calendar/r/day/"+day,"calendar.google.com");
        dateLink.title=title+" · "+start.toLocaleDateString(language,{dateStyle:"full"});
        tag.replaceChildren(dateLink);
        const name=link(e.summary||tr("gcBusy"),e.htmlLink,"calendar.google.com");
        name.title=name.textContent;
        const info=node("div","","gcInfo");
        if(!e.start.date)info.append(node("span",mins<=0?tr("gcNow"):new Intl.RelativeTimeFormat(language).format(mins>=60?Math.floor(mins/60):mins,mins>=60?"hour":"minute")));
        const meet=link("Google Meet ↗",e.hangoutLink||e.conferenceData?.entryPoints?.find(x=>x.entryPointType==="video")?.uri,"meet.google.com");
        if(meet.href)info.append(meet);
        row.append(tag,name,info);list.append(row);
      }
    }
    const date=x=>Date.parse(x?.dateTime||(x?.date+"T00:00:00"));
    async function load(){
      if(busy||signal.aborted||document.hidden)return;
      busy=refresh.disabled=true;
      try{
        const token=await auth(false);
        const now=new Date(),end=new Date(now);
        end.setHours(0,0,0,0);end.setDate(end.getDate()+p.days);
        const params={singleEvents:true,orderBy:"startTime",timeMin:now.toISOString(),timeMax:end.toISOString(),maxResults:250,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone};
        const results=await Promise.allSettled(ids.map(id=>pages(token,"calendars/"+encodeURIComponent(id)+"/events",params,signal)));
        if(signal.aborted)return;
        const failed=results.find(r=>r.status==="rejected");
        partial=failed?failure(failed.reason):"";
        if(results.length&&results.every(r=>r.status==="rejected"))throw results[0].reason;
        const seen=new Set();
        events=results.flatMap(r=>r.value||[]).map(e=>({...e,when:date(e.start),until:date(e.end)})).filter(e=>{
          const id=JSON.stringify([e.iCalUID||e.id,e.when]);
          if(e.status==="cancelled"||!(e.until>now&&e.when<end)||seen.has(id)||e.attendees?.some(a=>a.self&&a.responseStatus==="declined"))return false;
          seen.add(id);return true;
        }).sort((a,b)=>a.when-b.when);
        paint();
      }catch(err){events=[];status(failure(err),true)}
      finally{last=Date.now();busy=refresh.disabled=false}
    }
    function tick(){
      if(document.hidden)return;
      const now=Date.now();
      if(now-last>=300000||new Date(last).toDateString()!==new Date(now).toDateString())load();
      else if(events.length){events=events.filter(e=>e.until>now);paint()}
    }
    function stop(){
      clearInterval(timer);controller.abort();observer.disconnect();
    }
    const observer=new MutationObserver(()=>{if(!card.isConnected)stop()});
    observer.observe($("#groups"),{childList:true,subtree:true});
    document.addEventListener("visibilitychange",tick,{signal});
    window.addEventListener("storage",e=>{
      if(e.key===local(g.syncId)||e.key===null){stop();events=[];status(tr("gcNotice"),true);refresh.hidden=true}
    },{signal});
    timer=setInterval(tick,30000);
    status("…");queueMicrotask(load);
  }
  return {validate,editor,mount};
})();
