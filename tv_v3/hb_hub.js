/* ============================================================================
 * BRUTE_MAN TV 3.0 · ARQUIVO ÚNICO DE INTEGRAÇÃO (hb_hub.js)
 * ----------------------------------------------------------------------------
 * Qualquer novo estúdio, rede social, canal ou fonte de dados é conectado AQUI.
 * Não é necessário editar o motor da TV para apontar URLs ou repositórios.
 * ============================================================================ */
(function () {
  const DEFAULT_REMOTE_BASE = "https://bruto-man.github.io/brute_man_tv/";

  // Detecta se está rodando dentro de uma subpasta local do repositório principal
  function detectDataBase() {
    try {
      const custom = localStorage.getItem("HB_TV3_CUSTOM_DATA_BASE");
      if (custom && /^https?:\/\//i.test(custom)) {
        return custom.endsWith("/") ? custom : custom + "/";
      }
    } catch (e) {}
    return DEFAULT_REMOTE_BASE;
  }

  const DATA_BASE = detectDataBase();

  window.HB_HUB = {
    VERSION: "TV 3.0 · Passo 1 (Arquitetura Modular)",
    DATA_BASE,

    // Módulos oficiais do ecossistema (sem referências legadas quebradas)
    MODULES: {
      tvLegada:    "https://bruto-man.github.io/brute_man_tv/index.html",
      redeSocial:  "https://bruto-man.github.io/brute_man_tv/estudio/index.html",
      novoPalco:   "https://bruto-man.github.io/brute_man_tv/estudio_v2/index.html",
      novoEstudio: "https://bruto-man.github.io/brute_man_tv/estudio_v2/estudio/index.html"
    },

    // Endpoints de dados vivos compartilhados em paralelo
    ENDPOINTS: {
      canais:      DATA_BASE + "canais.json",
      anuncios:    DATA_BASE + "anuncios.json",
      catalogo:    DATA_BASE + "catalogo.json",
      vitrineV2:   DATA_BASE + "estudio_v2/vitrine_cards_1x1.json",
      youtubePl:   DATA_BASE + "dados/youtube.json",
      chat:        DATA_BASE + "chat.txt",
      claudinha:   DATA_BASE + "claudinha.json",
      indice10:    DATA_BASE + "studiodata/contas/_indice_10_contas.json",
      contasDir:   DATA_BASE + "studiodata/contas/"
    },

    resolveAssetUrl(rawUrl) {
      const u = String(rawUrl || "").trim();
      if (!u) return "";
      if (/^(https?:|data:|blob:)/i.test(u)) return u;
      if (u.startsWith("../studiodata/")) return DATA_BASE + u.slice(3);
      if (u.startsWith("./")) return DATA_BASE + u.slice(2);
      return DATA_BASE + u.replace(/^\/+/, "");
    },

    async fetchJsonWithRetry(url, tries = 3) {
      for (let i = 0; i < tries; i++) {
        try {
          const sep = url.includes("?") ? "&" : "?";
          const res = await fetch(`${url}${sep}t=${Date.now()}_${i}`, { cache: "no-store" });
          if (res.ok) return await res.json();
          if (res.status === 404) return null;
        } catch (e) {}
        await new Promise(r => setTimeout(r, 700 * (i + 1)));
      }
      return null;
    },

    async fetchTextWithRetry(url, tries = 2) {
      for (let i = 0; i < tries; i++) {
        try {
          const sep = url.includes("?") ? "&" : "?";
          const res = await fetch(`${url}${sep}t=${Date.now()}_${i}`, { cache: "no-store" });
          if (res.ok) return await res.text();
          if (res.status === 404) return "";
        } catch (e) {}
        await new Promise(r => setTimeout(r, 700 * (i + 1)));
      }
      return "";
    },

    // Carrega o canal vivo da comunidade (🌐 10 PRIVILEGIADOS)
    async loadCommunity10Channel() {
      const idx = await this.fetchJsonWithRetry(this.ENDPOINTS.indice10, 2);
      const accs = Array.isArray(idx && idx.accounts) ? idx.accounts.slice(0, 10) : [];
      if (!accs.length) return null;

      const profiles = await Promise.all(
        accs.map(async a => {
          const slug = String(a.folder || a.handle || "user").replace(/^@/, "").toLowerCase();
          const rel = a.file || `${slug}/${slug}_user.json`;
          let data = await this.fetchJsonWithRetry(this.ENDPOINTS.contasDir + rel, 1);
          if (!data) data = await this.fetchJsonWithRetry(`${this.ENDPOINTS.contasDir}${slug}/perfil.json`, 1);
          if (!data) data = await this.fetchJsonWithRetry(`${this.ENDPOINTS.contasDir}${slug}.json`, 1);
          return data;
        })
      );

      const videos = [];
      profiles.forEach((accData, i) => {
        if (!accData || !Array.isArray(accData.publicPosts)) return;
        const handle = accData.handle || accs[i].handle || "@Criador";
        accData.publicPosts.forEach((p, pi) => {
          if (!p || !p.primaryUrl || String(p.primaryUrl).startsWith("local://")) return;
          const mediaUrl = this.resolveAssetUrl(p.primaryUrl);
          const coverUrl = this.resolveAssetUrl(p.coverUrl || p.primaryUrl);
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

    // Carrega todos os dados essenciais da TV em paralelo
    async loadEcosystemBundle() {
      const [rawChannels, comm10, rawAds, rawCat, rawVitrine, rawYtPl, chatTxt, claudinha] = await Promise.all([
        this.fetchJsonWithRetry(this.ENDPOINTS.canais, 4),
        this.loadCommunity10Channel(),
        this.fetchJsonWithRetry(this.ENDPOINTS.anuncios, 2),
        this.fetchJsonWithRetry(this.ENDPOINTS.catalogo, 2),
        this.fetchJsonWithRetry(this.ENDPOINTS.vitrineV2, 1),
        this.fetchJsonWithRetry(this.ENDPOINTS.youtubePl, 2),
        this.fetchTextWithRetry(this.ENDPOINTS.chat, 2),
        this.fetchJsonWithRetry(this.ENDPOINTS.claudinha, 2)
      ]);

      const baseChannels = Array.isArray(rawChannels)
        ? rawChannels.filter(c => c && c.id && !String(c.id).startsWith("CAT_"))
        : [];
      const channels = comm10 ? [...baseChannels, comm10] : baseChannels;

      return {
        channels,
        rawAds,
        rawCat,
        rawVitrine,
        rawYtPl,
        chatTxt: chatTxt || "",
        claudinha: claudinha || null
      };
    },

    // Constrói URL para abrir qualquer módulo com contexto do canal/item atual
    buildModuleUrl(moduleKey, ctx = {}) {
      const base = this.MODULES[moduleKey] || this.MODULES.redeSocial;
      try {
        const u = new URL(base);
        if (ctx.titulo) u.searchParams.set("titulo", ctx.titulo);
        if (ctx.canal) u.searchParams.set("canal", ctx.canal);
        if (ctx.link) u.searchParams.set("link", ctx.link);
        return u.toString();
      } catch (e) {
        return base;
      }
    },

    // Escuta transmissões ao vivo vindas do Estúdio, Palco ou Rede Social
    listenLiveCast(onCastCallback) {
      const dispatch = (data) => {
        if (!data || typeof data !== "object") return;
        if (data.type === "HB_PORTAL_CAST" && data.url) {
          onCastCallback({
            url: this.resolveAssetUrl(data.url),
            title: String(data.title || "TRANSMISSÃO ESTÚDIO"),
            desc: String(data.desc || ""),
            capa: this.resolveAssetUrl(data.capa || ""),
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
