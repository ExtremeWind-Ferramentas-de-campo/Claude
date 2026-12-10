/**
 * REPAROS EM ABERTO — lembrete do progresso de um reparo (10/12/2026)
 *
 * Problema: o técnico começa um reparo numa blade, para no meio para atender
 * outro mais urgente e, quando volta, não lembra como estava.
 *
 * Solução, SEM gravar nada novo: o histórico já está nos RDOs (aba Relatorios
 * + Atividades da planilha do RDO). Esta ação monta, por TURBINA + BLADE, o
 * último estado de cada reparo do projeto nos últimos RA_DIAS dias.
 *
 * Ação 'reparosAbertos' — entrada { token, parque }  (só leitura)
 * Saída: { ok, grupo, itens: [{
 *   turbina, blade, dano, tipo, avanco, finalizado, proxima, data, parque,
 *   quem, dias, historico:[{data, avanco, tipo}], atividades:[{tipo, obs, ini, fim}]
 * }] }   — abertos primeiro (mais recentes antes), depois os finalizados.
 *
 * Regras:
 *   - projeto = nome do parque sem o número da equipe ("TUCANO 1" e
 *     "TUCANO 2" são o mesmo projeto; igual ao grupoDoParque do RDO);
 *   - turbina e blade comparadas sem espaço/traço/caixa e sem o "T" da frente
 *     ("T130" = "130"); RDO com várias turbinas/blades conta para cada par;
 *   - RDO de Stand by / Feriado não conta como progresso do reparo;
 *   - aberto = o RDO mais recente daquele par NÃO está como finalizado.
 *
 * Instalação: colar este arquivo + 2 linhas no Code.gs (doPost e doGet).
 */

var RA_DIAS = 60;
var RA_CACHE_SEG = 120;

function grupoParqueRa(nome) {
  var s = String(nome || '').trim().toUpperCase().replace(/\s+/g, ' ');
  var orig = s, ant;
  do {
    ant = s;
    s = s.replace(/\s*\d+$/, '').replace(/[\s&,\/\-.]+$/, '').replace(/(^|\s)(EQ|EQUIPE)$/, '');
  } while (s !== ant);
  s = s || orig;
  try { s = s.normalize('NFD').replace(/[̀-ͯ]/g, ''); } catch (e) {}
  return s;
}

function chaveMaquinaRa(v) {
  var s = String(v == null ? '' : v).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (/^T\d+$/.test(s)) s = s.slice(1);
  return s.replace(/^0+(?=\d)/, '');
}

function listaMultiRa(v) {
  return String(v == null ? '' : v).split(/\s*\/\s*/).map(function (x) { return x.trim(); })
    .filter(function (x) { return x && x.toUpperCase() !== 'N/A'; });
}

function reparosAbertos(dados) {
  var sess = validarToken(dados && dados.token);
  if (!sess.ok) return { ok: false, sessao: false, erro: 'Sessão inválida. Faça login novamente.' };
  var grupo = grupoParqueRa(dados.parque);
  if (!grupo) return { ok: true, grupo: '', itens: [] };

  var cache = null, ck = 'RA_' + Utilities.base64EncodeWebSafe(grupo).slice(0, 200);
  try { cache = CacheService.getScriptCache(); } catch (e) {}
  if (cache) { var hit = cache.get(ck); if (hit) { try { return JSON.parse(hit); } catch (e2) {} } }

  var ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
  var rel = acharAbaFlex(ss, 'Relatorios');
  if (!rel || rel.getLastRow() < 2) return { ok: true, grupo: grupo, itens: [] };
  var c = {};
  ['Data_exp', 'Parque', 'Turbina', 'Blade', 'Dano', 'Tipo_reparo', 'Avanco_reparo',
   'Reparo_finalizado', 'Proxima_atividade', 'Matricula_login', 'Registrado_em'].forEach(function (n) { c[n] = idxCabFlex(rel, n); });
  if (c.Data_exp < 0 || c.Parque < 0 || c.Turbina < 0) return { ok: true, grupo: grupo, itens: [] };

  var tz = Session.getScriptTimeZone();
  var limite = Utilities.formatDate(new Date(Date.now() - RA_DIAS * 86400000), tz, 'yyyy-MM-dd');
  var hoje = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  function cel(row, n) { return c[n] >= 0 ? row[c[n]] : ''; }

  var v = rel.getDataRange().getValues();
  var porChave = {};
  for (var r = 1; r < v.length; r++) {
    var row = v[r], id = String(row[0]).trim();
    if (!id) continue;
    var data = normData(cel(row, 'Data_exp'));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || data < limite) continue;
    if (grupoParqueRa(cel(row, 'Parque')) !== grupo) continue;
    var tipo = limpar(cel(row, 'Tipo_reparo'));
    if (/stand\s*-?\s*by|feriado|folga/i.test(tipo)) continue;
    var turbs = listaMultiRa(cel(row, 'Turbina')).filter(function (t) {
      var k = chaveMaquinaRa(t);
      return k && k !== '0' && !/^(NA|NAO|ND|SN|NENHUMA)$/.test(k);   /* "NA" = não se aplica */
    });
    if (!turbs.length) continue;
    var blades = listaMultiRa(cel(row, 'Blade'));
    if (!blades.length) blades = ['0'];
    var reg = cel(row, 'Registrado_em');
    reg = (reg instanceof Date) ? reg.getTime() : 0;
    var ev = {
      id: id, data: data, reg: reg, parque: limpar(cel(row, 'Parque')), dano: limpar(cel(row, 'Dano')),
      tipo: tipo, avanco: limpar(cel(row, 'Avanco_reparo')),
      finalizado: /^s/i.test(limpar(cel(row, 'Reparo_finalizado'))),
      proxima: limpar(cel(row, 'Proxima_atividade')), mat: normMat(cel(row, 'Matricula_login'))
    };
    turbs.forEach(function (t) {
      blades.forEach(function (b) {
        var k = chaveMaquinaRa(t) + '|' + (chaveMaquinaRa(b) || '0');
        (porChave[k] = porChave[k] || { turbina: t, blade: b, evs: [] }).evs.push(ev);
      });
    });
  }

  var nomes = {};
  try { lerMiniMasterCompleto().forEach(function (t) { var m = normMat(t.mat); if (m && !nomes[m]) nomes[m] = t.nome; }); } catch (e3) {}

  var itens = [], idsAbertos = {};
  Object.keys(porChave).forEach(function (k) {
    var g = porChave[k];
    g.evs.sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : (a.reg - b.reg); });
    var u = g.evs[g.evs.length - 1];
    var hist = [], vistoDia = {};
    g.evs.forEach(function (e) { vistoDia[e.data] = { data: e.data, avanco: e.avanco, tipo: e.tipo }; });
    Object.keys(vistoDia).sort().forEach(function (d) { hist.push(vistoDia[d]); });
    var dias = Math.round((new Date(hoje + 'T12:00:00') - new Date(u.data + 'T12:00:00')) / 86400000);
    /* 100% sem "finalizado" marcado: conta como terminado (não polui a lista),
       mas o lembrete avisa que faltou marcar */
    var cem = !u.finalizado && Number(String(u.avanco).replace(',', '.')) >= 100;
    var it = {
      chave: k, turbina: g.turbina, blade: g.blade, dano: u.dano, tipo: u.tipo, avanco: u.avanco,
      finalizado: u.finalizado || cem, semMarcar: cem, proxima: u.proxima, data: u.data, parque: u.parque,
      quem: nomes[u.mat] || (u.mat ? 'matrícula ' + u.mat : ''), dias: dias,
      historico: hist.slice(-8), atividades: [], _id: u.id
    };
    if (!it.finalizado) idsAbertos[u.id] = true;
    itens.push(it);
  });

  /* últimas atividades (com observação) do RDO mais recente de cada reparo aberto */
  var atv = acharAbaFlex(ss, 'Atividades');
  if (atv && atv.getLastRow() >= 2 && Object.keys(idsAbertos).length) {
    var iT = idxCabFlex(atv, 'Atividade'), iO = idxCabFlex(atv, 'Observacao'),
        iI = idxCabFlex(atv, 'Hora_ini'), iF = idxCabFlex(atv, 'Hora_fim');
    var porId = {};
    atv.getDataRange().getValues().forEach(function (a, n) {
      if (!n) return;
      var id = String(a[0]).trim();
      if (!idsAbertos[id]) return;
      var tipo = iT >= 0 ? limpar(a[iT]) : '';
      /* rotina do dia não ajuda a lembrar o reparo */
      if (!tipo || /almo[cç]o|janta|^dds|mob\w*za[cç][aã]o|deslocamento|liberado|^5s|organiza[cç][aã]o|integra[cç][aã]o/i.test(tipo)) return;
      (porId[id] = porId[id] || []).push({
        tipo: tipo, obs: iO >= 0 ? limpar(a[iO]).replace(/^N\/A$/i, '') : '',
        ini: iI >= 0 ? horaRa(a[iI]) : '', fim: iF >= 0 ? horaRa(a[iF]) : ''
      });
    });
    itens.forEach(function (it) { if (!it.finalizado) it.atividades = (porId[it._id] || []).slice(-6); });
  }
  itens.forEach(function (it) { delete it._id; });
  itens.sort(function (a, b) {
    if (a.finalizado !== b.finalizado) return a.finalizado ? 1 : -1;
    return a.data < b.data ? 1 : a.data > b.data ? -1 : 0;
  });

  var out = { ok: true, grupo: grupo, itens: itens };
  if (cache) { try { cache.put(ck, JSON.stringify(out), RA_CACHE_SEG); } catch (e4) {} }
  return out;
}

function horaRa(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'HH:mm');
  return limpar(v);
}

/** Diagnóstico no editor: reparos do projeto (troque o nome). */
function testarReparosAbertos() {
  var parque = 'TUCANO 1';
  var tk = gerarToken('0');
  var r = reparosAbertos({ token: tk, parque: parque });
  Logger.log('Projeto ' + r.grupo + ': ' + r.itens.length + ' turbina/blade nos últimos ' + RA_DIAS + ' dias');
  r.itens.forEach(function (it) {
    Logger.log((it.finalizado ? 'finalizado' : 'ABERTO    ') + ' | WTG ' + it.turbina + ' blade ' + it.blade
      + ' | ' + it.tipo + ' | ' + it.avanco + '% | último ' + it.data + ' (' + it.quem + ') | próx.: ' + it.proxima
      + ' | ' + it.atividades.length + ' atividades');
  });
}
