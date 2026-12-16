/* ============================================================================
 * BRUTE_MAN TV 3.0 · ARQUIVO ÚNICO DE INTEGRAÇÃO MODULAR (hb_hub.js)
 * ----------------------------------------------------------------------------
 * - Auto-detecta a raiz do projeto (HUB_ROOT), funcionando tanto localmente
 *   (file:// ou localhost) quanto em qualquer repositório GitHub Pages
 * - Rotas de navegação apontam para os 4 módulos locais:
 *     * index.html         -> TV 3.0 Principal
 *     * palco/index.html   -> Palco ver11 (Cabine Curva 3D + Cards 1:1)
 *     * social/index.html  -> Rede Social 3.0 (Cyber HUD)
 *     * estudio/index.html -> Novo Estúdio + Catálogo de Apps
 * - Canais: lê direto de ./tv.json (sem cache) com espelho local em
 *   js/tv3_canais.js (window.HB_TV_DATA) para abrir instantaneamente offline
 * ============================================================================ */
(function () {
  const DEFAULT_REMOTE_BASE = "https://bruto-man.github.io/brute_man_tv/";

  const IS_CONTENT_URI = String(window.location.protocol || "") === "content:";
  let HUB_ROOT = "./";
  try {
    if (IS_CONTENT_URI) {
      HUB_ROOT = DEFAULT_REMOTE_BASE;
    } else if (document.currentScript && document.currentScript.src) {
      HUB_ROOT = new URL(".", document.currentScript.src).href;
    } else {
      HUB_ROOT = new URL(".", window.location.href).href;
    }
  } catch (e) {}

  function detectDataBase() {
    try {
      const p = new URLSearchParams(window.location.search);
      const qBase = p.get("hub");
      if (qBase && /^https?:\/\//i.test(qBase)) {
        return qBase.endsWith("/") ? qBase : qBase + "/";
      }
      const custom = localStorage.getItem("HB_TV3_CUSTOM_DATA_BASE");
      if (custom && /^https?:\/\//i.test(custom)) {
        return custom.endsWith("/") ? custom : custom + "/";
      }
    } catch (e) {}
    return DEFAULT_REMOTE_BASE;
  }

  const DATA_BASE = detectDataBase();

  window.HB_HUB = {
    VERSION: "TV 3.0 · Modular (TV / Palco ver11 / Social / Estúdio)",
    HUB_ROOT,
    DATA_BASE,

    MODULES: {
      tvPalco:     new URL("index.html", HUB_ROOT).href,
      novoPalco:   new URL("palco/index.html", HUB_ROOT).href,
      redeSocial:  new URL("social/index.html", HUB_ROOT).href,
      novoEstudio: new URL("estudio/index.html", HUB_ROOT).href,
      appsJson:    new URL("catalogo_apps_tv3.json", HUB_ROOT).href,
      tvJson:      new URL("tv.json", HUB_ROOT).href
    },

    ENDPOINTS: {
      canais:      "canais.json",
      anuncios:    "anuncios.json",
      catalogo:    "catalogo.json",
      vitrineV2:   "estudio_v2/vitrine_cards_1x1.json",
      youtubePl:   "dados/youtube.json",
      chat:        "chat.txt",
      claudinha:   "claudinha.json",
      indice10:    "studiodata/contas/_indice_10_contas.json",
      contasDir:   "studiodata/contas/"
    },

    resolveModuleAppUrl(rawUrl) {
      const u = String(rawUrl || "").trim();
      if (!u) return "";
      if (u === "./palco/index.html" || u === "../palco/index.html") return this.MODULES.novoPalco;
      if (u === "./social/index.html" || u === "../social/index.html") return this.MODULES.redeSocial;
      if (u === "./estudio/index.html" || u === "../estudio/index.html") return this.MODULES.novoEstudio;
      if (u === "./index.html" || u === "../index.html") return this.MODULES.tvPalco;
      if (u.startsWith("./") || u.startsWith("../")) {
        try { return new URL(u.replace(/^\.\.\//, "./"), HUB_ROOT).href; } catch (e) {}
      }
      return u;
    },

    resolveAssetUrl(rawUrl, context = "root") {
      const u = String(rawUrl || "").trim();
      if (!u) return "";
      if (/^(https?:|data:|blob:|claudinha:|cartao:)/i.test(u)) return u;
      if (u.startsWith("../studiodata/")) return DATA_BASE + u.slice(3);
      if (u.startsWith("../midia/")) return DATA_BASE + u.slice(3);
      if (u.startsWith("midia/")) return DATA_BASE + u;
      if (u.startsWith("./midias/") && context === "estudio") {
        return DATA_BASE + "estudio/" + u.slice(2);
      }
      if (u.startsWith("./")) return DATA_BASE + u.slice(2);
      return DATA_BASE + u.replace(/^\/+/, "");
    },

    isOnlineHttpUrl(u) {
      return /^https?:\/\//i.test(String(u || "").trim());
    },

    async fetchJsonCascade(relPath, triesRemote = 2) {
      const candidates = [];
      const proto = String(window.location.protocol || "");
      const host = String(window.location.hostname || "");
      const isLocalHttp = proto.startsWith("http") && (host === "localhost" || host === "127.0.0.1" || host.startsWith("192.168."));

      if (isLocalHttp) {
        candidates.push("./" + relPath);
        candidates.push("../" + relPath);
      }

      const remoteUrl = DATA_BASE + relPath;
      for (let i = 0; i < triesRemote; i++) {
        candidates.push(remoteUrl);
      }

      for (let idx = 0; idx < candidates.length; idx++) {
        const target = candidates[idx];
        try {
          const sep = target.includes("?") ? "&" : "?";
          const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
          const timer = ctrl ? setTimeout(() => ctrl.abort(), 5000) : null;
          const res = await fetch(`${target}${sep}t=${Date.now()}_${idx}`, {
            cache: "no-store",
            ...(ctrl ? { signal: ctrl.signal } : {})
          });
          if (timer) clearTimeout(timer);
          if (res.ok) return await res.json();
        } catch (e) {}
      }
      return null;
    },

    async fetchTextCascade(relPath) {
      const candidates = [];
      const proto = String(window.location.protocol || "");
      const host = String(window.location.hostname || "");
      const isLocalHttp = proto.startsWith("http") && (host === "localhost" || host === "127.0.0.1" || host.startsWith("192.168."));

      if (isLocalHttp) {
        candidates.push("./" + relPath);
        candidates.push("../" + relPath);
      }
      candidates.push(DATA_BASE + relPath);

      for (let idx = 0; idx < candidates.length; idx++) {
        const target = candidates[idx];
        try {
          const sep = target.includes("?") ? "&" : "?";
          const res = await fetch(`${target}${sep}t=${Date.now()}_${idx}`, { cache: "no-store" });
          if (res.ok) return await res.text();
        } catch (e) {}
      }
      return "";
    },

    async loadLocalOrGithubTvJson() {
      // 1. Tenta ler ./tv.json direto da raiz do projeto atual (sem cache)
      const tvPaths = [
        this.MODULES.tvJson,
        "./tv.json",
        "../tv.json"
      ].filter((v, i, a) => v && a.indexOf(v) === i);

      for (const p of tvPaths) {
        try {
          const res = await fetch(`${p}?t=${Date.now()}`, { cache: "no-store" });
          if (res.ok) {
            const j = await res.json();
            if (j && Array.isArray(j.canais) && j.canais.length) {
              return j;
            }
          }
        } catch (e) {}
      }

      // 2. Espelho local instantâneo via js/tv3_canais.js (funciona 100% em file://)
      if (window.HB_TV_DATA && Array.isArray(window.HB_TV_DATA.canais) && window.HB_TV_DATA.canais.length) {
        return window.HB_TV_DATA;
      }

      // 3. Contingência: dados/tv.json ou canais.json do repositório oficial
      const remoteTv = await this.fetchJsonCascade("dados/tv.json", 1);
      if (remoteTv && Array.isArray(remoteTv.canais) && remoteTv.canais.length) {
        return remoteTv;
      }
      const remoteCanais = await this.fetchJsonCascade(this.ENDPOINTS.canais, 1);
      if (Array.isArray(remoteCanais) && remoteCanais.length) {
        return { canais: remoteCanais };
      }
      return { canais: [] };
    },

    async loadCommunity10Channel() {
      const idx = await this.fetchJsonCascade(this.ENDPOINTS.indice10, 1);
      const accs = Array.isArray(idx && idx.accounts) ? idx.accounts.slice(0, 10) : [];
      if (!accs.length) return null;

      const profiles = await Promise.all(
        accs.map(async a => {
          const slug = String(a.folder || a.handle || "user").replace(/^@/, "").toLowerCase();
          const rel = a.file || `${slug}/${slug}_user.json`;
          let data = await this.fetchJsonCascade(this.ENDPOINTS.contasDir + rel, 1);
          if (!data) data = await this.fetchJsonCascade(`${this.ENDPOINTS.contasDir}${slug}/perfil.json`, 1);
          if (!data) data = await this.fetchJsonCascade(`${this.ENDPOINTS.contasDir}${slug}.json`, 1);
          return data;
        })
      );

      const videos = [];
      profiles.forEach((accData, i) => {
        if (!accData || !Array.isArray(accData.publicPosts)) return;
        const handle = accData.handle || accs[i].handle || "@Criador";
        accData.publicPosts.forEach((p, pi) => {
          if (!p || !p.primaryUrl || String(p.primaryUrl).startsWith("local://")) return;
          const mediaUrl = this.resolveAssetUrl(p.primaryUrl, "estudio");
          const coverUrl = this.resolveAssetUrl(p.coverUrl || p.primaryUrl, "estudio");
          videos.push({
            id: p.postId || `c10_${i}_${pi}`,
            label: `${p.title || "Post"} · ${handle}`,
            url: mediaUrl,
            capa: coverUrl,
            desc: `${p.prompt || ""} (${handle})`.trim(),
            ...(p.docMarkdown ? { docMarkdown: p.docMarkdown, docFileName: p.docFileName || "HUB_VERSOES.md" } : {})
          });
        });
      });

      if (!videos.length) return null;
      return {
        id: "CH_COMUNIDADE_10",
        slug: "10-privilegiados",
        title: "🌐 10 PRIVILEGIADOS",
        badge: "COMUNIDADE",
        category: "COMUNIDADE",
        auraScore: "REDE SOCIAL AO VIVO",
        caseStudy: "Feed integrado em tempo real das contas oficiais da BruteMan_Tv SOCIAL.",
        videos
      };
    },

    async loadEcosystemBundle() {
      const [tvObj, comm10, rawAds, rawCat, rawVitrine, rawYtPl, remoteChatTxt, remoteClaudinha] = await Promise.all([
        this.loadLocalOrGithubTvJson(),
        this.loadCommunity10Channel(),
        this.fetchJsonCascade(this.ENDPOINTS.anuncios, 1),
        this.fetchJsonCascade(this.ENDPOINTS.catalogo, 1),
        this.fetchJsonCascade(this.ENDPOINTS.vitrineV2, 1),
        this.fetchJsonCascade(this.ENDPOINTS.youtubePl, 1),
        this.fetchTextCascade(this.ENDPOINTS.chat),
        this.fetchJsonCascade(this.ENDPOINTS.claudinha, 1)
      ]);

      const baseChannels = (Array.isArray(tvObj.canais) ? tvObj.canais : [])
        .filter(c => c && c.id && !String(c.id).startsWith("CAT_"))
        .map(c => ({
          ...c,
          videos: (Array.isArray(c.videos) ? c.videos : []).map(v => ({
            ...v,
            capa: v.capa ? this.resolveAssetUrl(v.capa, "root") : ""
          }))
        }));

      const merged = comm10 ? [...baseChannels, comm10] : baseChannels;

      // Converte postagens do tv.json para o formato da Nossa Sala caso chat.txt remoto não carregue
      let finalChatTxt = remoteChatTxt || "";
      if (!finalChatTxt && Array.isArray(tvObj.postagens) && tvObj.postagens.length) {
        finalChatTxt = tvObj.postagens
          .slice()
          .reverse()
          .map(p => `${(p.when || "").slice(0, 10)} | ${p.who || "RODRIGO"} | ${(p.title ? p.title + ": " : "") + (p.text || "").replace(/\n+/g, " ")}`)
          .join("\n");
      }

      const finalClaudinha = (tvObj.claudinha && (tvObj.claudinha.pauta || tvObj.claudinha.radar))
        ? tvObj.claudinha
        : (remoteClaudinha || null);

      return {
        channels: merged,
        rawAds,
        rawCat,
        rawVitrine,
        rawYtPl,
        chatTxt: finalChatTxt,
        claudinha: finalClaudinha,
        source: "tv_json"
      };
    },

    buildModuleUrl(moduleKey, ctx = {}) {
      const base = this.MODULES[moduleKey] || this.MODULES.redeSocial;
      try {
        const u = new URL(base);
        if (ctx.titulo) u.searchParams.set("titulo", ctx.titulo);
        if (ctx.canal) u.searchParams.set("canal", ctx.canal);
        if (ctx.prompt) u.searchParams.set("prompt", ctx.prompt);
        if (ctx.link && this.isOnlineHttpUrl(ctx.link)) {
          u.searchParams.set("link", ctx.link);
        }
        return u.toString();
      } catch (e) {
        return base;
      }
    },

    sendLiveCast(rawPayload) {
      const payload = {
        type: "HB_PORTAL_CAST",
        url: rawPayload.url || "",
        ...(rawPayload.sourceUrl ? { sourceUrl: rawPayload.sourceUrl } : {}),
        title: rawPayload.title || "TRANSMISSÃO HB",
        desc: rawPayload.desc || "",
        capa: rawPayload.capa || "",
        ...(rawPayload.docMarkdown ? { docMarkdown: rawPayload.docMarkdown, docFileName: rawPayload.docFileName || "HUB_VERSOES.md" } : {}),
        minimizeStudio: rawPayload.minimizeStudio !== false,
        _ts: Date.now()
      };
      let sent = false;
      try {
        if (typeof BroadcastChannel !== "undefined") {
          const bc = new BroadcastChannel("hb_brute_cast");
          bc.postMessage(payload);
          bc.close();
          sent = true;
        }
      } catch (e) {}
      try {
        localStorage.setItem("hb_last_portal_cast", JSON.stringify(payload));
        sent = true;
      } catch (e) {}
      try {
        if (window.parent && window.parent !== window) {
          window.parent.postMessage(payload, "*");
          sent = true;
        }
      } catch (e) {}
      try {
        if (window.opener) {
          window.opener.postMessage(payload, "*");
          sent = true;
        }
      } catch (e) {}
      return sent;
    },

    listenLiveCast(onCastCallback) {
      const dispatch = (data) => {
        if (!data || typeof data !== "object") return;
        if (data.type === "HB_PORTAL_CAST" && (data.sourceUrl || data.url)) {
          const onlineSource = this.isOnlineHttpUrl(data.sourceUrl) ? String(data.sourceUrl).trim() : "";
          const rawUrl = String(data.url || "").trim();
          const chosenUrl = onlineSource || (rawUrl.startsWith("blob:") ? rawUrl : this.resolveAssetUrl(rawUrl, "estudio"));
          if (!chosenUrl) return;

          onCastCallback({
            url: chosenUrl,
            sourceUrl: onlineSource,
            isBlob: chosenUrl.startsWith("blob:"),
            title: String(data.title || "TRANSMISSÃO ESTÚDIO"),
            desc: String(data.desc || ""),
            capa: this.resolveAssetUrl(data.capa || "", "estudio"),
            docMarkdown: data.docMarkdown || "",
            docFileName: data.docFileName || "HUB_VERSOES.md",
            minimizeStudio: !!data.minimizeStudio
          });
        }
      };

      window.addEventListener("message", ev => dispatch(ev && ev.data));
      window.addEventListener("storage", ev => {
        if (ev && ev.key === "hb_last_portal_cast" && ev.newValue) {
          try { dispatch(JSON.parse(ev.newValue)); } catch (e) {}
        }
      });

      try {
        if (typeof BroadcastChannel !== "undefined") {
          const bc = new BroadcastChannel("hb_brute_cast");
          bc.onmessage = ev => dispatch(ev && ev.data);
          return () => { try { bc.close(); } catch (e) {} };
        }
      } catch (e) {}
      return () => {};
    }
  };
})();
