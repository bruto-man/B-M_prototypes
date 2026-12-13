/* ============================================================================
 * BRUTE_MAN TV 3.0 · MOTOR PRINCIPAL (tv3_engine.js)
 * Zero Babel / Zero React CDN — execução nativa instantânea
 * ============================================================================ */
(function () {
  const HUB = window.HB_HUB;
  const SB = window.TV3_SMARTBOX;
  const YT_API_KEY = "AIzaSyC8TV1pK61kryOPgxG5X-P1oz8Z1132M4s";
  const GRADE_KEY = "BRUTE_MINHA_GRADE";

  const state = {
    channels: [],
    ads: [],
    chatTxt: "",
    claudinha: null,
    ytPlaylists: { lists: [], itens: [] },
    chIdx: 0,
    itemIdx: 0,
    adIdx: 0,
    adHold: false,
    isMuted: false,
    autoPlay: true,
    cinema2D: localStorage.getItem("BRUTE_VISAO") === "cinema",
    tvSize: localStorage.getItem("BRUTE_TV_TAM") || "m",
    sidebarOpen: localStorage.getItem("BRUTE_SIDEBAR_OPEN") !== "0",
    pipOpen: true,
    portalCast: null,
    ytOverride: null,
    cleanupStage: null
  };

  const $ = id => document.getElementById(id);

  function normalizeAds(rawAds, rawCat, rawVitrine) {
    const out = [];
    // 1. anuncios.json
    const aList = Array.isArray(rawAds) ? rawAds : (rawAds && rawAds.anuncios) || [];
    aList.forEach((x, idx) => {
      const link = String((x && (x.link || x.url)) || "").trim();
      if (!link) return;
      out.push({
        id: "ad_" + idx,
        title: String(x.titulo || x.title || "Oferta BRUTE_MAN").trim(),
        badge: String(x.selo || "OFERTA").trim(),
        price: String(x.preco || "").trim(),
        oldPrice: String(x.precoAntigo || "").trim(),
        image: SB.resolveGoogleImageUrl(x.capa || (x.midias && x.midias[0] && x.midias[0].src) || ""),
        link: x.comprar || link,
        cta: String(x.botao || x.cta || "VER OFERTA ↗").trim()
      });
    });

    // 2. Fallback catalogo.json
    if (!out.length && rawCat) {
      const pList = Array.isArray(rawCat) ? rawCat : (rawCat.P || []);
      pList.filter(p => p && p.n).forEach((p, idx) => {
        const img = (Array.isArray(p.media) && p.media.find(m => m && m.t !== "vid")) || {};
        out.push({
          id: "cat_" + idx,
          title: p.n,
          badge: p.bd || "CATÁLOGO",
          price: +p.p > 0 ? `R$ ${(+p.p).toFixed(2).replace(".", ",")}` : "",
          oldPrice: "",
          image: SB.resolveGoogleImageUrl(img.src || ""),
          link: p.l || "#",
          cta: p.cta || "VER OFERTA ↗"
        });
      });
    }

    // 3. Fallback vitrine_cards_1x1.json (estudio_v2)
    if (!out.length && rawVitrine) {
      [...(rawVitrine.ofertas || []), ...(rawVitrine.patrocinadores || [])].forEach((v, idx) => {
        out.push({
          id: v.id || ("vit_" + idx),
          title: v.title || "Destaque",
          badge: v.badge || "DESTAQUE",
          price: v.price || "",
          oldPrice: "",
          image: SB.resolveGoogleImageUrl(v.image || ""),
          link: v.url || "#",
          cta: v.cta || "ACESSAR ↗"
        });
      });
    }
    return out;
  }

  function applyLayoutFlags() {
    const root = $("tv3App");
    if (!root) return;
    root.classList.toggle("cinema-2d", state.cinema2D);
    root.classList.remove("size-p", "size-m", "size-g");
    root.classList.add("size-" + (["p", "m", "g"].includes(state.tvSize) ? state.tvSize : "m"));

    const side = $("tv3Sidebar");
    if (side) side.classList.toggle("closed", !state.sidebarOpen);

    const pip = $("tv3Pip");
    if (pip) pip.classList.toggle("hidden", !state.pipOpen);

    if ($("btnCineMode")) $("btnCineMode").className = `tv3-ib ${state.cinema2D ? "gr" : "off"}`;
    if ($("btnAutoPlay")) $("btnAutoPlay").className = `tv3-ib ${state.autoPlay ? "gr" : "off"}`;
    if ($("btnMute")) {
      $("btnMute").className = `tv3-ib ${state.isMuted ? "off" : "or"}`;
      $("btnMute").textContent = state.isMuted ? "🔇 Mudo" : "🔊 Som";
    }
    if ($("btnSidebar")) $("btnSidebar").className = `tv3-ib ${state.sidebarOpen ? "or" : "off"}`;
    if ($("btnPip")) $("btnPip").className = `tv3-ib ${state.pipOpen ? "cy" : "off"}`;
    if ($("btnSize")) $("btnSize").textContent = `TELA ${state.tvSize.toUpperCase()}`;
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
      $("tv3FootRight").textContent = ch.auraScore || "BRUTE_MAN TV 3.0";
    }

    // Abas horizontais de itens no topo da tela
    const tabsEl = $("tv3ItemTabs");
    if (tabsEl) {
      const vids = ch.videos || [];
      tabsEl.innerHTML = (state.portalCast
        ? `<button type="button" class="tv3-tab-pill act" onclick="TV3.clearOverride()">🎬 PORTAL · ${state.portalCast.title} ✕</button>`
        : "") +
        (state.ytOverride
          ? `<button type="button" class="tv3-tab-pill act" onclick="TV3.clearOverride()">▶ BUSCA · ${state.ytOverride.label} ✕</button>`
          : "") +
        vids.map((v, idx) => {
          const isAct = !state.portalCast && !state.ytOverride && idx === state.itemIdx;
          return `<button type="button" class="tv3-tab-pill ${isAct ? "act" : ""}" onclick="TV3.selectItem(${idx})">${v.label || ("ITEM " + (idx + 1))}</button>`;
        }).join("");
    }

    if (!item) {
      box.innerHTML = `<div style="color:#67e8f9;font:700 12px 'JetBrains Mono',monospace">Nenhum conteúdo neste canal.</div>`;
      return;
    }

    state.cleanupStage = SB.mountMediaInto(box, item, {
      isMuted: state.isMuted,
      autoAdvance: state.autoPlay,
      onEnded: () => window.TV3.nextItem(),
      onFail: () => { if (state.autoPlay) setTimeout(() => window.TV3.nextItem(), 3500); },
      onBlocked: () => { state.isMuted = true; applyLayoutFlags(); }
    });
  }

  function renderSidebar() {
    const sel = $("tv3ChannelSelect");
    if (sel) {
      sel.innerHTML = state.channels.map((c, idx) =>
        `<option value="${idx}" ${idx === state.chIdx ? "selected" : ""}>${c.title} (${(c.videos || []).length})</option>`
      ).join("");
    }

    const ch = getActiveChannel();
    const list = $("tv3SidebarList");
    if (!list) return;
    const vids = ch.videos || [];
    list.innerHTML = vids.map((v, idx) => {
      const isAct = !state.portalCast && !state.ytOverride && idx === state.itemIdx;
      const thumb = SB.itemThumb(v);
      const parsed = SB.parseOmniLink(v.url || "");
      return `
        <button type="button" class="tv3-item-card ${isAct ? "act" : ""}" onclick="TV3.selectItem(${idx})">
          <div class="tv3-item-thumb">
            ${thumb ? `<img src="${thumb}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span style="font-size:22px">${SB.typeIcon(parsed.type)}</span>`}
          </div>
          <div style="min-width:0;flex:1">
            <div class="font-mono" style="font-size:8.5px;color:#fb923c;font-weight:800">${idx + 1}/${vids.length} · ${parsed.badge}</div>
            <div class="font-hud" style="font-size:11px;font-weight:700;color:#fff;margin-top:2px;line-height:1.25">${v.label || ("Item " + (idx + 1))}</div>
            ${v.desc ? `<div style="font-size:9.5px;color:#94a3b8;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${v.desc}</div>` : ""}
          </div>
        </button>
      `;
    }).join("");
  }

  function renderAdsMonitor() {
    const body = $("tv3PipBody");
    const counter = $("tv3PipCounter");
    if (!body) return;
    if (!state.ads.length) {
      if (counter) counter.textContent = "VITRINE";
      body.innerHTML = `<div style="text-align:center;color:#94a3b8;font:700 10px 'JetBrains Mono',monospace;margin:auto">Nenhuma oferta carregada no momento.</div>`;
      return;
    }
    const idx = state.adIdx % state.ads.length;
    const ad = state.ads[idx];
    if (counter) counter.textContent = `ANÚNCIOS (${idx + 1}/${state.ads.length})`;
    body.innerHTML = `
      <div class="tv3-ad-card">
        <div class="tv3-ad-thumb">
          <img src="${ad.image || SB.SAFE_IMG}" alt="${ad.title}" referrerpolicy="no-referrer">
          <span class="tv3-ad-badge">${ad.badge}</span>
        </div>
        <div style="min-width:0;flex:1;display:flex;flex-direction:column;justify-content:space-between;height:100%">
          <div>
            <div class="font-hud" style="font-size:11px;font-weight:800;color:#fff;line-height:1.25">${ad.title}</div>
            ${ad.price ? `<div class="font-hud" style="font-size:16px;font-weight:900;color:#fb923c;margin-top:4px">${ad.price}</div>` : ""}
          </div>
          <a href="${ad.link}" target="_blank" rel="noopener noreferrer" class="tv3-pill-btn amber" style="text-align:center;display:block">${ad.cta}</a>
        </div>
      </div>
    `;
  }

  // API pública do controlador TV 3.0
  window.TV3 = {
    selectChannel(idx) {
      state.chIdx = Math.max(0, Math.min(state.channels.length - 1, Number(idx) || 0));
      state.itemIdx = 0;
      state.portalCast = null;
      state.ytOverride = null;
      renderSidebar();
      renderStage();
    },

    selectItem(idx) {
      state.itemIdx = Math.max(0, Number(idx) || 0);
      state.portalCast = null;
      state.ytOverride = null;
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
        this.selectChannel((state.chIdx + 1) % state.channels.length);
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

    toggleCinema2D() {
      state.cinema2D = !state.cinema2D;
      try { localStorage.setItem("BRUTE_VISAO", state.cinema2D ? "cinema" : "3d"); } catch (e) {}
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
      state.sidebarOpen = !state.sidebarOpen;
      try { localStorage.setItem("BRUTE_SIDEBAR_OPEN", state.sidebarOpen ? "1" : "0"); } catch (e) {}
      applyLayoutFlags();
    },

    togglePip() {
      state.pipOpen = !state.pipOpen;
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

    openModuleModal(moduleKey) {
      const ch = getActiveChannel();
      const it = getActiveItem();
      const url = HUB.buildModuleUrl(moduleKey, {
        titulo: it ? it.label : ch.title,
        canal: ch.title
      });
      const titles = {
        redeSocial: "🌐 BruteMan_Tv SOCIAL · REDE SOCIAL OFICIAL",
        novoPalco: "🎬 NOVO PALCO · MONITORES & VITRINE",
        novoEstudio: "⚡ NOVO ESTÚDIO · BANCADA CRIATIVA & APPS"
      };
      if ($("tv3ModalTitle")) $("tv3ModalTitle").textContent = titles[moduleKey] || "HB STUDIO";
      if ($("tv3ModalPopout")) $("tv3ModalPopout").href = url;
      if ($("tv3ModalBody")) {
        $("tv3ModalBody").innerHTML = `<iframe src="${url}" style="width:100%;height:100%;border:0" allow="clipboard-read; clipboard-write; autoplay; fullscreen"></iframe>`;
      }
      if ($("tv3ModalBg")) $("tv3ModalBg").classList.add("open");
    },

    openSalaModal() {
      if ($("tv3ModalTitle")) $("tv3ModalTitle").textContent = "💬 NOSSA SALA · RODRIGO & CLÁUDIA";
      if ($("tv3ModalPopout")) $("tv3ModalPopout").style.display = "none";
      const lines = String(state.chatTxt || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean).reverse();
      if ($("tv3ModalBody")) {
        $("tv3ModalBody").innerHTML = `<div style="padding:16px;display:flex;flex-direction:column;gap:8px">
          ${lines.length ? lines.map(l => {
            const p = l.split("|").map(x => x.trim());
            const isCla = /cl[aá]ud/i.test(p[1] || "");
            return `<div style="align-self:${isCla ? "flex-start" : "flex-end"};max-width:82%;padding:10px 14px;border-radius:14px;background:${isCla ? "rgba(167,139,250,0.16)" : "rgba(249,115,22,0.18)"};border:1px solid ${isCla ? "rgba(167,139,250,0.45)" : "rgba(249,115,22,0.45)"}">
              <div class="font-mono" style="font-size:9px;color:${isCla ? "#c4b5fd" : "#fdba74"};font-weight:800">${p[1] || "RODRIGO"} · ${p[0] || ""}</div>
              <div style="font-size:13px;margin-top:4px;line-height:1.45">${p.slice(2).join(" | ") || l}</div>
            </div>`;
          }).join("") : `<div style="color:#94a3b8;text-align:center;padding:30px">Nenhuma mensagem na sala ainda.</div>`}
        </div>`;
      }
      if ($("tv3ModalBg")) $("tv3ModalBg").classList.add("open");
    },

    openClaudinhaModal() {
      if ($("tv3ModalTitle")) $("tv3ModalTitle").textContent = "✨ ESPAÇO DA CLAUDINHA · PAUTA & RADAR";
      if ($("tv3ModalPopout")) $("tv3ModalPopout").style.display = "none";
      const d = state.claudinha || {};
      const pauta = (d.pauta && d.pauta.itens) || [];
      const radar = (d.radar && d.radar.itens) || [];
      if ($("tv3ModalBody")) {
        $("tv3ModalBody").innerHTML = `<div style="padding:16px;display:flex;flex-direction:column;gap:12px">
          <div class="font-mono" style="font-size:10px;color:#c4b5fd">PAUTA DO DIA (${pauta.length}) · RADAR (${radar.length})</div>
          ${[...pauta, ...radar].map(it => `
            <div style="padding:12px;border-radius:12px;background:rgba(167,139,250,0.08);border:1px solid rgba(167,139,250,0.35)">
              <div class="font-hud" style="font-size:13px;font-weight:700;color:#fff">${it.titulo || ""}</div>
              <div style="font-size:12px;color:#cbd5e1;margin-top:4px">${it.texto || ""}</div>
            </div>
          `).join("") || `<div style="color:#94a3b8">Aguardando pauta do dia.</div>`}
        </div>`;
      }
      if ($("tv3ModalBg")) $("tv3ModalBg").classList.add("open");
    },

    async searchYouTube(query) {
      const q = String(query || "").trim();
      if ($("tv3ModalTitle")) $("tv3ModalTitle").textContent = q ? `🔍 YOUTUBE · "${q}"` : "★ MINHA GRADE SALVA";
      if ($("tv3ModalPopout")) $("tv3ModalPopout").style.display = "none";
      if ($("tv3ModalBg")) $("tv3ModalBg").classList.add("open");
      const body = $("tv3ModalBody");
      if (!body) return;

      if (!q) {
        let saved = [];
        try { saved = JSON.parse(localStorage.getItem(GRADE_KEY) || "[]"); } catch (e) {}
        body.innerHTML = `<div style="padding:16px;display:flex;flex-direction:column;gap:8px">
          ${saved.length ? saved.map(v => `
            <div class="tv3-item-card" onclick="TV3.playYtResult('${v.id}', '${String(v.title || "").replace(/'/g, "")}', '${v.thumb || ""}')">
              <div class="tv3-item-thumb"><img src="${v.thumb || ""}" alt=""></div>
              <div><div class="font-hud" style="font-size:12px;font-weight:700">${v.title}</div><div class="font-mono" style="font-size:9px;color:#94a3b8">${v.channel || ""}</div></div>
            </div>
          `).join("") : `<div style="color:#94a3b8;text-align:center;padding:30px">Digite algo na barra superior para pesquisar no YouTube.</div>`}
        </div>`;
        return;
      }

      body.innerHTML = `<div style="padding:30px;text-align:center;color:#67e8f9;font:700 12px 'JetBrains Mono',monospace">Buscando "${q}" no YouTube...</div>`;
      try {
        const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=12&safeSearch=strict&videoEmbeddable=true&regionCode=BR&relevanceLanguage=pt&q=${encodeURIComponent(q)}&key=${YT_API_KEY}`;
        const res = await fetch(url);
        const data = await res.json();
        const items = (data.items || []).filter(x => x.id && x.id.videoId);
        body.innerHTML = `<div style="padding:16px;display:flex;flex-direction:column;gap:8px">
          ${items.map(x => {
            const vid = x.id.videoId;
            const tit = (x.snippet && x.snippet.title) || "Vídeo";
            const chT = (x.snippet && x.snippet.channelTitle) || "";
            const th = (x.snippet && x.snippet.thumbnails && x.snippet.thumbnails.medium && x.snippet.thumbnails.medium.url) || "";
            return `<div class="tv3-item-card" onclick="TV3.playYtResult('${vid}', '${tit.replace(/'/g, "")}', '${th}')">
              <div class="tv3-item-thumb"><img src="${th}" alt=""></div>
              <div><div class="font-hud" style="font-size:12px;font-weight:700">${tit}</div><div class="font-mono" style="font-size:9px;color:#94a3b8">${chT}</div></div>
            </div>`;
          }).join("")}
        </div>`;
      } catch (e) {
        body.innerHTML = `<div style="padding:30px;text-align:center;color:#fca5a5">Erro ao consultar o YouTube.</div>`;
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

    closeModal() {
      if ($("tv3ModalBg")) $("tv3ModalBg").classList.remove("open");
      if ($("tv3ModalBody")) $("tv3ModalBody").innerHTML = "";
      if ($("tv3ModalPopout")) $("tv3ModalPopout").style.display = "inline-flex";
    },

    skipIntro() {
      const intro = $("tv3Intro");
      if (intro) intro.classList.add("hide");
    }
  };

  async function bootTv3() {
    applyLayoutFlags();

    // Escuta cast ao vivo do Estúdio / Palco / Rede Social
    HUB.listenLiveCast(castItem => {
      state.portalCast = castItem;
      if (castItem.minimizeStudio) window.TV3.closeModal();
      renderSidebar();
      renderStage();
    });

    // Giro automático dos anúncios a cada 25s (se não estiver travado)
    setInterval(() => {
      if (!document.hidden && state.pipOpen && !state.adHold && state.ads.length > 1) {
        window.TV3.stepAd(1);
      }
    }, 25000);

    const bundle = await HUB.loadEcosystemBundle();
    state.channels = bundle.channels.length ? bundle.channels : [{
      id: "CH_FALLBACK",
      title: "BRUTE_MAN TV",
      badge: "AO VIVO",
      videos: [{ label: "Aguardando canais.json", url: "claudinha:pauta", desc: "Verifique sua conexão com o GitHub." }]
    }];
    state.ads = normalizeAds(bundle.rawAds, bundle.rawCat, bundle.rawVitrine);
    state.chatTxt = bundle.chatTxt;
    state.claudinha = bundle.claudinha;

    // Lê parâmetros de URL (?canal=X&item=Y)
    try {
      const p = new URLSearchParams(window.location.search);
      const c = parseInt(p.get("canal"), 10);
      const i = parseInt(p.get("item"), 10);
      if (!Number.isNaN(c) && state.channels[c]) {
        state.chIdx = c;
        if (!Number.isNaN(i) && state.channels[c].videos && state.channels[c].videos[i]) {
          state.itemIdx = i;
        }
      }
    } catch (e) {}

    renderSidebar();
    renderAdsMonitor();
    renderStage();
    setTimeout(() => window.TV3.skipIntro(), 900);
  }

  bootTv3();
})();
