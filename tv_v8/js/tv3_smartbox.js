/* ============================================================================
 * BRUTE_MAN TV 3.0 · SMARTBOX UNIVERSAL (tv3_smartbox.js)
 * Roteador leve e direto: YouTube API, Shorts, Google Drive, Docs/Slides/Sheets,
 * PDF, MP4/WebM, Imagens, Cartões Claudinha e Markdown Interativo
 * v3.1: Fix de capa YouTube (?is= / ?si=), validação de imagem real e fallback
 *       hqdefault.jpg -> mqdefault.jpg -> default.jpg -> ícone limpo
 * ============================================================================ */
(function () {
  const SAFE_IMG = "https://images.unsplash.com/photo-1546776310-eef45dd6d63c?auto=format&fit=crop&w=640&q=80";
  let ytApiPromise = null;

  function loadYTApi() {
    if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
    if (!ytApiPromise) {
      ytApiPromise = new Promise(resolve => {
        const prev = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => { if (prev) prev(); resolve(window.YT); };
        const tag = document.createElement("script");
        tag.src = "https://www.youtube.com/iframe_api";
        document.head.appendChild(tag);
      });
    }
    return ytApiPromise;
  }

  function unwrapIframeSrc(rawUrl) {
    let url = String(rawUrl || "").trim();
    const iframeMatch = url.match(/src=["']([^"']+)["']/i);
    if (iframeMatch) url = iframeMatch[1].trim();
    return url.replace(/&amp;/g, "&");
  }

  function extractGoogleId(rawUrl) {
    const u = unwrapIframeSrc(rawUrl);
    if (!u || !/drive\.google\.com|docs\.google\.com|googleusercontent\.com/i.test(u)) return "";
    const m = u.match(/(?:drive\.google\.com|docs\.google\.com)\/(?:file|videos|images|document|presentation|spreadsheets|forms|u\/\d+\/file|u\/\d+\/videos)\/d\/(?:e\/)?([\w-]{12,})/i)
           || u.match(/[?&]id=([\w-]{12,})/i);
    return m ? m[1] : "";
  }

  function resolveGoogleImageUrl(rawUrl, size = 1000) {
    const u = unwrapIframeSrc(rawUrl);
    if (!u) return "";
    if (/docs\.google\.com\/(document|presentation|spreadsheets|videos)\//i.test(u)) return "";
    const id = extractGoogleId(u);
    return id ? `https://drive.google.com/thumbnail?id=${id}&sz=w${size}` : u;
  }

  function extractYtId(rawUrl) {
    const u = unwrapIframeSrc(rawUrl);
    if (!u) return "";
    const patterns = [
      /(?:(?:www|m|music)\.)?youtube(?:-nocookie)?\.com\/(?:shorts|embed|live|v)\/([\w-]{11})/i,
      /(?:(?:www|m|music)\.)?youtube\.com\/watch\?(?:[^#]*&)?v=([\w-]{11})/i,
      /(?:www\.)?youtu\.be\/([\w-]{11})/i
    ];
    for (const rx of patterns) {
      const m = u.match(rx);
      if (m && m[1]) return m[1];
    }
    return "";
  }

  function getYtThumbUrl(ytId, quality = "hqdefault") {
    return ytId ? `https://i.ytimg.com/vi/${ytId}/${quality}.jpg` : "";
  }

  function getYtThumbFallback(currentSrc) {
    const s = String(currentSrc || "").trim();
    const m = s.match(/(https?:\/\/(?:i\.ytimg\.com|img\.youtube\.com)\/vi\/[\w-]{11}\/)(maxresdefault|sddefault|hqdefault|mqdefault|default)\.jpg/i);
    if (!m) return "";
    const base = m[1];
    const q = m[2].toLowerCase();
    if (q === "maxresdefault") return base + "hqdefault.jpg";
    if (q === "sddefault") return base + "hqdefault.jpg";
    if (q === "hqdefault") return base + "mqdefault.jpg";
    if (q === "mqdefault") return base + "default.jpg";
    return "";
  }

  function isLikelyImageUrl(rawUrl) {
    const u = unwrapIframeSrc(rawUrl);
    if (!u) return false;
    if (/^data:image\//i.test(u)) return true;
    if (/^local:\/\//i.test(u) || /^blob:/i.test(u)) return false;
    if (/\.(png|jpe?g|jfif|webp|gif|svg|bmp|avif)($|[?#])/i.test(u)) return true;
    if (/i\.ytimg\.com\/vi\/|img\.youtube\.com\/vi\/|drive\.google\.com\/thumbnail|lh3\.googleusercontent\.com\/|docs\.google\.com\/images\/d\/|susercontent\.com\/file\/|image\.cdn\d*\.|images\.unsplash\.com\//i.test(u)) {
      return true;
    }
    if (/^(?:\.\/|\.\.\/|midia\/).+\.(png|jpe?g|jfif|webp|gif|svg|avif)($|[?#])/i.test(u)) return true;
    return false;
  }

  function applyImgFallback(imgEl, fallbackIcon = "🎬") {
    if (!imgEl || !imgEl.tagName) return;
    const cur = imgEl.getAttribute("src") || imgEl.src || "";
    const nextYt = getYtThumbFallback(cur);
    const tries = Number(imgEl.dataset.fbTries || "0");
    if (nextYt && tries < 3) {
      imgEl.dataset.fbTries = String(tries + 1);
      imgEl.src = nextYt;
      return;
    }
    imgEl.onerror = null;
    imgEl.style.display = "none";
    const parent = imgEl.parentElement;
    if (parent && !parent.querySelector(".sb-thumb-fallback")) {
      const sp = document.createElement("span");
      sp.className = "sb-thumb-fallback";
      sp.style.cssText = "font-size:26px;color:#67e8f9;display:flex;align-items:center;justify-content:center;width:100%;height:100%;";
      sp.textContent = fallbackIcon || "🎬";
      parent.insertBefore(sp, imgEl);
    }
  }

  function parseOmniLink(rawUrl) {
    if (!rawUrl) return { type: "UNKNOWN", cleanUrl: "", badge: "STREAM" };
    const s = String(rawUrl).trim();
    const cm = s.match(/^(claudinha|cartao):([a-z]*)/i);
    if (cm) {
      return {
        type: "CARTAO",
        cleanUrl: "",
        badge: "CLAUDINHA",
        secao: cm[1].toLowerCase() === "claudinha" ? cm[2].toLowerCase() : ""
      };
    }

    const url = unwrapIframeSrc(s);

    if (/^local:\/\//i.test(url)) {
      if (/_vid_|\.(mp4|webm|ogg|mov|m4v)($|\?)/i.test(url)) {
        return { type: "LOCAL_VIDEO", cleanUrl: url, badge: "LOCAL MP4" };
      }
      return { type: "LOCAL_IMAGE", cleanUrl: url, badge: "LOCAL IMG" };
    }

    if (/^data:image\//i.test(url)) return { type: "IMAGE", cleanUrl: url, badge: "IMAGEM HD" };
    if (/^data:video\//i.test(url)) return { type: "VIDEO", cleanUrl: url, badge: "VÍDEO MP4" };

    if (/\.pdf($|\?|#)/i.test(url) || (url.includes("drive.google.com") && url.includes(".pdf"))) {
      const gid = extractGoogleId(url);
      return {
        type: "PDF",
        cleanUrl: gid ? `https://drive.google.com/file/d/${gid}/preview?rm=minimal` : url,
        badge: "DOCUMENTO PDF"
      };
    }

    if (/youtube\.com\/shorts\//i.test(url)) {
      const id = extractYtId(url);
      return {
        type: "YOUTUBE_SHORTS",
        ytId: id,
        cleanUrl: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&controls=1`,
        badge: "SHORTS 9:16"
      };
    }

    if (/youtube(?:-nocookie)?\.com|youtu\.be/i.test(url)) {
      const id = extractYtId(url);
      if (id) {
        return {
          type: "YOUTUBE",
          ytId: id,
          cleanUrl: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&controls=1`,
          badge: "YOUTUBE HD"
        };
      }
    }

    if (/docs\.google\.com\/videos\/d\//i.test(url)) {
      return {
        type: "GOOGLE_VIDS",
        cleanUrl: url,
        badge: "GOOGLE VIDS"
      };
    }

    if (/docs\.google\.com\/images\/d\//i.test(url)) {
      return { type: "IMAGE", cleanUrl: resolveGoogleImageUrl(url), badge: "IMAGEM GOOGLE" };
    }

    if (/docs\.google\.com\/document\/d\//i.test(url)) {
      const gid = extractGoogleId(url);
      return {
        type: "GOOGLE_DOC",
        cleanUrl: gid ? `https://docs.google.com/document/d/${gid}/preview?rm=minimal` : url,
        badge: "GOOGLE DOCS"
      };
    }

    if (/docs\.google\.com\/presentation\/d\//i.test(url)) {
      const gid = extractGoogleId(url);
      return {
        type: "GOOGLE_SLIDES",
        cleanUrl: gid ? `https://docs.google.com/presentation/d/${gid}/embed?start=true&loop=true&delayms=5000&rm=minimal` : url,
        badge: "GOOGLE SLIDES"
      };
    }

    if (/docs\.google\.com\/spreadsheets\/d\//i.test(url)) {
      const gid = extractGoogleId(url);
      return {
        type: "GOOGLE_SHEET",
        cleanUrl: gid ? `https://docs.google.com/spreadsheets/d/${gid}/preview?rm=minimal&widget=false&chrome=false` : url,
        badge: "GOOGLE SHEETS"
      };
    }

    if (/drive\.google\.com/i.test(url)) {
      const gid = extractGoogleId(url);
      const driveUrl = gid
        ? `https://drive.google.com/file/d/${gid}/preview?rm=minimal`
        : url.replace(/\/(view|edit).*/, "/preview?rm=minimal");
      return { type: "GOOGLE_DRIVE", cleanUrl: driveUrl, badge: "GOOGLE DRIVE" };
    }

    if (isLikelyImageUrl(url)) {
      return { type: "IMAGE", cleanUrl: url, badge: "IMAGEM HD" };
    }

    if (url.startsWith("blob:") || /\.(mp4|webm|ogg|mov|m4v)($|\?)/i.test(url)) {
      return { type: "VIDEO", cleanUrl: url, badge: "VÍDEO MP4" };
    }

    return { type: "WEBSITE", cleanUrl: url, badge: "PORTAL / WEB" };
  }

  function itemKind(url) {
    const t = parseOmniLink(url || "").type;
    if (t === "YOUTUBE" || t === "VIDEO" || t === "LOCAL_VIDEO") return "video";
    if (t === "YOUTUBE_SHORTS") return "short";
    if (t === "IMAGE" || t === "LOCAL_IMAGE") return "image";
    if (t === "PDF") return "pdf";
    return "site";
  }

  function typeIcon(t) {
    return ({
      YOUTUBE: "▶",
      YOUTUBE_SHORTS: "📱",
      PDF: "📄",
      GOOGLE_DRIVE: "☁️",
      GOOGLE_VIDS: "🎬",
      GOOGLE_DOC: "📝",
      GOOGLE_SLIDES: "🎞️",
      GOOGLE_SHEET: "📊",
      IMAGE: "🖼️",
      LOCAL_IMAGE: "💾",
      VIDEO: "🎞️",
      LOCAL_VIDEO: "💾",
      WEBSITE: "🌐",
      CARTAO: "✨"
    })[t] || "📺";
  }

  function resolveThumbCandidate(rawVal, thumbMode = true) {
    const val = unwrapIframeSrc(rawVal);
    if (!val) return "";
    const targetW = thumbMode ? 500 : 1000;
    const ytId = extractYtId(val);
    if (ytId) return getYtThumbUrl(ytId, thumbMode ? "hqdefault" : "maxresdefault");
    if (/docs\.google\.com\/(document|presentation|spreadsheets|videos)\//i.test(val)) return "";
    const gid = extractGoogleId(val);
    if (gid) return `https://drive.google.com/thumbnail?id=${gid}&sz=w${targetW}`;
    if (isLikelyImageUrl(val)) return val;
    return "";
  }

  function itemThumb(itemOrUrl, thumbMode = true) {
    const obj = typeof itemOrUrl === "string" ? { url: itemOrUrl } : (itemOrUrl || {});
    const fromCapa = resolveThumbCandidate(obj.capa || "", thumbMode);
    if (fromCapa) return fromCapa;
    return resolveThumbCandidate(obj.url || "", thumbMode);
  }

  function escHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function mountMediaInto(container, item, opts = {}) {
    if (!container) return () => {};
    container.innerHTML = "";
    const isMuted = !!opts.isMuted;
    const autoAdvance = opts.autoAdvance !== false;
    const onEnded = typeof opts.onEnded === "function" ? opts.onEnded : () => {};
    const onFail = typeof opts.onFail === "function" ? opts.onFail : () => {};
    const onBlocked = typeof opts.onBlocked === "function" ? opts.onBlocked : () => {};
    const onStateChange = typeof opts.onStateChange === "function" ? opts.onStateChange : () => {};

    let destroyed = false;
    let activeYtPlayer = null;
    let activeMediaEl = null;

    const cleanup = () => {
      destroyed = true;
      try {
        if (activeYtPlayer && activeYtPlayer.destroy) activeYtPlayer.destroy();
      } catch (e) {}
      if (activeMediaEl) {
        try {
          activeMediaEl.pause();
          activeMediaEl.removeAttribute("src");
          activeMediaEl.load();
        } catch (e) {}
      }
    };

    if (item && item.docMarkdown) {
      const wrap = document.createElement("div");
      wrap.className = "tv3-md-viewer hud-scroll";
      const lines = String(item.docMarkdown).split(/\r?\n/).map(ln => {
        const t = ln.trim();
        if (!t) return "<br>";
        if (t.startsWith("# ")) return `<h2 class="tv3-md-h1">${escHtml(t.slice(2))}</h2>`;
        if (t.startsWith("## ")) return `<h3 class="tv3-md-h2">${escHtml(t.slice(3))}</h3>`;
        if (t.startsWith("* ") || t.startsWith("- ")) return `<div class="tv3-md-li">• ${escHtml(t.slice(2))}</div>`;
        return `<p class="tv3-md-p">${escHtml(t)}</p>`;
      }).join("");
      wrap.innerHTML = `
        <div class="tv3-md-head">
          <span>📘 RELATÓRIO INTERATIVO · ${escHtml(item.label || "HUB DE VERSÕES")}</span>
          <button type="button" class="tv3-pill-btn amber" id="tv3DlMdBtn">📥 Baixar .md</button>
        </div>
        ${item.capa ? `<img src="${escHtml(item.capa)}" class="tv3-md-cover" alt="">` : ""}
        <div class="tv3-md-body">${lines}</div>
      `;
      container.appendChild(wrap);
      const dlBtn = wrap.querySelector("#tv3DlMdBtn");
      if (dlBtn) {
        dlBtn.onclick = () => {
          const blob = new Blob([item.docMarkdown], { type: "text/markdown;charset=utf-8" });
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = item.docFileName || "HUB_VERSOES.md";
          a.click();
        };
      }
      return cleanup;
    }

    const parsed = parseOmniLink((item && item.url) || "");

    if (parsed.type === "CARTAO") {
      const card = document.createElement("div");
      card.className = "tv3-claudinha-card";
      card.innerHTML = `
        ${item.capa ? `<img src="${escHtml(item.capa)}" class="tv3-cla-bg" alt="">` : ""}
        <div class="tv3-cla-inner">
          <div class="tv3-cla-tag">✨ CLAUDINHA · SALA DE COMANDO</div>
          <h2>${escHtml(item.label || "BRUTE_MAN TV")}</h2>
          <p style="white-space:pre-line;line-height:1.55">${escHtml(item.desc || "")}</p>
          <button type="button" class="tv3-pill-btn amber" style="margin-top:10px" onclick="if(window.TV3)TV3.openClaudinhaModal()">✨ Abrir Espaço da Claudinha</button>
        </div>
      `;
      container.appendChild(card);
      return cleanup;
    }

    if ((parsed.type === "YOUTUBE" || parsed.type === "YOUTUBE_SHORTS") && parsed.ytId) {
      const shell = document.createElement("div");
      shell.className = parsed.type === "YOUTUBE_SHORTS" ? "tv3-shorts-frame" : "tv3-wide-frame";
      const mount = document.createElement("div");
      shell.appendChild(mount);
      container.appendChild(shell);

      loadYTApi().then(YT => {
        if (destroyed) return;
        const vars = { autoplay: 1, mute: isMuted ? 1 : 0, controls: 1, rel: 0, playsinline: 1 };
        if (String(location.protocol).startsWith("http")) vars.origin = location.origin;
        activeYtPlayer = new YT.Player(mount, {
          host: "https://www.youtube-nocookie.com",
          videoId: parsed.ytId,
          width: "100%",
          height: "100%",
          playerVars: vars,
          events: {
            onReady: e => {
              try { if (e.target.setPlaybackQuality) e.target.setPlaybackQuality("hd720"); } catch (qErr) {}
              if (isMuted) e.target.mute();
              else { e.target.unMute(); e.target.setVolume(45); }
              e.target.playVideo();
              onStateChange(true);
              if (!isMuted) {
                setTimeout(() => {
                  if (destroyed) return;
                  try {
                    const st = e.target.getPlayerState();
                    if (st === -1 || st === 5 || st === 2) {
                      e.target.mute();
                      e.target.playVideo();
                      onBlocked();
                    }
                  } catch (err) {}
                }, 1700);
              }
            },
            onStateChange: e => {
              if (e.data === 1) onStateChange(true);
              if (e.data === 2) onStateChange(false);
              if (e.data === 0) {
                if (autoAdvance) onEnded();
                else { e.target.seekTo(0); e.target.playVideo(); }
              }
            },
            onError: () => onFail()
          }
        });
      });

      return Object.assign(cleanup, {
        setMuted(muteFlag) {
          if (!activeYtPlayer || !activeYtPlayer.mute) return;
          try {
            if (muteFlag) activeYtPlayer.mute();
            else { activeYtPlayer.unMute(); activeYtPlayer.setVolume(45); }
          } catch (e) {}
        },
        play() {
          if (!activeYtPlayer || !activeYtPlayer.playVideo) return;
          try { activeYtPlayer.playVideo(); } catch (e) {}
        },
        pause() {
          if (!activeYtPlayer || !activeYtPlayer.pauseVideo) return;
          try { activeYtPlayer.pauseVideo(); } catch (e) {}
        },
        togglePlay() {
          if (!activeYtPlayer || !activeYtPlayer.getPlayerState) return;
          try {
            const st = activeYtPlayer.getPlayerState();
            if (st === 1) activeYtPlayer.pauseVideo();
            else activeYtPlayer.playVideo();
          } catch (e) {}
        },
        setVolume(pct) {
          if (!activeYtPlayer || !activeYtPlayer.setVolume) return;
          try { activeYtPlayer.setVolume(pct); } catch (e) {}
        }
      });
    }

    if (parsed.type === "VIDEO") {
      const v = document.createElement("video");
      v.src = parsed.cleanUrl;
      v.autoplay = true;
      v.controls = true;
      v.playsInline = true;
      v.muted = isMuted;
      v.loop = !autoAdvance;
      v.className = "tv3-html-video";
      v.onplay = () => onStateChange(true);
      v.onpause = () => onStateChange(false);
      v.onended = () => { if (autoAdvance) onEnded(); };
      v.onerror = () => onFail();
      container.appendChild(v);
      activeMediaEl = v;
      if (!isMuted) {
        const p = v.play();
        if (p && p.catch) p.catch(() => { v.muted = true; v.play().catch(() => {}); onBlocked(); });
      }
      return Object.assign(cleanup, {
        play() { try { v.play().catch(() => {}); } catch (e) {} },
        pause() { try { v.pause(); } catch (e) {} },
        setMuted(muteFlag) { v.muted = !!muteFlag; },
        togglePlay() { if (v.paused) v.play(); else v.pause(); },
        setVolume(pct) { v.volume = Math.max(0, Math.min(1, pct / 100)); }
      });
    }

    if (parsed.type === "GOOGLE_VIDS") {
      const safeVids = /^https?:\/\//i.test(parsed.cleanUrl) ? parsed.cleanUrl : "#";
      const wrap = document.createElement("div");
      wrap.className = "tv3-aistudio-card";
      wrap.innerHTML = `
        <div style="font-size:34px">🎬</div>
        <h3>${escHtml(item.label || "Projeto Google Vids")}</h3>
        <p>Links do editor Google Vids (<code>docs.google.com/videos/d/...</code>) não suportam reprodução direta em iframe. Abra em nova aba ou substitua pelo link MP4/Drive exportado.</p>
        <a href="${escHtml(safeVids)}" target="_blank" rel="noopener noreferrer" class="tv3-pill-btn amber">↗ Abrir no Google Vids</a>
      `;
      container.appendChild(wrap);
      return cleanup;
    }

    if (parsed.type === "IMAGE") {
      const img = document.createElement("img");
      img.src = parsed.cleanUrl || SAFE_IMG;
      img.alt = item.label || "Imagem";
      img.className = "tv3-html-img";
      img.referrerPolicy = "no-referrer";
      img.onerror = () => { img.src = SAFE_IMG; };
      container.appendChild(img);
      return cleanup;
    }

    if (parsed.type === "LOCAL_VIDEO" || parsed.type === "LOCAL_IMAGE") {
      const wrap = document.createElement("div");
      wrap.className = "tv3-aistudio-card";
      wrap.innerHTML = `<div style="font-size:30px">💾</div><h3>Registro Local</h3><p>Este arquivo está salvo apenas no navegador onde foi adicionado.</p>`;
      container.appendChild(wrap);
      return cleanup;
    }

    const ifr = document.createElement("iframe");
    ifr.src = parsed.cleanUrl;
    ifr.title = item.label || "Conteúdo";
    ifr.className = "tv3-iframe";
    ifr.setAttribute("allow", "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen");
    ifr.setAttribute("allowfullscreen", "");
    ifr.setAttribute("referrerpolicy", "no-referrer-when-downgrade");
    container.appendChild(ifr);
    return cleanup;
  }

  window.TV3_SMARTBOX = {
    SAFE_IMG,
    parseOmniLink,
    itemKind,
    typeIcon,
    itemThumb,
    extractYtId,
    extractGoogleId,
    isLikelyImageUrl,
    getYtThumbUrl,
    getYtThumbFallback,
    applyImgFallback,
    resolveGoogleImageUrl,
    mountMediaInto
  };
})();
