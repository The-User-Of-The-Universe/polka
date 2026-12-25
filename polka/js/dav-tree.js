// The last shared tree distinguishes deletions from additions without clocks.
const davTree = (() => {
  const children = ["groups", "links"];
  function same(a,b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== "object" || typeof b !== "object" ||
        Array.isArray(a) !== Array.isArray(b)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length &&
      keys.every(name => Object.hasOwn(b,name) && same(a[name],b[name]));
  }
  const valid = id => typeof id === "string" && /^[a-f0-9-]{36}$/i.test(id);
  function identify(profiles, strict = false) {
    const seen = new Set();
    function walk(list, depth) {
      for (const item of list) {
        if (!valid(item.syncId) || seen.has(item.syncId)) {
          if (strict) throw Error("Invalid WebDAV ID");
          item.syncId = crypto.randomUUID();
        }
        seen.add(item.syncId);
        if (depth < 2) walk(item[children[depth]], depth+1);
      }
    }
    walk(profiles,0);
  }
  // Pair old, independently imported copies only on first connection.
  function pair(local, remote, depth = 0) {
    const available = new Set(remote);
    for (const item of local) {
      const found = remote.find(r => r.syncId === item.syncId);
      if (found) available.delete(found);
    }
    for (const item of local) {
      let found = remote.find(r => r.syncId === item.syncId);
      if (!found) {
        found = [...available].find(r => depth === 2
          ? r.url === item.url && r.name === item.name
          : r.name === item.name && same(r.plugin,item.plugin));
        if (!found) continue;
        available.delete(found);
        item.syncId = found.syncId;
      }
      if (depth < 2) pair(item[children[depth]],found[children[depth]],depth+1);
    }
  }
  // Only omit known defaults. Keep plugin options and user data opaque.
  // Merge with resolved colors so moving a link preserves its original color.
  function compactNode(item, depth) {
    const data = {...item};
    if (depth === 0) {
      if (data.defaultName === false) delete data.defaultName;
      if (data.tintCover === false) delete data.tintCover;
      if (data.hue === 0) delete data.hue;
      if (data.saturation === 100) delete data.saturation;
      if (data.groupTransparency === 0) delete data.groupTransparency;
      if (data.panelTransparency === 14) delete data.panelTransparency;
      if (data.panelBlur === 14) delete data.panelBlur;
      // A missing background saturation inherits the profile's saturation.
      if (data.backgroundSaturation === (data.saturation ?? 100)) delete data.backgroundSaturation;
    } else if (data.demo === false) delete data.demo;
    if (depth === 1 && data.visibleRows === 0) delete data.visibleRows;
    if (depth === 2) {
      if (data.sourcePath === "") delete data.sourcePath;
      if (data.iconUrl === "") delete data.iconUrl;
      if (data.hubId === "") delete data.hubId;
      if (data.fav === false) delete data.fav;
      if (data.newWindow === false) delete data.newWindow;
      if (data.hideUrl === false) delete data.hideUrl;
    }
    return data;
  }
  function compactProfiles(profiles) {
    return profiles.map(profile => ({
      ...compactNode(profile,0),
      groups:profile.groups.map(group => ({
        ...compactNode(group,1),
        links:group.links.map(link => {
          const data = compactNode(link,2);
          if (data.color === group.color) delete data.color;
          return data;
        })
      }))
    }));
  }
  // 0.1.40 treats removing an explicit default as an edit. Preserve its
  // representation on existing nodes, even when moved to another group.
  function forServer(profiles,remote) {
    const packed = compactProfiles(profiles);
    const previous = new Map();
    function visit(list,depth,fn) {
      for (const item of list) {
        fn(item,depth);
        if (depth < 2) visit(item[children[depth]],depth+1,fn);
      }
    }
    visit(remote,0,item => previous.set(item.syncId,item));
    visit(packed,0,(item,depth) => {
      const old = previous.get(item.syncId);
      if (!old) return;
      // Legacy editors explicitly write false when clearing a checked box.
      if (depth === 2) {
        for (const key of ["fav","hideUrl","newWindow","demo"]) {
          if (old[key] === true && !Object.hasOwn(item,key)) item[key] = false;
        }
      }
      const normalized = compactNode(old,depth);
      for (const key of Object.keys(old)) {
        if (!Object.hasOwn(normalized,key) && !Object.hasOwn(item,key) &&
            (key !== "backgroundSaturation" || old[key] === (item.saturation ?? 100))) {
          item[key] = old[key];
        }
      }
    });
    return packed;
  }
  // Older clients reject unknown formats before accepting a new file hash.
  // Keep the upgraded format after deletion so peers can distinguish a real
  // deletion from an offline client's stale copy of the previous format.
  function needsUpgrade(profiles) {
    return profiles.some(p => p.groups.some(g => ["dashboard","tradingview","portfolio","agenda","pad"].includes(g.plugin?.view) ||
      g.vault?.format === 3 || g.links?.some(l => l.folder === true || l.aiPrompt !== undefined || (l.url && !/^https?:/i.test(l.url)))));
  }
  function compactState(state) {
    if (state.version !== 2 && state.version !== 3) return state;
    // version identifies the schema. polkaVersion identifies the defaults
    // used to omit fields. Restamp on save, never on initial load.
    const version = state.version === 3 || needsUpgrade(state.profiles) ? 3 : 2;
    const data = {...state,version,polkaVersion,profiles:compactProfiles(state.profiles)};
    if (data.ctrlOpen === false) delete data.ctrlOpen;
    if (data.language === "en") delete data.language;
    if (data.engine === "google") delete data.engine;
    // Legacy night:false alone explicitly selects light, even on a dark OS.
    if (["light","dark","auto"].includes(data.theme)) delete data.night;
    if (data.theme === "auto") delete data.theme;
    if (data.columns === 3) delete data.columns;
    if (data.uniformTabs === false) delete data.uniformTabs;
    for (const k of ["profileSize","groupSize","bookmarkSize"]) {
      if (data[k] === 100 && !Object.hasOwn(data,"headingSize")) delete data[k];
    }
    return data;
  }
  function backup(state) {
    return JSON.stringify(compactState(state));
  }
  function flatten(profiles) {
    const nodes = new Map(), order = new Map();
    function walk(list, parent, depth) {
      order.set(parent,list.map(item => item.syncId));
      for (const item of list) {
        const data = compactNode(item,depth);
        if (depth < 2) delete data[children[depth]];
        nodes.set(item.syncId,{parent,depth,data});
        if (depth < 2) walk(item[children[depth]],item.syncId,depth+1);
      }
    }
    walk(profiles,null,0);
    return {nodes,order};
  }
  function merge(base, local, remote) {
    const b = flatten(base), l = flatten(local), r = flatten(remote);
    const result = new Map();
    let conflicts = 0;
    for (const id of new Set([...r.nodes.keys(),...l.nodes.keys()])) {
      const before = b.nodes.get(id), left = l.nodes.get(id), right = r.nodes.get(id);
      if (!left || !right) {
        const survivor = left || right;
        if (!same(before,survivor)) {
          if (before) conflicts++;
          result.set(id,survivor);
        }
        continue;
      }
      if(left.depth===1 && [before,left,right].some(n=>n?.data.plugin?.view==="portfolio" || n?.data.vault?.portfolio) &&
         !same(left.data,right.data) && !same(left.data,before?.data) && !same(right.data,before?.data))
        throw Error("Portfolio conflict");
      // An encrypted group is atomic. Never silently drop a concurrent edit.
      if (left.depth === 1 && (left.data.vault || right.data.vault || before?.data.vault) &&
          !same(left.data.vault,right.data.vault) && !same(left.data.vault,before?.data.vault) &&
          !same(right.data.vault,before?.data.vault)) throw Error("Encrypted group conflict");
      if (left.depth !== right.depth) throw Error("Invalid WebDAV hierarchy");
      let conflict = false;
      function pick(old,a,c) {
        if (same(a,c) || same(old,c)) return a;
        if (same(old,a)) return c;
        conflict = true;
        return c;
      }
      const parent = pick(before?.parent,left.parent,right.parent);
      const fields = [];
      for (const name of new Set([...Object.keys(right.data),...Object.keys(left.data)])) {
        const value = pick(before?.data[name],left.data[name],right.data[name]);
        if (value !== undefined) fields.push([name,value]);
      }
      if (conflict) {
        conflicts++;
        // Keep both full versions of a concurrently edited bookmark.
        if (left.depth === 2) {
          const copy = crypto.randomUUID();
          result.set(copy,{...left,data:{...left.data,syncId:copy}});
          result.set(id,right);
          continue;
        }
      }
      result.set(id,{parent,depth:left.depth,data:Object.fromEntries(fields)});
    }
    // An edit or addition inside a concurrently deleted folder needs its ancestors.
    for (const node of result.values()) {
      if (node.parent && !result.has(node.parent)) {
        const parent = r.nodes.get(node.parent) || l.nodes.get(node.parent);
        if (!parent) throw Error("Missing WebDAV parent");
        result.set(node.parent,parent);
        conflicts++;
      }
    }
    const members = new Map();
    for (const [id,node] of result) {
      if (!members.has(node.parent)) members.set(node.parent,new Set());
      members.get(node.parent).add(id);
    }
    function build(parent, depth) {
      const ids = members.get(parent) || new Set();
      const list = tree => (tree.order.get(parent) || []).filter(id=>ids.has(id));
      const left = list(l), right = list(r), before = list(b);
      const shared = new Set(before.filter(id => l.nodes.get(id)?.parent === parent && r.nodes.get(id)?.parent === parent));
      const common = order => order.filter(id=>shared.has(id));
      const preferLocal = same(common(right),common(before)) && !same(common(left),common(before));
      const [first,second] = preferLocal ? [left,right] : [right,left];
      const order = first.slice(), placed = new Set(first);
      let anchor = null;
      for (const id of second) {
        if (!placed.has(id)) {
          order.splice(anchor === null ? 0 : order.indexOf(anchor)+1,0,id);
          placed.add(id);
        }
        anchor = id;
      }
      for (const id of ids) if (!placed.has(id)) order.push(id);
      return order.map(id => {
        const node = result.get(id);
        if (node.depth !== depth) throw Error("Invalid WebDAV depth");
        const item = {...node.data};
        if (depth < 2) item[children[depth]] = build(id,depth+1);
        return item;
      });
    }
    const profiles = build(null,0);
    if (!profiles.length) throw Error("Empty WebDAV tree");
    return {profiles,conflicts};
  }
  return {needsUpgrade,identify,pair,merge,same,forServer,compactProfiles,compactState,backup};
})();
