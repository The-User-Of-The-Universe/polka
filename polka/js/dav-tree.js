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
  function flatten(profiles) {
    const nodes = new Map(), order = new Map();
    function walk(list, parent, depth) {
      order.set(parent,list.map(item => item.syncId));
      for (const item of list) {
        const data = {...item};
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
  return {identify,pair,merge,same};
})();
