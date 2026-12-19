// Native new tabs give the omnibox priority. A direct extension URL focuses the page.
function openSearch(command) {
  if (command === "open-search") {
    return chrome.tabs.create({
      url: chrome.runtime.getURL("newtab/index.html"),
    });
  }
}
chrome.commands.onCommand.addListener(openSearch);
