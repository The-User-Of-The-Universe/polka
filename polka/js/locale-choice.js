// Shared by the offline page and the extension's lazy translation loader.
function resolveLanguage(value, supported) {
  if (value !== "auto") return supported.includes(value) ? value : "en";
  for (const tag of [...(navigator.languages || []), navigator.language]) {
    const base = tag?.toLowerCase().split("-")[0];
    const match = supported.find(id => id.split("-")[0] === base);
    if (match) return match;
  }
  return "en";
}
