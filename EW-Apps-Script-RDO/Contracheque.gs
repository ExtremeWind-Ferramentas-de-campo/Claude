/**
 * CONTRACHEQUE - OPERACIONAL — arquivo separado do MESMO projeto do Apps Script
 * do RDO (usa getDropboxToken, cpTecnicoDaSessao, eqDbxCall, eqNorm, normMat,
 * chaveNome, lerMiniMasterCompleto, que moram no Code.gs). As rotas ficam no
 * doPost/doGet do Code.gs.
 *
 * Pasta raiz no Dropbox (o app só LÊ daqui, quem posta é o DP):
 *   /02 - EXTREME WIND/2 - RH & DP/14 - DP/CONTRACHEQUE - OPERACIONAL
 *     CONTRACHEQUE NOV2026/
 *       JONATO DIAS FEITOZA - 29.pdf
 *     FOLHA DE PONTO - NOV2026/
 *       FOLHA DE PONTO - NOVEMBRO 2026 - ANTONIO ERIVAGUINO ALVES MOTA.pdf
 *     RELATORIO BANCO DE HORAS - HORAS EXTRAS/
 *       (subpastas por mês, ou os PDFs direto)
 *
 * Três tipos de documento (07/12/2026), todos lidos de UMA listagem da raiz:
 *   - contracheque: pasta do MÊS/ANO MAIS RECENTE (pelo NOME: "out 2026",
 *     "outubro 2026", "10-2026", "NOV2026", "2026-10"...) que NÃO tenha
 *     "PONTO", "BANCO" nem "HORAS" no nome. Mesmo mês em duas pastas: vale a
 *     que tem "CONTRACHEQUE" no nome.
 *   - ponto: pasta do mês/ano mais recente com "PONTO" no nome.
 *   - bancohoras: pasta com "BANCO DE HORAS" no nome (sem exigir mês). Se ela
 *     tiver subpastas com mês/ano, vale a mais recente; senão, os PDFs direto
 *     nela (o mês exibido sai do nome do arquivo, se houver).
 *   Pasta sem mês e ano reconhecíveis é ignorada (menos a do banco de horas).
 *
 * De quem é cada PDF:
 *   - COM matrícula: 1º número do nome que não seja ano (20xx) nem parte de
 *     data ("11-2026", "01/11/2026"): "ELIELSON SANTOS DA SILVA - 308",
 *     "29 - JONATO DIAS FEITOZA", "Recibo mensal 318  ANTONIO ...". Aparece só
 *     para quem está logado com essa matrícula E se o nome no arquivo bater
 *     com o cadastro (mini master): o 1º nome e pelo menos mais uma palavra.
 *     A tolerância é para erro de digitação do DP ("ERIVAGUINOALVES"); a
 *     exigência protege de matrícula digitada errada.
 *   - SEM matrícula ("FOLHA DE PONTO - NOVEMBRO 2026 - NOME COMPLETO"): o nome
 *     é o último trecho separado por " - " sem dígitos, e só vale se o conjunto
 *     de palavras for IGUAL ao do cadastro (ignorando DE/DA/DO/DAS/DOS/E e
 *     acentos). Regra estrita de propósito: sem matrícula, não pode aparecer
 *     documento de outra pessoa.
 *   - Dois PDFs da mesma pessoa no mesmo tipo: vale o mais recente.
 *   - O app nunca recebe o caminho nem o id do arquivo: o link (temporário,
 *     4 h, do próprio Dropbox) é gerado na hora, a partir da sessão.
 *   - "Postado dia" = data em que o arquivo chegou no Dropbox.
 *
 * Propriedade do Script (opcional):
 *   CONTRACHEQUE_PASTA   caminho ou id da pasta raiz (padrão: o id abaixo)
 *
 * Rodar à mão no editor:
 *   testarContracheque()   mostra, por tipo, a pasta escolhida e quem não aparece
 */

var CC_PASTA_PADRAO = 'id:zJii0PvESPAAAAAAAAqUvA';   /* CONTRACHEQUE - OPERACIONAL */
var CC_CACHE_SEG = 300;                               /* 5 min: PDF novo aparece rápido */
var CC_CACHE_MAX = 90000;                             /* limite do CacheService é 100 KB */
var CC_PFX = 'CC3_';

var CC_TIPOS = [
  { tipo: 'contracheque', titulo: 'Contracheque' },
  { tipo: 'ponto', titulo: 'Folha de ponto' },
  { tipo: 'bancohoras', titulo: 'Banco de horas e horas extras' }
];
var CC_SEM_PESO = ['DE', 'DA', 'DO', 'DAS', 'DOS', 'E'];

var CC_MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
var CC_MESES_EXT = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho',
                    'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
var CC_MESES_NOME = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho',
                     'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

/* ---------- entrada: tela meus-dados/contracheque.html ---------- */

/** Ação 'contracheque': diz, por tipo, se tem PDF vigente para quem está logado. */
function contracheque(dados) {
  var s = cpTecnicoDaSessao(dados);
  if (s.erro) return s.erro;
  var ind;
  try { ind = ccIndice(false); }
  catch (e) { Logger.log('contracheque: ' + e); return { ok: false, erro: 'Não foi possível consultar a pasta de contracheques agora. Tente de novo em instantes.' }; }

  var base = { ok: true, nome: s.tecnico.nome, mat: String(s.tecnico.mat) };
  var cc = ind.tipos.contracheque;
  if (!cc.pasta) { base.encontrado = false; base.semPasta = true; }
  else {
    base.mes = cc.mesTxt;
    var f = ccDoTecnico(cc, s);
    base.encontrado = !!f;
    if (f) base.postadoEm = f.postado;
  }
  base.docs = CC_TIPOS.map(function (t) {
    var g = ind.tipos[t.tipo];
    var a = (g && g.pasta) ? ccDoTecnico(g, s) : null;
    return {
      tipo: t.tipo, titulo: t.titulo, encontrado: !!a,
      mes: a ? (a.mes || '') : ((g && g.mesTxt) || ''),
      postadoEm: a ? (a.postado || '') : ''
    };
  });
  return base;
}

/** Ação 'contrachequeLink' ({token, tipo}): link temporário do PDF de quem está logado. */
function contrachequeLink(dados) {
  var s = cpTecnicoDaSessao(dados);
  if (s.erro) return s.erro;
  var tipo = String((dados && dados.tipo) || 'contracheque');
  var info = ccTipoInfo(tipo);
  if (!info) return { ok: false, erro: 'Tipo de documento inválido.' };
  var ehCc = tipo === 'contracheque';
  try {
    var ind = ccIndice(false);
    var g = ind.tipos[tipo];
    var f = (g && g.pasta) ? ccDoTecnico(g, s) : null;
    if (!f) return { ok: false, erro: ehCc ? 'Seu contracheque não está na pasta do mês vigente.'
                                          : 'Seu documento não está na pasta do mês vigente.' };
    var props = PropertiesService.getScriptProperties();
    var r = eqDbxCall('https://api.dropboxapi.com/2/files/get_temporary_link', getDropboxToken(props), props, { path: f.id });
    var j = JSON.parse(r.getContentText());
    var mes = f.mes || '';
    return { ok: true, url: j.link, nome: info.titulo + (mes ? ' ' + mes : '') + ' - ' + s.tecnico.mat + '.pdf' };
  } catch (e) {
    Logger.log('contrachequeLink(' + tipo + '): ' + e);
    return { ok: false, erro: ehCc ? 'Não foi possível abrir o contracheque agora. Tente de novo em instantes.'
                                   : 'Não foi possível abrir o documento agora. Tente de novo em instantes.' };
  }
}

function ccTipoInfo(tipo) {
  for (var i = 0; i < CC_TIPOS.length; i++) if (CC_TIPOS[i].tipo === tipo) return CC_TIPOS[i];
  return null;
}

/* PDF da sessão num tipo: por matrícula (+ conferência de nome) ou por nome exato */
function ccDoTecnico(g, s) {
  var lista = ((g.porMat || {})[normMat(s.tecnico.mat)] || []).filter(function (f) {
    return ccNomeBate(f.nome, s.tecnico.nome);
  });
  var ch = ccChaveNome(s.tecnico.nome);
  if (ch && g.porNome && g.porNome[ch]) lista = lista.concat(g.porNome[ch]);
  if (!lista.length) return null;
  lista.sort(function (a, b) { return String(b.postadoIso).localeCompare(String(a.postadoIso)); });
  return lista[0];   /* dois PDFs da mesma pessoa: vale o mais recente */
}

/* 1º nome + pelo menos mais uma palavra do arquivo existem no cadastro
   (nome de uma palavra só: basta ela) */
function ccNomeBate(nomeArquivo, nomeCadastro) {
  var a = eqNorm(nomeArquivo).split(/[^A-Z]+/).filter(function (p) { return p.length > 1; });
  if (!a.length) return false;
  var b = {};
  eqNorm(nomeCadastro).split(/[^A-Z]+/).forEach(function (p) { if (p) b[p] = 1; });
  if (!b[a[0]]) return false;
  if (a.length === 1) return true;
  for (var i = 1; i < a.length; i++) if (b[a[i]] && CC_SEM_PESO.indexOf(a[i]) < 0) return true;
  return false;
}

/* chave de nome para arquivo SEM matrícula: palavras sem acento, sem DE/DA/DO/DAS/DOS/E,
   sem repetição, em ordem alfabética ("JOSÉ DA SILVA" -> "JOSE SILVA") */
function ccChaveNome(nome) {
  var vistos = {};
  eqNorm(nome).split(/[^A-Z]+/).forEach(function (p) {
    if (p && CC_SEM_PESO.indexOf(p) < 0) vistos[p] = 1;
  });
  return Object.keys(vistos).sort().join(' ');
}

/* "ELIELSON SANTOS DA SILVA - 308" -> {mat:'308', quem:'ELIELSON SANTOS DA SILVA'}
   "FOLHA DE PONTO - NOVEMBRO 2026 - FULANO" -> {mat:'', quem:'FULANO', chave:'FULANO'} */
function ccLerNomeArquivo(nome) {
  /* datas não são matrícula: "01/11/2026", "11-2026", "2026-11" */
  var t = String(nome || '')
    .replace(/(^|\D)\d{1,2}[\/.\-]\d{1,2}[\/.\-]20\d{2}(?!\d)/g, '$1 ')
    .replace(/(^|\D)\d{1,2}[\/.\-]20\d{2}(?!\d)/g, '$1 ')
    .replace(/(^|\D)20\d{2}[\/.\-]\d{1,2}(?!\d)/g, '$1 ');
  /* matrícula = 1º número que não seja um ano 20xx */
  var re = /\d+/g, m, mat = '', ini = -1;
  while ((m = re.exec(t)) !== null) {
    if (!/^20\d{2}$/.test(m[0])) { mat = m[0]; ini = m.index; break; }
  }
  var resto = mat ? t.slice(0, ini) + ' | ' + t.slice(ini + mat.length) : t;
  /* nome = último trecho (separado por " - " ou pela matrícula) com letras e sem dígitos */
  var quem = '';
  resto.split(/\s+[-–]\s+|\|/).forEach(function (seg) {
    seg = seg.replace(/^[\s\-–_.]+|[\s\-–_.]+$/g, '');
    if (seg && /[A-Za-zÀ-ÿ]/.test(seg) && !/\d/.test(seg)) quem = seg;
  });
  return { mat: mat, quem: quem, chave: (!mat && quem) ? ccChaveNome(quem) : '' };
}

/* ---------- índice dos 3 tipos (cache de 5 min) ---------- */

function ccIndice(forcar) {
  var cache = CacheService.getScriptCache();
  if (!forcar) {
    var hit = cache.get(CC_PFX + 'IND');
    if (hit) { try { var j = JSON.parse(hit); if (j && j.tipos) return j; } catch (e0) {} }
  }
  var props = PropertiesService.getScriptProperties();
  var token = getDropboxToken(props);
  var raiz = props.getProperty('CONTRACHEQUE_PASTA') || CC_PASTA_PADRAO;

  var pCc = null, pPonto = null, pBanco = null;
  ccListar(token, props, raiz).forEach(function (e) {   /* uma listagem da raiz para os 3 tipos */
    if (e['.tag'] !== 'folder') return;
    var k = chaveNome(e.name);
    var m = ccMesDaPasta(e.name);
    if (/banco\s+de\s+horas/.test(k)) {
      var chB = m ? m.chave : 0;
      if (!pBanco || chB > pBanco.chave) pBanco = { chave: chB, id: e.id, nome: e.name };
      return;
    }
    if (!m) return;
    if (/\bponto\b/.test(k)) {
      if (!pPonto || m.chave > pPonto.chave)
        pPonto = { chave: m.chave, mes: m.mes, ano: m.ano, id: e.id, nome: e.name };
      return;
    }
    if (/\bbanco\b|\bhoras?\b/.test(k)) return;
    /* mesmo mês em duas pastas: fica a que diz "contracheque" no nome */
    var cc = /contracheque/.test(k) ? 1 : 0;
    if (!pCc || m.chave > pCc.chave || (m.chave === pCc.chave && cc > pCc.cc))
      pCc = { chave: m.chave, mes: m.mes, ano: m.ano, id: e.id, nome: e.name, cc: cc };
  });

  var ind = { lidoEm: new Date().toISOString(), tipos: {} };
  ind.tipos.contracheque = pCc ? ccMontar(pCc.nome, ccMesTxt(pCc), ccListar(token, props, pCc.id)) : ccVazio();
  ind.tipos.ponto = pPonto ? ccMontar(pPonto.nome, ccMesTxt(pPonto), ccListar(token, props, pPonto.id)) : ccVazio();

  var gB = ccVazio();
  if (pBanco) {
    var dentro = ccListar(token, props, pBanco.id);
    var sub = null;
    dentro.forEach(function (e) {
      if (e['.tag'] !== 'folder') return;
      var ms = ccMesDaPasta(e.name);
      if (ms && (!sub || ms.chave > sub.chave))
        sub = { chave: ms.chave, mes: ms.mes, ano: ms.ano, id: e.id, nome: e.name };
    });
    if (sub) gB = ccMontar(pBanco.nome + ' / ' + sub.nome, ccMesTxt(sub), ccListar(token, props, sub.id));
    else gB = ccMontar(pBanco.nome, '', dentro);
  }
  ind.tipos.bancohoras = gB;

  /* Folha de ponto e banco de horas vêm só com o NOME. O DP usa o mesmo nome no
     contracheque ("NOME - MAT.pdf"): esse par nome -> matrícula liga os arquivos à
     matrícula, sem depender de o nome do cadastro ser idêntico ao do DP. */
  var ponte = ccPonteNomeMat(ind.tipos.contracheque);
  ccLigarPorMat(ind.tipos.ponto, ponte);
  ccLigarPorMat(ind.tipos.bancohoras, ponte);

  try {
    var txt = JSON.stringify(ind);
    if (txt.length <= CC_CACHE_MAX) cache.put(CC_PFX + 'IND', txt, CC_CACHE_SEG);
    /* índice grande demais: segue sem cache */
  } catch (e1) { /* idem */ }
  return ind;
}

/* chave de nome -> matrícula, a partir dos contracheques (nome que aparece com
   duas matrículas diferentes fica de fora: ambíguo) */
function ccPonteNomeMat(gCc) {
  var ponte = {}, ruim = {};
  Object.keys(gCc.porMat || {}).forEach(function (mat) {
    gCc.porMat[mat].forEach(function (f) {
      var ch = ccChaveNome(f.nome);
      if (!ch) return;
      if (ponte[ch] && ponte[ch] !== mat) ruim[ch] = 1;
      ponte[ch] = mat;
    });
  });
  Object.keys(ruim).forEach(function (ch) { delete ponte[ch]; });
  return ponte;
}

/* arquivos só com nome que a ponte reconhece passam para porMat (e saem de porNome) */
function ccLigarPorMat(g, ponte) {
  Object.keys(g.porNome || {}).forEach(function (ch) {
    var mat = ponte[ch];
    if (!mat) return;
    g.porMat[mat] = (g.porMat[mat] || []).concat(g.porNome[ch]);
    delete g.porNome[ch];
  });
}

function ccVazio() {
  return { pasta: '', mesTxt: '', porMat: {}, porNome: {}, fora: [], n: 0 };
}

/* indexa os PDFs de uma pasta. mesTxt vazio (banco de horas sem subpasta de mês):
   o mês de cada arquivo sai do nome do arquivo, se houver */
function ccMontar(pastaNome, mesTxt, entradas) {
  var g = ccVazio();
  g.pasta = pastaNome;
  g.mesTxt = mesTxt || '';
  entradas.forEach(function (f) {
    if (f['.tag'] !== 'file' || !/\.pdf$/i.test(f.name || '')) return;
    g.n++;
    var nome = String(f.name).normalize('NFC').replace(/\.pdf$/i, '').trim();
    var p = ccLerNomeArquivo(nome);
    var mm = g.mesTxt ? null : ccMesDaPasta(nome, true);
    var quando = f.server_modified || f.client_modified || '';
    var reg = { id: f.id, nome: p.quem, postadoIso: quando, postado: ccData(quando),
                mes: g.mesTxt || (mm ? ccMesTxt(mm) : '') };
    if (p.mat && p.quem) {
      var mat = normMat(p.mat);
      (g.porMat[mat] = g.porMat[mat] || []).push(reg);
    } else if (!p.mat && p.chave) {
      (g.porNome[p.chave] = g.porNome[p.chave] || []).push(reg);
    } else {
      g.fora.push(f.name);
    }
  });
  return g;
}

function ccMesTxt(m) {
  return CC_MESES_NOME[m.mes - 1] + ' de ' + m.ano;
}

/* "out 2026", "Outubro/2026", "10-2026", "10. OUT 2026", "2026-10", "NOV2026" -> {mes, ano, chave}
   estrito (nome de ARQUIVO): só mês por extenso/abreviado exato ou data numérica colada no ano,
   para "MARIA" não virar março nem matrícula virar mês */
function ccMesDaPasta(nome, estrito) {
  var t = chaveNome(nome);
  var d;
  if (estrito) {
    d = /(?:^|\D)(\d{1,2})[\/.\-](20\d{2})(?!\d)/.exec(t);
    if (d && +d[1] >= 1 && +d[1] <= 12) return ccMesObj(+d[1], +d[2]);
    d = /(?:^|\D)(20\d{2})[\/.\-](\d{1,2})(?!\d)/.exec(t);
    if (d && +d[2] >= 1 && +d[2] <= 12) return ccMesObj(+d[2], +d[1]);
  }
  var ma = /(20\d{2})/.exec(t);
  if (!ma) return null;
  var ano = Number(ma[1]), mes = 0;
  var palavras = t.replace(ma[1], ' ').split(/[^a-z0-9]+/).filter(Boolean);
  for (var i = 0; i < palavras.length && !mes; i++) {
    var w = palavras[i];
    if (estrito) {
      var k1 = CC_MESES.indexOf(w);
      if (k1 < 0) k1 = CC_MESES_EXT.indexOf(w);
      if (k1 >= 0) mes = k1 + 1;
    } else {
      var k = CC_MESES.indexOf(w.slice(0, 3));
      if (k >= 0 && /^[a-z]+$/.test(w)) mes = k + 1;
    }
  }
  if (!mes && !estrito) {
    for (var j = 0; j < palavras.length && !mes; j++) {
      if (/^\d{1,2}$/.test(palavras[j]) && +palavras[j] >= 1 && +palavras[j] <= 12) mes = +palavras[j];
    }
  }
  if (!mes) return null;
  return ccMesObj(mes, ano);
}

function ccMesObj(mes, ano) {
  return { mes: mes, ano: ano, chave: ano * 100 + mes };
}

function ccData(iso) {
  try { return Utilities.formatDate(new Date(iso), 'America/Fortaleza', 'dd/MM/yyyy'); }
  catch (e) { return ''; }
}

/* list_folder com arquivos E pastas */
function ccListar(token, props, pasta) {
  var out = [];
  var r = JSON.parse(eqDbxCall('https://api.dropboxapi.com/2/files/list_folder', token, props,
    { path: pasta, recursive: false, limit: 2000 }).getContentText());
  for (var voltas = 0; voltas < 20; voltas++) {
    (r.entries || []).forEach(function (e) { out.push(e); });
    if (!r.has_more) break;
    r = JSON.parse(eqDbxCall('https://api.dropboxapi.com/2/files/list_folder/continue', token, props,
      { cursor: r.cursor }).getContentText());
  }
  return out;
}

/* ---------- diagnóstico ---------- */

function testarContracheque() {
  var ind = ccIndice(true);

  var nomePorMat = {}, pessoasPorChave = {};
  try {
    lerMiniMasterCompleto().forEach(function (t) {
      nomePorMat[normMat(t.mat)] = t.nome;
      var ch = ccChaveNome(t.nome);
      if (ch) (pessoasPorChave[ch] = pessoasPorChave[ch] || []).push(t.mat + ' ' + t.nome);
    });
  } catch (e) { Logger.log('Não consegui ler a mini master: ' + e); }

  CC_TIPOS.forEach(function (t) {
    var g = ind.tipos[t.tipo];
    Logger.log('=== ' + t.titulo + ' (' + t.tipo + ') ===');
    if (!g || !g.pasta) {
      Logger.log('  Nenhuma pasta encontrada para este tipo dentro de CONTRACHEQUE - OPERACIONAL.');
      return;
    }
    Logger.log('  Pasta: "' + g.pasta + '"' + (g.mesTxt ? ' -> ' + g.mesTxt : ' (sem mês no nome da pasta)'));

    var mats = Object.keys(g.porMat), chaves = Object.keys(g.porNome);
    var nMat = mats.reduce(function (a, k) { return a + g.porMat[k].length; }, 0);
    var nNome = chaves.reduce(function (a, k) { return a + g.porNome[k].length; }, 0);
    Logger.log('  PDFs: ' + g.n + ' (com matrícula: ' + nMat + ', só com nome: ' + nNome
      + ', sem dono: ' + g.fora.length + ')');

    mats.forEach(function (m) {
      g.porMat[m].forEach(function (f) {
        if (!nomePorMat[m]) Logger.log('  NÃO APARECE: matrícula ' + m + ' não está na mini master (' + f.nome + ')');
        else if (!ccNomeBate(f.nome, nomePorMat[m])) Logger.log('  NÃO APARECE: "' + f.nome + '" não bate com o cadastro da matrícula ' + m + ' (' + nomePorMat[m] + ')');
      });
    });
    chaves.forEach(function (ch) {
      g.porNome[ch].forEach(function (f) {
        var quem = pessoasPorChave[ch];
        if (!quem) Logger.log('  NÃO APARECE: "' + f.nome + '" (sem matrícula) não bate exatamente com nenhum nome da mini master');
        else if (quem.length > 1) Logger.log('  ATENÇÃO: "' + f.nome + '" (sem matrícula) aparece para mais de uma pessoa: ' + quem.join(' | '));
      });
    });
    g.fora.forEach(function (n) { Logger.log('  SEM DONO (não achei matrícula nem nome): ' + n); });
    if (!g.mesTxt) {
      var semMes = 0;
      mats.forEach(function (m) { g.porMat[m].forEach(function (f) { if (!f.mes) semMes++; }); });
      chaves.forEach(function (ch) { g.porNome[ch].forEach(function (f) { if (!f.mes) semMes++; }); });
      if (semMes) Logger.log('  Obs.: ' + semMes + ' PDF(s) sem mês/ano no nome (a tela mostra sem mês).');
    }
  });
}
