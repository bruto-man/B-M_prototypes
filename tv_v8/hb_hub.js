/* ============================================================================
 * BRUTE_MAN TV 3.0 · ARQUIVO ÚNICO DE INTEGRAÇÃO MODULAR (hb_hub.js)
 * ----------------------------------------------------------------------------
 * - Pasta única de dados: ./dados/ (todos os JSONs com nomes sugestivos)
 *     * dados/01_canais_tv.json         -> Canais, vídeos, Nossa Sala & Claudinha
 *     * dados/02_apps_links.json        -> Catálogo de Apps & Links
 *     * dados/03_produtos_anuncios.json -> Produtos, ofertas & patrocinadores
 *     * dados/04_social_usuario.json    -> Posts públicos (@Brute_Man)
 *     * dados/05_social_contas.json     -> Índice local dos 10 Privilegiados
 *     * dados/06_estudio_presets.json   -> Presets do Novo Estúdio
 * - Local-first em HTTP/HTTPS (GitHub Pages e localhost) + fallback remoto
 * - Normalizador único de posts da Rede Social (hb_conta_status_v1 <-> UI)
 * ============================================================================ */
(function () {
  const DEFAULT_REMOTE_BASE = "https://bruto-man.github.io/brute_man_tv/";
  const IS_CONTENT_URI = String(window.location.protocol || "") === "content:";
  const IS_HTTP = /^https?:/i.test(String(window.location.protocol || ""));

  function isSubModulePath() {
    return /\/(social|palco|estudio)(\/|$)/i.test(String(window.location.pathname || ""));
  }

  function detectHubRoot() {
    try {
      if (IS_CONTENT_URI) return DEFAULT_REMOTE_BASE;
      if (document.currentScript && document.currentScript.src) {
        return new URL(".", document.currentScript.src).href;
      }
      const here = new URL(".", window.location.href).href;
      if (isSubModulePath()) {
        return new URL("..", here).href;
      }
      return here;
    } catch (e) {}
    return isSubModulePath() ? "../" : "./";
  }

  const HUB_ROOT = detectHubRoot();
  const ROOT_REL = isSubModulePath() ? "../" : "./";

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

  const DATA_FILES = {
    canais:   "dados/01_canais_tv.json",
    apps:     "dados/02_apps_links.json",
    produtos: "dados/03_produtos_anuncios.json",
    usuario:  "dados/04_social_usuario.json",
    contas:   "dados/05_social_contas.json",
    presets:  "dados/06_estudio_presets.json"
  };

  function buildLocalCandidates(relPath) {
    if (!IS_HTTP || !relPath) return [];
    const clean = String(relPath).replace(/^\.?\//, "");
    const out = [
      new URL(clean, HUB_ROOT).href,
      ROOT_REL + clean
    ];
    if (isSubModulePath()) out.push("./" + clean);
    return out.filter((v, i, a) => v && a.indexOf(v) === i);
  }

  function normalizeSocialPost(raw, fallbackAuthor = "@Brute_Man", fallbackUid = "usr_bruto_master") {
    if (!raw || typeof raw !== "object") return null;
    const rawLinks = Array.isArray(raw.onlineLinks)
      ? raw.onlineLinks.map(u => String(u || "").trim()).filter(Boolean)
      : [];
    const primary = String(raw.primaryUrl || raw.mediaUrl || rawLinks[0] || "").trim();
    const onlineLinks = primary
      ? [primary, ...rawLinks.filter(u => u !== primary)]
      : rawLinks;

    const id = String(raw.id || raw.postId || "").trim();
    if (!id) return null;

    return {
      id,
      postId: id,
      title: String(raw.title || raw.label || "Sem título").trim(),
      category: String(raw.category || "Cenas").trim(),
      model: String(raw.model || "HB Studio 3.0").trim(),
      mediaUrl: primary,
      primaryUrl: primary,
      onlineLinks,
      coverUrl: String(raw.coverUrl || raw.capa || "").trim(),
      ...( [0, 5, 7, 10].includes(Number(raw.carrosselSegundos)) && raw.carrosselSegundos !== "" && raw.carrosselSegundos !== null && raw.carrosselSegundos !== undefined
        ? { carrosselSegundos: Number(raw.carrosselSegundos) }
        : {} ),
      flowUrl: String(raw.flowUrl || "").trim(),
      prompt: String(raw.prompt || raw.desc || "").trim(),
      date: String(raw.date || "").trim(),
      visibility: raw.visibility === "private" ? "private" : "public",
      authorHandle: String(raw.authorHandle || fallbackAuthor).trim(),
      authorId: String(raw.authorId || fallbackUid).trim(),
      ...(raw.authorAvatar ? { authorAvatar: String(raw.authorAvatar).trim() } : {}),
      ...(raw.docMarkdown ? { docMarkdown: String(raw.docMarkdown), docFileName: String(raw.docFileName || "HUB_VERSOES.md") } : {}),
      ...(raw.studioState ? { studioState: raw.studioState } : {})
    };
  }

  async function fetchJsonDirect(url, timeoutMs = 5000) {
    try {
      const sep = url.includes("?") ? "&" : "?";
      const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
      const res = await fetch(`${url}${sep}t=${Date.now()}`, {
        cache: "no-store",
        ...(ctrl ? { signal: ctrl.signal } : {})
      });
      if (timer) clearTimeout(timer);
      if (res.ok) return await res.json();
    } catch (e) {}
    return null;
  }

  window.HB_HUB = {
    VERSION: "TV 3.0 · Modular (dados/ Unificado)",
    HUB_ROOT,
    ROOT_REL,
    DATA_BASE,
    DATA_DIR: "dados/",
    DATA_FILES,

    MODULES: {
      tvPalco:      new URL("index.html", HUB_ROOT).href,
      novoPalco:    new URL("palco/index.html", HUB_ROOT).href,
      redeSocial:   new URL("social/index.html", HUB_ROOT).href,
      novoEstudio:  new URL("estudio/index.html", HUB_ROOT).href,
      appsJson:     new URL(DATA_FILES.apps, HUB_ROOT).href,
      tvJson:       new URL(DATA_FILES.canais, HUB_ROOT).href,
      produtosJson: new URL(DATA_FILES.produtos, HUB_ROOT).href,
      usuarioJson:  new URL(DATA_FILES.usuario, HUB_ROOT).href,
      contasJson:   new URL(DATA_FILES.contas, HUB_ROOT).href,
      presetsJson:  new URL(DATA_FILES.presets, HUB_ROOT).href
    },

    ENDPOINTS: {
      canais:    "canais.json",
      anuncios:  "anuncios.json",
      catalogo:  "catalogo.json",
      vitrineV2: "estudio_v2/vitrine_cards_1x1.json",
      youtubePl: "dados/youtube.json",
      chat:      "chat.txt",
      claudinha: "claudinha.json",
      indice10:  "studiodata/contas/_indice_10_contas.json",
      contasDir: "studiodata/contas/"
    },

    normalizeSocialPost,
    isSubModulePath,
    buildLocalCandidates,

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

    async fetchJsonCascade(relPath, triesRemote = 1) {
      const localCands = buildLocalCandidates(relPath);
      for (const target of localCands) {
        const j = await fetchJsonDirect(target, 4500);
        if (j !== null) return j;
      }
      if (triesRemote > 0) {
        const remoteUrl = DATA_BASE + String(relPath).replace(/^\/+/, "");
        for (let i = 0; i < triesRemote; i++) {
          const j = await fetchJsonDirect(remoteUrl, 5000);
          if (j !== null) return j;
        }
      }
      return null;
    },

    async fetchTextCascade(relPath) {
      const cands = [...buildLocalCandidates(relPath), DATA_BASE + String(relPath).replace(/^\/+/, "")];
      for (const target of cands) {
        try {
          const sep = target.includes("?") ? "&" : "?";
          const res = await fetch(`${target}${sep}t=${Date.now()}`, { cache: "no-store" });
          if (res.ok) return await res.text();
        } catch (e) {}
      }
      return "";
    },

    async loadLocalJson(fileKeyOrPath, legacyRelPaths = []) {
      const rel = DATA_FILES[fileKeyOrPath] || String(fileKeyOrPath || "").trim();
      const paths = [rel, ...legacyRelPaths].filter(Boolean);
      for (const p of paths) {
        for (const cand of buildLocalCandidates(p)) {
          const j = await fetchJsonDirect(cand, 4500);
          if (j !== null) return { data: j, source: p };
        }
      }
      return null;
    },

    async loadLocalOrGithubTvJson() {
      const localRes = await this.loadLocalJson("canais", ["tv.json"]);
      if (localRes && localRes.data && Array.isArray(localRes.data.canais) && localRes.data.canais.length) {
        return localRes.data;
      }
      if (window.HB_TV_DATA && Array.isArray(window.HB_TV_DATA.canais) && window.HB_TV_DATA.canais.length) {
        return window.HB_TV_DATA;
      }
      const remoteTv = await this.fetchJsonCascade("dados/tv.json", 1);
      if (remoteTv && Array.isArray(remoteTv.canais) && remoteTv.canais.length) return remoteTv;
      const remoteCanais = await this.fetchJsonCascade(this.ENDPOINTS.canais, 1);
      if (Array.isArray(remoteCanais) && remoteCanais.length) return { canais: remoteCanais };
      return { canais: [] };
    },

    async loadAppsJson() {
      const localRes = await this.loadLocalJson("apps", ["catalogo_apps_tv3.json"]);
      if (localRes && localRes.data) return localRes.data;
      return null;
    },

    async loadAdsJson() {
      const localRes = await this.loadLocalJson("produtos", ["anuncios.json"]);
      if (localRes && localRes.data) return localRes.data;
      return await this.fetchJsonCascade(this.ENDPOINTS.anuncios, 1);
    },

    async loadLocalUserProfile() {
      const localRes = await this.loadLocalJson("usuario", ["brute_man_user.json"]);
      return localRes ? localRes.data : null;
    },

    async loadLocalAccountsIndex() {
      const localRes = await this.loadLocalJson("contas");
      if (localRes && localRes.data && Array.isArray(localRes.data.accounts) && localRes.data.accounts.length) {
        return { data: localRes.data, isLocal: true };
      }
      const remoteIdx = await this.fetchJsonCascade(this.ENDPOINTS.indice10, 1);
      if (remoteIdx && Array.isArray(remoteIdx.accounts) && remoteIdx.accounts.length) {
        return { data: remoteIdx, isLocal: false };
      }
      return null;
    },

    async loadCommunity10Channel() {
      const idxRes = await this.loadLocalAccountsIndex();
      let accs = idxRes && idxRes.data && Array.isArray(idxRes.data.accounts)
        ? idxRes.data.accounts.slice(0, 10)
        : [];
      const isLocalIdx = !!(idxRes && idxRes.isLocal);

      const profiles = [];
      if (accs.length) {
        const fetched = await Promise.all(
          accs.map(async a => {
            const relFile = String(a.file || "").trim();
            if (isLocalIdx && relFile) {
              const localProf = await this.loadLocalJson("dados/" + relFile.replace(/^dados\//, ""));
              if (localProf && localProf.data) return localProf.data;
            }
            const slug = String(a.folder || a.handle || "user").replace(/^@/, "").toLowerCase();
            const rel = relFile || `${slug}/${slug}_user.json`;
            let data = await this.fetchJsonCascade(this.ENDPOINTS.contasDir + rel, 1);
            if (!data) data = await this.fetchJsonCascade(`${this.ENDPOINTS.contasDir}${slug}/perfil.json`, 1);
            if (!data) data = await this.fetchJsonCascade(`${this.ENDPOINTS.contasDir}${slug}.json`, 1);
            return data;
          })
        );
        fetched.forEach((d, i) => { if (d) profiles.push({ accData: d, meta: accs[i] }); });
      }

      if (!profiles.length) {
        const fallbackUser = await this.loadLocalUserProfile();
        if (fallbackUser) {
          profiles.push({
            accData: fallbackUser,
            meta: { uid: fallbackUser.uid || "usr_bruto_master", handle: fallbackUser.handle || "@Brute_Man" }
          });
        }
      }

      if (!profiles.length) return null;

      const videos = [];
      const posts = [];
      let globalCarrosselSegundos = 5;
      profiles.forEach(({ accData, meta }, i) => {
        if (i === 0 && accData && accData.carrosselSegundos !== undefined && [0, 5, 7, 10].includes(Number(accData.carrosselSegundos))) {
          globalCarrosselSegundos = Number(accData.carrosselSegundos);
        }
        if (!accData || !Array.isArray(accData.publicPosts)) return;
        const handle = accData.handle || (meta && meta.handle) || "@Criador";
        const uid = accData.uid || (meta && meta.uid) || ("usr_" + i);
        accData.publicPosts.forEach((rawP, pi) => {
          const norm = normalizeSocialPost(rawP, handle, uid);
          if (!norm || !norm.primaryUrl || norm.primaryUrl.startsWith("local://")) return;
          const mediaUrl = this.resolveAssetUrl(norm.primaryUrl, "estudio");
          const coverUrl = norm.coverUrl ? this.resolveAssetUrl(norm.coverUrl, "estudio") : "";
          const resolvedLinks = norm.onlineLinks.map(u => this.resolveAssetUrl(u, "estudio"));
          posts.push({
            ...norm,
            mediaUrl,
            primaryUrl: mediaUrl,
            coverUrl,
            onlineLinks: resolvedLinks,
            authorAvatar: accData.avatarUrl ? this.resolveAssetUrl(accData.avatarUrl, "estudio") : (norm.authorAvatar || "")
          });
          videos.push({
            id: norm.id || `c10_${i}_${pi}`,
            label: `${norm.title || "Post"} · ${handle}`,
            url: mediaUrl,
            capa: coverUrl,
            desc: `${norm.prompt || ""} (${handle})`.trim(),
            category: norm.category,
            model: norm.model,
            flowUrl: norm.flowUrl,
            onlineLinks: resolvedLinks,
            ...(norm.carrosselSegundos !== undefined ? { carrosselSegundos: norm.carrosselSegundos } : {}),
            date: norm.date,
            authorHandle: handle,
            authorId: uid,
            ...(norm.docMarkdown ? { docMarkdown: norm.docMarkdown, docFileName: norm.docFileName || "HUB_VERSOES.md" } : {})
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
        caseStudy: "Feed integrado das contas oficiais da BruteMan_Tv SOCIAL.",
        carrosselSegundos: globalCarrosselSegundos,
        videos,
        posts
      };
    },

    async loadEcosystemBundle() {
      const [tvObj, comm10, rawAds] = await Promise.all([
        this.loadLocalOrGithubTvJson(),
        this.loadCommunity10Channel(),
        this.loadAdsJson()
      ]);

      // Fallbacks remotos apenas se o pacote local não trouxer dados suficientes
      let rawCat = null;
      let rawVitrine = null;
      const hasLocalAds = rawAds && (Array.isArray(rawAds) ? rawAds.length : Array.isArray(rawAds.anuncios) && rawAds.anuncios.length);
      if (!hasLocalAds) {
        [rawCat, rawVitrine] = await Promise.all([
          this.fetchJsonCascade(this.ENDPOINTS.catalogo, 1),
          this.fetchJsonCascade(this.ENDPOINTS.vitrineV2, 1)
        ]);
      }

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

      let finalChatTxt = "";
      if (Array.isArray(tvObj.postagens) && tvObj.postagens.length) {
        finalChatTxt = tvObj.postagens
          .slice()
          .reverse()
          .map(p => `${(p.when || "").slice(0, 10)} | ${p.who || "RODRIGO"} | ${(p.title ? p.title + ": " : "") + (p.text || "").replace(/\n+/g, " ")}`)
          .join("\n");
      } else {
        finalChatTxt = await this.fetchTextCascade(this.ENDPOINTS.chat);
      }

      const finalClaudinha = (tvObj.claudinha && (tvObj.claudinha.pauta || tvObj.claudinha.radar))
        ? tvObj.claudinha
        : (await this.fetchJsonCascade(this.ENDPOINTS.claudinha, 1));

      return {
        channels: merged,
        rawAds,
        rawCat,
        rawVitrine,
        rawYtPl: null,
        chatTxt: finalChatTxt,
        claudinha: finalClaudinha,
        source: "dados_unificados"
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
