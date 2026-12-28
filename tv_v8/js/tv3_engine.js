/* ============================================================================
 * BRUTE_MAN TV 3.0 · MOTOR PRINCIPAL (tv3_engine.js)
 * - Cockpit 3D, Cinema 2D, Modo Foco Palco e Palco ver11
 * - Gaveta Smartbox com Grade de Todos os Canais (2 colunas por categoria),
 *   Dropdown agrupado por categoria e Lista detalhada dos Itens do Canal Atual
 * ============================================================================ */
(function () {
  const HUB = window.HB_HUB;
  const SB = window.TV3_SMARTBOX;
  const WM = window.TV3_WM;
  const YT_API_KEY = "AIzaSyC8TV1pK61kryOPgxG5X-P1oz8Z1132M4s";
  const GRADE_KEY = "BRUTE_MINHA_GRADE";

  const state = {
    channels: [],
    ads: [],
    chatTxt: "",
    claudinha: null,
    chIdx: 0,
    itemIdx: 0,
    adIdx: 0,
    adHold: false,
    isMuted: false,
    isPlaying: true,
    autoPlay: true,
    ecoHud: (function () {
      const saved = localStorage.getItem("BRUTE_PERF_MODE");
      if (saved === "eco") return true;
      if (saved === "ultra") return false;
      const cores = Number(navigator.hardwareConcurrency || 4);
      const mem = Number(navigator.deviceMemory || 8);
      return cores <= 4 || mem <= 4;
    })(),
    cinema2D: localStorage.getItem("BRUTE_VISAO") === "cinema",
    palcoFocus: false,
    pausedByModal: false,
    pausedByTab: false,
    tvSize: localStorage.getItem("BRUTE_TV_TAM") || "m",
    sidebarOpen: localStorage.getItem("BRUTE_SIDEBAR_OPEN") !== "0",
    sidebarView: "grid",   // "grid" = Todos os Canais (2 col por categoria) | "items" = Itens do Canal Atual
    sidebarFloat: false,
    chDropOpen: false,
    pipOpen: true,
    mobileTab: "palco",
    modalMinimized: false,
    modalTitle: "",
    portalCast: null,
    ytOverride: null,
    cleanupStage: null,
    modalWm: null,
    pipWm: null,
    sideWmReady: false
  };

  const $ = id => document.getElementById(id);

  function esc(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeExtUrl(u) {
    const s = String(u || "").trim();
    return /^https?:\/\//i.test(s) ? s : "";
  }

  function normalizeAds(rawAds, rawCat, rawVitrine) {
    const out = [];
    const aList = Array.isArray(rawAds) ? rawAds : (rawAds && rawAds.anuncios) || [];
    aList.filter(x => x && x.ativo !== false).forEach((x, idx) => {
      const linkProduto = safeExtUrl(x.linkProduto || "");
      const linkCompra = safeExtUrl(x.linkCompra || x.comprar || x.link || x.url || "");
      if (!linkProduto && !linkCompra) return;
      const galeria = Array.isArray(x.galeria)
        ? x.galeria.map(g => SB.resolveGoogleImageUrl(g)).filter(Boolean)
        : [];
      const rawImg = x.imagem || x.capa || (x.midias && x.midias[0] && x.midias[0].src) || galeria[0] || "";
      const image = rawImg ? SB.resolveGoogleImageUrl(rawImg) : "";
      out.push({
        id: String(x.id || ("ad_" + idx)),
        ordem: Number.isFinite(Number(x.ordem)) ? Number(x.ordem) : (idx + 1),
        tipo: String(x.tipo || "oferta").toLowerCase(),
        title: String(x.titulo || x.title || "Oferta BRUTE_MAN").trim(),
        subtitle: String(x.subtitulo || x.sub || "").trim(),
        category: String(x.categoria || "").trim(),
        badge: String(x.selo || x.badge || "OFERTA").trim(),
        origin: String(x.origem || "").trim(),
        price: String(x.preco || x.price || "").trim(),
        priceOld: String(x.precoDe || "").trim(),
        installment: String(x.parcelamento || "").trim(),
        features: Array.isArray(x.caracteristicas) ? x.caracteristicas.map(String).filter(Boolean) : [],
        image,
        gallery: galeria.length ? galeria : (image ? [image] : []),
        linkProduto,
        linkCompra: linkCompra || linkProduto,
        link: linkCompra || linkProduto,
        cta: String(x.botaoTexto || x.botao || x.cta || "VER OFERTA ↗").trim()
      });
    });

    out.sort((a, b) => a.ordem - b.ordem);
    if (out.length) return out;

    if (rawCat) {
      const pList = Array.isArray(rawCat) ? rawCat : (rawCat.P || []);
      pList.filter(p => p && p.n).forEach((p, idx) => {
        const img = (Array.isArray(p.media) && p.media.find(m => m && m.t !== "vid")) || {};
        const l = safeExtUrl(p.l || "");
        if (!l) return;
        out.push({
          id: "cat_" + idx, ordem: idx + 1, tipo: "oferta",
          title: p.n, subtitle: "", category: "", badge: p.bd || "CATÁLOGO", origin: "",
          price: +p.p > 0 ? `R$ ${(+p.p).toFixed(2).replace(".", ",")}` : "",
          priceOld: "", installment: "", features: [],
          image: img.src ? SB.resolveGoogleImageUrl(img.src) : "",
          gallery: img.src ? [SB.resolveGoogleImageUrl(img.src)] : [],
          linkProduto: "", linkCompra: l, link: l, cta: p.cta || "VER OFERTA ↗"
        });
      });
    }

    if (!out.length && rawVitrine) {
      [...(rawVitrine.ofertas || []), ...(rawVitrine.patrocinadores || [])].forEach((v, idx) => {
        const l = safeExtUrl(v.url || "");
        if (!l) return;
        out.push({
          id: v.id || ("vit_" + idx), ordem: idx + 1, tipo: "oferta",
          title: v.title || "Destaque", subtitle: v.sub || "", category: "",
          badge: v.badge || "DESTAQUE", origin: "", price: v.price || "",
          priceOld: "", installment: "", features: [],
          image: v.image ? SB.resolveGoogleImageUrl(v.image) : "",
          gallery: v.image ? [SB.resolveGoogleImageUrl(v.image)] : [],
          linkProduto: "", linkCompra: l, link: l, cta: v.cta || "ACESSAR ↗"
        });
      });
    }
    return out;
  }

  function applyLayoutFlags() {
    const root = $("tv3App");
    if (!root) return;
    document.body.classList.toggle("eco-hud", state.ecoHud);
    root.classList.toggle("eco-hud", state.ecoHud);
    root.classList.toggle("cinema-2d", state.cinema2D || state.ecoHud);
    root.classList.toggle("palco-focus", state.palcoFocus);
    root.classList.remove("size-p", "size-m", "size-g");
    root.classList.add("size-" + (["p", "m", "g"].includes(state.tvSize) ? state.tvSize : "m"));
    root.setAttribute("data-mob-tab", state.mobileTab);

    const side = $("tv3Sidebar");
    if (side) {
      side.classList.toggle("closed", !state.sidebarOpen || state.palcoFocus);
      side.classList.toggle("floating", state.sidebarFloat && window.innerWidth > 860);
      if (!state.sidebarFloat) {
        side.style.left = "";
        side.style.top = "";
        side.style.right = "";
        side.style.bottom = "";
        side.style.width = "";
        side.style.height = "";
      }
    }

    const pip = $("tv3Pip");
    if (pip) pip.classList.toggle("hidden", !state.pipOpen || state.palcoFocus);

    if ($("btnEcoMode")) {
      $("btnEcoMode").className = `tv3-ib ${state.ecoHud ? "gr act" : "cy"}`;
      $("btnEcoMode").setAttribute("data-tip", state.ecoHud
        ? "Modo Eco HUD Ativo|Leve (~50% menos GPU) · Clique para Ultra 3D"
        : "Modo Ultra 3D Ativo|Efeitos completos · Clique para Eco HUD leve");
    }
    if ($("btnCineMode")) $("btnCineMode").className = `tv3-ib ${(state.cinema2D || state.ecoHud) ? "gr act" : "off"}`;
    if ($("btnPalcoFocus")) $("btnPalcoFocus").className = `tv3-ib ${state.palcoFocus ? "or act" : "or"}`;
    if ($("btnAutoPlay")) $("btnAutoPlay").className = `tv3-ib ${state.autoPlay ? "gr" : "off"}`;
    if ($("btnMute")) {
      $("btnMute").className = `tv3-ib ${state.isMuted ? "rd" : "or"}`;
      $("btnMute").innerHTML = state.isMuted
        ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`
        : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
    }
    if ($("btnSidebar")) $("btnSidebar").className = `tv3-ib ${state.sidebarOpen && !state.palcoFocus ? "or" : "off"}`;
    if ($("btnPip")) $("btnPip").className = `tv3-ib ${state.pipOpen && !state.palcoFocus ? "cy" : "off"}`;
    if ($("btnSize")) $("btnSize").textContent = `TELA ${state.tvSize.toUpperCase()}`;

    if ($("btnSideGrid")) $("btnSideGrid").classList.toggle("act", state.sidebarView === "grid");
    if ($("btnSideFloat")) $("btnSideFloat").classList.toggle("act", state.sidebarFloat);

    const pill = $("btnSideModePill");
    if (pill) {
      if (state.sidebarView === "grid") {
        pill.className = "tv3-side-mode-pill";
        pill.textContent = "▸ ITENS DO CANAL ATUAL";
      } else {
        pill.className = "tv3-side-mode-pill cy";
        pill.textContent = "‹ TODOS OS CANAIS";
      }
    }

    document.querySelectorAll(".tv3-mob-nav button").forEach(b => {
      b.classList.toggle("act", b.dataset.mtab === state.mobileTab);
    });
  }

  function getActiveChannel() {
    return state.channels[state.chIdx] || state.channels[0] || { id: "CH0", title: "CANAL", videos: [] };
  }

  function getActiveItem() {
    if (state.portalCast) return state.portalCast;
    if (state.ytOverride) return state.ytOverride;
    const ch = getActiveChannel();
    const vids = ch.videos || [];
    return vids[state.itemIdx] || vids[0] || null;
  }

  function getGroupedChannels() {
    const groups = [];
    const map = new Map();
    state.channels.forEach((ch, idx) => {
      const cat = String(ch.category || "CANAIS").trim().toUpperCase() || "CANAIS";
      if (!map.has(cat)) {
        const entry = { category: cat, items: [] };
        map.set(cat, entry);
        groups.push(entry);
      }
      map.get(cat).items.push({ ch, idx });
    });
    return groups;
  }

  function renderStage() {
    const ch = getActiveChannel();
    const item = getActiveItem();
    const box = $("tv3ScreenBody");
    if (!box) return;

    if (typeof state.cleanupStage === "function") {
      state.cleanupStage();
      state.cleanupStage = null;
    }

    if ($("tv3ChannelBadge")) {
      $("tv3ChannelBadge").textContent = `CANAL ${state.chIdx + 1}/${Math.max(1, state.channels.length)}`;
    }
    if ($("tv3FootLeft")) {
      $("tv3FootLeft").textContent = `CANAL: #${ch.slug || ch.id} · ${item ? item.label : "AGUARDANDO"}`;
    }
    if ($("tv3FootRight")) {
      $("tv3FootRight").textContent = ch.auraScore || "NÚCLEO MODULAR v3.0";
    }

    const tabsEl = $("tv3ItemTabs");
    if (tabsEl) {
      const vids = ch.videos || [];
      tabsEl.innerHTML = (state.portalCast
        ? `<button type="button" class="tv3-tab-pill act" onclick="TV3.clearOverride()">🎬 PORTAL · ${esc(state.portalCast.title)} ✕</button>`
        : "") +
        (state.ytOverride
          ? `<button type="button" class="tv3-tab-pill act" onclick="TV3.clearOverride()">▶ BUSCA · ${esc(state.ytOverride.label)} ✕</button>`
          : "") +
        vids.map((v, idx) => {
          const isAct = !state.portalCast && !state.ytOverride && idx === state.itemIdx;
          return `<button type="button" class="tv3-tab-pill ${isAct ? "act" : ""}" onclick="TV3.selectItem(${idx})">▶ ${esc(v.label || ("ITEM " + (idx + 1)))}</button>`;
        }).join("");
    }

    const scr = $("tv3Screen");
    if (!item) {
      if (scr) scr.classList.remove("is-shorts");
      box.innerHTML = `<div style="color:#67e8f9;font:700 12px 'JetBrains Mono',monospace">Nenhum conteúdo neste canal.</div>`;
      renderMobileStageExtras();
      return;
    }

    const parsedStage = SB.parseOmniLink(item.url || "");
    if (scr) {
      scr.classList.toggle("is-shorts", parsedStage.type === "YOUTUBE_SHORTS");
    }

    state.cleanupStage = SB.mountMediaInto(box, item, {
      isMuted: state.isMuted,
      autoAdvance: state.autoPlay,
      onEnded: () => window.TV3.nextItem(),
      onFail: () => { if (state.autoPlay) setTimeout(() => window.TV3.nextItem(), 3500); },
      onBlocked: () => { state.isMuted = true; applyLayoutFlags(); },
      onStateChange: playing => {
        state.isPlaying = playing;
        if ($("btnCinePlay")) $("btnCinePlay").textContent = playing ? "⏸" : "▶";
        if ($("btnMobPlay")) $("btnMobPlay").textContent = playing ? "⏸" : "▶";
      }
    });

    renderMobileStageExtras();
  }

  function renderMobileStageExtras() {
    const ch = getActiveChannel();
    const vids = ch.videos || [];
    const qTitle = $("tv3MobQueueTitle");
    if (qTitle) {
      qTitle.textContent = `📺 ${ch.title} (${Math.min(vids.length, state.itemIdx + 1)}/${Math.max(1, vids.length)})`;
    }
    const qStrip = $("tv3MobQueueStrip");
    if (qStrip) {
      qStrip.innerHTML = vids.map((v, idx) => {
        const isAct = !state.portalCast && !state.ytOverride && idx === state.itemIdx;
        const thumb = SB.itemThumb(v);
        const parsed = SB.parseOmniLink(v.url || "");
        return `
          <button type="button" class="tv3-mob-qcard ${isAct ? "act" : ""}" onclick="TV3.selectItem(${idx})">
            <div class="tv3-mob-qthumb">
              ${thumb
                ? `<img src="${esc(thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none'">`
                : `<span style="font-size:18px;color:#67e8f9">${SB.typeIcon(parsed.type)}</span>`}
            </div>
            <div class="tv3-mob-qtitle">${String(idx + 1).padStart(2, "0")} · ${esc(v.label || "Item")}</div>
          </button>
        `;
      }).join("");
    }
    const offBar = $("tv3MobOfferBar");
    if (offBar) {
      const ad = state.ads[state.adIdx % Math.max(1, state.ads.length)];
      if (ad) {
        offBar.innerHTML = `
          <div style="min-width:0;flex:1">
            <div class="font-mono" style="font-size:8.5px;color:#fb923c;font-weight:800">🛍️ ${esc(ad.badge || "DESTAQUE")}</div>
            <div style="font-size:11px;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(ad.title)}</div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex:none">
            ${ad.price ? `<span class="font-hud" style="font-size:11px;font-weight:800;color:#fdba74">${esc(ad.price)}</span>` : ""}
            <button type="button" class="tv3-pill-btn amber" onclick="TV3.setMobileTab('ofertas')">VER ↗</button>
          </div>
        `;
      } else {
        offBar.innerHTML = `
          <span class="font-mono" style="font-size:10px;color:#fdba74">🛍️ VITRINE BRUTE_MAN SHOP</span>
          <button type="button" class="tv3-pill-btn amber" onclick="TV3.setMobileTab('ofertas')">ABRIR ↗</button>
        `;
      }
    }
  }

  function renderSidebar() {
    applyLayoutFlags();

    const ch = getActiveChannel();
    const vids = ch.videos || [];
    const totalCount = state.channels.length;

    if ($("tv3TotalChannelsBadge")) {
      $("tv3TotalChannelsBadge").textContent = `TOTAL: ${totalCount}`;
    }

    const itemWord = vids.length === 1 ? "1 item" : `${vids.length} itens`;
    if ($("tv3ChDropLabel")) {
      $("tv3ChDropLabel").textContent = `${ch.title}  •  ${itemWord}`;
    }
    if ($("tv3ChDropArrow")) {
      $("tv3ChDropArrow").textContent = state.chDropOpen ? "⌃" : "⌄";
    }

    // 1. Renderiza Dropdown agrupado por categoria (Print 3)
    const menu = $("tv3ChDropMenu");
    if (menu) {
      menu.classList.toggle("open", state.chDropOpen);
      const groups = getGroupedChannels();
      menu.innerHTML = groups.map(g => `
        <div class="tv3-drop-cat">${esc(g.category)}</div>
        ${g.items.map(({ ch: c, idx }) => {
          const isAct = idx === state.chIdx;
          const cnt = (c.videos || []).length;
          return `
            <button type="button" class="tv3-drop-row ${isAct ? "act" : ""}" onclick="TV3.selectChannel(${idx}, true)">
              <span style="display:flex;align-items:center;gap:7px;min-width:0;flex:1">
                <span style="color:${isAct ? "#fb923c" : "#e2e8f0"};font-size:9px">▶</span>
                <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.title)}</span>
              </span>
              <span class="tv3-drop-row-cnt">${cnt}</span>
            </button>
          `;
        }).join("")}
      `).join("");
    }

    const list = $("tv3SidebarList");
    if (!list) return;

    // 2. Visão GRADE DE TODOS OS CANAIS (2 colunas por categoria, igual Print 1)
    if (state.sidebarView === "grid") {
      const groups = getGroupedChannels();
      list.innerHTML = groups.map(g => `
        <div class="tv3-cat-section">
          <div class="tv3-cat-heading">${esc(g.category)}</div>
          <div class="tv3-ch-grid">
            ${g.items.map(({ ch: c, idx }) => {
              const isAct = idx === state.chIdx;
              const cVids = c.videos || [];
              const firstV = cVids[0] || {};
              const thumb = SB.itemThumb(firstV);
              const parsed = SB.parseOmniLink(firstV.url || "");
              const badgeTxt = c.badge || parsed.badge || "CANAL";
              const cntTxt = cVids.length === 1 ? "1 item" : `${cVids.length} itens`;
              return `
                <button type="button" class="tv3-ch-card ${isAct ? "act" : ""}" onclick="TV3.selectChannel(${idx}, true)">
                  <div class="tv3-ch-card-top">
                    <span class="tv3-ch-card-badge">${esc(badgeTxt)}</span>
                    <span class="tv3-ch-card-cnt">${cntTxt}</span>
                  </div>
                  <div class="tv3-ch-card-title" title="${esc(c.title)}">${esc(c.title)}</div>
                  <div class="tv3-ch-card-thumb">
                    ${thumb
                      ? `<img src="${esc(thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none'">`
                      : `<span style="font-size:22px;color:#67e8f9">${SB.typeIcon(parsed.type)}</span>`}
                  </div>
                  <div class="tv3-ch-card-foot">
                    <span class="tv3-ch-card-src">${SB.typeIcon(parsed.type)} ${esc(badgeTxt)}</span>
                    <span class="tv3-ch-card-ver">VER ⚡</span>
                  </div>
                </button>
              `;
            }).join("")}
          </div>
        </div>
      `).join("");
      return;
    }

    // 3. Visão ITENS DO CANAL ATUAL (Lista detalhada com selo ▶ NO AR, igual Print 4)
    const chHeaderHtml = `
      <div class="tv3-ch-detail-head">
        <div class="tv3-ch-detail-badge">${esc(ch.badge || "CANAL SMARTBOX")}</div>
        <div class="tv3-ch-detail-title">${esc(ch.title)}</div>
        ${ch.caseStudy ? `<div class="tv3-ch-detail-desc">${esc(ch.caseStudy)}</div>` : ""}
      </div>
    `;

    const itemsHtml = vids.map((v, idx) => {
      const isAct = !state.portalCast && !state.ytOverride && idx === state.itemIdx;
      const thumb = SB.itemThumb(v);
      const parsed = SB.parseOmniLink(v.url || "");
      return `
        <button type="button" class="tv3-item-card ${isAct ? "act" : ""}" onclick="TV3.selectItem(${idx})">
          <div class="tv3-item-thumb">
            ${isAct ? `<span class="tv3-item-thumb-live">▶ NO AR</span>` : ""}
            ${thumb
              ? `<img src="${esc(thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none'">`
              : `<span style="font-size:22px">${SB.typeIcon(parsed.type)}</span>`}
          </div>
          <div style="min-width:0;flex:1">
            <div class="font-mono" style="font-size:8.5px;color:#fb923c;font-weight:800">${idx + 1}/${vids.length} · ${parsed.badge}</div>
            <div class="font-hud" style="font-size:11.5px;font-weight:800;color:#fff;margin-top:2px;line-height:1.25">${esc(v.label || ("Item " + (idx + 1)))}</div>
            ${v.desc ? `<div class="tv3-item-desc">${esc(v.desc)}</div>` : `<div class="tv3-item-pill ${isAct ? "live" : ""}">${isAct ? "● NO AR" : parsed.badge}</div>`}
          </div>
        </button>
      `;
    }).join("");

    list.innerHTML = chHeaderHtml + itemsHtml;
  }

  function renderAdsMonitor() {
    const body = $("tv3PipBody");
    const counter = $("tv3PipCounter");
    if (!body) return;
    if (!state.ads.length) {
      if (counter) counter.textContent = "ANÚNCIOS (0)";
      body.innerHTML = `<div style="text-align:center;color:#94a3b8;font:700 10px 'JetBrains Mono',monospace;margin:auto">Nenhuma oferta carregada em dados/03_produtos_anuncios.json.</div>`;
      return;
    }
    const idx = state.adIdx % state.ads.length;
    const ad = state.ads[idx];
    if (counter) counter.textContent = `ANÚNCIOS (${idx + 1}/${state.ads.length})`;
    body.innerHTML = `
      <div class="tv3-ad-card">
        <div class="tv3-ad-thumb tv3-ad-click" onclick="TV3.openProductModal(${idx})" title="Clique para ver detalhes do produto">
          ${ad.image
            ? `<img src="${esc(ad.image)}" alt="${esc(ad.title)}" referrerpolicy="no-referrer">`
            : `<div class="tv3-ad-placeholder"><span style="font-size:24px">🛍️</span><span>${esc(ad.origin || "VER DETALHES")}</span></div>`}
          <span class="tv3-ad-badge">${esc(ad.badge)}</span>
          ${ad.origin ? `<span class="tv3-ad-origin">${esc(ad.origin)}</span>` : ""}
        </div>
        <div class="tv3-ad-title tv3-ad-click" onclick="TV3.openProductModal(${idx})" title="${esc(ad.title)}">${esc(ad.title)}</div>
        ${ad.subtitle ? `<div class="tv3-ad-sub">${esc(ad.subtitle)}</div>` : ""}
        <div class="tv3-ad-foot">
          <div class="tv3-ad-price-col">
            ${ad.priceOld ? `<span class="tv3-ad-old">${esc(ad.priceOld)}</span>` : ""}
            <span class="tv3-ad-price">${esc(ad.price || ad.badge || "OFERTA")}</span>
          </div>
          <a href="${esc(ad.linkCompra)}" target="_blank" rel="noopener noreferrer" class="tv3-pill-btn amber">${esc(ad.cta)}</a>
        </div>
      </div>
    `;
  }

  window.TV3 = {
    selectChannel(idx, openItemsView = true) {
      state.chIdx = Math.max(0, Math.min(state.channels.length - 1, Number(idx) || 0));
      state.itemIdx = 0;
      state.portalCast = null;
      state.ytOverride = null;
      state.chDropOpen = false;
      if (openItemsView) state.sidebarView = "items";
      renderSidebar();
      renderStage();
      if (window.HB_DEEPLINK) {
        const _ch = state.channels[state.chIdx];
        const _chId = (_ch && (_ch.id || _ch.slug || _ch.name)) ? (_ch.id || _ch.slug || _ch.name) : (state.chIdx + 1);
        window.HB_DEEPLINK.syncDeepLink({ tv: _chId, item: state.itemIdx + 1 }, true);
      }
      if (window.innerWidth <= 860) this.setMobileTab("palco");
    },

    selectItem(idx) {
      state.itemIdx = Math.max(0, Number(idx) || 0);
      state.portalCast = null;
      state.ytOverride = null;
      state.chDropOpen = false;
      renderSidebar();
      renderStage();
      if (window.HB_DEEPLINK) {
        const _ch = state.channels[state.chIdx];
        const _chId = (_ch && (_ch.id || _ch.slug || _ch.name)) ? (_ch.id || _ch.slug || _ch.name) : (state.chIdx + 1);
        window.HB_DEEPLINK.syncDeepLink({ tv: _chId, item: state.itemIdx + 1 }, true);
      }
      if (window.innerWidth <= 860) this.setMobileTab("palco");
    },

    toggleChannelDropdown(ev) {
      if (ev) ev.stopPropagation();
      state.chDropOpen = !state.chDropOpen;
      renderSidebar();
    },

    toggleSidebarView() {
      state.sidebarView = state.sidebarView === "grid" ? "items" : "grid";
      state.chDropOpen = false;
      renderSidebar();
    },

    toggleSidebarFloat() {
      if (window.innerWidth <= 860) return;
      state.sidebarFloat = !state.sidebarFloat;
      const side = $("tv3Sidebar");
      if (side && state.sidebarFloat && !state.sideWmReady && WM) {
        WM.attachWindowControls(side, { minW: 320, minH: 260, storageKey: "HB_TV3_SIDE_BOX" });
        state.sideWmReady = true;
      }
      applyLayoutFlags();
    },

    receiveLiveCast(castItem) {
      state.portalCast = castItem;
      if (castItem.minimizeStudio) this.minimizeModal();
      renderSidebar();
      renderStage();
    },

    clearOverride() {
      state.portalCast = null;
      state.ytOverride = null;
      renderSidebar();
      renderStage();
    },

    nextItem() {
      const ch = getActiveChannel();
      const vids = ch.videos || [];
      if (state.itemIdx + 1 < vids.length) {
        this.selectItem(state.itemIdx + 1);
      } else if (state.channels.length > 1) {
        this.selectChannel((state.chIdx + 1) % state.channels.length, state.sidebarView === "items");
      } else {
        this.selectItem(0);
      }
    },

    prevItem() {
      const ch = getActiveChannel();
      const vids = ch.videos || [];
      if (state.itemIdx > 0) {
        this.selectItem(state.itemIdx - 1);
      } else if (state.channels.length > 1) {
        const prevCh = (state.chIdx - 1 + state.channels.length) % state.channels.length;
        state.chIdx = prevCh;
        state.itemIdx = Math.max(0, ((state.channels[prevCh].videos) || []).length - 1);
        state.portalCast = null;
        state.ytOverride = null;
        renderSidebar();
        renderStage();
      }
    },

    togglePlayPause() {
      if (state.cleanupStage && typeof state.cleanupStage.togglePlay === "function") {
        state.cleanupStage.togglePlay();
      }
    },

    setVolume(pct) {
      if (state.cleanupStage && typeof state.cleanupStage.setVolume === "function") {
        state.cleanupStage.setVolume(Number(pct) || 50);
      }
    },

    toggleFullscreen() {
      const el = $("tv3Screen");
      if (!el) return;
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
    },

    toggleEcoHud() {
      state.ecoHud = !state.ecoHud;
      try { localStorage.setItem("BRUTE_PERF_MODE", state.ecoHud ? "eco" : "ultra"); } catch (e) {}
      applyLayoutFlags();
    },

    toggleCinema2D() {
      if (state.ecoHud) {
        state.ecoHud = false;
        state.cinema2D = false;
        try {
          localStorage.setItem("BRUTE_PERF_MODE", "ultra");
          localStorage.setItem("BRUTE_VISAO", "3d");
        } catch (e) {}
      } else {
        state.cinema2D = !state.cinema2D;
        try { localStorage.setItem("BRUTE_VISAO", state.cinema2D ? "cinema" : "3d"); } catch (e) {}
      }
      applyLayoutFlags();
    },

    togglePalcoFocus() {
      state.palcoFocus = !state.palcoFocus;
      if (state.palcoFocus) state.tvSize = "g";
      applyLayoutFlags();
    },

    cycleScreenSize() {
      state.tvSize = state.tvSize === "m" ? "g" : (state.tvSize === "g" ? "p" : "m");
      try { localStorage.setItem("BRUTE_TV_TAM", state.tvSize); } catch (e) {}
      applyLayoutFlags();
    },

    toggleMute() {
      state.isMuted = !state.isMuted;
      applyLayoutFlags();
      if (state.cleanupStage && typeof state.cleanupStage.setMuted === "function") {
        state.cleanupStage.setMuted(state.isMuted);
      }
    },

    toggleAutoPlay() {
      state.autoPlay = !state.autoPlay;
      applyLayoutFlags();
    },

    toggleSidebar() {
      state.palcoFocus = false;
      state.sidebarOpen = !state.sidebarOpen;
      state.chDropOpen = false;
      try { localStorage.setItem("BRUTE_SIDEBAR_OPEN", state.sidebarOpen ? "1" : "0"); } catch (e) {}
      applyLayoutFlags();
    },

    togglePip() {
      state.palcoFocus = false;
      state.pipOpen = !state.pipOpen;
      applyLayoutFlags();
    },

    setMobileTab(tab) {
      state.mobileTab = tab;
      if (tab === "canais") state.sidebarOpen = true;
      if (tab === "ofertas") state.pipOpen = true;
      applyLayoutFlags();
    },

    stepAd(delta) {
      if (!state.ads.length) return;
      state.adIdx = (state.adIdx + delta + state.ads.length) % state.ads.length;
      renderAdsMonitor();
    },

    toggleAdHold() {
      state.adHold = !state.adHold;
      if ($("btnAdHold")) $("btnAdHold").textContent = state.adHold ? "🔒" : "🔓";
    },

    openProductModal(idx) {
      const ad = state.ads[idx];
      if (!ad) return;
      const buyUrl = ad.linkCompra || ad.linkProduto || "#";

      if (ad.linkProduto) {
        const html = `
          <div style="display:flex;flex-direction:column;height:100%;width:100%">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 12px;background:#071222;border-bottom:1px solid rgba(0,242,254,0.25);flex:none">
              <span class="font-mono" style="font-size:10.5px;color:#67e8f9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(ad.title)}${ad.price ? " · " + esc(ad.price) : ""}</span>
              <a href="${esc(buyUrl)}" target="_blank" rel="noopener noreferrer" class="tv3-pill-btn amber">${esc(ad.cta)}</a>
            </div>
            <iframe src="${esc(ad.linkProduto)}" title="${esc(ad.title)}" style="flex:1;width:100%;border:0;background:#050811" allow="autoplay; clipboard-write"></iframe>
          </div>
        `;
        this.openCustomModal(`🛍️ ${ad.title}`, html, { popoutUrl: ad.linkProduto });
        return;
      }

      const feats = ad.features && ad.features.length
        ? `<ul style="margin:0;padding-left:18px;color:#cbd5e1;font-size:12.5px;line-height:1.6">${ad.features.map(f => `<li>${esc(f)}</li>`).join("")}</ul>`
        : "";
      const thumbs = (ad.gallery && ad.gallery.length > 1)
        ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${ad.gallery.map((g, gi) =>
            `<img src="${esc(g)}" alt="" referrerpolicy="no-referrer" style="width:52px;height:52px;border-radius:7px;object-fit:cover;cursor:pointer;border:1px solid rgba(0,242,254,0.4)" onclick="const m=document.getElementById('tv3ProdMainImg');if(m)m.src=this.src;">`
          ).join("")}</div>`
        : "";
      const html = `
        <div style="padding:18px;display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px;align-items:start">
          <div>
            <div style="border-radius:12px;overflow:hidden;border:1px solid rgba(249,115,22,0.45);background:#000;min-height:190px;display:flex;align-items:center;justify-content:center">
              ${ad.image
                ? `<img id="tv3ProdMainImg" src="${esc(ad.image)}" alt="${esc(ad.title)}" referrerpolicy="no-referrer" style="width:100%;display:block;object-fit:cover;max-height:380px">`
                : `<div class="tv3-ad-placeholder" style="min-height:220px"><span style="font-size:38px">🛍️</span><span>Adicione a imagem em dados/03_produtos_anuncios.json</span></div>`}
            </div>
            ${thumbs}
          </div>
          <div style="display:flex;flex-direction:column;gap:10px">
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <span class="tv3-tab-pill act">${esc(ad.badge)}</span>
              ${ad.origin ? `<span class="tv3-tab-pill">${esc(ad.origin)}</span>` : ""}
              ${ad.category ? `<span class="tv3-tab-pill">${esc(ad.category)}</span>` : ""}
            </div>
            <h2 class="font-hud" style="margin:0;font-size:17px;color:#fff;line-height:1.3">${esc(ad.title)}</h2>
            ${ad.subtitle ? `<p style="margin:0;color:#94a3b8;font-size:12.5px">${esc(ad.subtitle)}</p>` : ""}
            ${ad.price ? `<div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap">
              <span class="font-hud" style="font-size:22px;font-weight:900;color:#fbbf24">${esc(ad.price)}</span>
              ${ad.priceOld ? `<span style="font-size:12px;color:#64748b;text-decoration:line-through">${esc(ad.priceOld)}</span>` : ""}
            </div>` : ""}
            ${ad.installment ? `<div style="font-size:11.5px;color:#6ee7b7">${esc(ad.installment)}</div>` : ""}
            ${feats}
            <a href="${esc(buyUrl)}" target="_blank" rel="noopener noreferrer" class="tv3-pill-btn amber" style="justify-content:center;padding:11px 16px;font-size:12px;margin-top:6px">${esc(ad.cta)}</a>
          </div>
        </div>
      `;
      this.openCustomModal(`🛍️ ${ad.title}`, html, { popoutUrl: buyUrl });
    },

    pauseStageForBackground() {
      if (state.isPlaying && state.cleanupStage && typeof state.cleanupStage.pause === "function") {
        state.cleanupStage.pause();
        state.pausedByModal = true;
      }
    },

    resumeStageFromBackground() {
      if (state.pausedByModal && state.cleanupStage && typeof state.cleanupStage.play === "function") {
        state.cleanupStage.play();
      }
      state.pausedByModal = false;
    },

    openCustomModal(title, innerHtml, opts = {}) {
      state.modalTitle = title;
      state.modalMinimized = false;
      if (opts.pauseStage !== false) this.pauseStageForBackground();
      if ($("tv3ModalTitleText")) $("tv3ModalTitleText").textContent = title;
      const pop = $("tv3ModalPopout");
      if (pop) {
        if (opts.popoutUrl) {
          pop.href = opts.popoutUrl;
          pop.style.display = "inline-flex";
        } else {
          pop.style.display = "none";
        }
      }
      if ($("tv3ModalBody")) $("tv3ModalBody").innerHTML = innerHtml;
      if ($("tv3ModalDock")) $("tv3ModalDock").classList.remove("show");
      const bg = $("tv3ModalBg");
      if (bg) bg.classList.add("open");

      const win = $("tv3ModalWin");
      if (win && !win.dataset.wmReady && WM) {
        state.modalWm = WM.attachWindowControls(win, { minW: 360, minH: 260, storageKey: "HB_TV3_MODAL_BOX" });
        if (!localStorage.getItem("HB_TV3_MODAL_BOX")) {
          state.modalWm.centerDefault(0.88, 0.85, 1260, 840);
        }
        win.dataset.wmReady = "1";
      }
    },

    minimizeModal() {
      state.modalMinimized = true;
      if ($("tv3ModalBg")) $("tv3ModalBg").classList.remove("open");
      const dock = $("tv3ModalDock");
      if (dock) {
        if ($("tv3DockLabel")) $("tv3DockLabel").textContent = state.modalTitle || "JANELA MINIMIZADA";
        dock.classList.add("show");
      }
      this.resumeStageFromBackground();
    },

    restoreModal() {
      state.modalMinimized = false;
      if ($("tv3ModalDock")) $("tv3ModalDock").classList.remove("show");
      if ($("tv3ModalBg")) $("tv3ModalBg").classList.add("open");
      this.pauseStageForBackground();
    },

    maximizeModal() {
      const win = $("tv3ModalWin");
      if (!win) return;
      if (win.dataset.maximized === "1") {
        win.dataset.maximized = "0";
        if (state.modalWm) state.modalWm.centerDefault(0.88, 0.85, 1260, 840);
      } else {
        win.dataset.maximized = "1";
        win.style.left = "8px";
        win.style.top = "8px";
        win.style.width = (window.innerWidth - 16) + "px";
        win.style.height = (window.innerHeight - 16) + "px";
      }
    },

    closeModal() {
      state.modalMinimized = false;
      if ($("tv3ModalBg")) $("tv3ModalBg").classList.remove("open");
      if ($("tv3ModalDock")) $("tv3ModalDock").classList.remove("show");
      if ($("tv3ModalBody")) $("tv3ModalBody").innerHTML = "";
      this.resumeStageFromBackground();
      if (window.HB_DEEPLINK) {
        window.HB_DEEPLINK.clearDeepLink(true);
      }
    },

    toggleMobileSearch() {
      const hdr = document.querySelector(".tv3-header");
      if (!hdr) return;
      const opened = hdr.classList.toggle("mob-search-open");
      if (opened) {
        const inp = hdr.querySelector(".tv3-search-form input");
        if (inp) setTimeout(() => inp.focus(), 60);
      }
    },

    openBuiltinSocialModal() {
      const commCh = state.channels.find(c => c.id === "CH_COMUNIDADE_10");
      const commPosts = (commCh && commCh.videos) ? commCh.videos.map((v, idx) => ({
        id: v.id || ("soc_c_" + idx),
        title: v.label,
        url: v.url,
        capa: v.capa || "",
        desc: v.desc || "",
        author: (String(v.label || "").split("·")[1] || "@Comunidade").trim(),
        docMarkdown: v.docMarkdown || "",
        docFileName: v.docFileName || "HUB_VERSOES.md"
      })) : [];

      let localPub = [];
      try { localPub = JSON.parse(localStorage.getItem("hb_public_social_posts_v1") || "[]"); } catch (e) {}
      const mappedLocal = (Array.isArray(localPub) ? localPub : []).map((raw, idx) => {
        const p = HUB && HUB.normalizeSocialPost ? HUB.normalizeSocialPost(raw, "@Brute_Man") : raw;
        return {
          id: (p && p.id) || ("soc_l_" + idx),
          title: (p && p.title) || "Post",
          url: (p && (p.mediaUrl || p.coverUrl)) || "",
          capa: (p && (p.coverUrl || p.mediaUrl)) || "",
          desc: (p && p.prompt) || "",
          author: (p && p.authorHandle) || "@Brute_Man",
          docMarkdown: (p && p.docMarkdown) || "",
          docFileName: (p && p.docFileName) || "HUB_VERSOES.md"
        };
      });

      const allSocial = [...mappedLocal, ...commPosts];
      const onlineUrl = HUB ? HUB.MODULES.redeSocial : "https://bruto-man.github.io/brute_man_tv/social/index.html";

      const renderCards = (items) => items.length ? items.map((it, idx) => {
        const thumb = SB.itemThumb({ url: it.url, capa: it.capa });
        return `
          <div style="background:#081528;border:1px solid rgba(0,242,254,0.32);border-radius:12px;overflow:hidden;display:flex;flex-direction:column">
            <div style="width:100%;aspect-ratio:16/9;background:#02050a;display:flex;align-items:center;justify-content:center;overflow:hidden">
              ${thumb ? `<img src="${esc(thumb)}" alt="" style="width:100%;height:100%;object-fit:cover" onerror="this.style.display='none'">` : `<span style="font-size:28px">🎬</span>`}
            </div>
            <div style="padding:10px;display:flex;flex-direction:column;gap:5px">
              <div class="font-mono" style="font-size:9.5px;color:#fb923c;font-weight:800">${esc(it.author)}</div>
              <div style="font-size:13px;font-weight:700;color:#fff">${esc(it.title)}</div>
              ${it.desc ? `<div style="font-size:11px;color:#94a3b8;line-height:1.4">${esc(it.desc)}</div>` : ""}
              <div style="display:flex;gap:6px;margin-top:4px">
                <button type="button" class="tv3-pill-btn amber" style="flex:1;justify-content:center" onclick="TV3.castSocialBuiltin(${idx})">📺 Transmitir na TV</button>
              </div>
            </div>
          </div>
        `;
      }).join("") : `<div style="padding:24px;text-align:center;color:#94a3b8">Nenhum post encontrado. Publique um link rápido acima!</div>`;

      window._tv3BuiltinSocialItems = allSocial;

      const html = `
        <div style="padding:12px;display:flex;flex-direction:column;gap:10px">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:10px;background:rgba(0,242,254,0.08);border:1px solid rgba(0,242,254,0.28)">
            <span class="font-mono" style="font-size:10px;color:#67e8f9">🌐 REDE SOCIAL 3.0 · MODO INTEGRADO OFFLINE/MOBILE</span>
            <a href="${onlineUrl}" target="_blank" rel="noopener" class="tv3-pill-btn">↗ Versão Web</a>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <input id="socQuickTitle" placeholder="Título do post..." style="flex:1;min-width:130px;height:36px;border-radius:8px;border:1px solid rgba(0,242,254,0.35);background:#091424;color:#fff;padding:0 10px;font-size:12px">
            <input id="socQuickUrl" placeholder="Cole link (Drive, YouTube, Imagem, MP4)..." style="flex:2;min-width:170px;height:36px;border-radius:8px;border:1px solid rgba(0,242,254,0.35);background:#091424;color:#fff;padding:0 10px;font-size:12px">
            <button type="button" class="tv3-pill-btn amber" style="height:36px" onclick="TV3.addBuiltinSocialPost()">+ Postar</button>
          </div>
          <div id="socBuiltinGrid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px">
            ${renderCards(allSocial)}
          </div>
        </div>
      `;
      this.openCustomModal("🌐 BruteMan_Tv SOCIAL · REDE SOCIAL 3.0", html, { popoutUrl: onlineUrl });
    },

    castSocialBuiltin(idx) {
      const list = window._tv3BuiltinSocialItems || [];
      const it = list[idx];
      if (!it) return;
      this.receiveLiveCast({
        url: it.url,
        title: it.title,
        desc: it.desc,
        capa: it.capa,
        ...(it.docMarkdown ? { docMarkdown: it.docMarkdown, docFileName: it.docFileName } : {}),
        minimizeStudio: false
      });
      this.closeModal();
      if (window.innerWidth <= 860) this.setMobileTab("palco");
    },

    addBuiltinSocialPost() {
      const tEl = $("socQuickTitle");
      const uEl = $("socQuickUrl");
      const url = (uEl ? uEl.value : "").trim();
      if (!url) return;
      const title = (tEl ? tEl.value : "").trim() || "POST_BRUTE_" + new Date().toLocaleDateString("pt-BR");
      let pub = [];
      try { pub = JSON.parse(localStorage.getItem("hb_public_social_posts_v1") || "[]"); } catch (e) {}
      pub.unshift({
        id: "pf_" + Date.now(),
        title,
        mediaUrl: url,
        coverUrl: url,
        authorHandle: "@Brute_Man",
        visibility: "public"
      });
      try { localStorage.setItem("hb_public_social_posts_v1", JSON.stringify(pub)); } catch (e) {}
      this.openBuiltinSocialModal();
    },

    openBuiltinEstudioModal() {
      const ch = getActiveChannel();
      const it = getActiveItem();
      const onlineUrl = HUB ? HUB.MODULES.novoEstudio : "https://bruto-man.github.io/brute_man_tv/estudio/index.html";
      const html = `
        <div style="padding:14px;display:flex;flex-direction:column;gap:10px">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:10px;background:rgba(52,211,153,0.1);border:1px solid rgba(52,211,153,0.35)">
            <span class="font-mono" style="font-size:10px;color:#6ee7b7">⚡ ESTÚDIO EXPRESS · TRANSMISSÃO DIRETA AO PALCO</span>
            <a href="${onlineUrl}" target="_blank" rel="noopener" class="tv3-pill-btn">↗ Estúdio Completo</a>
          </div>
          <label class="font-mono" style="font-size:10px;color:#94a3b8">TÍTULO DA TRANSMISSÃO</label>
          <input id="estQuickTitle" value="${esc(it ? it.label : ch.title)}" style="height:38px;border-radius:9px;border:1px solid rgba(0,242,254,0.35);background:#091424;color:#fff;padding:0 12px;font-size:13px">
          <label class="font-mono" style="font-size:10px;color:#94a3b8">LINK DO VÍDEO / SHORTS / DRIVE / IMAGEM</label>
          <input id="estQuickUrl" value="${esc(it && HUB.isOnlineHttpUrl(it.url) ? it.url : "")}" placeholder="Cole link do YouTube, Shorts, Drive ou MP4..." style="height:38px;border-radius:9px;border:1px solid rgba(0,242,254,0.35);background:#091424;color:#fff;padding:0 12px;font-size:13px">
          <button type="button" class="tv3-pill-btn amber" style="height:40px;justify-content:center;font-size:11px" onclick="TV3.castFromBuiltinEstudio()">📺 TRANSMITIR AGORA NO PALCO DA TV</button>
        </div>
      `;
      this.openCustomModal("⚡ NOVO ESTÚDIO · BANCADA EXPRESS", html, { popoutUrl: onlineUrl });
    },

    castFromBuiltinEstudio() {
      const title = ($("estQuickTitle") ? $("estQuickTitle").value : "").trim() || "TRANSMISSÃO HB";
      const url = ($("estQuickUrl") ? $("estQuickUrl").value : "").trim();
      if (!url) return;
      this.receiveLiveCast({ url, title, minimizeStudio: false });
      this.closeModal();
      if (window.innerWidth <= 860) this.setMobileTab("palco");
    },

    openPalcoVer11() {
      if (window.HB_DEEPLINK) window.HB_DEEPLINK.syncDeepLink({ view: "palco" }, true);
      if (String(window.location.protocol || "") === "content:") {
        this.togglePalcoFocus();
        return;
      }
      const ch = getActiveChannel();
      const it = getActiveItem();
      const rawLink = it ? (it.sourceUrl || it.url || "") : "";
      const url = HUB.buildModuleUrl("novoPalco", {
        titulo: it ? it.label : ch.title,
        canal: ch.title,
        link: HUB.isOnlineHttpUrl(rawLink) ? rawLink : ""
      });
      this.openCustomModal(
        "📺 PALCO ver11 · MONITORES & VITRINE 1:1",
        `<iframe src="${url}" style="width:100%;height:100%;border:0" allow="clipboard-read; clipboard-write; autoplay; fullscreen"></iframe>`,
        { popoutUrl: url }
      );
    },

    openModuleModal(moduleKey) {
      if (moduleKey === "novoPalco") {
        this.togglePalcoFocus();
        return;
      }
      const isContentProto = String(window.location.protocol || "") === "content:";
      if (isContentProto && moduleKey === "redeSocial") {
        this.openBuiltinSocialModal();
        return;
      }
      if (isContentProto && moduleKey === "novoEstudio") {
        this.openBuiltinEstudioModal();
        return;
      }
      const ch = getActiveChannel();
      const it = getActiveItem();
      const rawLink = it ? (it.sourceUrl || it.url || "") : "";
      if (window.HB_DEEPLINK) {
        const _hbView = moduleKey === "redeSocial" ? "social" : (moduleKey === "novoEstudio" ? "estudio" : (moduleKey === "novoPalco" ? "palco" : ""));
        if (_hbView) window.HB_DEEPLINK.syncDeepLink({ view: _hbView }, true);
      }
      const url = HUB.buildModuleUrl(moduleKey, {
        titulo: it ? it.label : ch.title,
        canal: ch.title,
        link: HUB.isOnlineHttpUrl(rawLink) ? rawLink : ""
      });
      const titles = {
        redeSocial: "🌐 BruteMan_Tv SOCIAL · REDE SOCIAL 3.0",
        novoEstudio: "⚡ NOVO ESTÚDIO · BANCADA CRIATIVA & APPS"
      };
      this.openCustomModal(
        titles[moduleKey] || "HB STUDIO",
        `<iframe src="${url}" style="width:100%;height:100%;border:0" allow="clipboard-read; clipboard-write; autoplay; fullscreen"></iframe>`,
        { popoutUrl: url }
      );
    },

    openSalaModal() {
      const lines = String(state.chatTxt || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean).reverse();
      const bodyHtml = `<div style="padding:16px;display:flex;flex-direction:column;gap:8px">
        ${lines.length ? lines.map(l => {
          const p = l.split("|").map(x => x.trim());
          const isCla = /cl[aá]ud/i.test(p[1] || "");
          return `<div style="align-self:${isCla ? "flex-start" : "flex-end"};max-width:82%;padding:10px 14px;border-radius:14px;background:${isCla ? "rgba(167,139,250,0.16)" : "rgba(249,115,22,0.18)"};border:1px solid ${isCla ? "rgba(167,139,250,0.45)" : "rgba(249,115,22,0.45)"}">
            <div class="font-mono" style="font-size:9px;color:${isCla ? "#c4b5fd" : "#fdba74"};font-weight:800">${esc(p[1] || "RODRIGO")} · ${esc(p[0] || "")}</div>
            <div style="font-size:13px;margin-top:4px;line-height:1.45">${esc(p.slice(2).join(" | ") || l)}</div>
          </div>`;
        }).join("") : `<div style="color:#94a3b8;text-align:center;padding:30px">Nenhuma mensagem na sala ainda.</div>`}
      </div>`;
      this.openCustomModal("💬 NOSSA SALA · RODRIGO & CLÁUDIA", bodyHtml);
    },

    openClaudinhaModal() {
      const d = state.claudinha || {};
      const pauta = (d.pauta && d.pauta.itens) || [];
      const radar = (d.radar && d.radar.itens) || [];
      const bodyHtml = `<div style="padding:16px;display:flex;flex-direction:column;gap:12px">
        <div class="font-mono" style="font-size:10px;color:#c4b5fd">PAUTA DO DIA (${pauta.length}) · RADAR (${radar.length})</div>
        ${[...pauta, ...radar].map(it => `
          <div style="padding:12px;border-radius:12px;background:rgba(167,139,250,0.08);border:1px solid rgba(167,139,250,0.35)">
            <div class="font-hud" style="font-size:13px;font-weight:700;color:#fff">${esc(it.titulo || "")}</div>
            <div style="font-size:12px;color:#cbd5e1;margin-top:4px">${esc(it.texto || "")}</div>
          </div>
        `).join("") || `<div style="color:#94a3b8">Aguardando pauta do dia.</div>`}
      </div>`;
      this.openCustomModal("✨ ESPAÇO DA CLAUDINHA · PAUTA & RADAR", bodyHtml);
    },

    async searchYouTube(query) {
      const q = String(query || "").trim();
      if (!q) {
        let saved = [];
        try { saved = JSON.parse(localStorage.getItem(GRADE_KEY) || "[]"); } catch (e) {}
        const savedHtml = `<div style="padding:16px;display:flex;flex-direction:column;gap:8px">
          ${saved.length ? saved.map(v => `
            <div class="tv3-item-card" onclick="TV3.playYtResult('${esc(v.id)}', '${esc(String(v.title || "").replace(/'/g, ""))}', '${esc(v.thumb || "")}')">
              <div class="tv3-item-thumb"><img src="${esc(v.thumb || "")}" alt=""></div>
              <div><div class="font-hud" style="font-size:12px;font-weight:700">${esc(v.title)}</div><div class="font-mono" style="font-size:9px;color:#94a3b8">${esc(v.channel || "")}</div></div>
            </div>
          `).join("") : `<div style="color:#94a3b8;text-align:center;padding:30px">Digite algo na barra superior para pesquisar no YouTube.</div>`}
        </div>`;
        this.openCustomModal("★ MINHA GRADE SALVA", savedHtml);
        return;
      }

      this.openCustomModal(`🔍 YOUTUBE · "${esc(q)}"`, `<div style="padding:30px;text-align:center;color:#67e8f9;font:700 12px 'JetBrains Mono',monospace">Buscando "${esc(q)}" no YouTube...</div>`);
      try {
        const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=12&safeSearch=strict&videoEmbeddable=true&regionCode=BR&relevanceLanguage=pt&q=${encodeURIComponent(q)}&key=${YT_API_KEY}`;
        const res = await fetch(url);
        const data = await res.json();
        const items = (data.items || []).filter(x => x.id && x.id.videoId);
        const resHtml = `<div style="padding:16px;display:flex;flex-direction:column;gap:8px">
          ${items.map(x => {
            const vid = x.id.videoId;
            const tit = (x.snippet && x.snippet.title) || "Vídeo";
            const chT = (x.snippet && x.snippet.channelTitle) || "";
            const th = (x.snippet && x.snippet.thumbnails && x.snippet.thumbnails.medium && x.snippet.thumbnails.medium.url) || "";
            return `<div class="tv3-item-card" onclick="TV3.playYtResult('${esc(vid)}', '${esc(tit.replace(/'/g, ""))}', '${esc(th)}')">
              <div class="tv3-item-thumb"><img src="${esc(th)}" alt=""></div>
              <div><div class="font-hud" style="font-size:12px;font-weight:700">${esc(tit)}</div><div class="font-mono" style="font-size:9px;color:#94a3b8">${esc(chT)}</div></div>
            </div>`;
          }).join("")}
        </div>`;
        if ($("tv3ModalBody")) $("tv3ModalBody").innerHTML = resHtml;
      } catch (e) {
        if ($("tv3ModalBody")) $("tv3ModalBody").innerHTML = `<div style="padding:30px;text-align:center;color:#fca5a5">Erro ao consultar o YouTube.</div>`;
      }
    },

    playYtResult(videoId, title, thumb) {
      state.ytOverride = {
        url: `https://www.youtube.com/watch?v=${videoId}`,
        label: title || "YouTube",
        capa: thumb || ""
      };
      this.closeModal();
      renderSidebar();
      renderStage();
    },

    skipIntro() {
      const intro = $("tv3Intro");
      if (intro) intro.classList.add("hide");
    }
  };

  async function bootTv3() {
    applyLayoutFlags();

    const pipEl = $("tv3Pip");
    if (pipEl && WM) {
      state.pipWm = WM.attachWindowControls(pipEl, { minW: 250, minH: 185, storageKey: "HB_TV3_PIP_BOX" });
    }

    const tipEl = $("tv3HudTip");
    if (tipEl) {
      const showTip = (el) => {
        const raw = el.getAttribute("data-tip") || "";
        if (!raw) return;
        const idx = raw.indexOf("|");
        const t = idx >= 0 ? raw.slice(0, idx) : raw;
        const d = idx >= 0 ? raw.slice(idx + 1) : "";
        tipEl.innerHTML = `<b>${t}</b>${d ? `<span>${d}</span>` : ""}`;
        const r = el.getBoundingClientRect();
        const cx = Math.min(Math.max(r.left + r.width / 2, 120), window.innerWidth - 120);
        tipEl.style.left = cx + "px";
        tipEl.style.top = (r.bottom + 8) + "px";
        tipEl.classList.add("show");
      };
      const hideTip = () => tipEl.classList.remove("show");
      document.addEventListener("mouseover", e => {
        const btn = e.target && e.target.closest && e.target.closest("[data-tip]");
        if (btn) showTip(btn);
      });
      document.addEventListener("mouseout", e => {
        const btn = e.target && e.target.closest && e.target.closest("[data-tip]");
        if (btn) hideTip();
      });
      document.addEventListener("pointerdown", hideTip);
    }

    document.addEventListener("click", e => {
      if (state.chDropOpen) {
        const wrap = $("tv3ChDropWrap");
        if (wrap && !wrap.contains(e.target)) {
          state.chDropOpen = false;
          renderSidebar();
        }
      }
    });

    document.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        if (state.chDropOpen) {
          state.chDropOpen = false;
          renderSidebar();
        } else {
          window.TV3.closeModal();
        }
      }
    });

    HUB.listenLiveCast(castItem => window.TV3.receiveLiveCast(castItem));

    document.addEventListener("visibilitychange", () => {
      document.body.classList.toggle("tv3-tab-hidden", document.hidden);
      if (document.hidden) {
        if (state.isPlaying && state.cleanupStage && typeof state.cleanupStage.pause === "function") {
          state.cleanupStage.pause();
          state.pausedByTab = true;
        }
      } else if (state.pausedByTab && !state.pausedByModal) {
        state.pausedByTab = false;
        if (state.cleanupStage && typeof state.cleanupStage.play === "function") {
          state.cleanupStage.play();
        }
      }
    });

    setInterval(() => {
      if (!document.hidden && state.pipOpen && !state.adHold && state.ads.length > 1) {
        window.TV3.stepAd(1);
      }
    }, 25000);

    const bundle = await HUB.loadEcosystemBundle();
    state.channels = bundle.channels;
    state.ads = normalizeAds(bundle.rawAds, bundle.rawCat, bundle.rawVitrine);
    state.chatTxt = bundle.chatTxt;
    state.claudinha = bundle.claudinha;

    try {
      const p = new URLSearchParams(window.location.search);
      const c = parseInt(p.get("canal"), 10);
      const i = parseInt(p.get("item"), 10);
      if (!Number.isNaN(c) && state.channels[c]) {
        state.chIdx = c;
        if (!Number.isNaN(i) && state.channels[c].videos && state.channels[c].videos[i]) {
          state.itemIdx = i;
          state.sidebarView = "items";
        }
      }
      const mod = p.get("open");
      if (mod === "social") setTimeout(() => window.TV3.openModuleModal("redeSocial"), 250);
      if (mod === "estudio") setTimeout(() => window.TV3.openModuleModal("novoEstudio"), 250);
      if (mod === "palco") setTimeout(() => window.TV3.openPalcoVer11(), 250);
      if (mod === "apps" && WM) setTimeout(() => WM.openAppsLibrary(), 250);
    } catch (e) {}

    // Touch Swipe horizontal no palco mobile para trocar de episódio sem abrir gaveta
    const scrEl = $("tv3Screen");
    if (scrEl) {
      let swX = 0, swY = 0;
      scrEl.addEventListener("touchstart", e => {
        if (e.touches && e.touches[0]) {
          swX = e.touches[0].clientX;
          swY = e.touches[0].clientY;
        }
      }, { passive: true });
      scrEl.addEventListener("touchend", e => {
        if (!e.changedTouches || !e.changedTouches[0]) return;
        const dx = e.changedTouches[0].clientX - swX;
        const dy = e.changedTouches[0].clientY - swY;
        if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          if (dx < 0) window.TV3.nextItem();
          else window.TV3.prevItem();
        }
      }, { passive: true });
    }

    renderSidebar();
    renderAdsMonitor();
    renderStage();
    setTimeout(() => window.TV3.skipIntro(), 750);
  }

  bootTv3();
})();
