const demos = [
  [
    "Домашний сервер",
    "server",
    ["Proxmox VE", "https://192.168.1.10:8006", "server", 1, 1],
    ["Nextcloud", "https://cloud.home.arpa", "cloud", 4],
    ["Home Assistant", "http://homeassistant.local:8123", "home", 4, 1],
    ["Portainer", "https://192.168.1.10:9443", "code", 2],
  ],
  [
    "Дом и счета",
    "home",
    ["Электричество", "https://energy.example", "bolt", 1, 1],
    ["Водоснабжение", "https://water.example", "water", 4],
    ["Интернет", "https://internet.example", "globe", 2],
    ["Страховка", "https://insurance.example", "shield", 0],
  ],
  [
    "Работа",
    "work",
    ["Почта", "https://mail.google.com", "mail", 3, 1],
    ["Календарь", "https://calendar.google.com", "calendar", 4],
    ["GitHub", "https://github.com", "code", 2],
    ["Google Диск", "https://drive.google.com", "folder", 0],
  ],
].map(([name, type, ...rows], color) => ({
  name,
  type,
  color,
  demo: true,
  links: rows.map(([name, url, symbol, color, fav]) => ({
    name,
    url,
    symbol,
    color,
    fav: !!fav,
    demo: true,
  })),
}));
