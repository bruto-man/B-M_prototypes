/* ============================================================================
 * BRUTE_MAN TV 3.0 · ÁRVORE DE LINKS ÚNICOS & DEEP ROUTER (hb_deeplinks.js)
 * Revisão: v3.1 (TV_V5 · Fase 1 — Fonte Única de Verdade & Roteamento Sincronizado)
 * - Aditivo: NÃO remove nem substitui nada do hb_hub.js ou dos módulos atuais.
 * - IDs estáveis: nunca depende só de índice numérico (item=0, post=2).
 * - Compatível com GitHub Pages (zero erro 404 via query string ?view=...&...).
 * - Suporta abertura local via file:// (Acer) e modais/iframes via postMessage.
 * - Auto-roteador seguro: pode ser desativado com window.HB_AUTO_ROUTER_DISABLE = true.
 * ============================================================================ */
(function () {
  if (window.__HB_DEEPLINKS_V31_LOADED__) return;
  window.__HB_DEEPLINKS_V31_LOADED__ = true;

  const DEFAULT_ROOT_URL = 'https://bruto-man.github.io/B-M_prototypes/tv_v7/index.html';

  function getCanonicalBase(customBase, opts = {}) {
    if (customBase && /^https?:\/\//i.test(customBase)) return customBase.split('?')[0].split('#')[0];
    if (opts && opts.forceRemote) return DEFAULT_ROOT_URL;
    try {
      const proto = String(window.location.protocol || '');
      const origin = String(window.location.origin || '');
      const path = String(window.location.pathname || '');
      if ((proto === 'https:' || proto === 'http:') && origin && origin !== 'null' && !origin.startsWith('blob:')) {
        return origin + path;
      }
      if (proto === 'file:' && window.location.href && /^file:\/\//i.test(window.location.href)) {
        return String(window.location.href).split('?')[0].split('#')[0];
      }
    } catch (e) {}
    return DEFAULT_ROOT_URL;
  }

  function normText(raw) {
    return String(raw || '')
      .trim()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  function slugId(raw) {
    return String(raw || '')
      .trim()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 64);
  }

  /**
   * Garante um ID estável para qualquer conteúdo (post, vídeo, canal, produto, preset, app).
   * Sempre prioriza obj.id / obj.postId / obj.slug existentes no JSON.
   */
  function resolveStableId(obj, prefix = 'item') {
    if (typeof obj === 'string') return slugId(obj);
    if (!obj || typeof obj !== 'object') return '';
    const fixed = obj.id || obj.postId || obj.slug || obj.uid || '';
    if (fixed) return String(fixed).trim();
    const label = obj.title || obj.label || obj.name || '';
    const date = String(obj.date || obj.updatedAt || '').slice(0, 10);
    if (label) return slugId(`${prefix}_${date ? date + '_' : ''}${label}`);
    return '';
  }

  /**
   * Construtor único da Árvore de Links:
   * - type: 'tv' | 'social' | 'post' | 'user' | 'palco' | 'estudio' | 'preset' | 'card' | 'apps' | 'root'
   */
  function buildDeepLink(type, data = {}, opts = {}) {
    const base = getCanonicalBase(opts.baseUrl, opts);
    const p = new URLSearchParams();
    const t = String(type || 'root').toLowerCase();

    if (t === 'tv') {
      const ch = resolveStableId(data.canal || data.tv || data.channelId, 'ch');
      const it = resolveStableId(data.item || data.itemId || data.video, 'vid');
      if (ch) p.set('tv', ch);
      if (it) p.set('item', it);
    } else if (t === 'social') {
      p.set('view', 'social');
      if (data.post || data.postId) p.set('post', resolveStableId(data.post || data.postId, 'post'));
      if (data.user || data.author) p.set('user', String(data.user || data.author).replace(/^@/, '').trim());
      if (data.cat || data.category) p.set('cat', String(data.cat || data.category).trim());
    } else if (t === 'post') {
      p.set('view', 'social');
      const pid = resolveStableId(data.post || data.postId || data, 'post');
      if (pid) p.set('post', pid);
    } else if (t === 'user' || t === 'perfil') {
      p.set('view', 'social');
      const handle = String(data.user || data.handle || data.authorHandle || data).replace(/^@/, '').trim();
      if (handle) p.set('user', handle);
    } else if (t === 'palco') {
      p.set('view', 'palco');
      if (data.mid || data.id) p.set('mid', resolveStableId(data.mid || data.id, 'mid'));
      if (data.card || data.prod) p.set('card', resolveStableId(data.card || data.prod, 'prod'));
      if (data.modo || data.mode) p.set('modo', String(data.modo || data.mode).trim());
    } else if (t === 'estudio' || t === 'preset') {
      p.set('view', 'estudio');
      if (data.preset || data.presetId) p.set('preset', resolveStableId(data.preset || data.presetId, 'preset'));
      if (data.post || data.postId) p.set('post', resolveStableId(data.post || data.postId, 'post'));
      if (data.titulo) p.set('titulo', String(data.titulo).trim().slice(0, 80));
    } else if (t === 'card' || t === 'produto' || t === 'prod') {
      p.set('view', 'card');
      const cid = resolveStableId(data.prod || data.card || data.id || data, 'prod');
      if (cid) p.set('prod', cid);
    } else if (t === 'apps' || t === 'app') {
      p.set('view', 'apps');
      const aid = resolveStableId(data.app || data.appId || data.id || data, 'app');
      if (aid) p.set('app', aid);
    }

    const qs = p.toString();
    return qs ? `${base}?${qs}` : base;
  }

  /**
   * Atualiza a barra de endereço do navegador (ou pede ao pai via postMessage se estiver em iframe).
   */
  function syncDeepLink(paramsObj, push = false) {
    const clean = {};
    if (paramsObj && typeof paramsObj === 'object') {
      Object.keys(paramsObj).forEach(k => {
        const v = paramsObj[k];
        if (v !== undefined && v !== null && String(v).trim() !== '') clean[k] = String(v).trim();
      });
    }
    const qs = new URLSearchParams(clean).toString();
    const query = qs ? '?' + qs : '';

    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'HB_SYNC_URL', query, push: !!push }, '*');
        return query;
      }
    } catch (e) {}

    try {
      const nextUrl = window.location.pathname + query;
      if (push) history.pushState(clean, '', nextUrl);
      else history.replaceState(clean, '', nextUrl);
    } catch (e) {}
    return query;
  }

  function clearDeepLink(push = false) {
    return syncDeepLink({}, push);
  }

  /**
   * Copia o link único e mostra feedback visual discreto (toast neon).
   */
  function showLinkToast(msg) {
    let t = document.getElementById('hbLinkToast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'hbLinkToast';
      t.style.cssText = 'position:fixed;bottom:18px;left:50%;transform:translateX(-50%);z-index:99999;background:rgba(4,16,28,0.96);color:#00f0ff;border:1px solid #00f0ff;border-radius:999px;padding:8px 16px;font:700 11px "JetBrains Mono",monospace;box-shadow:0 8px 26px rgba(0,0,0,.7),0 0 14px rgba(0,240,254,.35);pointer-events:none;transition:opacity .25s ease;opacity:0;';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.style.opacity = '1';
    clearTimeout(t._tm);
    t._tm = setTimeout(() => { t.style.opacity = '0'; }, 2400);
  }

  async function copyDeepLink(type, data = {}, opts = {}) {
    const url = buildDeepLink(type, data, opts);
    try {
      await navigator.clipboard.writeText(url);
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.cssText = 'position:fixed;left:-9999px;';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (e2) {}
      ta.remove();
    }
    showLinkToast('🔗 Link único copiado!');
    if (opts.shareIfMobile && navigator.share && window.innerWidth <= 760) {
      try {
        await navigator.share({
          title: opts.title || 'BRUTE_MAN tv>.',
          text: opts.text || 'Confira este conteúdo:',
          url
        });
      } catch (e) {}
    }
    return url;
  }

  /**
   * Lê os parâmetros atuais da URL.
   */
  function parseCurrentRoute() {
    const p = new URLSearchParams(window.location.search);
    return {
      view: (p.get('view') || p.get('mode') || '').toLowerCase(),
      tv: p.get('tv') || p.get('canal') || '',
      item: p.get('item') || '',
      post: p.get('post') || '',
      user: p.get('user') || '',
      cat: p.get('cat') || '',
      mid: p.get('mid') || '',
      card: p.get('card') || '',
      prod: p.get('prod') || '',
      modo: p.get('modo') || '',
      preset: p.get('preset') || '',
      app: p.get('app') || '',
      titulo: p.get('titulo') || ''
    };
  }

  /**
   * Roteador de entrada (bootRouter): executa handlers registrados de acordo com a URL.
   * Uso: HB_DEEPLINK.bootRouter({ onPost, onSocial, onTv, onPalco, onEstudio, onPreset, onCard, onApps })
   */
  function bootRouter(handlers = {}) {
    const route = parseCurrentRoute();
    const run = (fn, arg) => {
      if (typeof fn === 'function') {
        setTimeout(() => fn(arg, route), 60);
        return true;
      }
      return false;
    };

    if (route.post) {
      if (run(handlers.onPost, route.post)) return route;
    }
    if (route.view === 'social' || route.user || route.cat) {
      if (run(handlers.onSocial, route)) return route;
    }
    if (route.view === 'palco' || route.mid) {
      if (run(handlers.onPalco, route)) return route;
    }
    if (route.view === 'estudio' || route.preset) {
      if (route.preset && run(handlers.onPreset, route.preset)) return route;
      if (run(handlers.onEstudio, route)) return route;
    }
    if (route.view === 'card' || route.prod) {
      if (run(handlers.onCard, route.prod || route.card)) return route;
    }
    if (route.view === 'apps' || route.app) {
      if (run(handlers.onApps, route.app)) return route;
    }
    if (route.tv || route.item) {
      if (run(handlers.onTv, route)) return route;
    }
    return route;
  }

  // Utilitário de espera leve para carregamentos assíncronos (JSON de presets / feed social)
  function retryUntil(stepFn, maxAttempts = 12, intervalMs = 250) {
    let attempts = 0;
    const tick = () => {
      attempts += 1;
      let done = false;
      try { done = stepFn() === true; } catch (e) { done = true; }
      if (!done && attempts < maxAttempts) setTimeout(tick, intervalMs);
    };
    tick();
  }

  function applyTitleParam(titulo) {
    if (!titulo) return;
    const main = document.getElementById('txtMain');
    if (main) {
      main.value = String(titulo).toUpperCase();
      if (typeof window.upd === 'function') {
        try { window.upd(); } catch (e) {}
      }
    }
  }

  // Auto-roteador sincronizado para todos os módulos HTML (sem remover lógica existente)
  function runAutoRouter() {
    if (window.HB_AUTO_ROUTER_DISABLE) return;
    const route = parseCurrentRoute();
    const delayMs = route.post ? 260 : 0;

    setTimeout(() => {
      bootRouter({
        onEstudio: function (rt) {
          if (typeof window.setStudioVer === 'function') window.setStudioVer('v1');
          applyTitleParam(rt && rt.titulo);
        },
        onPreset: function (presetId, rt) {
          if (typeof window.setStudioVer === 'function') window.setStudioVer('v1');
          applyTitleParam(rt && rt.titulo);
          retryUntil(() => {
            const sel = document.getElementById('presetSel');
            if (!sel) return true;
            const opts = sel.options ? Array.from(sel.options) : [];
            const target = opts.find(o => o.value === presetId)
              || opts.find(o => normText(o.value) === normText(presetId));
            if (!target) return false;
            sel.value = target.value;
            if (typeof window.applyPresetById === 'function') window.applyPresetById(target.value);
            return true;
          }, 12, 250);
        },
        onPost: function (postId) {
          if (typeof window.setStudioVer === 'function') window.setStudioVer('v2');
          const hasHandler = (typeof window.openPortalItemModal === 'function')
            || (typeof window.openPortalPost === 'function')
            || (typeof window.openPostModal === 'function');
          if (!hasHandler && !document.getElementById('pfGrid')) return;

          let inFlight = false;
          retryUntil(() => {
            const modal = document.getElementById('pfModalBg');
            if (modal && modal.classList.contains('open')) return true;
            if (inFlight) return false;

            if (typeof window.openPortalItemModal === 'function') {
              inFlight = true;
              Promise.resolve(window.openPortalItemModal(postId))
                .catch(() => {})
                .finally(() => { inFlight = false; });
              return false;
            }
            if (typeof window.openPortalPost === 'function') {
              window.openPortalPost(postId);
              return true;
            }
            if (typeof window.openPostModal === 'function') {
              window.openPostModal(postId);
              return true;
            }
            return false;
          }, 16, 250);
        },
        onSocial: function (rt) {
          if (typeof window.setStudioVer === 'function') window.setStudioVer('v2');
          if (rt && rt.cat && typeof window.setPortalCat === 'function') {
            const wanted = normText(rt.cat);
            const btns = Array.from(document.querySelectorAll('.pf-nav-btn[data-cat]'));
            const matchBtn = btns.find(b => normText(b.dataset.cat) === wanted);
            if (matchBtn) window.setPortalCat(matchBtn.dataset.cat, matchBtn);
          }
          if (rt && rt.user) {
            const s = document.getElementById('pfSearch');
            if (s) s.value = '@' + rt.user.replace(/^@/, '');
          }
          if (typeof window.renderPortalGrid === 'function') {
            window.renderPortalGrid();
          } else if (typeof window.renderPortalFlow === 'function') {
            window.renderPortalFlow();
          }
        },
        onApps: function (appId) {
          if (window.TV3_WM && typeof window.TV3_WM.openAppsLibrary === 'function') {
            Promise.resolve(window.TV3_WM.openAppsLibrary())
              .then(() => {
                if (appId && typeof window.TV3_WM.previewApp === 'function') {
                  window.TV3_WM.previewApp(appId);
                }
              })
              .catch(() => {});
          }
        }
      });
    }, delayMs);
  }


  /**
   * Compartilha a URL atual usando a folha nativa do sistema (Windows/Android/iOS: WhatsApp, Gmail, Facebook, Copiar link, etc.)
   * com fallback automático para copiar o link na área de transferência.
   */
  async function shareCurrentDeepLink(opts = {}) {
    try {
      if (window.parent && window.parent !== window && !opts.localOnly) {
        window.parent.postMessage({
          type: 'HB_REQUEST_SHARE',
          title: opts.title || document.title || 'BRUTE_MAN tv>.',
          text: opts.text || 'Confira este conteúdo na BRUTE_MAN TV:'
        }, '*');
        return '';
      }
    } catch (e) {}

    const url = (opts.url && /^https?:|^file:/i.test(opts.url)) ? opts.url : window.location.href;
    const title = opts.title || document.title || 'BRUTE_MAN tv>.';
    const text = opts.text || 'Confira este conteúdo na BRUTE_MAN TV:';

    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return url;
      } catch (e) {
        if (e && e.name === 'AbortError') return url;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.cssText = 'position:fixed;left:-9999px;';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (e2) {}
      ta.remove();
    }
    showLinkToast('🔗 Link copiado para compartilhar!');
    return url;
  }

  // Listener global na janela principal para sincronizar URL vinda de iframes/modais
  window.addEventListener('message', (ev) => {
    const d = ev && ev.data;
    if (d && d.type === 'HB_SYNC_URL') {
      try {
        const nextUrl = window.location.pathname + (d.query || '');
        if (d.push) history.pushState(null, '', nextUrl);
        else history.replaceState(null, '', nextUrl);
      } catch (e) {}
    }
  });

  const API = {
    DEFAULT_ROOT_URL,
    slugId,
    resolveStableId,
    buildDeepLink,
    syncDeepLink,
    clearDeepLink,
    copyDeepLink,
    shareCurrentDeepLink,
    parseCurrentRoute,
    bootRouter,
    runAutoRouter,
    showLinkToast
  };

  window.HB_DEEPLINK = API;
  window.HB_HUB = window.HB_HUB || {};
  window.HB_HUB.buildDeepLink = buildDeepLink;
  window.HB_HUB.syncDeepLink = syncDeepLink;
  window.HB_HUB.clearDeepLink = clearDeepLink;
  window.HB_HUB.copyDeepLink = copyDeepLink;
  window.HB_HUB.shareCurrentDeepLink = shareCurrentDeepLink;
  window.HB_HUB.resolveStableId = resolveStableId;
  window.HB_HUB.bootRouter = bootRouter;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(runAutoRouter, 450));
  } else {
    setTimeout(runAutoRouter, 450);
  }
})();
