/* ============================================================================
 * BRUTE_MAN TV_V5 · CORE UPGRADE FINAL (hb_v5_core.js · v5.3)
 * - Aditivo: zero exclusão de código existente.
 * - Radar de Comandos (Ctrl+Shift+K) com navegação ↑/↓/Enter/Esc + DOM seguro
 * - Todos os presets do #presetSel liberados (sem limite de 8)
 * - Rótulo inteligente de gravação (720p/1080p apenas onde #recRes existe)
 * - Alternador Eco / Ultra persistente (BRUTE_PERF_MODE · Ctrl+Shift+E)
 * - Link Único contextual (Ctrl+Shift+L): detecta post aberto no modal, preset ou view
 * - Sincronização automática de URL (syncDeepLink) + histórico (popstate)
 * - Botão 🔗 automático em cada card de #pfGrid
 * ============================================================================ */
(function () {
  if (window.__HB_TV5_V53_LOADED__) return;
  window.__HB_TV5_LOADED__ = true;
  window.__HB_TV5_V53_LOADED__ = true;

  let activePostId = '';
  let activeCmdIdx = -1;
  let lastCmdItems = [];
  let inPopstate = false;

  function toastV5(msg) {
    if (window.HB_DEEPLINK && typeof window.HB_DEEPLINK.showLinkToast === 'function') {
      window.HB_DEEPLINK.showLinkToast(msg);
      return;
    }
    let t = document.getElementById('tv5Toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'tv5Toast';
      t.style.cssText = 'position:fixed;bottom:64px;left:50%;transform:translateX(-50%);z-index:10099;background:rgba(4,16,28,0.96);color:#00f0ff;border:1px solid #00f0ff;border-radius:999px;padding:8px 16px;font:700 11px "JetBrains Mono",monospace;box-shadow:0 8px 26px rgba(0,0,0,.75);pointer-events:none;transition:opacity .25s ease;opacity:0;';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.style.opacity = '1';
    clearTimeout(t._tm);
    t._tm = setTimeout(() => { t.style.opacity = '0'; }, 2400);
  }

  function isEcoActive() {
    return document.body.classList.contains('eco-hud');
  }

  function setEcoMode(enable) {
    document.body.classList.toggle('eco-hud', !!enable);
    try { localStorage.setItem('BRUTE_PERF_MODE', enable ? 'eco' : 'ultra'); } catch (e) {}
    const btn = document.getElementById('tv5BtnEco');
    if (btn) {
      btn.classList.toggle('eco-on', !!enable);
      btn.textContent = enable ? '🌿 Eco ON' : '⚡ Ultra';
      btn.title = enable ? 'Modo Eco ativo (mais leve para GPU/Acer). Clique para Ultra.' : 'Modo Ultra ativo. Clique para Eco.';
    }
    toastV5(enable ? '🌿 Modo Eco ativado (GPU aliviada)' : '⚡ Modo Ultra ativado (efeitos completos)');
  }

  function toggleEcoMode() {
    setEcoMode(!isEcoActive());
  }

  function isPostModalOpen() {
    const bg = document.getElementById('pfModalBg');
    return !!(bg && bg.classList.contains('open') && activePostId);
  }

  function copyCurrentUniqueLink() {
    if (window.HB_DEEPLINK) {
      if (isPostModalOpen()) {
        return window.HB_DEEPLINK.copyDeepLink('post', { id: activePostId }, { shareIfMobile: true });
      }
      const sel = document.getElementById('presetSel');
      if (sel && sel.value && !document.body.classList.contains('mode-portal')) {
        return window.HB_DEEPLINK.copyDeepLink('preset', { preset: sel.value });
      }
      if (document.body.classList.contains('mode-portal')) {
        return window.HB_DEEPLINK.copyDeepLink('social', {});
      }
      return window.HB_DEEPLINK.copyDeepLink('estudio', {});
    }
    try { navigator.clipboard.writeText(window.location.href); } catch (e) {}
    toastV5('🔗 Link copiado!');
  }

  function mountFabBar() {
    if (document.getElementById('tv5FabBar')) return;
    const bar = document.createElement('div');
    bar.id = 'tv5FabBar';
    bar.className = 'tv5-fab-bar';
    const eco = isEcoActive();

    const pill = document.createElement('span');
    pill.className = 'tv5-ver-pill';
    pill.textContent = 'TV_V5';

    const btnCmd = document.createElement('button');
    btnCmd.type = 'button';
    btnCmd.id = 'tv5BtnCmd';
    btnCmd.className = 'tv5-fab-btn';
    btnCmd.title = 'Radar de Comandos (Ctrl+Shift+K)';
    btnCmd.textContent = '⌘ Menu';
    btnCmd.onclick = openCmdPalette;

    const btnLink = document.createElement('button');
    btnLink.type = 'button';
    btnLink.id = 'tv5BtnLink';
    btnLink.className = 'tv5-fab-btn';
    btnLink.title = 'Copiar Link Único atual (Ctrl+Shift+L)';
    btnLink.textContent = '🔗 Link';
    btnLink.onclick = copyCurrentUniqueLink;

    const btnEco = document.createElement('button');
    btnEco.type = 'button';
    btnEco.id = 'tv5BtnEco';
    btnEco.className = 'tv5-fab-btn' + (eco ? ' eco-on' : '');
    btnEco.title = 'Alternar Eco / Ultra (Ctrl+Shift+E)';
    btnEco.textContent = eco ? '🌿 Eco ON' : '⚡ Ultra';
    btnEco.onclick = toggleEcoMode;

    bar.appendChild(pill);
    bar.appendChild(btnCmd);
    bar.appendChild(btnLink);
    bar.appendChild(btnEco);
    document.body.appendChild(bar);
  }

  function getCommands() {
    const cmds = [
      {
        label: isPostModalOpen() ? '🔗 Copiar Link Único deste Post Aberto' : '🔗 Copiar Link Único da Tela Atual',
        key: 'Ctrl+Shift+L',
        run: copyCurrentUniqueLink
      },
      {
        label: isEcoActive() ? '⚡ Ativar Modo Ultra (efeitos completos)' : '🌿 Ativar Modo Eco (mais leve no Acer/Mobile)',
        key: 'Ctrl+Shift+E',
        run: toggleEcoMode
      }
    ];

    if (typeof window.setStudioVer === 'function') {
      cmds.push({ label: '🌐 Ir para Rede Social TV (Feed Público)', key: 'V2', run: () => window.setStudioVer('v2') });
      cmds.push({ label: '⚡ Ir para Bancada do Estúdio', key: 'V1', run: () => window.setStudioVer('v1') });
    }
    if (typeof window.exportVID === 'function') {
      const hasRes = !!document.getElementById('recRes');
      cmds.push({
        label: hasRes ? '🎬 Gravar Vídeo Agora (720p/1080p)' : '🎬 Gravar Vídeo Agora',
        key: 'REC',
        run: () => window.exportVID()
      });
    }
    if (typeof window.exportPNG === 'function') {
      cmds.push({ label: '📸 Exportar Arte PNG HD', key: 'PNG', run: () => window.exportPNG() });
    }
    if (window.TV3_WM && typeof window.TV3_WM.openAppsLibrary === 'function') {
      cmds.push({ label: '🧩 Abrir Biblioteca de Apps HTML', key: 'APPS', run: () => window.TV3_WM.openAppsLibrary() });
    }
    if (typeof window.toggleTopHudDrawer === 'function') {
      cmds.push({ label: '⚡ Abrir / Fechar Configs do Banner', key: 'HUD', run: () => window.toggleTopHudDrawer() });
    }

    const sel = document.getElementById('presetSel');
    if (sel && typeof window.applyPresetById === 'function') {
      Array.from(sel.options).slice(1).forEach(opt => {
        if (opt.value) {
          cmds.push({
            label: '🎛️ Preset: ' + String(opt.textContent || opt.value).trim(),
            key: 'SET',
            run: () => {
              sel.value = opt.value;
              window.applyPresetById(opt.value);
              if (window.HB_DEEPLINK) {
                window.HB_DEEPLINK.syncDeepLink({ view: 'estudio', preset: opt.value }, true);
              }
            }
          });
        }
      });
    }
    return cmds;
  }

  function ensureCmdModal() {
    let bg = document.getElementById('tv5CmdBg');
    if (bg) return bg;

    bg = document.createElement('div');
    bg.id = 'tv5CmdBg';
    bg.className = 'tv5-cmd-bg';

    const box = document.createElement('div');
    box.className = 'tv5-cmd-box';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Radar de Comandos TV_V5');

    const head = document.createElement('div');
    head.className = 'tv5-cmd-head';

    const badge = document.createElement('span');
    badge.style.cssText = 'color:#00f0ff;font:800 12px "JetBrains Mono",monospace;white-space:nowrap;';
    badge.textContent = '⌘ TV_V5';

    const inp = document.createElement('input');
    inp.id = 'tv5CmdIn';
    inp.className = 'tv5-cmd-in';
    inp.placeholder = 'Digite um comando ou preset... (↑/↓/Enter)';
    inp.autocomplete = 'off';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.id = 'tv5CmdClose';
    closeBtn.className = 'tv5-fab-btn';
    closeBtn.textContent = 'Esc';
    closeBtn.onclick = closeCmdPalette;

    const list = document.createElement('div');
    list.id = 'tv5CmdList';
    list.className = 'tv5-cmd-list';

    head.appendChild(badge);
    head.appendChild(inp);
    head.appendChild(closeBtn);
    box.appendChild(head);
    box.appendChild(list);
    bg.appendChild(box);

    bg.addEventListener('click', (ev) => { if (ev.target === bg) closeCmdPalette(); });
    inp.addEventListener('input', (e) => renderCmdList(e.target.value));
    inp.addEventListener('keydown', (e) => {
      if (!lastCmdItems.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveCmdIdx((activeCmdIdx + 1) % lastCmdItems.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveCmdIdx((activeCmdIdx - 1 + lastCmdItems.length) % lastCmdItems.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const pick = lastCmdItems[activeCmdIdx >= 0 ? activeCmdIdx : 0];
        if (pick) { closeCmdPalette(); pick.run(); }
      }
    });

    document.body.appendChild(bg);
    return bg;
  }

  function setActiveCmdIdx(idx) {
    activeCmdIdx = idx;
    const listEl = document.getElementById('tv5CmdList');
    if (!listEl) return;
    const buttons = listEl.querySelectorAll('.tv5-cmd-item');
    buttons.forEach((b, i) => {
      const active = i === activeCmdIdx;
      b.classList.toggle('tv5-active', active);
      if (active && typeof b.scrollIntoView === 'function') {
        b.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  function renderCmdList(filterText) {
    const listEl = document.getElementById('tv5CmdList');
    if (!listEl) return;
    const q = String(filterText || '').trim().toLowerCase();
    const items = getCommands().filter(c => !q || c.label.toLowerCase().includes(q) || c.key.toLowerCase().includes(q));
    lastCmdItems = items;
    activeCmdIdx = items.length ? 0 : -1;
    listEl.innerHTML = '';

    if (!items.length) {
      const empty = document.createElement('div');
      empty.style.cssText = 'padding:14px;text-align:center;color:#94a3b8;font:600 11px "JetBrains Mono",monospace;';
      empty.textContent = 'Nenhum comando encontrado.';
      listEl.appendChild(empty);
      return;
    }

    items.forEach((c, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tv5-cmd-item' + (idx === 0 ? ' tv5-active' : '');

      const lbl = document.createElement('span');
      lbl.textContent = c.label;

      const key = document.createElement('span');
      key.className = 'tv5-cmd-key';
      key.textContent = c.key;

      b.appendChild(lbl);
      b.appendChild(key);
      b.onmouseenter = () => setActiveCmdIdx(idx);
      b.onclick = () => { closeCmdPalette(); c.run(); };
      listEl.appendChild(b);
    });
  }

  function openCmdPalette() {
    const bg = ensureCmdModal();
    const inp = document.getElementById('tv5CmdIn');
    inp.value = '';
    renderCmdList('');
    bg.classList.add('open');
    setTimeout(() => inp.focus(), 30);
  }

  function closeCmdPalette() {
    const bg = document.getElementById('tv5CmdBg');
    if (bg) bg.classList.remove('open');
  }

  function injectCardDeepLinkButtons() {
    const grid = document.getElementById('pfGrid');
    if (!grid) return;
    grid.querySelectorAll('.pf-card').forEach(card => {
      const acts = card.querySelector('.pf-actions');
      if (!acts || acts.querySelector('.tv5-card-link-btn')) return;
      const refBtn = card.querySelector('[onclick*="castPortalItemById"], [onclick*="openPortalItemModal"], [onclick*="remixPortalItemById"]');
      if (!refBtn) return;
      const m = (refBtn.getAttribute('onclick') || '').match(/'([^']+)'/);
      if (!m) return;
      const postId = m[1];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tv5-card-link-btn';
      btn.textContent = '🔗';
      btn.title = 'Copiar Link Único deste post (' + postId + ')';
      btn.onclick = (ev) => {
        ev.stopPropagation();
        if (window.HB_DEEPLINK) {
          window.HB_DEEPLINK.copyDeepLink('post', { id: postId }, { shareIfMobile: true });
        } else {
          toastV5('🔗 Link: ?view=social&post=' + postId);
        }
      };
      acts.appendChild(btn);
    });
  }

  function observeFeedCards() {
    const grid = document.getElementById('pfGrid');
    if (!grid || grid.dataset.tv5Obs) return;
    grid.dataset.tv5Obs = '1';
    injectCardDeepLinkButtons();
    const mo = new MutationObserver(() => injectCardDeepLinkButtons());
    mo.observe(grid, { childList: true });
  }

  function wrapRouteHooks() {
    if (typeof window.setStudioVer === 'function' && !window.setStudioVer.__tv5Wrapped) {
      const origVer = window.setStudioVer;
      const wrappedVer = function (v) {
        const res = origVer.apply(this, arguments);
        if (!inPopstate && window.HB_DEEPLINK) {
          if (v === 'v2') {
            window.HB_DEEPLINK.syncDeepLink({ view: 'social' }, true);
          } else if (v === 'v1') {
            const sel = document.getElementById('presetSel');
            const params = { view: 'estudio' };
            if (sel && sel.value) params.preset = sel.value;
            window.HB_DEEPLINK.syncDeepLink(params, true);
          }
        }
        return res;
      };
      wrappedVer.__tv5Wrapped = true;
      window.setStudioVer = wrappedVer;
    }

    if (typeof window.openPortalItemModal === 'function' && !window.openPortalItemModal.__tv5Wrapped) {
      const origOpen = window.openPortalItemModal;
      const wrappedOpen = function (id) {
        activePostId = id ? String(id) : '';
        if (!inPopstate && activePostId && window.HB_DEEPLINK) {
          window.HB_DEEPLINK.syncDeepLink({ view: 'social', post: activePostId }, true);
        }
        return origOpen.apply(this, arguments);
      };
      wrappedOpen.__tv5Wrapped = true;
      window.openPortalItemModal = wrappedOpen;
    }

    if (typeof window.closePortalModal === 'function' && !window.closePortalModal.__tv5Wrapped) {
      const origClose = window.closePortalModal;
      const wrappedClose = function () {
        activePostId = '';
        const res = origClose.apply(this, arguments);
        if (!inPopstate && window.HB_DEEPLINK && document.body.classList.contains('mode-portal')) {
          window.HB_DEEPLINK.syncDeepLink({ view: 'social' }, false);
        }
        return res;
      };
      wrappedClose.__tv5Wrapped = true;
      window.closePortalModal = wrappedClose;
    }

    if (!window.__HB_TV5_POPSTATE__) {
      window.__HB_TV5_POPSTATE__ = true;
      window.addEventListener('popstate', () => {
        if (!window.HB_DEEPLINK) return;
        const rt = window.HB_DEEPLINK.parseCurrentRoute();
        inPopstate = true;
        try {
          if (rt.post && typeof window.openPortalItemModal === 'function') {
            if (typeof window.setStudioVer === 'function') window.setStudioVer('v2');
            window.openPortalItemModal(rt.post);
          } else {
            const bg = document.getElementById('pfModalBg');
            if (bg && bg.classList.contains('open') && typeof window.closePortalModal === 'function') {
              window.closePortalModal();
            }
            if (rt.view === 'social' && typeof window.setStudioVer === 'function') {
              window.setStudioVer('v2');
            } else if ((rt.view === 'estudio' || rt.preset) && typeof window.setStudioVer === 'function') {
              window.setStudioVer('v1');
              if (rt.preset && typeof window.applyPresetById === 'function') {
                const sel = document.getElementById('presetSel');
                if (sel) sel.value = rt.preset;
                window.applyPresetById(rt.preset);
              }
            }
          }
        } finally {
          inPopstate = false;
        }
      });
    }
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeCmdPalette();
    if (e.ctrlKey && e.shiftKey) {
      const k = (e.key || '').toLowerCase();
      if (k === 'k') { e.preventDefault(); openCmdPalette(); }
      else if (k === 'l') { e.preventDefault(); copyCurrentUniqueLink(); }
      else if (k === 'e') { e.preventDefault(); toggleEcoMode(); }
    }
  });

  function bootV5() {
    try {
      const savedPerf = localStorage.getItem('BRUTE_PERF_MODE');
      if (savedPerf === 'eco') document.body.classList.add('eco-hud');
    } catch (e) {}
    mountFabBar();
    observeFeedCards();
    wrapRouteHooks();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootV5);
  } else {
    bootV5();
  }

  window.HB_TV5 = {
    version: 'TV_V5.3',
    openCmdPalette,
    closeCmdPalette,
    toggleEcoMode,
    setEcoMode,
    copyCurrentUniqueLink,
    injectCardDeepLinkButtons,
    wrapRouteHooks
  };
})();
