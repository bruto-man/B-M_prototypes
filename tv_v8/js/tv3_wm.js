/* ============================================================================
 * BRUTE_MAN TV 3.0 · WINDOW MANAGER & BIBLIOTECA DE APPS (tv3_wm.js)
 * - Janelas flutuantes arrastáveis pela "Mãozinha" (✋)
 * - Leitura local-first de dados/02_apps_links.json
 * - Rascunho automático em localStorage (apps não somem ao dar F5)
 * - Delegação segura de cliques + escape contra quebra por aspas/HTML
 * ============================================================================ */
(function () {
  const $ = id => document.getElementById(id);
  const HUB = window.HB_HUB || null;
  const APPS_DRAFT_KEY = "hb_apps_draft_v1";
  const APPS_DIRTY_KEY = "hb_apps_dirty_v1";

  const CONTINGENCY_APPS = [
  {
    "id": "app_palco_ver11",
    "title": "Palco ver11 · Cabine Curva 3D & Cards 1:1",
    "url": "./palco/index.html",
    "kind": "link",
    "note": "Palco original ver11 com asas 1:1 + QR Code, escalas 50%/REAL/+50% e Mãozinha"
  },
  {
    "id": "app_rede_social",
    "title": "BruteMan_Tv SOCIAL · Rede Oficial 3.0",
    "url": "./social/index.html",
    "kind": "link",
    "note": "Nova Rede Social Cyber HUD, Feed Público, Cofre e 10 Privilegiados"
  },
  {
    "id": "app_novo_estudio",
    "title": "Novo Estúdio · Bancada Criativa & Apps",
    "url": "./estudio/index.html",
    "kind": "html",
    "note": "Bancada Canvas 9:16/1:1/16:9, FX, Voz IA, Ponte Flow e Catálogo"
  },
  {
    "id": "app_tv_palco",
    "title": "BRUTE_MAN TV 3.0 · Cockpit & Cinema 2D",
    "url": "./index.html",
    "kind": "link",
    "note": "Telão principal 3D/2D Cinema, Canais SmartBox e Vitrine"
  },
  {
    "id": "app_mxlq7dn0",
    "title": "COMERCIAL FONE OUVIDO",
    "url": "https://bruto-man.github.io/B-M_prototypes/tv_v4/anuncio-fone-de-ouvido-para-capacete-s.html",
    "kind": "html",
    "note": "Comercial HTML · Fone Ouvido Capacete",
    "savedAt": "2026-12-13T10:53:51.180Z"
  },
  {
    "id": "app_mxlp4zp1",
    "title": "GRAVADOR DE TELA",
    "url": "https://bruto-man.github.io/B-M_prototypes/BM_screcord.html",
    "kind": "link",
    "note": "Utilitário de gravação de tela",
    "savedAt": "2026-12-13T10:24:00.181Z"
  },
  {
    "id": "app_mxlorztp",
    "title": "BRUTE_MAN shop",
    "url": "https://bruto-man.github.io/brute-man-shop/",
    "kind": "html",
    "note": "Vitrine oficial BRUTE_MAN Shop",
    "savedAt": "2026-12-13T10:13:53.821Z"
  },
  {
    "id": "app_mxlojyee",
    "title": "BROWSER HB · Navegador",
    "url": "https://bruto-man.github.io/B-M_prototypes/BROWSER/index.html",
    "kind": "html",
    "note": "Navegador integrado B-M_prototypes",
    "savedAt": "2026-12-13T10:07:38.726Z"
  }
];

  function esc(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeAppHref(u) {
    const s = String(u || "").trim();
    return /^(https?:|data:text\/html|blob:|\.\/|\.\.\/)/i.test(s) ? s : "";
  }

  function attachWindowControls(winEl, opts = {}) {
    if (!winEl) return;
    const minW = opts.minW || 320;
    const minH = opts.minH || 210;
    const storageKey = opts.storageKey || "";

    if (storageKey && window.innerWidth > 860) {
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
        if (saved && saved.w >= minW && saved.h >= minH) {
          winEl.style.left = Math.min(Math.max(0, saved.x), window.innerWidth - 160) + "px";
          winEl.style.top = Math.min(Math.max(0, saved.y), window.innerHeight - 60) + "px";
          winEl.style.width = Math.min(saved.w, window.innerWidth - 16) + "px";
          winEl.style.height = Math.min(saved.h, window.innerHeight - 16) + "px";
          winEl.style.right = "auto";
          winEl.style.bottom = "auto";
        }
      } catch (e) {}
    }

    function persistBox() {
      if (!storageKey || window.innerWidth <= 860) return;
      const r = winEl.getBoundingClientRect();
      try {
        localStorage.setItem(storageKey, JSON.stringify({
          x: Math.round(r.left),
          y: Math.round(r.top),
          w: Math.round(r.width),
          h: Math.round(r.height)
        }));
      } catch (e) {}
    }

    function beginTransform(mode, ev) {
      if (window.innerWidth <= 860) return;
      if (ev.target && ev.target.closest && ev.target.closest("button, a, input, select")) return;
      ev.preventDefault();
      ev.stopPropagation();

      const r = winEl.getBoundingClientRect();
      const startX = ev.clientX;
      const startY = ev.clientY;
      const origL = r.left;
      const origT = r.top;
      const origW = r.width;
      const origH = r.height;

      winEl.style.left = origL + "px";
      winEl.style.top = origT + "px";
      winEl.style.width = origW + "px";
      winEl.style.height = origH + "px";
      winEl.style.right = "auto";
      winEl.style.bottom = "auto";

      winEl.classList.add("is-interacting");
      document.body.classList.add("tv3-dragging-global");

      const onMove = (e) => {
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;

        if (mode === "move") {
          const maxL = Math.max(0, window.innerWidth - 140);
          const maxT = Math.max(0, window.innerHeight - 44);
          winEl.style.left = Math.min(Math.max(0, origL + dx), maxL) + "px";
          winEl.style.top = Math.min(Math.max(0, origT + dy), maxT) + "px";
          return;
        }

        let newL = origL, newT = origT, newW = origW, newH = origH;
        if (mode.includes("e")) newW = Math.min(window.innerWidth - origL - 4, Math.max(minW, origW + dx));
        if (mode.includes("s")) newH = Math.min(window.innerHeight - origT - 4, Math.max(minH, origH + dy));
        if (mode.includes("w")) {
          const rightEdge = origL + origW;
          newW = Math.min(rightEdge - 4, Math.max(minW, origW - dx));
          newL = rightEdge - newW;
        }
        if (mode.includes("n")) {
          const bottomEdge = origT + origH;
          newH = Math.min(bottomEdge - 4, Math.max(minH, origH - dy));
          newT = bottomEdge - newH;
        }

        winEl.style.left = newL + "px";
        winEl.style.top = newT + "px";
        winEl.style.width = newW + "px";
        winEl.style.height = newH + "px";
      };

      const onUp = () => {
        winEl.classList.remove("is-interacting");
        document.body.classList.remove("tv3-dragging-global");
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        persistBox();
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    }

    const dragHandle = winEl.querySelector("[data-wm-drag]");
    if (dragHandle) {
      dragHandle.addEventListener("pointerdown", ev => beginTransform("move", ev));
    }

    if (!winEl.querySelector(".wm-resizer")) {
      ["n", "s", "e", "w", "ne", "nw", "se", "sw"].forEach(dir => {
        const h = document.createElement("div");
        h.className = `wm-resizer wm-${dir}`;
        h.title = "Arraste a borda para redimensionar";
        h.addEventListener("pointerdown", ev => beginTransform(dir, ev));
        winEl.appendChild(h);
      });
    }

    return {
      centerDefault(wPct = 0.86, hPct = 0.84, maxW = 1220, maxH = 820) {
        if (window.innerWidth <= 860) return;
        const w = Math.min(maxW, Math.max(minW, Math.round(window.innerWidth * wPct)));
        const h = Math.min(maxH, Math.max(minH, Math.round(window.innerHeight * hPct)));
        const x = Math.max(10, Math.round((window.innerWidth - w) / 2));
        const y = Math.max(10, Math.round((window.innerHeight - h) / 2));
        winEl.style.left = x + "px";
        winEl.style.top = y + "px";
        winEl.style.width = w + "px";
        winEl.style.height = h + "px";
        winEl.style.right = "auto";
        winEl.style.bottom = "auto";
      }
    };
  }

  let appsList = [];
  let appsFilter = "all";
  let appsSearch = "";
  let selectedAppId = "";
  let catalogSourceLabel = "dados/02_apps_links.json";
  let appsDirty = (function () {
    try { return localStorage.getItem(APPS_DIRTY_KEY) === "1"; } catch (e) { return false; }
  })();

  function setAppsDirty(flag) {
    appsDirty = !!flag;
    try { localStorage.setItem(APPS_DIRTY_KEY, appsDirty ? "1" : "0"); } catch (e) {}
  }

  function saveAppsDraft() {
    const persistable = appsList.filter(x => !String(x.url || "").startsWith("data:"));
    try {
      localStorage.setItem(APPS_DRAFT_KEY, JSON.stringify(persistable));
      setAppsDirty(true);
    } catch (e) {}
  }

  function readAppsDraft() {
    try {
      const raw = JSON.parse(localStorage.getItem(APPS_DRAFT_KEY) || "null");
      return Array.isArray(raw) && raw.length ? raw : null;
    } catch (e) { return null; }
  }

  function extractItemsFromJson(raw) {
    if (Array.isArray(raw)) return raw;
    if (raw && Array.isArray(raw.items)) return raw.items;
    return null;
  }

  function resolveAppUrl(rawUrl) {
    if (HUB && typeof HUB.resolveModuleAppUrl === "function") {
      return HUB.resolveModuleAppUrl(rawUrl);
    }
    return String(rawUrl || "").trim();
  }

  function inferKind(url, chosen) {
    if (chosen && chosen !== "auto") return chosen;
    const u = String(url || "").toLowerCase();
    if (u.includes("aistudio.google.com") || u.includes("makersuite")) return "aistudio";
    if (u.endsWith(".html") || u.endsWith(".htm") || u.startsWith("data:text/html") || u.startsWith("blob:")) return "html";
    return "link";
  }

  function normalizeItems(list) {
    return list.map((it, idx) => ({
      id: String(it.id || ("app_" + idx)),
      title: String(it.title || "App").trim(),
      url: String(it.url || "").trim(),
      kind: inferKind(it.url, it.kind),
      note: String(it.note || "").trim(),
      ...(it.savedAt ? { savedAt: it.savedAt } : {})
    })).filter(it => safeAppHref(it.url));
  }

  async function loadAppsCatalogFromJson(forceJson = false) {
    if (!forceJson && appsDirty) {
      const draft = readAppsDraft();
      if (draft) {
        appsList = normalizeItems(draft);
        catalogSourceLabel = "rascunho local (não exportado)";
        return;
      }
    }

    if (HUB && typeof HUB.loadAppsJson === "function") {
      const data = await HUB.loadAppsJson();
      const list = extractItemsFromJson(data);
      if (list && list.length) {
        appsList = normalizeItems(list);
        setAppsDirty(false);
        catalogSourceLabel = "dados/02_apps_links.json";
        return;
      }
    }

    const candidates = [
      ...(HUB && HUB.MODULES && HUB.MODULES.appsJson ? [HUB.MODULES.appsJson] : []),
      "./dados/02_apps_links.json",
      "../dados/02_apps_links.json",
      "./catalogo_apps_tv3.json",
      "../catalogo_apps_tv3.json"
    ].filter((v, i, a) => v && a.indexOf(v) === i);

    for (const path of candidates) {
      try {
        const res = await fetch(`${path}?t=${Date.now()}`, { cache: "no-store" });
        if (res.ok) {
          const list = extractItemsFromJson(await res.json());
          if (list && list.length) {
            appsList = normalizeItems(list);
            setAppsDirty(false);
            catalogSourceLabel = "dados/02_apps_links.json";
            return;
          }
        }
      } catch (e) {}
    }

    const draft = readAppsDraft();
    if (draft) {
      appsList = normalizeItems(draft);
      catalogSourceLabel = "rascunho local (offline)";
    } else {
      appsList = normalizeItems(CONTINGENCY_APPS);
      catalogSourceLabel = "embutido (file://)";
    }
  }

  function bindAppsListDelegation(listBox) {
    if (!listBox || listBox.dataset.bound) return;
    listBox.dataset.bound = "1";
    listBox.addEventListener("click", ev => {
      const actBtn = ev.target && ev.target.closest("[data-app-act][data-app-id]");
      if (actBtn) {
        ev.stopPropagation();
        const id = actBtn.dataset.appId;
        const act = actBtn.dataset.appAct;
        if (act === "cast") window.TV3_WM.castAppToTv(id);
        else if (act === "copy") window.TV3_WM.copyAppUrl(id);
        else if (act === "remove") window.TV3_WM.removeApp(id);
        return;
      }
      const row = ev.target && ev.target.closest(".tv3-app-row[data-app-id]");
      if (row) window.TV3_WM.previewApp(row.dataset.appId);
    });
  }

  function renderAppsLibraryBody() {
    const listBox = $("tv3AppsListBox");
    if (!listBox) return;
    bindAppsListDelegation(listBox);

    const allBtn = document.querySelector('.tv3-apps-chips .tv3-ib-mini[data-ak="all"]');
    if (allBtn) allBtn.setAttribute("data-tip", `Todos|Fonte: ${catalogSourceLabel} (${appsList.length})`);

    const draftBanner = $("tv3AppsDraftBadge");
    if (draftBanner) {
      draftBanner.style.display = appsDirty ? "inline-flex" : "none";
    }

    const filtered = appsList.filter(item => {
      if (appsFilter !== "all" && item.kind !== appsFilter) return false;
      if (appsSearch) {
        const hay = `${item.title} ${item.url} ${item.note || ""}`.toLowerCase();
        if (!hay.includes(appsSearch)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      listBox.innerHTML = `<div style="padding:18px;text-align:center;color:#94a3b8;font:700 11px 'JetBrains Mono',monospace">Nenhum app ou link encontrado nesta categoria.</div>`;
      return;
    }

    const badgeMap = { aistudio: "🤖 AI STUDIO", html: "📄 APP HTML", link: "🔗 LINK WEB" };
    listBox.innerHTML = filtered.map(item => {
      const active = item.id === selectedAppId;
      const safeId = esc(item.id);
      return `
        <div class="tv3-app-row ${active ? "act" : ""}" data-app-id="${safeId}">
          <div class="tv3-app-row-top">
            <span class="tv3-app-tag ${esc(item.kind)}">${badgeMap[item.kind] || "🔗 LINK"}</span>
            <div class="tv3-app-row-btns">
              <button type="button" class="tv3-mini-act" data-app-act="cast" data-app-id="${safeId}" title="Enviar para o Telão da TV">📺 TV</button>
              <button type="button" class="tv3-mini-act cy" data-app-act="copy" data-app-id="${safeId}" title="Copiar link">📋</button>
              <button type="button" class="tv3-mini-act rd" data-app-act="remove" data-app-id="${safeId}" title="Remover da lista (clique em ⬇ para exportar)">✕</button>
            </div>
          </div>
          <div class="tv3-app-row-title">${esc(item.title)}</div>
          <div class="tv3-app-row-url">${item.url.startsWith("data:") ? "Arquivo .HTML local carregado" : esc(item.url)}</div>
        </div>
      `;
    }).join("");
  }

  function ensureStandaloneModalHost() {
    if ($("tv3ModalBg")) return;
    const host = document.createElement("div");
    host.innerHTML = `
      <div id="tv3ModalBg" class="tv3-modal-bg" onclick="if(event.target===this)TV3_WM.closeStandaloneModal()">
        <div id="tv3ModalWin" class="tv3-modal">
          <div class="tv3-modal-head" data-wm-drag title="Segure com a mãozinha ✋ para mover · Arraste qualquer borda para redimensionar">
            <span style="display:flex;align-items:center;gap:6px;overflow:hidden;white-space:nowrap">
              <span style="font-size:14px">✋</span>
              <span id="tv3ModalTitleText">BIBLIOTECA DE APPS</span>
            </span>
            <div style="display:flex;gap:5px;flex:none">
              <button type="button" class="tv3-pill-btn amber" onclick="TV3_WM.closeStandaloneModal()">✕ Fechar</button>
            </div>
          </div>
          <div id="tv3ModalBody" class="tv3-modal-body"></div>
        </div>
      </div>
    `;
    document.body.appendChild(host);
  }

  window.TV3_WM = {
    attachWindowControls,

    closeStandaloneModal() {
      if ($("tv3ModalBg")) $("tv3ModalBg").classList.remove("open");
      if ($("tv3ModalBody")) $("tv3ModalBody").innerHTML = "";
    },

    toggleMobAddBar() {
      const bar = $("tv3AppsSinglebar");
      if (bar) bar.classList.toggle("add-open");
    },

    toggleMobStageFull() {
      const sh = $("tv3AppsShell");
      const btn = $("btnMobStageFull");
      if (!sh) return;
      const isFull = sh.classList.toggle("mob-stage-full");
      if (btn) btn.textContent = isFull ? "‹ Lista" : "⛶";
    },

    async openAppsLibrary() {
      const html = `
        <div id="tv3AppsShell" class="tv3-apps-shell">
          <div id="tv3AppsSinglebar" class="tv3-apps-singlebar">
            <button type="button" class="tv3-pill-btn amber tv3-mob-only" onclick="TV3_WM.toggleMobAddBar()">+ Novo App</button>
            <div class="tv3-apps-add-fields" style="display:contents">
              <input id="tv3NewAppTitle" placeholder="Nome do App...">
              <input id="tv3NewAppUrl" placeholder="Cole link (AI Studio, HTML ou URL)..." onkeydown="if(event.key==='Enter'){event.preventDefault();TV3_WM.addAppFromBar();}">
              <select id="tv3NewAppKind" title="Tipo de App/Link">
                <option value="auto">Auto</option>
                <option value="aistudio">🤖 AI</option>
                <option value="html">📄 HTML</option>
                <option value="link">🔗 Web</option>
              </select>
              <button type="button" class="tv3-ib-mini or" onclick="TV3_WM.addAppFromBar()" data-tip="Adicionar|Salva rascunho local e inclui na lista" aria-label="Adicionar">+</button>
              <label class="tv3-ib-mini cy" style="cursor:pointer" data-tip="Importar .HTML|Testar arquivo HTML local" aria-label="Carregar HTML">
                📂
                <input type="file" accept=".html,.htm,text/html" style="display:none" onchange="TV3_WM.importHtmlFile(this)">
              </label>
              <button type="button" class="tv3-ib-mini" onclick="TV3_WM.reloadFromJson()" data-tip="Recarregar JSON|Reler dados/02_apps_links.json" aria-label="Recarregar JSON">🔄</button>
              <button type="button" class="tv3-ib-mini" onclick="TV3_WM.exportAppsJson()" data-tip="Baixar 02_apps_links.json|Exportar JSON para tv_v6/dados/" aria-label="Exportar JSON">⬇</button>
            </div>
            <span class="tv3-bar-sep tv3-pc-only"></span>
            <input id="tv3AppsFilterSearch" type="search" autocomplete="off" placeholder="🔍 Filtrar..." oninput="TV3_WM.setSearch(this.value)">
            <div class="tv3-apps-chips">
              <button type="button" class="tv3-ib-mini act" data-ak="all" onclick="TV3_WM.setFilter('all', this)" data-tip="Todos|Exibir todos">All</button>
              <button type="button" class="tv3-ib-mini" data-ak="aistudio" onclick="TV3_WM.setFilter('aistudio', this)" data-tip="AI Studio|Filtrar Google AI Studio">🤖</button>
              <button type="button" class="tv3-ib-mini" data-ak="html" onclick="TV3_WM.setFilter('html', this)" data-tip="Apps HTML|Filtrar arquivos HTML">📄</button>
              <button type="button" class="tv3-ib-mini" data-ak="link" onclick="TV3_WM.setFilter('link', this)" data-tip="Links Web|Filtrar links externos">🔗</button>
            </div>
            <span id="tv3AppsDraftBadge" class="tv3-draft-pill" style="display:none" title="Salvo no navegador — clique em ⬇ para gerar dados/02_apps_links.json">● Rascunho não exportado</span>
          </div>

          <div class="tv3-apps-split">
            <div id="tv3AppsListBox" class="tv3-apps-list hud-scroll">
              <div style="padding:20px;text-align:center;color:#67e8f9;font:700 11px 'JetBrains Mono',monospace">Lendo dados/02_apps_links.json...</div>
            </div>
            <div class="tv3-apps-stage">
              <div class="tv3-apps-stage-bar">
                <span id="tv3AppsStageTitle">VISOR DE APP / LINK</span>
                <div style="display:flex;gap:4px">
                  <button type="button" id="btnMobStageFull" class="tv3-ib-mini cy tv3-mob-only" onclick="TV3_WM.toggleMobStageFull()" title="Expandir visor">⛶</button>
                  <button type="button" class="tv3-ib-mini or" onclick="TV3_WM.castAppToTv()" data-tip="Jogar na TV|Transmitir no telão da TV 3.0">📺</button>
                  <a id="tv3AppsStageExt" href="#" target="_blank" rel="noopener noreferrer" class="tv3-ib-mini cy" data-tip="Abrir Nova Aba|Abrir link em aba separada">↗</a>
                </div>
              </div>
              <div id="tv3AppsStageBody" class="tv3-apps-stage-body"></div>
            </div>
          </div>
        </div>
      `;

      if (window.TV3 && typeof window.TV3.openCustomModal === "function") {
        window.TV3.openCustomModal("🧩 BIBLIOTECA DE APPS HTML & LINKS AI STUDIO", html, { popoutUrl: "" });
      } else {
        ensureStandaloneModalHost();
        if ($("tv3ModalTitleText")) $("tv3ModalTitleText").textContent = "🧩 BIBLIOTECA DE APPS HTML & LINKS AI STUDIO";
        if ($("tv3ModalBody")) $("tv3ModalBody").innerHTML = html;
        if ($("tv3ModalBg")) $("tv3ModalBg").classList.add("open");
        const win = $("tv3ModalWin");
        if (win && !win.dataset.wmReady) {
          const ctrl = attachWindowControls(win, { minW: 360, minH: 260 });
          if (ctrl) ctrl.centerDefault(0.88, 0.85, 1240, 820);
          win.dataset.wmReady = "1";
        }
      }

      await loadAppsCatalogFromJson(false);
      if (!selectedAppId || !appsList.some(x => x.id === selectedAppId)) {
        selectedAppId = appsList[0] ? appsList[0].id : "";
      }
      renderAppsLibraryBody();
      if (selectedAppId) this.previewApp(selectedAppId);
    },

    async reloadFromJson() {
      if (appsDirty && !confirm("Você tem alterações em rascunho não exportadas. Deseja descartá-las e reler dados/02_apps_links.json?")) {
        return;
      }
      try { localStorage.removeItem(APPS_DRAFT_KEY); } catch (e) {}
      setAppsDirty(false);
      await loadAppsCatalogFromJson(true);
      selectedAppId = appsList[0] ? appsList[0].id : "";
      renderAppsLibraryBody();
      if (selectedAppId) this.previewApp(selectedAppId);
    },

    setFilter(kind, btn) {
      appsFilter = kind;
      document.querySelectorAll(".tv3-apps-chips .tv3-ib-mini").forEach(b => b.classList.remove("act"));
      if (btn) btn.classList.add("act");
      renderAppsLibraryBody();
    },

    setSearch(val) {
      appsSearch = String(val || "").trim().toLowerCase();
      renderAppsLibraryBody();
    },

    addAppFromBar() {
      const titleEl = $("tv3NewAppTitle");
      const urlEl = $("tv3NewAppUrl");
      const kindEl = $("tv3NewAppKind");
      let url = (urlEl ? urlEl.value : "").trim();
      if (!url) return;
      if (!/^(https?:|data:|blob:|\.\/|\.\.\/)/i.test(url)) url = "https://" + url;
      if (!safeAppHref(url)) return;
      const title = (titleEl ? titleEl.value : "").trim() || url.replace(/^https?:\/\//i, "").slice(0, 38);
      const kind = inferKind(url, kindEl ? kindEl.value : "auto");

      const item = {
        id: "app_" + Date.now().toString(36),
        title,
        url,
        kind,
        note: "Adicionado na Biblioteca TV 3.0",
        savedAt: new Date().toISOString()
      };
      appsList.unshift(item);
      saveAppsDraft();
      catalogSourceLabel = "rascunho local (não exportado)";
      if (titleEl) titleEl.value = "";
      if (urlEl) urlEl.value = "";
      selectedAppId = item.id;
      renderAppsLibraryBody();
      this.previewApp(item.id);
    },

    importHtmlFile(input) {
      const f = input && input.files && input.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        const item = {
          id: "html_" + Date.now().toString(36),
          title: f.name.replace(/\.(html?|HTML?)$/, ""),
          url: String(reader.result || ""),
          kind: "html",
          note: "App HTML local (apenas sessão atual)"
        };
        appsList.unshift(item);
        selectedAppId = item.id;
        renderAppsLibraryBody();
        this.previewApp(item.id);
      };
      reader.readAsDataURL(f);
      input.value = "";
    },

    previewApp(id) {
      selectedAppId = id;
      renderAppsLibraryBody();
      const item = appsList.find(x => x.id === id);
      const stageBody = $("tv3AppsStageBody");
      const stageTitle = $("tv3AppsStageTitle");
      const extLink = $("tv3AppsStageExt");
      if (!item || !stageBody) return;

      const resolved = safeAppHref(resolveAppUrl(item.url));
      if (stageTitle) stageTitle.textContent = `${item.title.toUpperCase()} · (${catalogSourceLabel})`;
      if (extLink) {
        extLink.href = resolved || "#";
        extLink.style.display = (!resolved || resolved.startsWith("data:")) ? "none" : "inline-flex";
      }

      if (!resolved) {
        stageBody.innerHTML = `<div class="tv3-aistudio-card"><p>URL inválida.</p></div>`;
        return;
      }

      const isAiStudio = /aistudio\.google\.com/i.test(resolved);
      if (isAiStudio) {
        stageBody.innerHTML = `
          <div class="tv3-aistudio-card">
            <div style="font-size:34px">🤖</div>
            <h3>${esc(item.title)}</h3>
            <p>O Google AI Studio bloqueia incorporação dentro de iframes por política de segurança do Google, mas está catalogado e pronto para abrir em 1 clique.</p>
            <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">
              <a href="${esc(resolved)}" target="_blank" rel="noopener noreferrer" class="tv3-pill-btn amber">↗ Abrir App no Google AI Studio</a>
              <button type="button" class="tv3-pill-btn" data-copy-ai="1">📋 Copiar Link</button>
            </div>
          </div>
        `;
        const cpBtn = stageBody.querySelector("[data-copy-ai]");
        if (cpBtn) cpBtn.onclick = () => this.copyAppUrl(item.id);
      } else {
        stageBody.innerHTML = `<iframe src="${esc(resolved)}" title="${esc(item.title)}" style="width:100%;height:100%;border:0;background:#fff" allow="autoplay; fullscreen; clipboard-read; clipboard-write"></iframe>`;
      }
    },

    castAppToTv(id) {
      const item = appsList.find(x => x.id === (id || selectedAppId));
      if (!item) return;
      const resolved = safeAppHref(resolveAppUrl(item.url));
      if (!resolved) return;
      if (window.TV3 && typeof window.TV3.receiveLiveCast === "function") {
        window.TV3.receiveLiveCast({
          url: resolved,
          title: item.title,
          desc: item.note || "App / Link Catalogado",
          minimizeStudio: true
        });
      } else if (HUB && typeof HUB.sendLiveCast === "function") {
        HUB.sendLiveCast({
          url: resolved,
          sourceUrl: HUB.isOnlineHttpUrl(resolved) ? resolved : "",
          title: item.title,
          desc: item.note || "App / Link Catalogado",
          minimizeStudio: true
        });
      }
    },

    copyAppUrl(id) {
      const item = appsList.find(x => x.id === id);
      if (!item) return;
      try { navigator.clipboard.writeText(resolveAppUrl(item.url)); } catch (e) {}
    },

    removeApp(id) {
      appsList = appsList.filter(x => x.id !== id);
      saveAppsDraft();
      catalogSourceLabel = "rascunho local (não exportado)";
      if (selectedAppId === id) selectedAppId = appsList[0] ? appsList[0].id : "";
      renderAppsLibraryBody();
      if (selectedAppId) this.previewApp(selectedAppId);
    },

    exportAppsJson() {
      const exportable = appsList.filter(x => !String(x.url).startsWith("data:"));
      const payload = {
        schema: "hb_tv3_apps_catalog_v1",
        exportedAt: new Date().toISOString(),
        items: exportable
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "02_apps_links.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      setAppsDirty(false);
      catalogSourceLabel = "dados/02_apps_links.json";
      renderAppsLibraryBody();
    }
  };
})();
