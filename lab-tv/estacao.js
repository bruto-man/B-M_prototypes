/* Estação HB · painel DADOS do admin (v2.3). JavaScript simples, fora do React, para não mexer no que já funciona.
   Salvar tudo / carregar tudo / versões / Central de Postagens / atalhos do GitHub. */
// ============================================================================
// ESTAÇÃO · O PAINEL "📦 DADOS" DO ADMIN  (explicado em português simples)
//
// Pense neste arquivo como o "guarda-livros" da TV. O admin (index.html) é onde você
// mexe nos canais; a Estação é quem pega o que você fez e GUARDA com segurança.
//
// Ela cuida de 5 coisas:
//   1) SALVAR TUDO      -> junta canais + postagens e grava o tv.json no seu PC
//   2) CARREGAR TUDO    -> lê um arquivo (tv.json, backup ou tv_tudo.json) e grava de volta
//   3) VERSÕES          -> guarda as últimas 5 cópias do tv.json para você poder voltar atrás
//   4) CENTRAL          -> abre a Central de Postagens dentro do admin
//   5) ENVIAR P/ CLAUDIA-> baixa UM arquivo (tv_tudo.json) para a gente trocar aqui no chat
//
// Regra de ouro: só o servidor local (INICIAR.bat) tem permissão de gravar nas pastas.
// Sem ele, a Estação só consegue BAIXAR arquivos. Nada daqui vai sozinho para o GitHub.
// ============================================================================
(function () {
  // ---- Configurações e memória da Estação ----
  // API: diz se o servidor local está ligado (ok) e guarda o "código da sessão" (tok) que ele entrega.
  // CFG: endereço do seu repositório no GitHub (usado só pelos botões de atalho).
  // DEMO: ids dos canais de demonstração antigos; eles não contam como "trabalho seu".
  // centralSalvou: lembra se você salvou algo dentro da Central, para recarregar a tela ao fechar.
  var API = { ok: false, tok: null };
  var CFG = { repo: "Bruto-man/brute_man_tv", branch: "main", pasta: "dados", site: "" };
  var DEMO = ["CH_CACTO", "CH_SMARTWATCH", "CH_BIKE", "CH_MOTO", "CH_MAINFRAME", "CH_AIRFRYER"];
  var centralSalvou = false;
  // ---- Ferramentinhas ----
  // $ acha um elemento na tela; ls/lsSet/lsDel leem, gravam e apagam do navegador sem quebrar se ele bloquear;
  // hash cria uma "impressão digital" curta de um texto; pad/agoraISO formatam data e hora (fuso -03:00);
  // stable compara dois JSON ignorando só a data de "atualizado" (para saber se algo realmente mudou).
  function $(s, r) { return (r || document).querySelector(s); }
  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
  function pad(n) { return ("0" + n).slice(-2); }
  function agoraISO() { var d = new Date(), o = -d.getTimezoneOffset(), s = o >= 0 ? "+" : "-"; o = Math.abs(o);
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds()) + s + pad(Math.floor(o / 60)) + ":" + pad(o % 60); }
  function stable(o) { var c = JSON.parse(JSON.stringify(o)); delete c.atualizado; return JSON.stringify(c); }

  // ---- Conversa com o servidor local ----
  // jget: busca um JSON. initApi: pede o código da sessão ao servidor (se responder, ele está ligado).
  // post/salvar: enviam um arquivo para o servidor gravar em dados/ (só 4 nomes permitidos).
  // baixar: gera um download de verdade no navegador (funciona mesmo sem servidor).
  // tvAtual: lê o tv.json que está gravado hoje, para comparar com o que está na tela.
  function jget(url) { return fetch(url, { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : Promise.reject(new Error(r.status)); }); }
  function initApi() {
    return fetch("/api/token", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && j.token) { API.tok = j.token; API.ok = true; } }).catch(function () {});
  }
  function post(url, body) {
    return fetch(url, { method: "POST", headers: { "X-Token": API.tok, "Content-Type": "application/json" }, body: body == null ? "{}" : JSON.stringify(body, null, 1) })
      .then(function (r) { return r.json().catch(function () { return { ok: false, erro: "resposta inesperada" }; }); })
      .catch(function () { return { ok: false, erro: "servidor não respondeu" }; });
  }
  function salvar(nome, obj) { return post("/api/salvar?nome=" + encodeURIComponent(nome), obj); }
  function baixar(nome, texto) {
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([texto], { type: "application/json" })); a.setAttribute("download", nome);
    document.body.appendChild(a); a._estacao = 1; a.click(); a.remove();
  }
  function tvAtual() { return jget("dados/tv.json?v=" + Date.now()).catch(function () { return { v: 1, canais: [], postagens: [] }; }); }

  // ---- Chat do admin -> postagens ----
  // O chat do admin é um texto simples ("dd/mm/aaaa hh:mm | QUEM | mensagem"). sincChat transforma
  // essas linhas em postagens no tv.json e tira as que você apagou no texto, sem mexer nas postagens
  // que vieram da Central. É a parte mais delicada: mexa com cuidado.
  // ---- chat do admin (texto) -> postagens ----
  var RE = /^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})\s*\|\s*([^|]+?)\s*\|\s*(.+)$/;
  function sincChat(posts, text, base) {
    var E = window.__estacao, lines = {}, baseL = null;
    String(text).split(/\r?\n/).forEach(function (l) { l = l.trim(); if (l) lines[l] = 1; });
    if (base !== null) { baseL = {}; String(base).split(/\r?\n/).forEach(function (l) { l = l.trim(); if (l) baseL[l] = 1; }); }
    var have = {};
    posts.forEach(function (p) { if (p.tv) have[E.line(p)] = 1; });
    var out = posts.filter(function (p) {
      if (!p.tv) return true;
      var l = E.line(p);
      if (lines[l]) return true;
      if (!baseL || !baseL[l]) return true;         // não estava no que o admin carregou: veio de outro lugar (Central), fica
      if (p.origem === "chat") return false;          // mensagem solta apagada no admin: some
      p.tv = false; return true;                      // postagem da Central: só sai da sala
    });
    Object.keys(lines).forEach(function (l) {
      if (have[l]) return;
      var m = l.match(RE); if (!m) return;
      out.push({ id: "c" + hash(l), when: m[3] + "-" + m[2] + "-" + m[1] + "T" + m[4] + ":" + m[5] + ":00-03:00", who: m[6].toUpperCase(), kind: "Recado",
        title: "", text: m[7], link: "", capa: "", pin: false, tv: true, fd: false, origem: "chat" });
    });
    return out;
  }
  // ---- Montar o pacote atual ----
  // montar() junta o que está na tela do admin (canais e chat) com o que já estava no tv.json e devolve
  // o tv.json novo ("out") e o antigo ("antes"). Chaves extras, como a "claudinha", são preservadas.
  // sincDrafts alinha o rascunho com o que foi salvo; limparDrafts joga fora o rascunho antigo.
  function montar() {
    return tvAtual().then(function (tv) {
      var canais = tv.canais || [];
      try {
        var arr = JSON.parse(ls("BRUTE_MULTI_CAMPAIGN_DATA") || "[]");
        if (Array.isArray(arr) && arr.some(function (c) { return c && c.id && DEMO.indexOf(c.id) < 0; }))
          canais = arr.filter(function (c) { return c && c.id && !/^CH_POST_/.test(c.id) && !/^CAT_/.test(c.id); });
      } catch (e) {}
      var posts = (tv.postagens || []).map(function (p) { return Object.assign({}, p); });
      var ct = ls("BRUTE_CHAT_TXT");
      if (ct !== null) posts = sincChat(posts, ct, ls("ESTACAO_CHAT_BASE"));
      return { out: Object.assign({}, tv, { v: 1, atualizado: agoraISO(), canais: canais, postagens: posts }), antes: tv };  /* v3.13: preserva chaves extras (ex.: claudinha) */
    });
  }
  function sincDrafts(tv) {   // alinha o rascunho do admin com o que foi salvo
    var t = window.__estacao.chatTxt(tv.postagens || []);
    lsSet("BRUTE_CHAT_TXT", t); lsSet("ESTACAO_CHAT_BASE", t);
  }
  function limparDrafts() { lsDel("BRUTE_MULTI_CAMPAIGN_DATA"); lsDel("BRUTE_CHAT_TXT"); lsDel("ESTACAO_CHAT_BASE"); }

  // ---- Interface (o botão 📦 DADOS e o painel) ----
  // Abaixo vem o visual (css) e as funções que escrevem mensagens, montam os links do GitHub e mostram
  // o estado do servidor ("ligado/desligado", versão atual e o que ainda falta subir no GitHub).
  // ---- interface ----
  var css = "#est-btn{position:fixed;right:14px;bottom:14px;z-index:99990;font:700 12px ui-monospace,Consolas,monospace;letter-spacing:.08em;color:#67e8f9;background:#06121c;border:1px solid #22d3ee;border-radius:999px;padding:9px 14px;cursor:pointer;box-shadow:0 0 14px rgba(34,211,238,.35)}" +
    "#est-btn:hover{box-shadow:0 0 20px rgba(34,211,238,.7)}#est-btn i{font-style:normal;color:#fb923c;margin-left:6px}" +
    "#est-pn{position:fixed;right:14px;bottom:60px;z-index:99991;width:min(420px,calc(100vw - 28px));max-height:calc(100vh - 90px);overflow:auto;background:#07101a;border:1px solid #22d3ee;border-radius:16px;padding:14px;color:#e2e8f0;font:13px system-ui,sans-serif;box-shadow:0 0 0 1px #000,0 18px 50px rgba(0,0,0,.7),0 0 30px rgba(34,211,238,.2);display:none}" +
    "#est-pn h3{margin:0 0 2px;font:800 13px ui-monospace,Consolas,monospace;letter-spacing:.1em;color:#fb923c}#est-pn .st{font:11px ui-monospace,Consolas,monospace;color:#94a3b8;margin-bottom:10px}" +
    "#est-pn .g{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px}#est-pn button,#est-pn label.b{font:700 11px ui-monospace,Consolas,monospace;letter-spacing:.05em;color:#e2e8f0;background:#0b1626;border:1px solid #334155;border-radius:9px;padding:8px 6px;cursor:pointer;text-align:center}" +
    "#est-pn button:hover,#est-pn label.b:hover{border-color:#22d3ee;color:#67e8f9}#est-pn .pri{border-color:#f97316!important;color:#fdba74!important}" +
    "#est-pn .box{border:1px solid #1e293b;border-radius:10px;padding:8px;margin-bottom:8px;font-size:12px;color:#cbd5e1}#est-pn .box b{color:#67e8f9}" +
    "#est-pn .vr{display:flex;justify-content:space-between;align-items:center;gap:6px;padding:4px 0;border-bottom:1px dashed #1e293b}#est-pn .vr:last-child{border:0}#est-pn .vr button{padding:4px 8px}" +
    "#est-msg{min-height:16px;font:11px ui-monospace,Consolas,monospace;color:#fcd34d}" +
    "#est-ov{position:fixed;inset:0;z-index:99995;background:rgba(2,6,12,.88);display:none;flex-direction:column}#est-ov .bar{display:flex;gap:8px;align-items:center;padding:8px 12px;border-bottom:1px solid #22d3ee;background:#06121c;color:#67e8f9;font:700 12px ui-monospace,Consolas,monospace}" +
    "#est-ov .bar button{margin-left:auto;font:700 12px ui-monospace,Consolas,monospace;color:#fb923c;background:#0b1626;border:1px solid #f97316;border-radius:8px;padding:6px 12px;cursor:pointer}#est-ov iframe{flex:1;border:0;background:#07090d;width:100%}" +
    "@media (prefers-reduced-motion:no-preference){#est-btn{animation:estp 3.2s ease-in-out infinite}@keyframes estp{50%{box-shadow:0 0 22px rgba(34,211,238,.6)}}}";

  function msg(t) { var m = $("#est-msg"); if (m) m.textContent = t || ""; }
  function link(tipo) {
    var base = "https://github.com/" + CFG.repo;
    if (tipo === "up") return base + "/upload/" + CFG.branch + "/" + CFG.pasta;
    if (tipo === "tree") return base + "/tree/" + CFG.branch + "/" + CFG.pasta;
    return CFG.site || ("https://" + CFG.repo.split("/")[0].toLowerCase() + ".github.io/" + CFG.repo.split("/")[1] + "/");
  }
  function status() {
    var st = $("#est-st"); if (!st) return;
    if (!API.ok) { st.innerHTML = "servidor de gravação: <b style='color:#f87171'>desligado</b> (use o INICIAR.bat; sem ele o admin só baixa arquivos)"; $("#est-box").innerHTML = ""; return; }
    st.innerHTML = "servidor de gravação: <b style='color:#34d399'>ligado</b>";
    Promise.all([jget("/api/versoes"), jget("/api/estado")]).then(function (r) {
      var v = r[0].versoes || [], mud = r[1].mudou || [];
      $("#est-box").innerHTML = "<b>Versão atual:</b> " + (v[0] ? "#" + pad4(v[0].n) : "nenhuma ainda") + "<br><b>Para subir no GitHub:</b> " + (mud.length ? mud.map(function (n) { return "<code>" + n + "</code>"; }).join(" ") : "nada novo ✔");
    }).catch(function () {});
  }
  function pad4(n) { return ("000" + n).slice(-4); }
  function fmt(q) { var d = new Date(q); return pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()); }

  // ---- AÇÕES DOS BOTÕES ----
  // 💾 SALVAR TUDO: monta o tv.json; se nada mudou, avisa e não faz nada. Com servidor ligado, grava em
  // site\dados\ e PARA_SUBIR\dados\ (e guarda uma versão) SEM baixar arquivo. Sem servidor, baixa o tv.json.
  function acaoSalvar(opts) {
    opts = opts || {};
    return montar().then(function (r) {
      if (stable(r.out) === stable(r.antes) && !opts.forcar) { msg("Nada mudou: já está tudo salvo."); return { ok: true, igual: true }; }
      if (!API.ok) { baixar("tv.json", JSON.stringify(r.out, null, 1)); msg("Servidor desligado: baixei o tv.json. Coloque em site/dados/ e PARA_SUBIR/dados/."); return { ok: false }; }
      return salvar("tv.json", r.out).then(function (j) {
        if (!j.ok) { msg("NÃO salvou: " + j.erro); return j; }
        sincDrafts(r.out);
        msg("Salvo! Versão #" + pad4(j.versao) + ". Conferindo a tela…"); status();
        if (!opts.semReload) setTimeout(function () { location.reload(); }, 900);
        return j;
      });
    });
  }
  // 📥 CARREGAR TUDO: lê um arquivo e grava como nova versão. Entende 3 formatos: um tv.json completo,
  // um backup de postagens da Central (junta por id) e o tv_tudo.json (repassado para acaoTudoCarregar).
  // Exige servidor ligado e recusa o que não reconhece.
  function acaoCarregar(file) {
    var fr = new FileReader();
    fr.onload = function (ev) {
      var d; try { d = JSON.parse(ev.target.result); } catch (e) { msg("Esse arquivo não é um JSON válido."); return; }
      if (d && d.tipo === "tv_tudo") { acaoTudoCarregar(d); return; }
      if (!API.ok) { msg("Para carregar é preciso o servidor ligado (INICIAR.bat)."); return; }
      montar().then(function (r) {
        var novo;
        if (Array.isArray(d)) {                      // backup de postagens da Central do Hub: junta por id
          var byId = {}; r.out.postagens.forEach(function (p) { byId[p.id] = p; });
          d.forEach(function (p) { if (p && p.id && p.text !== undefined) byId[p.id] = p; });
          novo = Object.assign({}, r.out, { postagens: Object.keys(byId).map(function (k) { return byId[k]; }) });
        } else if (d && (d.postagens || d.canais)) { novo = Object.assign({ v: 1, canais: [], postagens: [] }, d, { v: 1 }); }
        else { msg("Não reconheci o formato (esperava tv.json ou o backup de postagens)."); return; }
        novo.atualizado = agoraISO();
        salvar("tv.json", novo).then(function (j) {
          if (!j.ok) { msg("NÃO carregou: " + j.erro); return; }
          limparDrafts(); msg("Carregado! Versão #" + pad4(j.versao) + "."); setTimeout(function () { location.reload(); }, 900);
        });
      });
    };
    fr.readAsText(file, "UTF-8");
  }
  // 📦 ENVIAR P/ CLAUDIA: monta o tv_tudo.json = tv + anúncios + playlists do YouTube num arquivo só.
  // É uma cópia de leitura: não altera nada no admin. Serve para você me mandar aqui no chat.
  // v3.17: UM arquivo so para trocar com a Claudia: tv + anuncios + playlists do YouTube. Baixa de verdade (com ou sem servidor).
  function acaoTudo() {
    msg("Montando tv_tudo.json…");
    Promise.all([montar(), jget("dados/anuncios.json?v=" + Date.now()).catch(function () { return null; }), jget("dados/youtube.json?v=" + Date.now()).catch(function () { return null; })]).then(function (x) {
      var tv = x[0].out, anu = x[1], yt = x[2], g = null, l = null;
      try { g = JSON.parse(ls("BRUTE_MINHA_GRADE") || "null"); l = JSON.parse(ls("BRUTE_PLAYLISTS") || "null"); } catch (e) {}
      if (Array.isArray(g) && Array.isArray(l) && (g.length || l.length)) yt = { v: 1, atualizado: agoraISO(), playlists: l, itens: g };
      var out = { v: 1, tipo: "tv_tudo", atualizado: agoraISO(), tv: tv, anuncios: anu, youtube: yt };
      baixar("tv_tudo.json", JSON.stringify(out, null, 1));
      msg("Baixei tv_tudo.json: " + (tv.canais || []).length + " canais, " + (tv.postagens || []).length + " postagens, " + (Array.isArray(anu) ? anu.length : 0) + " anúncios, " + (yt && yt.itens ? yt.itens.length : 0) + " vídeos do YouTube. Mande para a Claudia.");
    }).catch(function () { msg("Não consegui montar o arquivo."); });
  }
  // Volta do tv_tudo.json: grava tv.json, anuncios.json e youtube.json de uma vez (e a grade do YouTube
  // no navegador). Recusa arquivo sem tv válido. CUIDADO: só o tv.json guarda versões antigas.
  function acaoTudoCarregar(d) {
    if (!API.ok) { msg("Para carregar é preciso o servidor ligado (INICIAR.bat)."); return; }
    var tv = d.tv; if (!tv || tv.v !== 1 || !((tv.canais || []).length || (tv.postagens || []).length)) { msg("tv_tudo.json sem tv válido: recusado."); return; }
    tv.atualizado = agoraISO();
    var passos = [salvar("tv.json", tv)];
    if (Array.isArray(d.anuncios) && d.anuncios.length) passos.push(salvar("anuncios.json", d.anuncios));
    var yt = d.youtube;
    if (yt && yt.v === 1 && ((yt.playlists || []).length || (yt.itens || []).length)) {
      passos.push(salvar("youtube.json", yt));
      lsSet("BRUTE_MINHA_GRADE", JSON.stringify(yt.itens || [])); lsSet("BRUTE_PLAYLISTS", JSON.stringify(yt.playlists || []));
    }
    Promise.all(passos).then(function (r) {
      var ruim = r.filter(function (j) { return !j.ok; });
      if (ruim.length) { msg("Parte NÃO carregou: " + ruim[0].erro); return; }
      limparDrafts(); msg("Carregado tudo (" + r.length + " arquivo" + (r.length > 1 ? "s" : "") + "). Versão #" + pad4(r[0].versao) + "."); setTimeout(function () { location.reload(); }, 900);
    });
  }
  // ↺ VERSÕES: lista as últimas versões do tv.json (o servidor guarda 5). restaurar(n) volta a uma delas
  // criando uma versão NOVA, então a atual nunca se perde.
  function acaoVersoes() {
    var box = $("#est-vers");
    if (box.style.display === "block") { box.style.display = "none"; return; }
    if (!API.ok) { msg("As versões ficam no servidor: ligue o INICIAR.bat."); return; }
    jget("/api/versoes").then(function (r) {
      var v = r.versoes || [];
      box.innerHTML = v.length ? v.map(function (x) { return "<div class='vr'><span>#" + pad4(x.n) + " · " + fmt(x.quando) + "</span><button data-n='" + x.n + "'>ABRIR</button></div>"; }).join("") : "Ainda não há versões.";
      box.style.display = "block";
      box.querySelectorAll("button").forEach(function (b) { b.onclick = function () { restaurar(+b.dataset.n); }; });
    });
  }
  function restaurar(n) {
    jget("/api/versao?n=" + n).then(function (d) {
      var resumo = (d.canais || []).length + " canais, " + (d.postagens || []).length + " postagens";
      if (!confirm("Voltar para a versão #" + pad4(n) + " (" + resumo + ")?\nEla vira uma versão NOVA; a atual continua guardada.")) return;
      d.atualizado = agoraISO();
      salvar("tv.json", d).then(function (j) { if (!j.ok) { msg("NÃO restaurou: " + j.erro); return; } limparDrafts(); msg("Restaurada como #" + pad4(j.versao)); setTimeout(function () { location.reload(); }, 900); });
    }).catch(function () { msg("Não consegui abrir essa versão."); });
  }
  // 📝 CENTRAL: abre a Central de Postagens numa janela por cima do admin. Antes, oferece salvar o que
  // você já mexeu; ao fechar, se algo foi salvo lá dentro, recarrega para o admin enxergar.
  function abrirCentral() {
    if (!API.ok) { msg("A Central dentro do admin precisa do servidor ligado (INICIAR.bat)."); return; }
    montar().then(function (r) {
      var dirty = stable(r.out) !== stable(r.antes);
      var go = function () { centralSalvou = false; $("#est-fr").src = "central.html?local=1&v=" + Date.now(); $("#est-ov").style.display = "flex"; $("#est-pn").style.display = "none"; };
      if (dirty && confirm("Você tem alterações do admin ainda não salvas. Salvar antes de abrir a Central?")) { acaoSalvar({ semReload: true }).then(go); } else go();
    });
  }
  function fecharCentral() {
    $("#est-ov").style.display = "none"; $("#est-fr").src = "about:blank";
    if (centralSalvou) { tvAtual().then(function (tv) { sincDrafts(tv); location.reload(); }); }
  }

  // ---- Montagem da tela ----
  // Cria o botão 📦 DADOS no canto, o painel com os botões e a janela da Central, e liga cada botão
  // à sua função. É chamada uma vez, depois que o servidor já respondeu (veja boot, no fim).
  function montarUI() {
    var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    var b = document.createElement("button"); b.id = "est-btn"; b.type = "button"; b.innerHTML = "📦 DADOS<i id='est-dot'>●</i>"; document.body.appendChild(b);
    var p = document.createElement("div"); p.id = "est-pn"; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", "Dados da estação");
    p.innerHTML = "<h3>ESTAÇÃO · DADOS <span style='color:#94a3b8'>(teste v2)</span></h3><div class='st' id='est-st'>verificando servidor…</div><div class='box' id='est-box'></div>" +
      "<div class='g'><button class='pri' id='est-save'>💾 SALVAR TUDO</button><label class='b'>📥 CARREGAR TUDO<input type='file' id='est-load' accept='.json' style='display:none'></label>" +
      "<button id='est-ver'>↺ VERSÕES</button><button id='est-cen'>📝 CENTRAL</button>" +
      "<button id='est-up'>⬆ SUBIR NO GITHUB</button><button id='est-tree'>📂 VER NO GITHUB</button>" +
      "<button id='est-site'>🌐 TV NO AR</button><button id='est-ok'>✔ JÁ SUBI</button><button class='pri' id='est-tudo' style='grid-column:1/3'>📦 ENVIAR P/ CLAUDIA (tv_tudo.json)</button></div><div class='box' id='est-vers' style='display:none'></div><div id='est-msg' role='status'></div>";
    document.body.appendChild(p);
    var ov = document.createElement("div"); ov.id = "est-ov"; ov.innerHTML = "<div class='bar'>📝 CENTRAL DE POSTAGENS · salva direto no tv.json<button type='button' id='est-x'>✕ FECHAR</button></div><iframe id='est-fr' title='Central de Postagens' src='about:blank'></iframe>"; document.body.appendChild(ov);
    b.onclick = function () { var o = p.style.display === "block"; p.style.display = o ? "none" : "block"; if (!o) status(); };
    $("#est-tudo").onclick = acaoTudo;
    $("#est-save").onclick = function () { msg("Salvando…"); acaoSalvar(); };
    $("#est-load").onchange = function (e) { if (e.target.files[0]) acaoCarregar(e.target.files[0]); e.target.value = ""; };
    $("#est-ver").onclick = acaoVersoes; $("#est-cen").onclick = abrirCentral; $("#est-x").onclick = fecharCentral;
    $("#est-up").onclick = function () { window.open(link("up"), "_blank", "noopener"); };
    $("#est-tree").onclick = function () { window.open(link("tree"), "_blank", "noopener"); };
    $("#est-site").onclick = function () { window.open(link("site"), "_blank", "noopener"); };
    $("#est-ok").onclick = function () { if (!API.ok) { msg("Precisa do servidor ligado."); return; } post("/api/publicado").then(function (j) { msg(j.ok ? "Marcado: tudo que estava em PARA_SUBIR/dados já está no GitHub." : "Falhou: " + j.erro); status(); }); };
    window.addEventListener("message", function (e) { if (e.origin === location.origin && e.data && e.data.type === "estacao:salvou") centralSalvou = true; });
    $("#est-dot").style.color = API.ok ? "#34d399" : "#f87171";
  }
  // ---- Atalho do anuncios.json ----
  // Quando o admin "baixa" o anuncios.json e o servidor está ligado, a Estação intercepta o clique e grava
  // direto em dados/ (por isso você não vê o arquivo em Downloads). Se der erro, deixa baixar normal.
  // anuncios.json baixado pelo admin vai direto para dados/ quando o servidor está ligado
  var clickOrig = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    var a = this;
    if (API.ok && !a._estacao && a.getAttribute("download") === "anuncios.json" && /^blob:/.test(a.href)) {
      fetch(a.href).then(function (r) { return r.text(); }).then(function (t) {
        var o; try { o = JSON.parse(t); } catch (e) { return clickOrig.call(a); }
        salvar("anuncios.json", o).then(function (j) { if (j.ok) { msg("anuncios.json salvo em dados/ ✔"); var pn = $("#est-pn"); if (pn) pn.style.display = "block"; status(); } else clickOrig.call(a); });
      });
      return;
    }
    return clickOrig.call(a);
  };
  // ---- Ponte para o cofre do YouTube (v3.16) ----
  // Deixa o admin (index.html) guardar e ler o youtube.json pelo servidor, sem precisar baixar e subir
  // arquivo à mão. Só existe no admin; o site público não tem acesso a isso.
  // v3.16: ponte para o cofre do YouTube (admin): guarda e le dados/youtube.json pelo servidor local
  window.__estacaoYt = { pronto: function () { return !!API.ok; }, salvar: function (o) { return salvar("youtube.json", o); }, ler: function () { return jget("dados/youtube.json?v=" + Date.now()); } };
  // ---- Partida ----
  // Ao abrir a página: 1) pergunta ao servidor se está ligado, 2) lê config.json (endereço do GitHub),
  // 3) só então desenha o painel. Sem servidor, tudo continua funcionando em modo "só baixar".
  function boot() {
    Promise.all([initApi(), jget("config.json").then(function (c) { Object.assign(CFG, c); }).catch(function () {})]).then(montarUI);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
