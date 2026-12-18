// Hosted Polka uses same-origin sessions. Standalone connections are opt-in.
window.polkaHub = (() => {
  const hosted = !!document.querySelector('meta[name="polka-hosted"]');
  let remote = null;
  const texts = {
    connected:
      "Подключено|Connected|Verbunden|Connecté|Connesso|Conectado|已连接",
    disconnected:
      "Нет подключения|Not connected|Nicht verbunden|Non connecté|Non connesso|Sin conexión|未连接",
    connecting:
      "Проверка связи|Connecting|Verbindung wird geprüft|Connexion en cours|Connessione in corso|Conectando|正在连接",
    hubTimeout:
      "Hub не ответил за 12 секунд|Hub timed out after 12 seconds|Zeitüberschreitung nach 12 Sekunden|Aucune réponse après 12 secondes|Nessuna risposta dopo 12 secondi|Sin respuesta tras 12 segundos|Hub 在 12 秒内未响应",
    hubNetwork:
      "Не удалось связаться с Hub. Проверьте сеть, адрес HTTPS и прокси|Cannot reach Hub. Check network, HTTPS address and proxy|Netzwerk, HTTPS-Adresse und Proxy prüfen|Vérifiez le réseau, l’adresse HTTPS et le proxy|Verifica rete, indirizzo HTTPS e proxy|Comprueba la red, la dirección HTTPS y el proxy|请检查网络、HTTPS 地址和代理",
    hubResponse:
      "Некорректный ответ Hub. Проверьте адрес API|Invalid Hub response. Check the API address|Ungültige Hub-Antwort. API-Adresse prüfen|Réponse Hub invalide. Vérifiez l’adresse API|Risposta Hub non valida. Controlla indirizzo API|Respuesta de Hub no válida. Comprueba la dirección de la API|Hub 响应无效，请检查 API 地址",
    hubAuth:
      "Доступ отклонён. Проверьте токен или войдите снова|Access denied. Check the token or sign in again|Zugriff verweigert. Token prüfen oder neu anmelden|Accès refusé. Vérifiez le jeton ou reconnectez-vous|Accesso negato. Verifica il token o accedi di nuovo|Acceso denegado. Comprueba el token o inicia sesión de nuevo|访问被拒绝，请检查令牌或重新登录",
    hubRoute:
      "Маршрут API не найден. Проверьте прокси|API route not found. Check the proxy|API-Pfad nicht gefunden. Proxy prüfen|Route API introuvable. Vérifiez le proxy|Percorso API non trovato. Controlla il proxy|Ruta de API no encontrada. Comprueba el proxy|找不到 API 路径，请检查代理",
    setup:
      "Вставьте последнюю строку JSON от сборщика и проверьте адрес и порт|Paste the collector’s final JSON line and verify the address and port|Letzte JSON-Zeile einfügen und Adresse und Port prüfen|Collez la dernière ligne JSON et vérifiez l’adresse et le port|Incolla l’ultima riga JSON e verifica indirizzo e porta|Pega la última línea JSON y verifica la dirección y el puerto|粘贴最后一行 JSON 并检查地址和端口",
    check:
      "Проверить сейчас|Check now|Jetzt prüfen|Vérifier maintenant|Verifica ora|Comprobar ahora|立即检查",
    err_pin:
      "Ключ сервера не совпадает. Сверьте Ed25519 на хосте.|Host key mismatch. Verify Ed25519 on the host.|Hostschlüssel prüfen|Vérifiez la clé du serveur|Verifica la chiave host|Verifica la clave del servidor|请核对主机密钥",
    err_auth:
      "Проверьте имя SSH и установку сборщика под этим пользователем.|Check the SSH user and collector installation for that account.|SSH-Benutzer und Agent prüfen|Vérifiez le compte SSH et le collecteur|Controlla utente SSH e agente|Verifica usuario SSH y recopilador|检查 SSH 用户和采集器",
    err_dns:
      "Hub не смог определить IP. Проверьте имя или укажите IP.|Name lookup failed. Check the name or enter an IP.|DNS prüfen|Vérifiez le DNS|Verifica DNS|Verifica DNS|检查 DNS",
    err_port:
      "Соединение отклонено. Проверьте порт и службу SSH.|Connection refused. Check the SSH port and service.|SSH-Port und Dienst prüfen|Vérifiez le port et le service SSH|Verifica porta e servizio SSH|Verifica puerto y servicio SSH|检查 SSH 端口和服务",
    err_timeout:
      "Нет ответа. Проверьте маршрут от Hub и сетевой экран.|No response. Check the route from Hub and firewall.|Route und Firewall prüfen|Vérifiez la route et le pare-feu|Verifica percorso e firewall|Verifica la ruta y el cortafuegos|检查路由和防火墙",
    err_invalid:
      "Проверьте запуск сборщика и вывод JSON на хосте.|Check the collector and its JSON output on the host.|Agent und JSON prüfen|Vérifiez le collecteur et le JSON|Verifica agente e JSON|Verifica recopilador y JSON|检查采集器和 JSON",
    tokens:
      "Токены доступа|Access tokens|Zugriffstoken|Jetons d’accès|Token di accesso|Tokens de acceso|访问令牌",
    scope:
      "Просмотр всех серверов и лент · 30 дней|Read all hosts and feeds · 30 days|Alle Hosts und Feeds lesen · 30 Tage|Lecture des hôtes et flux · 30 jours|Lettura di host e feed · 30 giorni|Lectura de servidores y fuentes · 30 días|读取所有主机和订阅 · 30 天",
    once:
      "Скопируйте токен сейчас. Повторно он не отображается.|Copy this token now. It is shown only once.|Jetzt kopieren. Nur einmal sichtbar.|Copiez ce jeton maintenant. Affiché une seule fois.|Copia ora il token. Visibile una sola volta.|Copia el token ahora. Solo se muestra una vez.|立即复制令牌，仅显示一次。",
    memory:
      "Токен хранится до перезагрузки вкладки.|The token stays in memory until you reload this tab.|Token bleibt bis zum Neuladen im Speicher.|Jeton en mémoire jusqu’au rechargement.|Token in memoria fino alla ricarica.|Token en memoria hasta recargar.|令牌仅在刷新前保留。",
    collector:
      "Установить сборщик|Install collector|Collector installieren|Installer le collecteur|Installa agente|Instalar recopilador|安装采集器",
    instructions:
      "Скачайте файл с публичным ключом хаба. На выбранном Linux-сервере выполните команду от имени обычного SSH-пользователя. Затем добавьте сервер с этим именем пользователя и публичным ключом из вывода скрипта.|Download the file with the Hub public key. Run this command as the target Linux user, then add the server using that username and the printed host public key.|Datei mit öffentlichem Hub-Schlüssel herunterladen. Den Befehl auf dem Zielsystem als SSH-Benutzer ausführen. Server mit diesem Benutzer und dem angezeigten Hostschlüssel hinzufügen.|Téléchargez le fichier avec la clé publique du Hub. Exécutez la commande sur le serveur Linux avec le compte SSH, puis ajoutez ce compte et la clé publique affichée.|Scarica il file con la chiave pubblica di Hub. Esegui il comando sul server Linux con il tuo utente SSH, poi aggiungi il server con il nome utente e la chiave mostrata.|Descarga el archivo con la clave pública de Hub. Ejecuta el comando en Linux con tu usuario SSH y añade el servidor con ese usuario y la clave mostrada.|下载含 Hub 公钥的文件。以普通 SSH 用户在目标 Linux 服务器上运行命令，然后用该用户名和显示的主机公钥添加服务器。",
    uptime:
      "Время работы|Uptime|Laufzeit|Disponibilité|Tempo di attività|Tiempo activo|运行时间",
    title:
      "Мониторинг|Monitoring|Überwachung|Supervision|Monitoraggio|Monitorización|监控",
    login:
      "Войти в хаб|Sign in to Hub|Beim Hub anmelden|Connexion au Hub|Accedi a Hub|Entrar en Hub|登录 Hub",
    secret:
      "Пароль администратора или просмотра|Admin or viewer password|Admin- oder Lesepasswort|Mot de passe administrateur ou lecteur|Password amministratore o lettore|Contraseña de administrador o lector|管理员或查看密码",
    logout: "Выйти|Sign out|Abmelden|Déconnexion|Esci|Salir|退出",
    add:
      "Добавить сервер|Add server|Server hinzufügen|Ajouter un serveur|Aggiungi server|Añadir servidor|添加服务器",
    edit:
      "Изменить сервер|Edit server|Server bearbeiten|Modifier le serveur|Modifica server|Editar servidor|编辑服务器",
    empty:
      "Серверов пока нет|No servers yet|Noch keine Server|Aucun serveur|Nessun server|Sin servidores|暂无服务器",
    host:
      "Адрес сервера|Host|Serveradresse|Adresse du serveur|Indirizzo server|Dirección del servidor|服务器地址",
    port: "Порт|Port|Port|Port|Porta|Puerto|端口",
    account:
      "Пользователь SSH|SSH user|SSH-Benutzer|Utilisateur SSH|Utente SSH|Usuario SSH|SSH 用户",
    pin:
      "Публичный ключ сервера|Server public key|Öffentlicher Serverschlüssel|Clé publique du serveur|Chiave pubblica del server|Clave pública del servidor|服务器公钥",
    disk: "Диск /|Disk /|Laufwerk /|Disque /|Disco /|Disco /|磁盘 /",
    online: "В сети|Online|Online|En ligne|Online|En línea|在线",
    failure:
      "Ошибка опроса|Poll failed|Abruf fehlgeschlagen|Échec de la collecte|Raccolta fallita|Error de consulta|采集失败",
    stale: "Устарело|Stale|Veraltet|Périmé|Obsoleto|Desactualizado|已过期",
    pending:
      "Ожидание данных|Pending|Ausstehend|En attente|In attesa|Pendiente|等待数据",
    down:
      "Хаб недоступен|Hub unavailable|Hub nicht erreichbar|Hub indisponible|Hub non disponibile|Hub no disponible|无法连接 Hub",
    bad:
      "Проверьте адрес, пользователя, порт и ключ Ed25519|Check host, user, port and Ed25519 key|Host, Benutzer, Port und Ed25519 prüfen|Vérifiez adresse, utilisateur, port et clé Ed25519|Verifica host, utente, porta e chiave Ed25519|Revisa servidor, usuario, puerto y clave Ed25519|检查地址、用户、端口和 Ed25519 密钥",
    denied:
      "Проверьте пароль или права|Check password or permissions|Passwort oder Rechte prüfen|Vérifiez le mot de passe ou les droits|Verifica password o permessi|Comprueba contraseña o permisos|检查密码或权限",
    saved:
      "Последний замер|Last sample|Letzte Messung|Dernier relevé|Ultimo campione|Última muestra|上次采样",
    remove:
      "Удалить сервер из хаба?|Remove server from Hub?|Server aus Hub entfernen?|Retirer le serveur du Hub ?|Rimuovere il server da Hub?|¿Quitar el servidor del Hub?|从 Hub 移除服务器？",
    refresh:
      "Обновить|Refresh|Aktualisieren|Actualiser|Aggiorna|Actualizar|刷新",
  };
  const t = (k) => texts[k].split("|")[column];
  const panel = document.createElement("section");
  panel.dataset.hub = "";
  panel.id = "hub";
  panel.hidden = !hosted;
  ($(".searchDock") || $("#hero")).after(panel);
  let data = null, failed = false, version = 0, received = 0, pendingTimer;
  let issue = null, connecting = false;
  function reason(error) {
    if (typeof error === "number") {
      const label = [401, 403].includes(error)
        ? "hubAuth"
        : error === 404
        ? "hubRoute"
        : "down";
      return "HTTP " + error + " · " + t(label);
    }
    return t(
      error?.name === "AbortError"
        ? "hubTimeout"
        : error instanceof SyntaxError
        ? "hubResponse"
        : "hubNetwork",
    );
  }
  function updateButton(btn = $("#hubSettings")) {
    if (!btn) return;
    const status = issue
      ? "error"
      : data
      ? "connected"
      : connecting
      ? "connecting"
      : "disconnected";
    const description = issue ? reason(issue) : t(status);
    const extra = status === "connected" && !data.hosts.length
      ? " · " + t("empty")
      : "";
    btn.dataset.status = status;
    btn.title = "Polka Hub · " + description + extra;
    btn.setAttribute("aria-description", description + extra);
  }
  function settingsButton() {
    const btn = button("Polka Hub", settingsPanel);
    btn.id = "hubSettings";
    updateButton(btn);
    return btn;
  }
  const host = (id) => data?.hosts.find((item) => item.id === id);
  const pretty = (n) =>
    n >= 2 ** 30
      ? (n / 2 ** 30).toFixed(1) + " GiB"
      : Math.round(n / 2 ** 20) + " MiB";
  function stateOf(h) {
    if (failed) return "down";
    if (h.pending && !h.metrics) return "pending";
    if (h.error) return "failure";
    if (!h.updated) return "pending";
    return data.now + (Date.now() - received) / 1000 - h.updated >
        data.interval * 2
      ? "stale"
      : "online";
  }
  function metricLine(el, h) {
    const m = h?.metrics;
    if (!h || !m || stateOf(h) !== "online") {
      el.textContent = h ? t(stateOf(h)) : "-";
      return;
    }
    el.textContent = `CPU ${Math.round(m.cpu)}% · RAM ${
      Math.round(m.ram_used / m.ram_total * 100)
    }% · / ${Math.round(m.disk_used / m.disk_total * 100)}%`;
  }
  function bind(b, id) {
    if (!id || !data) return;
    const line = document.createElement("em");
    line.className = "hubMetric";
    line.dataset.host = id;
    metricLine(line, host(id));
    b.append(line);
  }
  function selectHost(parent, id) {
    if (!data) return;
    const label = document.createElement("label");
    label.textContent = "Polka Hub · " + t("title");
    const select = document.createElement("select");
    select.id = "hubHost";
    select.add(new Option("-", ""));
    for (const h of data.hosts) select.add(new Option(h.name, h.id));
    if (id && !host(id)) select.add(new Option("- · " + id, id));
    select.value = id || "";
    label.append(select);
    parent.append(label);
  }
  async function api(path, method = "GET", body, connection = remote) {
    if (!hosted && (!connection || !["status", "plugin"].includes(path))) {
      throw 401;
    }
    const ctrl = new AbortController(),
      timer = setTimeout(() => ctrl.abort(), 12000);
    try {
      const headers = { "X-Polka": "1" };
      if (!hosted) headers.Authorization = "Bearer " + connection.token;
      const r = await fetch(
        (hosted ? "/api/v1/" : connection.origin + "/api/public/v1/") + path,
        {
          method,
          body,
          headers,
          credentials: hosted ? "same-origin" : "omit",
          referrerPolicy: "no-referrer",
          signal: ctrl.signal,
          redirect: "error",
        },
      );
      if (!r.ok) throw r.status;
      return await r.text();
    } finally {
      clearTimeout(timer);
    }
  }
  function message(e) {
    return t(e === 400 ? "bad" : e === 401 || e === 403 ? "denied" : "down");
  }
  async function submit(path, method, body) {
    const btn = $("#actions .primary");
    if (btn) btn.disabled = true;
    try {
      await api(path, method, body);
      if (btn?.isConnected) dialog.close();
      await refresh();
    } catch (e) {
      if (path === "login") {
        issue = e;
        updateButton();
      }
      if (btn?.isConnected) $("#error").textContent = message(e);
    } finally {
      if (btn) btn.disabled = false;
    }
  }
  function login() {
    if (!hosted) return connect();
    modal(
      t("login"),
      `<label>${
        t("secret")
      }<input type="password" autocomplete="current-password" id="hubPass" required></label>`,
      () => submit("login", "POST", $("#hubPass").value),
      t("login"),
    );
  }
  function disconnect() {
    remote = null;
    data = null;
    failed = false;
    issue = null;
    connecting = false;
    version++;
    plugins.clearHub();
    dialog.close();
    draw();
    render();
  }
  function connect() {
    modal(
      "Polka Hub",
      '<label>HTTPS<input required type="url" id="hubOrigin" placeholder="https://hub.example.org"></label>' +
        '<label>Token<input id="remoteToken" type="password" autocomplete="off" required></label><small>' +
        t("memory") + "</small>",
      async () => {
        const field = $("#remoteToken");
        try {
          const url = new URL($("#hubOrigin").value);
          if (
            url.protocol !== "https:" || url.pathname !== "/" || url.username ||
            url.password || url.search || url.hash
          ) throw 400;
          const connection = { origin: url.origin, token: field.value.trim() };
          field.value = "";
          issue = null;
          remote = connection;
          dialog.close();
          failed = false;
          panel.hidden = false;
          panel.textContent = "Polka Hub · …";
          refresh();
        } catch (e) {
          if (field.isConnected) {
            $("#error").textContent = e === 400
              ? "HTTPS · https://hub.example.org"
              : message(e);
          }
        }
      },
      t("login"),
    );
    const input = $("#remoteToken");
    dialog.addEventListener("close", () => input.value = "", { once: true });
  }
  async function tokenManager() {
    try {
      const list = JSON.parse(await api("tokens"));
      modal(
        t("tokens"),
        "<small>" + t("scope") + "</small>" + nameField(),
        async () => {
          const input = $("#name");
          try {
            const result = JSON.parse(
              await api("tokens", "POST", input.value.trim()),
            );
            if (!input.isConnected || !dialog.open) return;
            modal(
              t("tokens"),
              "<label>" + t("once") +
                '<input readonly id="issuedToken"></label>',
            );
            const output = $("#issuedToken");
            output.value = result.token;
            output.select();
            dialog.addEventListener("close", () => output.value = "", {
              once: true,
            });
            actions.append(button(tr("back"), tokenManager));
          } catch (e) {
            $("#error").textContent = message(e);
          }
        },
        tr("create"),
      );
      $("#name").maxLength = 64;
      for (const item of list) {
        const row = document.createElement("div");
        row.className = "hubHead";
        row.textContent = item.name + " · " +
          new Date(item.expires * 1000).toLocaleDateString(language);
        row.append(
          button(
            tr("delete"),
            () =>
              confirmChange(t("tokens"), item.name, async () => {
                try {
                  await api("tokens/" + item.id, "DELETE");
                  await tokenManager();
                } catch (e) {
                  $("#error").textContent = message(e);
                }
              }),
            "",
            "danger",
          ),
        );
        fields.append(row);
      }
    } catch (e) {
      modal("Polka Hub", message(e));
    }
  }
  function settingsPanel() {
    if (!data) return login();
    if (data.role === "admin") return tokenManager();
    modal("Polka Hub", esc(remote?.origin || location.origin));
    if (!hosted) actions.append(button(t("logout"), disconnect));
  }
  function collector() {
    modal(
      t("collector"),
      "<p>" + t("instructions") +
        "</p><code>python3 polka-collector.py</code>",
    );
    actions.append(button(tr("close"), () => dialog.close()));
    actions.append(button(
      "↓ polka-collector.py",
      async () => {
        try {
          const content = await api("collector.py");
          download("polka-collector.py", "application/octet-stream", content);
        } catch (e) {
          $("#error").textContent = message(e);
        }
      },
      "",
      "primary",
    ));
  }
  async function editor(id) {
    let h = { name: "", host: "", port: 22, user: "polka", pin: "" };
    if (id) {
      try {
        h = JSON.parse(await api("hosts")).find((v) => v.id === id);
        if (!h) return refresh();
      } catch (e) {
        modal("Polka Hub", message(e));
        return;
      }
    }
    const input = (key, label, attrs = "") =>
      `<label>${label}<input id="hub-${key}" required value="${
        esc(String(h[key]))
      }" ${attrs}></label>`;
    modal(
      t(id ? "edit" : "add"),
      (id ? "" : "<label>" + t("setup") +
        '<input id="hub-import" autocomplete="off" maxlength="2048" placeholder="{ … }"></label>') +
        input("name", tr("name"), 'maxlength="64"') +
        input(
          "host",
          t("host"),
          'placeholder="server.example.org" maxlength="253"',
        ) +
        `<div class="hubPair">${input("user", t("account"))}${
          input("port", t("port"), 'type="number" min="1" max="65535"')
        }</div>` +
        input(
          "pin",
          t("pin"),
          'placeholder="ssh-ed25519 AAAA…" maxlength="512"',
        ) +
        "<small>/etc/ssh/ssh_host_ed25519_key.pub</small>",
      () => {
        const record = { id };
        for (const k of ["name", "host", "port", "user", "pin"]) {
          record[k] = $(
            "#hub-" + k,
          ).value.trim();
        }
        record.port = Number(record.port);
        submit("hosts", "POST", JSON.stringify(record));
      },
      tr("save"),
      id
        ? () =>
          confirmChange(
            t("remove"),
            h.name,
            () => submit("hosts/" + id, "DELETE"),
          )
        : null,
    );
    if (!id) {
      $("#hub-import").oninput = (event) => {
        const field = event.target;
        field.setCustomValidity("");
        $("#error").textContent = "";
        if (!field.value.trim()) return;
        try {
          const v = JSON.parse(field.value);
          const keys = ["name", "host", "user", "pin"];
          if (
            !keys.every((k) => typeof v[k] === "string" && v[k].trim()) ||
            !Number.isInteger(v.port) || v.port < 1 || v.port > 65535 ||
            !v.pin.startsWith("ssh-ed25519 ")
          ) throw Error();
          for (const k of [...keys, "port"]) $("#hub-" + k).value = v[k];
          field.value = "";
          $("#hub-host").focus();
        } catch {
          field.setCustomValidity(t("bad"));
          $("#error").textContent = t("bad");
        }
      };
    }
  }
  function card(h) {
    const el = document.createElement("div"), state = stateOf(h);
    el.className = "hubCard";
    const m = h.metrics;
    el.innerHTML = `<div class="hubHead"><h3>${
      esc(h.name)
    }</h3><small class="hubFlag ${state}">${t(state)}${
      state === "failure" && data.role === "admin" ? " · " + esc(h.error) : ""
    }</small></div>`;
    if (data.role === "admin") {
      el.firstChild.append(button(t("edit"), () => editor(h.id), "edit"));
      if (state === "failure") {
        const reason = h.error === "route" ? "timeout" : h.error;
        if (texts["err_" + reason]) {
          const hint = document.createElement("small");
          hint.textContent = t("err_" + reason);
          el.append(hint);
        }
      }
    }
    if (m) {
      for (
        const [key, label] of [["cpu", "CPU"], ["ram", "RAM"], [
          "disk",
          t("disk"),
        ]]
      ) {
        const used = m[key + "_used"], total = m[key + "_total"];
        const pct = key === "cpu" ? m.cpu : used * 100 / total;
        const text = key === "cpu"
          ? pct + "%"
          : pretty(used) + " / " + pretty(total);
        el.insertAdjacentHTML(
          "beforeend",
          `<div class="hubRow"><span>${label}</span><span>${text}</span></div><progress aria-label="${label}" value="${pct}" max="100" class="${
            pct >= 90 ? "hot" : ""
          }"></progress>`,
        );
      }
      const when = new Date(h.updated * 1000).toLocaleString(language, {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
      const unit = m.uptime >= 86400
        ? "day"
        : m.uptime >= 3600
        ? "hour"
        : "minute";
      const elapsed = new Intl.NumberFormat(language, {
        style: "unit",
        unit,
        unitDisplay: "short",
        maximumFractionDigits: 1,
      }).format(m.uptime / ({ day: 86400, hour: 3600, minute: 60 })[unit]);
      el.insertAdjacentHTML(
        "beforeend",
        `<div class="hubRow"><span>${t("uptime")}</span><span>${
          esc(elapsed)
        }</span></div><small>${t("saved")} · ${esc(when)}</small>`,
      );
    }
    if (data.role === "admin") {
      const checkNow = button(
        t("check"),
        async () => {
          checkNow.disabled = true;
          try {
            await api("hosts/" + h.id + "/check", "POST");
            await refresh();
          } catch (e) {
            checkNow.disabled = false;
            warn(message(e));
          }
        },
        "",
        "hubAdd",
      );
      checkNow.disabled = !!h.pending;
      el.append(checkNow);
    }
    return el;
  }
  let expanded = true;
  try {
    expanded = localStorage.getItem(key + ".expanded") !== "0";
  } catch {}
  function draw() {
    updateButton();
    panel.hidden = !hosted && !remote;
    const bar = document.createElement("div");
    bar.className = "hubBar";
    const title = button(t("title"), () => {
      if (!data) return login();
      expanded = !expanded;
      draw();
      localStorage.setItem(key + ".expanded", expanded ? "1" : "0");
    });
    title.className = "hubTitle";
    if (data) title.setAttribute("aria-expanded", expanded);
    const online = data?.hosts.filter((h) => stateOf(h) === "online").length;
    const info = document.createElement("span");
    info.textContent = failed
      ? t("down")
      : data
      ? `${online} / ${data.hosts.length} · ${t("online")}`
      : "Polka Hub";
    bar.append(title, info);
    if (data?.role === "admin") {
      bar.append(button(t("tokens"), tokenManager));
      bar.append(button(t("collector"), collector));
      bar.append(button(t("add"), () => editor(), "", "hubAdd"));
    }
    if (data || failed) bar.append(button(t("refresh"), refresh));
    if (data || remote) {
      bar.append(button(t("logout"), async () => {
        try {
          if (hosted) await api("logout", "POST");
          disconnect();
        } catch (e) {
          modal("Polka Hub", message(e));
        }
      }));
    } else bar.append(button(t("login"), login, "", "hubAdd"));
    panel.replaceChildren(bar);
    if (data && expanded) {
      const grid = document.createElement("div");
      grid.className = "hubGrid";
      if (!data.hosts.length) grid.textContent = t("empty");
      for (const h of data.hosts) grid.append(card(h));
      panel.append(grid);
    }
    for (const line of document.querySelectorAll(".hubMetric")) {
      metricLine(line, host(line.dataset.host));
    }
  }
  async function refresh() {
    if (!hosted && !remote) return;
    const n = ++version, previous = !!data;
    connecting = true;
    updateButton();
    try {
      const res = await api("status");
      if (n !== version) return;
      const snapshot = JSON.parse(res);
      if (
        !Array.isArray(snapshot?.hosts) ||
        snapshot.hosts.some((h) =>
          !h || typeof h.name !== "string" ||
          (h.error && typeof h.error !== "string") ||
          (h.metrics &&
            [
              "cpu",
              "ram_used",
              "ram_total",
              "disk_used",
              "disk_total",
              "uptime",
            ].some((k) => !Number.isFinite(h.metrics[k])))
        )
      ) throw new SyntaxError();
      if (!hosted) snapshot.role = "viewer";
      issue = null;
      data = snapshot;
      received = Date.now();
      failed = false;
    } catch (e) {
      if (n !== version) return;
      // Before the first login a hosted Hub normally replies 401.
      if (e === 401 && !remote && !previous) {
        if (issue !== 401 && issue !== 403) issue = null;
      } else issue = e;
      failed = e !== 401;
      if (!failed) {
        if (remote) warn(t("denied"));
        data = remote = null;
        plugins.clearHub();
      }
    }
    connecting = false;
    draw();
    clearTimeout(pendingTimer);
    if (
      !failed && !document.hidden &&
      data?.hosts.some((h) => !h.checked || h.pending)
    ) {
      pendingTimer = setTimeout(refresh, 3500);
    }
    if (!!data !== previous) render();
  }
  new MutationObserver(draw).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["lang"],
  });
  setInterval(() => {
    if (!document.hidden) refresh();
  }, 30000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refresh();
  });
  refresh();
  return {
    bind,
    selectHost,
    settings: settingsPanel,
    settingsButton,
    signedIn: () => !!data,
    feed: async (params) =>
      JSON.parse(await api("plugin", "POST", JSON.stringify(params))),
  };
})();
