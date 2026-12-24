/* ============================================================================
   SINO DE NOTIFICAÇÕES DA FERRAMENTA DE CAMPO (v1.17.1)
   <script src="sino.js" defer></script> (ou ../sino.js nas subpastas). O sino
   se encaixa sozinho ao lado do botão de tema (.theme-btn).

   Os avisos são os mesmos do sino do Portal Administrativo (Notificacoes.gs).
   Aqui aparecem só os endereçados à matrícula do técnico: quem diz a matrícula
   é o servidor, pelo login (tokenCampo), nunca esta página.

   Conferência leve: ao abrir, ao voltar para a tela e a cada 5 minutos, e nunca
   duas vezes no mesmo minuto. A lista só é buscada quando o técnico toca no sino.
   ============================================================================ */
(function () {
  'use strict';
  var PORTAL = 'https://extremewind-ferramentas-de-campo.github.io/administrativo/';
  var PORTAL_API = 'https://script.google.com/macros/s/AKfycbyIT6qWi8CXQog8eQ6EHg65_CDVc1JPevbCGUj9wziNuhHDhyWXmOXvk-9shPrNwuxe/exec';
  var INTERVALO = 5 * 60000, MINIMO = 60000, ESPERA = 2000, GUARDADO = 'ew_sino';
  var MODULOS = { checklistEI: 'Checklist de equipamentos' };
  var el = null, itens = [], naoLidas = 0, aberto = false, timer = null;

  function sessao() {
    try {
      var s = JSON.parse(localStorage.getItem('ew_sessao') || 'null');
      return s && s.token && s.exp > Date.now() ? s : null;
    } catch (_) { return null; }
  }

  /* insistir: o técnico está esperando a resposta, então tenta mais uma vez se o
     Google falhar. A conferência automática não insiste, para não dobrar as consultas. */
  function chamar(acao, dados, insistir) {
    var s = sessao();
    if (!s) return Promise.resolve({ ok: false, motivo: 'SESSAO_CAMPO' });
    var corpo = JSON.stringify(Object.assign({ acao: acao, tokenCampo: s.token }, dados || {}));
    return enviar(corpo).then(function (r) {
      if (!insistir || r.motivo !== 'SEM_RESPOSTA') return r;
      return new Promise(function (ok) { setTimeout(ok, ESPERA); }).then(function () { return enviar(corpo); });
    });
  }

  /* REDE: o aparelho sabe que está sem internet. SEM_RESPOSTA: a consulta falhou ou
     o Google devolveu uma página de erro no lugar da resposta. */
  function enviar(corpo) {
    if (navigator.onLine === false) return Promise.resolve({ ok: false, motivo: 'REDE' });
    return fetch(PORTAL_API, {
      method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: corpo
    }).then(function (r) { return r.json(); })
      .catch(function () { return { ok: false, motivo: navigator.onLine === false ? 'REDE' : 'SEM_RESPOSTA' }; });
  }

  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function quando(iso) {
    var d = new Date(iso);
    if (!iso || isNaN(d)) return '';
    var min = Math.round((Date.now() - d.getTime()) / 60000);
    if (min < 1) return 'agora';
    if (min < 60) return 'há ' + min + ' min';
    if (min < 1440) return 'há ' + Math.round(min / 60) + ' h';
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  }

  /* Link relativo é tela do Portal; só abre endereço https. */
  function destino(link) {
    if (!link) return '';
    if (/^https:\/\//i.test(link)) return link;
    return /^[a-z][a-z0-9+.-]*:|^\/\//i.test(link) ? '' : PORTAL + link;
  }

  var CSS =
    '.sino{position:fixed;top:14px;right:64px;z-index:21}' +
    'body.deslogado .sino{display:none}' +
    '.sino-bt{position:relative;width:42px;height:42px;border-radius:50%;border:1px solid var(--panel-border);cursor:pointer;' +
      'background:var(--panel);color:var(--ink);font-size:1.05rem;box-shadow:var(--shadow);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}' +
    '.sino-n{position:absolute;top:-5px;right:-5px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:#b02a1e;color:#fff;' +
      'font:700 11px/20px system-ui,sans-serif;text-align:center}' +
    '.sino-painel{position:fixed;top:64px;right:14px;width:min(390px,calc(100vw - 28px));max-height:min(560px,75vh);display:flex;flex-direction:column;' +
      'background:var(--card);color:var(--ink);border:1px solid var(--card-line);border-radius:16px;box-shadow:0 18px 44px rgba(9,34,64,.3);overflow:hidden;text-align:left}' +
    '.sino [hidden]{display:none}' +
    '.sino-cab{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px 6px 16px;border-bottom:1px solid var(--card-line)}' +
    '.sino-lidas{border:0;background:none;color:#2b7fd0;font:700 .82rem inherit;font-family:inherit;cursor:pointer;min-height:44px;padding:0 8px}' +
    '.sino-lista{overflow-y:auto}' +
    '.sino-item{display:block;width:100%;text-align:left;border:0;border-bottom:1px solid var(--card-line);border-left:4px solid transparent;' +
      'background:none;color:inherit;font-family:inherit;padding:12px 14px;cursor:pointer}' +
    '.sino-item.nova{border-left-color:#2b7fd0;background:rgba(43,127,208,.10)}.sino-item.nova.alerta{border-left-color:#b02a1e}' +
    '.sino-item.res{opacity:.6}' +
    '.sino-item b{display:block;font-size:.92rem;line-height:1.3}' +
    '.sino-item span{display:block;font-size:.84rem;line-height:1.4;margin-top:3px;color:var(--muted);overflow-wrap:anywhere}' +
    '.sino-item small{display:block;font-size:.75rem;margin-top:5px;color:var(--muted)}' +
    '.sino-vazio{padding:26px 16px;text-align:center;color:var(--muted);font-size:.9rem}';

  function montar() {
    var st = document.createElement('style');
    st.textContent = CSS;
    document.head.appendChild(st);
    el = document.createElement('div');
    el.className = 'sino';
    el.hidden = true;
    el.innerHTML =
      '<button type="button" class="sino-bt" aria-expanded="false"><i class="fas fa-bell"></i><span class="sino-n" hidden></span></button>' +
      '<div class="sino-painel" role="dialog" aria-label="Notificações" hidden>' +
      '<div class="sino-cab"><b>Notificações</b><button type="button" class="sino-lidas" hidden>Marcar todas como lidas</button></div>' +
      '<div class="sino-lista"></div></div>';
    document.body.appendChild(el);
    el.addEventListener('click', function (e) {
      e.stopPropagation();
      var item = e.target.closest('.sino-item');
      if (e.target.closest('.sino-bt')) { if (aberto) fechar(); else abrir(); }
      else if (e.target.closest('.sino-lidas')) lerTodas();
      else if (item) tocar(itens[+item.getAttribute('data-i')]);
    });
    document.addEventListener('click', fechar);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fechar(); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) conferir(); });
    pintarNumero();
  }

  function pintarNumero() {
    var n = el.querySelector('.sino-n');
    n.hidden = !naoLidas;
    n.textContent = naoLidas > 99 ? '99+' : naoLidas;
    el.querySelector('.sino-bt').setAttribute('aria-label', 'Notificações' + (naoLidas ? ' (' + naoLidas + ' não lidas)' : ''));
    el.querySelector('.sino-lidas').hidden = !naoLidas;
  }

  /* O número fica guardado na sessão do navegador, por matrícula, para não
     consultar o servidor de novo a cada troca de tela. */
  function guardar() {
    var s = sessao();
    try { sessionStorage.setItem(GUARDADO, JSON.stringify({ mat: s && s.mat, n: naoLidas, t: Date.now() })); } catch (_) {}
  }
  function lerGuardado() {
    var s = sessao();
    try {
      var g = JSON.parse(sessionStorage.getItem(GUARDADO) || 'null');
      return g && s && g.mat === s.mat && Date.now() - g.t < MINIMO ? g : null;
    } catch (_) { return null; }
  }

  function definir(n) { naoLidas = n; pintarNumero(); guardar(); }

  function conferir() {
    if (document.hidden || aberto || !sessao()) return;
    var g = lerGuardado();
    if (g) { el.hidden = false; naoLidas = g.n; pintarNumero(); return; }
    chamar('notifResumo').then(function (r) {
      if (r.ok) { el.hidden = false; definir(r.naoLidas || 0); }
      else if (r.motivo === 'SESSAO') el.hidden = true;   // Portal ainda sem o sino do campo
      else el.hidden = false;                             // sem internet: mantém o último número
    });
  }

  function recado(t) { el.querySelector('.sino-lista').innerHTML = '<p class="sino-vazio">' + t + '</p>'; }

  function abrir() {
    aberto = true;
    el.querySelector('.sino-painel').hidden = false;
    el.querySelector('.sino-bt').setAttribute('aria-expanded', 'true');
    recado('Carregando…');
    chamar('notifListar', null, true).then(function (r) {
      if (!r.ok) {
        recado(r.motivo === 'SESSAO_CAMPO' ? 'Seu login expirou. Saia e entre de novo.'
          : r.motivo === 'REDE' ? 'Sem conexão. Tente de novo quando tiver sinal.'
          : r.motivo === 'SEM_RESPOSTA' ? 'O servidor não respondeu. Confira a internet, feche o sino e abra de novo.'
          : 'Não consegui carregar agora. Tente de novo em alguns minutos.');
        return;
      }
      itens = r.itens || [];
      definir(itens.filter(nova).length);
      desenhar();
    });
  }

  function fechar() {
    if (!aberto) return;
    aberto = false;
    el.querySelector('.sino-painel').hidden = true;
    el.querySelector('.sino-bt').setAttribute('aria-expanded', 'false');
  }

  function nova(i) { return !i.lida && !i.resolvida; }

  function desenhar() {
    if (!itens.length) { recado('Nenhuma notificação para você.'); return; }
    el.querySelector('.sino-lista').innerHTML = itens.map(function (i, n) {
      return '<button type="button" class="sino-item' + (nova(i) ? ' nova' : '') + (i.resolvida ? ' res' : '') +
        (i.nivel === 'alerta' ? ' alerta' : '') + '" data-i="' + n + '"><b>' + esc(i.titulo) + '</b>' +
        (i.texto ? '<span>' + esc(i.texto) + '</span>' : '') +
        '<small>' + esc(MODULOS[i.modulo] || i.modulo) + ' · ' + esc(quando(i.quando)) + (i.resolvida ? ' · resolvido' : '') + '</small></button>';
    }).join('');
  }

  function tocar(i) {
    if (!i) return;
    var url = destino(i.link);
    var ir = function () { if (url) location.href = url; };
    if (i.lida) { ir(); return; }
    var contava = nova(i);
    i.lida = true;
    if (contava) definir(Math.max(0, naoLidas - 1));
    desenhar();
    chamar('notifMarcarLidas', { ids: [i.id] }, true).then(ir);
  }

  function lerTodas() {
    chamar('notifMarcarLidas', { todas: true }, true).then(function (r) {
      if (!r.ok) return;
      itens.forEach(function (i) { i.lida = true; });
      definir(0);
      desenhar();
    });
  }

  function iniciar() {
    if (!sessao()) return;
    if (!el) montar();
    conferir();
    clearInterval(timer);
    timer = setInterval(conferir, INTERVALO);
  }

  window.SinoCampo = { iniciar: iniciar };   // o menu chama logo depois do login
  iniciar();
})();
