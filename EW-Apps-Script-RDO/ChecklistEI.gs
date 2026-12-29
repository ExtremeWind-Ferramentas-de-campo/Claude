/* =====================================================================
 * CHECKLIST DE EQUIPAMENTOS INDIVIDUAIS (app) — 21/12/2026, v1.7.0
 * ---------------------------------------------------------------------
 * Recebe o envio da página Checklist Almoxarifado/equipamentos-individuais-teste.html
 * (ação "checklistEI", valida o token) e grava no Dropbox, na pasta
 *   02 - EXTREME WIND/3 - SUPRIMENTOS/01 - ALMOXARIFADO/05 - BD/6 - PENDENCIA DE CHECKLIST
 *
 *   EQUIPAMENTOS INDIVIDUAIS (APP)/W51/2026-12-21_0930_mat327_NOME/
 *       dados.json + uma foto .jpg por campo de foto
 *   EQUIPAMENTOS INDIVIDUAIS (APP)/W51/indice.json   (todos os envios da semana)
 *   RELATÓRIO CHECK LIST W51 - EQUIPAMENTOS INDIVIDUAIS (APP).xlsx
 *       aba "EQUIPAMENTOS INDIVIDUAIS" (mesmas colunas do relatório semanal)
 *       aba "Status Consolidado"       (Técnico | Status | Motivo da Reprovação)
 *
 * O .xlsx é refeito inteiro a cada envio a partir do indice.json: não editar
 * à mão (é sobrescrito). O envio entra sem status (v1.8.0): o Almoxarifado
 * avalia na aba Checklists da Solicitação de Materiais (Portal, script
 * ValidacaoChecklistEI.gs), que grava <Wnn>/decisoes.json e refaz o .xlsx.
 * Aqui o .xlsx lê o decisoes.json para não apagar o que já foi avaliado.
 * Nunca apaga nada. v1.18.0: um envio por técnico em cada checklist (semana), até
 * segunda-feira 23:59. Depois de enviado, só a foto recusada pode ser reenviada.
 *
 * Instalação: este arquivo + 1 linha no doPost do Code.gs:
 *   if (dados.acao === 'checklistEI') return resposta(checklistEI(dados));
 * ===================================================================== */

var EI_PASTA_PADRAO = 'id:zJii0PvESPAAAAAAAAlhUg';     /* 6 - PENDENCIA DE CHECKLIST */
var EI_SUBPASTA = 'EQUIPAMENTOS INDIVIDUAIS (APP)';
var EI_MAX_FOTOS = 60;   /* v1.13.0: 1 a 2 fotos por equipamento no nome do técnico */
var EI_MAX_FOTO_BYTES = 2500000;

function checklistEI(dados) {
  var s = cpTecnicoDaSessao(dados);
  if (s.erro) return s.erro;
  /* v1.9.0: a mesma ação atende o resultado da avaliação e o reenvio da foto
     recusada (assim o Código.gs não precisa de linha nova). */
  if (dados.etapa === 'status') return eiStatus(s);
  if (dados.etapa === 'reenvio') return eiReenvio(s, dados);
  if (dados.etapa === 'itens') return eiItensDoTecnico_(dados, s);
  if (dados.etapa === 'comprovante') return eiComprovante_(s, dados);
  var d = dados.envio || {};
  var sem = String(d.sem || '');
  var props = PropertiesService.getScriptProperties(), token, base, janela;
  try {
    token = getDropboxToken(props);
    base = eiPastaBase(token, props);
    janela = eiJanelaDoTecnico_(s.mat, new Date(), eiPrazosExtras_(token, props, base), function (j) {
      return eiTemEnvio_(eiBaixarJson(token, props, base + '/' + EI_SUBPASTA + '/' + j.sem + '/indice.json'), s.mat, j);
    });
  } catch (e) { return { ok: false, erro: 'Não foi possível conferir o prazo agora: ' + e.message }; }
  if (!janela.aberta) return { ok: false, encerrado: true, erro: 'O prazo deste checklist acabou na segunda-feira. O próximo abre na quarta-feira.' };
  if (sem !== janela.sem) return { ok: false, erro: 'A semana do checklist mudou. Feche e abra esta tela de novo.' };
  /* v1.15.0: todos os equipamentos no nome do técnico, em qualquer parque. O local do envio
     é o do projeto atual dele (aba SUPERVISORES) e vem do servidor. */
  var lista = eiItensDoTecnico_(dados, s);
  if (!lista.ok) return lista;
  if (!lista.itens.length) return { ok: false, erro: 'Nenhum equipamento no seu nome para conferir.' };
  var permitidos = {};
  lista.itens.forEach(function (x) { permitidos[x.chave] = x; });
  var enviados = d.itens || [];
  if (!enviados.length) return { ok: false, erro: 'Nenhum equipamento no envio.' };
  for (var ix = 0; ix < enviados.length; ix++) {
    if (!permitidos[String(enviados[ix])]) return { ok: false, erro: 'Um dos equipamentos não está mais no seu nome. Recarregue a tela.' };
  }
  /* itens que ficaram no parque anterior: vão sem foto, só com a observação */
  var ficou = (d.ficou || []).map(String);
  for (var iy = 0; iy < ficou.length; iy++) {
    if (enviados.indexOf(ficou[iy]) === -1 || !permitidos[ficou[iy]].outroParque)
      return { ok: false, erro: 'Só item registrado em outro parque pode ser marcado como "Ficou no outro parque". Recarregue a tela.' };
  }
  /* parque do projeto; sem projeto, os locais dos itens (ex.: ESCRITÓRIO) */
  d.local = lista.projeto ? lista.projeto.parque : lista.locais.join(' / ');
  var fotos = d.fotos || [];
  if ((!fotos.length && ficou.length < enviados.length) || fotos.length > EI_MAX_FOTOS) return { ok: false, erro: 'Quantidade de fotos inválida.' };

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, retentar: true, erro: 'Servidor ocupado. Tente de novo em 1 minuto.' };
  try {
    /* um envio por checklist: conferido dentro da trava, antes de subir qualquer foto */
    var caminhoIndice = base + '/' + EI_SUBPASTA + '/' + sem + '/indice.json';
    var indice = eiBaixarJson(token, props, caminhoIndice) || [];
    if (eiTemEnvio_(indice, s.mat, janela))
      return { ok: false, jaEnviado: true, erro: 'Você já enviou o checklist desta semana.' };
    var agora = new Date();
    var tz = Session.getScriptTimeZone() || 'America/Sao_Paulo';
    var nomeTec = String(s.tecnico.nome || '').trim();
    var pastaEnvio = base + '/' + EI_SUBPASTA + '/' + sem + '/'
      + Utilities.formatDate(agora, tz, 'yyyy-MM-dd_HHmm') + '_mat' + s.mat + '_' + eiLimpo(nomeTec);

    /* fotos */
    var arquivos = [];
    fotos.forEach(function (f, i) {
      var b64 = String(f.dataUrl || '').replace(/^data:image\/jpeg;base64,/, '');
      var bytes = Utilities.base64Decode(b64);
      if (!bytes.length || bytes.length > EI_MAX_FOTO_BYTES) throw new Error('Foto ' + (i + 1) + ' inválida.');
      var nome = ('0' + (i + 1)).slice(-2) + '_' + eiLimpo(f.titulo || 'foto') + '.jpg';
      eiSubir(token, props, pastaEnvio + '/' + nome, bytes, 'add');
      arquivos.push(nome);
    });

    var reg = {
      sem: sem,
      data: Utilities.formatDate(agora, tz, 'dd/MM/yyyy HH:mm'),
      recebidoEm: agora.toISOString(),
      mat: String(s.mat), tecnico: nomeTec,
      parque: String(d.local).trim(),
      equipamentoNC: String(d.equipamentoNC || '-'),
      checklist: String(d.checklist || ''),
      fotoInserida: arquivos.length ? 'SIM' : 'NÃO', qtdFotos: arquivos.length,
      observacoes: String(d.observacoes || '-'),
      foraDoNome: d.foraDoNome || [],
      itens: enviados,
      foraDoPrazo: !!janela.extra,   /* v1.19.0: enviado com o prazo extra que o Almoxarifado liberou */
      /* item registrado em parque diferente do que o técnico está */
      ficouOutroParque: ficou.length,
      comigoOutroParque: enviados.filter(function (c) { return permitidos[c].outroParque && ficou.indexOf(String(c)) === -1; }).length,
      status: '', motivo: '',
      pasta: pastaEnvio,
      respostas: d.respostas || {}
    };
    eiSubir(token, props, pastaEnvio + '/dados.json',
            Utilities.newBlob(JSON.stringify(reg, null, 1)).getBytes(), 'add');

    /* índice da semana: uma linha por técnico (sai só a do ano passado, se houver) */
    indice = indice.filter(function (x) { return String(x.mat) !== String(s.mat); });
    var semFotos = JSON.parse(JSON.stringify(reg)); delete semFotos.respostas;
    indice.push(semFotos);
    indice.sort(function (a, b) { return String(a.recebidoEm).localeCompare(String(b.recebidoEm)); });
    eiSubir(token, props, caminhoIndice, Utilities.newBlob(JSON.stringify(indice, null, 1)).getBytes(), 'overwrite');

    /* planilha da semana */
    var nomeXlsx = 'RELATÓRIO CHECK LIST ' + sem + ' - EQUIPAMENTOS INDIVIDUAIS (APP).xlsx';
    var decisoes = eiBaixarJson(token, props, base + '/' + EI_SUBPASTA + '/' + sem + '/decisoes.json') || {};
    var xlsx = eiXlsx(eiAplicarDecisoes(indice, decisoes), Utilities.formatDate(agora, tz, 'dd/MM/yyyy HH:mm'));
    eiSubir(token, props, base + '/' + nomeXlsx, xlsx.getBytes(), 'overwrite');

    return { ok: true, sem: sem, data: reg.data, pasta: pastaEnvio, planilha: nomeXlsx, fotos: arquivos.length };
  } catch (e) {
    return { ok: false, erro: 'Não foi possível gravar agora: ' + e.message };
  } finally {
    lock.releaseLock();
  }
}

/* =====================================================================
 * v1.9.0 — RESULTADO DA AVALIAÇÃO E REENVIO DA FOTO RECUSADA
 * O Portal (ValidacaoChecklistEI.gs) grava <Wnn>/decisoes.json:
 *   { mat: { recebidoEm, status APROVADO|REPROVADO, motivo, rodada,
 *            prazoCorrecao (ISO), prazoPerdido, fotos:[{arquivo, valida, motivo, obs, novo}] } }
 * Aqui só se escreve <Wnn>/reenvios.json:
 *   { mat: { recebidoEm, rodada, em, fotos:[{ arquivo, novo }] } }
 * Reenvio só das fotos recusadas, só até o prazoCorrecao (quarta 14:00).
 * ===================================================================== */

/* Últimas semanas com envio deste técnico -> o mais recente, com decisão e reenvio. */
function eiUltimoEnvio(token, props, base, mat) {
  var raiz = base + '/' + EI_SUBPASTA;
  var h = eiHeaders(token, props); h['Content-Type'] = 'application/json';
  var r = UrlFetchApp.fetch('https://api.dropboxapi.com/2/files/list_folder',
    { method: 'post', headers: h, payload: JSON.stringify({ path: raiz, limit: 500 }), muteHttpExceptions: true });
  if (r.getResponseCode() === 409) return null;
  if (r.getResponseCode() !== 200) throw new Error('list ' + r.getResponseCode());
  /* mais recente primeiro pelo número da semana; perto da virada do ano, W50+ vem antes de W01 */
  var agoraW = Number(Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'w')) || 1;
  var peso = function (nome) { var n = Number(nome.slice(1)); return n > agoraW + 2 ? n - 53 : n; };
  var semanas = (JSON.parse(r.getContentText()).entries || [])
    .filter(function (x) { return x['.tag'] === 'folder' && /^W\d{1,2}$/i.test(x.name); })
    .sort(function (a, b) { return peso(b.name) - peso(a.name); })
    .slice(0, 3);
  var achado = null, enviadas = {};   /* semana -> recebidoEm */
  semanas.forEach(function (sw) {
    var indice = eiBaixarJson(token, props, raiz + '/' + sw.name + '/indice.json') || [];
    var x = indice.filter(function (i) { return String(i.mat) === String(mat); })[0];
    if (x) enviadas[sw.name.toUpperCase()] = x.recebidoEm;
    if (x && (!achado || String(x.recebidoEm) > String(achado.reg.recebidoEm))) achado = { sem: sw.name, reg: x };
  });
  if (!achado) return null;
  var pastaSem = raiz + '/' + achado.sem;
  var dec = (eiBaixarJson(token, props, pastaSem + '/decisoes.json') || {})[String(mat)];
  var ree = (eiBaixarJson(token, props, pastaSem + '/reenvios.json') || {})[String(mat)];
  achado.decisao = dec && dec.recebidoEm === achado.reg.recebidoEm ? dec : null;
  achado.reenvio = ree && achado.decisao && ree.recebidoEm === achado.reg.recebidoEm && ree.rodada === achado.decisao.rodada ? ree : null;
  achado.pastaSem = pastaSem;
  achado.enviadas = enviadas;
  return achado;
}

/* Terça 14:00 seguinte ao envio (horário de Brasília, sem horário de verão). */
function eiPrazoAvaliacao(iso) {
  var t = new Date(iso).getTime() - 3 * 3600000;          /* "relógio" de Brasília em UTC */
  var d = new Date(t);
  var p = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 14, 0, 0);
  var dias = (2 - new Date(p).getUTCDay() + 7) % 7;
  p += dias * 86400000;
  if (p <= t) p += 7 * 86400000;
  return new Date(p + 3 * 3600000);
}

/* ---------- v1.18.0: período do checklist ----------
   O checklist da semana abre na quarta 00:00 e recebe envios até segunda 23:59; a terça
   fica para a avaliação. O número é o da semana ISO da quinta (W52 = 23/12 a 29/12/2026).
   Contas no relógio de Brasília (UTC-3, sem horário de verão). */
/* Dias em que o envio foi liberado para todos fora do prazo, a pedido. Vale só no próprio
   dia (até 23:59) e se fecha sozinho. */
var EI_DIAS_LIBERADOS = ['2026-12-29'];
function eiJanela_(agora) {
  var DIA = 86400000, FUSO = 3 * 3600000;
  var t = agora.getTime() - FUSO, hoje = Math.floor(t / DIA) * DIA;
  var ini = hoje - ((new Date(hoje).getUTCDay() + 4) % 7) * DIA;   /* quarta */
  var fim = ini + 6 * DIA, quinta = new Date(ini + DIA);           /* fim = terça 00:00 */
  if (EI_DIAS_LIBERADOS.indexOf(new Date(hoje).toISOString().slice(0, 10)) !== -1) fim = Math.max(fim, hoje + DIA);
  var sem = Math.floor((quinta.getTime() - Date.UTC(quinta.getUTCFullYear(), 0, 1)) / DIA / 7) + 1;
  return { sem: 'W' + sem, aberta: t < fim, inicio: new Date(ini + FUSO).toISOString(),
           prazo: new Date(fim + FUSO - 60000).toISOString(), proxima: new Date(ini + 7 * DIA + FUSO).toISOString() };
}
/* É deste checklist, e não do de mesmo número do ano passado? O envio fora do prazo pode
   chegar dias depois de o próximo ter aberto. */
function eiDesteChecklist_(recebidoEm, janela) {
  var dias = (new Date(recebidoEm) - new Date(janela.inicio)) / 86400000;
  return dias >= 0 && dias < 60;
}
function eiTemEnvio_(indice, mat, janela) {
  return (indice || []).some(function (x) { return String(x.mat) === String(mat) && eiDesteChecklist_(x.recebidoEm, janela); });
}

/* ---------- v1.19.0: envio fora do prazo ----------
   O técnico pede e o Almoxarifado responde no Portal (PrazoChecklistEI.gs), que grava
   prazos_extras.json. Aqui o arquivo só é lido. Sem ele vale o prazo normal. */
function eiPrazosExtras_(token, props, base) {
  try { return eiBaixarJson(token, props, base + '/' + EI_SUBPASTA + '/prazos_extras.json') || {}; } catch (e) { return {}; }
}
/* O checklist que vale agora para este técnico: o atrasado, se foi liberado, ainda está no
   prazo extra e não foi enviado; senão o da semana, com o pedido dele (se houver).
   enviou(janela): este técnico já enviou esse checklist? */
function eiJanelaDoTecnico_(mat, agora, extras, enviou) {
  var normal = eiJanela_(agora), fim = '|' + mat;
  var liberados = Object.keys(extras).filter(function (k) {
    return k.slice(-fim.length) === fim && extras[k].status === 'LIBERADO' && new Date(extras[k].ate) >= agora;
  }).sort();
  for (var i = 0; i < liberados.length; i++) {
    var j = eiJanela_(new Date(liberados[i].slice(0, 10) + 'T12:00:00-03:00'));
    j.aberta = j.extra = true;
    j.prazo = extras[liberados[i]].ate;
    j.proxima = normal.proxima;
    if (!enviou(j)) return j;
  }
  var p = extras[new Date(new Date(normal.inicio) - 3 * 3600000).toISOString().slice(0, 10) + fim];
  if (p) normal.pedido = { status: p.status, em: p.pedidoEm, ate: p.ate, resposta: p.resposta };
  return normal;
}

/* Dados do PDF do técnico: só o último envio DELE. Sem dados.fotos devolve as respostas
   e a lista de fotos (a corrigida no lugar da recusada); com dados.fotos (até 8 nomes
   dessa lista) devolve as imagens. */
var EI_FOTOS_POR_VEZ = 8;
function eiComprovante_(s, dados) {
  try {
    var props = PropertiesService.getScriptProperties();
    var token = getDropboxToken(props);
    var cache = CacheService.getScriptCache(), chave = 'eiPasta_' + s.mat;
    var pedidas = dados.fotos || [];
    if (pedidas.length) {
      if (pedidas.length > EI_FOTOS_POR_VEZ || pedidas.some(function (n) { return !/^[A-Za-z0-9_\-]+\.jpg$/i.test(String(n)); }))
        return { ok: false, erro: 'Pedido de fotos inválido.' };
      var pasta = cache.get(chave) || (eiUltimoEnvio(token, props, eiPastaBase(token, props), s.mat) || { reg: {} }).reg.pasta;
      if (!pasta) return { ok: false, erro: 'Não encontrei o seu envio.' };
      var resp = UrlFetchApp.fetchAll(pedidas.map(function (n) {
        var h = eiHeaders(token, props);
        h['Dropbox-API-Arg'] = escaparArg({ path: pasta + '/' + n });
        return { url: 'https://content.dropboxapi.com/2/files/download', method: 'post', headers: h, muteHttpExceptions: true };
      }));
      return { ok: true, fotos: resp.map(function (r, i) {
        return { arquivo: pedidas[i], dataUrl: r.getResponseCode() === 200 ? 'data:image/jpeg;base64,' + Utilities.base64Encode(r.getContent()) : '' };
      }) };
    }
    var a = eiUltimoEnvio(token, props, eiPastaBase(token, props), s.mat);
    if (!a) return { ok: false, erro: 'Você ainda não enviou nenhum checklist.' };
    var reg = eiBaixarJson(token, props, a.reg.pasta + '/dados.json');
    if (!reg) return { ok: false, erro: 'Não encontrei os dados do seu envio.' };
    cache.put(chave, a.reg.pasta, 600);
    var d = a.decisao;
    return { ok: true, envio: { sem: a.sem, data: reg.data, parque: reg.parque, tecnico: reg.tecnico, mat: reg.mat, checklist: reg.checklist, respostas: reg.respostas || {},
                                status: a.reenvio ? 'CORREÇÃO ENVIADA' : d ? d.status : '' },
             fotos: eiFotosAtuais_(token, props, a.reg.pasta) };
  } catch (e) {
    return { ok: false, erro: 'Não foi possível buscar o checklist agora: ' + e.message };
  }
}
/* Uma por foto do envio: R2_01_X.jpg vale no lugar de R1_01_X.jpg e de 01_X.jpg. */
function eiFotosAtuais_(token, props, pasta) {
  var h = eiHeaders(token, props); h['Content-Type'] = 'application/json';
  var r = UrlFetchApp.fetch('https://api.dropboxapi.com/2/files/list_folder',
    { method: 'post', headers: h, payload: JSON.stringify({ path: pasta, limit: 1000 }), muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('list ' + r.getResponseCode());
  var por = {};
  (JSON.parse(r.getContentText()).entries || []).forEach(function (x) {
    if (!/\.jpg$/i.test(x.name)) return;
    var original = x.name.replace(/^(R\d+_)+/, ''), rodada = Number((/^R(\d+)_/.exec(x.name) || [0, 0])[1]);
    if (!por[original] || rodada > por[original].rodada) por[original] = { original: original, arquivo: x.name, rodada: rodada };
  });
  return Object.keys(por).sort().map(function (k) { return por[k]; });
}

function eiStatus(s) {
  try {
    var props = PropertiesService.getScriptProperties();
    var token = getDropboxToken(props);
    var base = eiPastaBase(token, props), agora = new Date();
    var a = eiUltimoEnvio(token, props, base, s.mat);
    var enviou = function (j) { return !!a && !!a.enviadas[j.sem] && eiDesteChecklist_(a.enviadas[j.sem], j); };
    var janela = eiJanelaDoTecnico_(s.mat, agora, eiPrazosExtras_(token, props, base), enviou);
    janela.enviado = enviou(janela);
    if (!a) return { ok: true, envio: null, janela: janela };
    var d = a.decisao;
    var prazoAval = eiPrazoAvaliacao(a.reg.recebidoEm);
    var prazoCorr = d && d.prazoCorrecao ? new Date(d.prazoCorrecao) : new Date(prazoAval.getTime() + 86400000);
    return {
      ok: true, agora: agora.toISOString(), janela: janela,
      envio: { sem: a.sem, data: a.reg.data, recebidoEm: a.reg.recebidoEm, parque: a.reg.parque, qtdFotos: a.reg.qtdFotos },
      prazoAvaliacao: prazoAval.toISOString(), prazoCorrecao: prazoCorr.toISOString(),
      decisao: d ? { status: d.status, motivo: d.motivo, rodada: d.rodada || 1, em: d.em, prazoPerdido: !!d.prazoPerdido,
                     fotos: (d.fotos || []).map(function (f) { return { arquivo: f.arquivo, valida: f.valida, motivo: f.motivo || '', obs: f.obs || '' }; }) } : null,
      reenvio: a.reenvio ? { em: a.reenvio.em, fotos: a.reenvio.fotos.map(function (f) { return f.arquivo; }) } : null
    };
  } catch (e) {
    return { ok: false, erro: 'Não foi possível consultar agora: ' + e.message };
  }
}

/* dados.fotos: [{ arquivo (a foto recusada), dataUrl }] — todas as recusadas, de uma vez. */
function eiReenvio(s, dados) {
  var fotos = dados.fotos || [];
  if (!fotos.length || fotos.length > EI_MAX_FOTOS) return { ok: false, erro: 'Nenhuma foto para reenviar.' };
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, retentar: true, erro: 'Servidor ocupado. Tente de novo em 1 minuto.' };
  try {
    var props = PropertiesService.getScriptProperties();
    var token = getDropboxToken(props);
    var a = eiUltimoEnvio(token, props, eiPastaBase(token, props), s.mat);
    var d = a && a.decisao;
    if (!d || d.status !== 'REPROVADO') return { ok: false, erro: 'Não há reprovação para corrigir.' };
    if (String(dados.recebidoEm || '') !== a.reg.recebidoEm) return { ok: false, erro: 'Esta correção é de um envio antigo. Abra a página de novo.' };
    var agora = new Date();
    var prazo = d.prazoCorrecao ? new Date(d.prazoCorrecao) : new Date(eiPrazoAvaliacao(a.reg.recebidoEm).getTime() + 86400000);
    if (agora > prazo) return { ok: false, prazo: true, erro: 'O prazo de correção acabou (' + Utilities.formatDate(prazo, 'America/Sao_Paulo', 'dd/MM HH:mm') + ').' };
    var recusadas = (d.fotos || []).filter(function (f) { return f.valida === false; }).map(function (f) { return f.arquivo; });
    var mandadas = fotos.map(function (f) { return String(f.arquivo || ''); });
    var faltam = recusadas.filter(function (x) { return mandadas.indexOf(x) === -1; });
    if (faltam.length) return { ok: false, erro: 'Falta foto nova para: ' + faltam.join(', ') };
    if (mandadas.some(function (x) { return recusadas.indexOf(x) === -1; })) return { ok: false, erro: 'Só as fotos recusadas podem ser reenviadas.' };

    var rodada = d.rodada || 1;
    var pasta = a.reg.pasta;
    var lista = [];
    fotos.forEach(function (f, i) {
      var bytes = Utilities.base64Decode(String(f.dataUrl || '').replace(/^data:image\/jpeg;base64,/, ''));
      if (!bytes.length || bytes.length > EI_MAX_FOTO_BYTES) throw new Error('Foto ' + (i + 1) + ' inválida.');
      var novo = 'R' + rodada + '_' + f.arquivo;
      eiSubir(token, props, pasta + '/' + novo, bytes, 'overwrite');
      lista.push({ arquivo: f.arquivo, novo: novo });
    });
    var caminho = a.pastaSem + '/reenvios.json';
    var todos = eiBaixarJson(token, props, caminho) || {};
    todos[String(s.mat)] = { recebidoEm: a.reg.recebidoEm, rodada: rodada, em: agora.toISOString(), fotos: lista };
    eiSubir(token, props, caminho, Utilities.newBlob(JSON.stringify(todos, null, 1)).getBytes(), 'overwrite');
    return { ok: true, em: Utilities.formatDate(agora, 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'), fotos: lista.length };
  } catch (e) {
    return { ok: false, erro: 'Não foi possível gravar agora: ' + e.message };
  } finally {
    lock.releaseLock();
  }
}

/* ---------- Dropbox ---------- */
function eiPastaBase(token, props) {
  var id = props.getProperty('EI_PASTA') || EI_PASTA_PADRAO;
  var meta = JSON.parse(eqDbxCall('https://api.dropboxapi.com/2/files/get_metadata', token, props, { path: id }).getContentText());
  return meta.path_display;
}
function eiHeaders(token, props) {
  var h = { 'Authorization': 'Bearer ' + token };
  if ((props.getProperty('EQUIP_PATH_ROOT') || '') === 'ROOT') {
    var ns = eqDbxRootNs(token);
    if (ns) h['Dropbox-API-Path-Root'] = JSON.stringify({ '.tag': 'root', 'root': ns });
  }
  return h;
}
function eiSubir(token, props, caminho, bytes, modo) {
  var h = eiHeaders(token, props);
  h['Content-Type'] = 'application/octet-stream';
  h['Dropbox-API-Arg'] = escaparArg({ path: caminho, mode: modo || 'add', autorename: modo !== 'overwrite', mute: true });
  var r = UrlFetchApp.fetch('https://content.dropboxapi.com/2/files/upload',
                            { method: 'post', headers: h, payload: bytes, muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('upload ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200));
  return JSON.parse(r.getContentText());
}
function eiBaixarJson(token, props, caminho) {
  var h = eiHeaders(token, props);
  h['Dropbox-API-Arg'] = escaparArg({ path: caminho });
  var r = UrlFetchApp.fetch('https://content.dropboxapi.com/2/files/download',
                            { method: 'post', headers: h, muteHttpExceptions: true });
  if (r.getResponseCode() === 409) return null;            /* ainda não existe */
  if (r.getResponseCode() !== 200) throw new Error('download ' + r.getResponseCode());
  return JSON.parse(r.getContentText());
}
function eiLimpo(t) {
  return String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '').toUpperCase().slice(0, 60) || 'X';
}

/* Status e motivo da avaliação do Portal que vale para o envio atual de cada
   técnico (mesmo recebidoEm). Sem avaliação = em branco. Igual ao
   vceAplicarDecisoes_ do ValidacaoChecklistEI.gs do Portal. */
function eiAplicarDecisoes(indice, decisoes) {
  return indice.map(function (x) {
    var d = decisoes[String(x.mat)];
    var vale = d && d.recebidoEm === x.recebidoEm;
    var c = JSON.parse(JSON.stringify(x));
    c.status = vale ? d.status + (d.prazoPerdido ? ' (prazo perdido)' : '') : '';
    c.motivo = vale ? (d.status === 'REPROVADO' ? d.motivo : '-') : '';
    c.avaliado = !!vale;
    return c;
  });
}

/* ---------- .xlsx com 2 abas (texto inline, sem dependências) ---------- */
function eiXlsx(indice, geradoEm) {
  var esc = function (t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var col = function (i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  var cel = function (c, r, v, st) { return '<c r="' + col(c) + r + '" t="inlineStr" s="' + (st || 0) + '"><is><t xml:space="preserve">' + esc(v) + '</t></is></c>'; };
  var aba = function (cab, linhas, larg, nota) {
    var rows = ['<row r="1">' + cab.map(function (h, i) { return cel(i, 1, h, 1); }).join('') + '</row>'];
    linhas.forEach(function (l, j) { rows.push('<row r="' + (j + 2) + '">' + l.map(function (v, i) { return cel(i, j + 2, v, 2); }).join('') + '</row>'); });
    var rn = linhas.length + 3;
    rows.push('<row r="' + rn + '">' + cel(0, rn, nota, 3) + '</row>');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
      + '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
      + '<cols>' + larg.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols>'
      + '<sheetData>' + rows.join('') + '</sheetData></worksheet>';
  };
  var nota = 'Gerado automaticamente em ' + geradoEm + '. Não edite: é refeito a cada envio e a cada avaliação.';
  var ei = aba(['Sem', 'Data', 'Técnico', 'Parque', 'Equipamento', 'Checklist', 'Foto Inserida', 'Quantidade de Fotos', 'Observações', 'Status'],
    indice.map(function (x) { return [x.sem, x.data, x.tecnico, x.parque, x.equipamentoNC, x.checklist, x.fotoInserida, String(x.qtdFotos), x.observacoes, x.status]; }),
    [7, 17, 34, 28, 34, 34, 12, 12, 60, 20], nota);
  var st = aba(['Técnico', 'Status', 'Motivo da Reprovação'],
    indice.filter(function (x) { return x.avaliado; })
      .sort(function (a, b) { return String(a.tecnico).localeCompare(String(b.tecnico), 'pt-BR'); })
      .map(function (x) { return [x.tecnico, x.status, x.motivo]; }),
    [40, 22, 70], nota);
  var partes = {
    '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'
      + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
      + '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
      + '<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
      + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
    '_rels/.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
      + '<sheets><sheet name="EQUIPAMENTOS INDIVIDUAIS" sheetId="1" r:id="rId1"/><sheet name="Status Consolidado" sheetId="2" r:id="rId2"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
      + '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>'
      + '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
    'xl/styles.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
      + '<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><i/><sz val="9"/><color rgb="FF666666"/><name val="Calibri"/></font></fonts>'
      + '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1D7A4B"/><bgColor indexed="64"/></patternFill></fill></fills>'
      + '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD0D7DE"/></left><right style="thin"><color rgb="FFD0D7DE"/></right><top style="thin"><color rgb="FFD0D7DE"/></top><bottom style="thin"><color rgb="FFD0D7DE"/></bottom><diagonal/></border></borders>'
      + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
      + '<cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
      + '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center" wrapText="1"/></xf>'
      + '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"><alignment vertical="top" wrapText="1"/></xf>'
      + '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>',
    'xl/worksheets/sheet1.xml': ei,
    'xl/worksheets/sheet2.xml': st
  };
  var blobs = Object.keys(partes).map(function (n) { return Utilities.newBlob(partes[n], 'application/xml', n); });
  return Utilities.zip(blobs, 'relatorio.xlsx');
}

/* Teste manual no editor (não grava nada): confere token, pasta e o .xlsx. */
function testarChecklistEI() {
  var props = PropertiesService.getScriptProperties();
  var token = getDropboxToken(props);
  var base = eiPastaBase(token, props);
  var x = eiXlsx([{ sem: 'W00', data: '01/01/2026 08:00', tecnico: 'TESTE', parque: 'X', equipamentoNC: '-', checklist: 'Sem não conformidades',
                    fotoInserida: 'SIM', qtdFotos: 1, observacoes: '-', status: 'APROVADO', motivo: '-', avaliado: true }], 'agora');
  Logger.log('Pasta: ' + base + ' | xlsx de teste: ' + x.getBytes().length + ' bytes');
  return base;
}

/* ---------- v1.15.0 (23/12/2026): o checklist segue o técnico ----------
   Lista EXCLUSIVAMENTE os equipamentos no nome do técnico (backup do app
   Movimentação de Equipamentos, o mesmo de "Meus Equipamentos"), em qualquer parque.
   outroParque = registrado fora do parque do projeto ativo dele (aba SUPERVISORES,
   projetoDaMatricula): o técnico responde se o item está com ele ou ficou lá.
   A localização vem como "112 - CAJUÍNA 1": o número da frente sai antes de comparar. */
function eiChaveParque_(s) {
  var t = String(s == null ? '' : s).replace(/\uFFFD/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  t = t.replace(/\([^)]*\)/g, ' ').replace(/\/[A-Z]{2,4}\b/g, ' ');
  t = t.replace(/\b(EQ|EQP|EQUIPE|MCU)\b\.?/g, ' ').replace(/\bCONSTRU\w*/g, ' ');
  return t.replace(/[^A-Z0-9]+/g, '');
}
function eiLocalBate_(local, parque) {
  var l = String(local || '').replace(/^\s*\d+\s*-\s*/, '').trim();
  if (!l || !String(parque || '').trim()) return false;
  var a = eiChaveParque_(l), b = eiChaveParque_(parque);
  if (a && a === b) return true;
  /* "CAJUINA" = "CAJUINA 1": uma chave começa com a outra (mínimo 4 letras) */
  return a.length >= 4 && b.length >= 4 && (a.indexOf(b) === 0 || b.indexOf(a) === 0);
}
function eiChaveItem_(x) {
  return String(x.id || x.descricao || '') + '|' + String(x.localizacao || '');
}
function eiItensDoTecnico_(dados, s) {
  var r = meusEquipamentos(dados);
  if (!r || !r.ok) return r || { ok: false, erro: 'Não foi possível ler seus equipamentos agora.' };
  var proj = null;
  try { proj = projetoDaMatricula(s.mat); } catch (e) { proj = null; }
  var daqui = [], deFora = [];
  (r.itens || []).forEach(function (x) {
    var loc = String(x.localizacao || '').trim();
    var outro = !!(proj && loc && !eiLocalBate_(loc, proj.parque));
    (outro ? deFora : daqui).push({ chave: eiChaveItem_(x), id: String(x.id || ''), descricao: String(x.descricao || ''),
                                    qtd: x.qtd || 1, local: loc, saida: x.dataSaida || '', outroParque: outro });
  });
  deFora.sort(function (a, b) { return a.local.localeCompare(b.local); });
  var itens = daqui.concat(deFora);
  return {
    ok: true,
    projeto: proj ? { parque: proj.parque, cliente: proj.cliente, supervisor: proj.supervisor } : null,
    itens: itens,
    locais: itens.map(function (x) { return x.local || 'SEM LOCAL'; }).filter(function (l, i, a) { return a.indexOf(l) === i; }),

    atualizadoEm: r.atualizadoEm || ''
  };
}
