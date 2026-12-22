// Discard the in-memory session even when every Polka tab has closed.
chrome.alarms?.onAlarm.addListener(async alarm=>{
  if (alarm.name!=="polkaUnlock") return;
  await navigator.locks.request(alarm.name,async()=>{
    const s=(await chrome.storage.session.get(alarm.name))[alarm.name];
    if (s && s.until<=Date.now()) await chrome.storage.session.remove(alarm.name);
  });
});
// Native new tabs give the omnibox priority. A direct extension URL focuses the page.
function openSearch(command) {
  if (command === "open-search") {
    return chrome.tabs.create({
      url: chrome.runtime.getURL("newtab/index.html"),
    });
  }
}
chrome.commands.onCommand.addListener(openSearch);

// Persist only tagged favicon responses. The opaque body never needs to be
// read by the extension, and a cache hit uses a local extension URL.
const iconStore = "polka-icons-v1";
const iconKey = token => "https://polka.invalid/icons/" + token;
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
// A tab opened during extension installation can miss the activation claim.
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message?.type !== "polka-claim-tab" || sender.id !== chrome.runtime.id) return;
  self.clients.claim().then(() => reply(true), () => reply(false));
  return true;
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.destination !== "image" || request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin === self.location.origin) {
    const hit = url.pathname.match(/^\/newtab\/cached-icon\/([a-f0-9]{32}-\d+)$/);
    if (hit) event.respondWith(caches.open(iconStore)
      .then(cache => cache.match(iconKey(hit[1]), { ignoreVary: true }))
      .then(response => response || Response.error()));
    return;
  }
  const tag = url.hash.match(/^#polka-icon-([a-f0-9]{32}-\d+)$/);
  if (!tag || !/^https?:$/.test(url.protocol)) return;
  event.respondWith((async () => {
    const response = await fetch(request, {
      credentials: "omit", referrerPolicy: "no-referrer",
    }).catch(() => Response.error());
    if (response.ok || response.type === "opaque") {
      try {
        const cache = await caches.open(iconStore);
        await cache.put(iconKey(tag[1]), response.clone());
      } catch { /* A full cache should not hide a working icon. */ }
    }
    return response;
  })());
});
