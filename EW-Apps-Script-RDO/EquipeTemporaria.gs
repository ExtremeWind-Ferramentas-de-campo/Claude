/**
 * EQUIPE TEMPORÁRIA — inclusão de técnico que se desfaz sozinha (10/12/2026)
 *
 * Para quê: um técnico que já mudou de equipe precisa aparecer de novo na
 * equipe antiga por algumas horas (ex.: lançar um RDO atrasado em que ele
 * trabalhou). Sem mexer na Reunião Diária, no Portal nem no histórico.
 *
 * Como usar: na planilha "Banco de inputs", aba EQUIPE_TEMPORARIA, uma linha
 * por inclusão:
 *   MATRICULA  matrícula do técnico (pode ter mais de uma: "394, 29")
 *   PARQUE     o parque/equipe como aparece na aba SUPERVISORES
 *              (maiúsculas e acentos não importam)
 *   CLIENTE    opcional; só precisa se o mesmo parque existir em dois clientes
 *   ATE        até quando vale. Só data (10/12/2026) = até 23:59 desse dia.
 *              Data e hora (10/12/2026 18:00) = até esse horário.
 *              Vazio = a linha NÃO vale (para não ficar esquecida para sempre).
 *   MOTIVO     livre, só para registro
 *
 * Passou do ATE, a linha deixa de valer sozinha (em até 1 minuto, por causa
 * do cache). Não precisa apagar: a linha fica como registro.
 *
 * O que muda enquanto vale:
 *   - o técnico aparece na equipe daquele projeto para os OUTROS técnicos
 *     (RDO e Report EHS: equipe preenchida e lista de técnicos da Dolores);
 *   - o projeto do PRÓPRIO técnico incluído NÃO muda: ele continua sendo
 *     da equipe nova dele.
 * O que NÃO muda: Reunião Diária, Portal, aba SUPERVISORES, checklists,
 * acesso ao abastecimento.
 *
 * Instalação: colar este arquivo e trocar 2 linhas no Code.gs (ver
 * INSTALAR.md). Depois rodar configurarEquipeTemporaria() uma vez.
 */

var ETMP_ABA = 'EQUIPE_TEMPORARIA';
var ETMP_CACHE_KEY = 'ETMP_V1';
var ETMP_CACHE_SEG = 60;

/** Linhas da aba (sem filtrar validade). Cache de 1 min. Erro = lista vazia. */
function lerEquipeTemporaria() {
  var cache = null;
  try { cache = CacheService.getScriptCache(); } catch (e) {}
  if (cache) {
    var hit = cache.get(ETMP_CACHE_KEY);
    if (hit) { try { return JSON.parse(hit); } catch (e2) {} }
  }
  var out = [];
  try {
    var id = PropertiesService.getScriptProperties().getProperty('INPUTS_SHEET_ID');
    var ss = SpreadsheetApp.openById(id);
    var sh = acharAbaFlex(ss, ETMP_ABA);
    if (sh && sh.getLastRow() >= 2) {
      var tz = ss.getSpreadsheetTimeZone() || Session.getScriptTimeZone();
      var v = sh.getDataRange().getValues();
      var cab = v[0].map(function (x) { return chaveNome(x); });
      var col = function (t) { for (var c = 0; c < cab.length; c++) if (cab[c].indexOf(t) === 0) return c; return -1; };
      var iMat = col('matricula'), iPq = col('parque'), iCli = col('cliente'),
          iAte = col('ate'), iMot = col('motivo');
      if (iMat >= 0 && iPq >= 0 && iAte >= 0) {
        for (var r = 1; r < v.length; r++) {
          var mats = String(v[r][iMat]).split(/[^0-9]+/)
            .map(function (s) { return normMat(s); }).filter(function (s) { return !!s; });
          var parque = limpar(v[r][iPq]);
          if (!mats.length || !parque) continue;
          out.push({
            linha: r + 1, mats: mats, parque: parque,
            cliente: iCli >= 0 ? limpar(v[r][iCli]) : '',
            ate: etmpAteMs(v[r][iAte], tz),
            motivo: iMot >= 0 ? limpar(v[r][iMot]) : ''
          });
        }
      }
    }
  } catch (e) {
    Logger.log('EQUIPE_TEMPORARIA ignorada: ' + e.message);
    return [];
  }
  if (cache) { try { cache.put(ETMP_CACHE_KEY, JSON.stringify(out), ETMP_CACHE_SEG); } catch (e3) {} }
  return out;
}

/** Coluna ATE -> milissegundos (fim da validade). 0 = ilegível/vazio (não vale). */
function etmpAteMs(v, tz) {
  var d = null, soData = false;
  if (v instanceof Date && !isNaN(v.getTime())) {
    d = v;
    soData = Utilities.formatDate(v, tz, 'HH:mm:ss') === '00:00:00';
  } else {
    var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})(?:\s+(\d{1,2})[:h](\d{2}))?/.exec(String(v == null ? '' : v).trim());
    if (!m) return 0;
    var ano = +m[3]; if (ano < 100) ano += 2000;
    var txt = ano + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) + ' '
      + (m[4] ? ('0' + m[4]).slice(-2) + ':' + m[5] : '00:00') + ':00';
    d = Utilities.parseDate(txt, tz, 'yyyy-MM-dd HH:mm:ss');
    soData = !m[4];
  }
  if (!d) return 0;
  var ms = d.getTime();
  if (soData) ms += 24 * 3600 * 1000 - 1000;   /* só data = até 23:59:59 do dia */
  return ms;
}

/** Inclusões valendo agora para o projeto p (matrículas). */
function etmpMatsDoProjeto(p, lista) {
  var agora = Date.now(), pq = chaveNome(p.parque), cli = chaveNome(p.cliente), mats = [];
  (lista || []).forEach(function (t) {
    if (!t.ate || t.ate < agora) return;
    if (chaveNome(t.parque) !== pq) return;
    if (t.cliente && chaveNome(t.cliente) !== cli) return;
    t.mats.forEach(function (m) { if (mats.indexOf(m) < 0) mats.push(m); });
  });
  return mats;
}

/** Cópia do projeto com os temporários somados à equipe (mats). */
function comEquipeTemporaria(p, lista) {
  if (!p) return p;
  lista = lista || lerEquipeTemporaria();
  var extra = etmpMatsDoProjeto(p, lista).filter(function (m) { return (p.mats || []).indexOf(m) < 0; });
  if (!extra.length) return p;
  var c = {};
  Object.keys(p).forEach(function (k) { c[k] = p[k]; });
  c.mats = (p.mats || []).concat(extra);
  c.temporarios = extra;
  return c;
}

/** Lista inteira de projetos com os temporários (para resumoProjetos). */
function projetosComTemporarios(projetos) {
  var lista = lerEquipeTemporaria();
  if (!lista.length) return projetos;
  return (projetos || []).map(function (p) { return comEquipeTemporaria(p, lista); });
}

/** Rodar UMA vez: cria a aba com o cabeçalho e um exemplo de formato. */
function configurarEquipeTemporaria() {
  var ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('INPUTS_SHEET_ID'));
  var sh = acharAbaFlex(ss, ETMP_ABA);
  if (!sh) sh = ss.insertSheet(ETMP_ABA);
  if (sh.getLastRow() < 1) {
    sh.getRange(1, 1, 1, 5).setValues([['MATRICULA', 'PARQUE', 'CLIENTE', 'ATE', 'MOTIVO']])
      .setFontWeight('bold').setBackground('#1F4E79').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
    sh.getRange('A2:A').setNumberFormat('@');
    sh.getRange('D2:D').setNumberFormat('dd/MM/yyyy HH:mm');
    sh.getRange('A1').setNote('Matrícula do técnico. Mais de uma: separe por vírgula.');
    sh.getRange('B1').setNote('Parque/equipe exatamente como na aba SUPERVISORES (maiúsculas e acentos não importam).');
    sh.getRange('C1').setNote('Opcional. Só se o mesmo parque existir em dois clientes.');
    sh.getRange('D1').setNote('Até quando vale. Só a data = até 23:59 do dia. Vazio = não vale.');
    sh.setColumnWidths(1, 5, 170);
  }
  Logger.log('Aba ' + sh.getName() + ' pronta.');
  return testarEquipeTemporaria();
}

/** Diagnóstico: o que está valendo agora e linhas com problema. */
function testarEquipeTemporaria() {
  try { CacheService.getScriptCache().remove(ETMP_CACHE_KEY); } catch (e) {}
  var lista = lerEquipeTemporaria(), agora = Date.now();
  var projetos = lerProjetos(), hoje = hojeIso();
  var nomes = {};
  try { lerMiniMasterCompleto().forEach(function (t) { nomes[normMat(t.mat)] = t.nome; }); } catch (e2) {}
  Logger.log('Linhas na aba: ' + lista.length);
  lista.forEach(function (t) {
    var alvo = projetos.filter(function (p) {
      return chaveNome(p.parque) === chaveNome(t.parque)
        && (!t.cliente || chaveNome(t.cliente) === chaveNome(p.cliente));
    });
    var ativo = alvo.filter(function (p) { return projetoAtivo(p, hoje); });
    var st = !t.ate ? 'ATE vazio/ilegível: NÃO VALE'
      : (t.ate < agora ? 'vencida' : 'VALENDO até ' + Utilities.formatDate(new Date(t.ate), Session.getScriptTimeZone(), 'dd/MM HH:mm'));
    var prob = !alvo.length ? ' | ATENÇÃO: parque não existe na aba SUPERVISORES'
      : (!ativo.length ? ' | ATENÇÃO: projeto fora de andamento' : '');
    Logger.log('linha ' + t.linha + ' | ' + t.mats.map(function (m) { return m + ' ' + (nomes[m] || '(fora da mini master)'); }).join(', ')
      + ' -> ' + t.parque + (t.cliente ? ' / ' + t.cliente : '') + ' | ' + st + prob);
  });
  return lista.length;
}
