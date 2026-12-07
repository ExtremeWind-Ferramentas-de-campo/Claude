/**
 * BOT EHS — leitura automática dos Reports Diários de EHS, por padrão de cliente.
 * Arquivo separado do MESMO projeto do Apps Script (usa do Code.gs: limpar,
 * chaveNome, normData, acharAbaFlex, escreverBloco, hojeIso; do ReportEHS.gs: ehsAba).
 *
 * O QUE ELE FAZ
 *   Lê cada report novo da aba "Reports EHS", confere contra o padrão de entrega
 *   documental do cliente (GE, NORDEX, NORDEX MX, SIEMENS) e escreve OBSERVAÇÕES
 *   LEVES numa aba própria ("Bot EHS - Observações"), para quem RECEBE os
 *   documentos (EHS / supervisão). Opcional: um resumo diário por e-mail.
 *
 * O QUE ELE NÃO FAZ (regra do Robson, 07/12/2026)
 *   - NÃO barra, NÃO bloqueia e NÃO responde nada ao técnico.
 *   - NÃO mexe no envio do report (enviarReportEhs fica igual) nem no app.
 *   - NÃO escreve na aba "Reports EHS", no PDF ou nas fotos do Dropbox.
 *   Roda sozinho por gatilho de tempo, depois que o report já foi gravado.
 *   Se o bot falhar, nada muda para o técnico — só fica sem observação.
 *
 * NÍVEIS (todos são só aviso):
 *   ATENÇÃO  = item que o padrão do cliente cobra e não veio no report
 *   OBS      = detalhe leve (justificativa curta, foto a conferir, atraso...)
 *   INFO     = registro (stand by)
 *   O que o cliente cobra e o report NÃO tem (concern, blade audit, ticket ROC...)
 *   não vira observação em cada report: sai uma vez, no resumo diário, como lembrete.
 *
 * INSTALAR (uma vez, no editor):  botEhsInstalar()
 *   cria 2 gatilhos: botEhsGatilho (a cada 30 min) e botEhsResumoDiario (18h).
 * Primeira carga do histórico (opcional):  botEhsReanalisarTudo()
 * Teste sem gravar nada:  botEhsTestar()   (mostra no log os 5 últimos reports)
 *
 * Propriedades do Script (todas opcionais):
 *   EHS_BOT_ABA      padrão "Bot EHS - Observações"
 *   EHS_BOT_EMAILS   e-mails do resumo diário, separados por vírgula.
 *                    Vazio = sem e-mail (só a aba).
 *   EHS_BOT_DESLIGADO  "SIM" desliga o bot sem apagar gatilho.
 */

var BOT_VERSAO = 'v1.0.0';
var BOT_ABA_PADRAO = 'Bot EHS - Observações';
var BOT_CAB = ['Protocolo', 'Analisado_em', 'Data', 'Cliente', 'Padrao', 'Parque', 'WTG',
               'Supervisor', 'Recebido_em', 'Atencao', 'Obs', 'Observacoes', 'Link_PDF',
               'Situacao', 'Conferido_por', 'Comentario'];

/* =====================================================================
   PADRÕES POR CLIENTE
   Fonte de cada regra no campo 'fonte'. Para mudar uma exigência, mude aqui.
   ===================================================================== */
var BOT_PERFIS = {
  'GE': {
    nome: 'GE Vernova',
    rotuloPT: 'PTA/PT/PDR',
    aprCliente: false,          // GE exige APR em toda atividade (a da EW serve) — A1 §5.4.5
    lotoDiario: true,           // "sem LOTO no momento da atividade" = Muito Grave — A1 Tabela 1
    elevadorDiario: true,       // inspeção diária pré-trabalho — A1 §5.5.2 + controle interno GE
    talhaDiaria: true,          // checklist diário de içamento — Anexo 3 IÇAMENTO it.3
    minTecnicos: 2, nivelEquipe: 'ATENÇÃO',   // "pelo menos duas pessoas qualificadas" — Climbing Rules 4.1.16
    bumpTest: true,             // bump test diário do multigás — Anexo 3 ESPAÇO CONFINADO it.6
    lembretes: ['3 CONCERNS e 1 BLADE AUDIT por semana (controle interno GE)',
                'Controle do efetivo e telemetria no box semanal (controle interno GE)',
                'Turbina em manutenção, 2 pás em bandeira e ticket do ROC (Climbing Rules 4.1.28)',
                'Inspeção diária do cinto/talabarte pelo usuário (Climbing Rules 4.1.10)',
                'Evento: e-mail formal em até 24 h (Guia EHS §7)'],
    fonte: 'GE Anexo 1 (Guia EHS 11.1 P01), Anexo 3 (G01 Rev.11), Anexo 5 (Climbing Rules) + controle interno GE'
  },
  'NORDEX': {
    nome: 'Nordex (Brasil)',
    rotuloPT: 'PTA',
    aprCliente: true,           // controle interno Nordex: APR-PT-PET diária
    lotoDiario: true,           // controle interno Nordex: LOTO diário
    elevadorDiario: true,
    talhaDiaria: true,
    minTecnicos: 2, nivelEquipe: 'OBS',
    bumpTest: false,
    lembretes: ['EQUIPE LIBERADA pelo cliente no dia (controle interno Nordex)'],
    fonte: 'Controle interno Nordex (GESTÃO DE CAMPO - NORDEX.xlsx, aba W26). Sem documento de padrão do cliente na pasta.'
  },
  'NORDEX MX': {
    nome: 'Nordex México',
    rotuloPT: 'PTA',
    aprCliente: true,
    lotoDiario: true,
    elevadorDiario: true,
    talhaDiaria: true,
    minTecnicos: 2, nivelEquipe: 'OBS',
    bumpTest: false,
    lembretes: ['EQUIPE LIBERADA pelo cliente no dia (controle interno Nordex)',
                'Checklist pré-uso assinado de ferramenta especial/içamento (DOC_ACC_PT: MX_FERR_CHECKLIST)'],
    fonte: 'Provisório: controle interno Nordex + DOC_ACC_PT.xlsx (PE Dolores). Sem padrão diário próprio da Nordex MX.'
  },
  'SIEMENS': {
    nome: 'Siemens Gamesa',
    rotuloPT: 'PTA',
    aprCliente: false,
    lotoDiario: true,           // energia zero + cadeado pessoal — Ap.01 LSR/LOTO
    elevadorDiario: false,      // Siemens não define inspeção diária de elevador/talha
    talhaDiaria: false,
    minTecnicos: 2, nivelEquipe: 'OBS',   // Siemens não define mínimo em serviço (GWO-ART 2/turno é para projetos)
    bumpTest: false,
    lembretes: ['Briefing pré-tarefa (Pre-Job Brief / Take 5) antes do início (Ap.01 + Ap.11)',
                'Incidente/quase acidente: aviso escrito em até 24 h (Ap.11)'],
    fonte: 'Siemens Ap.01 PRO-46869 (Requisitos HSE) + Ap.11 (Acesso a Parques)'
  },
  'PADRAO': {
    nome: 'Padrão Extreme Wind',
    rotuloPT: 'PTA',
    aprCliente: false, lotoDiario: false, elevadorDiario: false, talhaDiaria: false,
    minTecnicos: 2, nivelEquipe: 'OBS', bumpTest: false, lembretes: [],
    fonte: 'Report Diário de EHS (formulário padrão)'
  }
};

/* Prazo INTERNO de envio do report (nenhum cliente define prazo para o report
   diário nos documentos da pasta 29. CLIENTES - BID). */
var BOT_PRAZO_INTERNO_HORAS = 24;

/** Cliente digitado -> chave de BOT_PERFIS. */
function botPerfilDe(cliente) {
  var c = ' ' + chaveNome(cliente).replace(/[^a-z0-9]+/g, ' ') + ' ';
  if (/ nordex /.test(c) && /( mx | mex| mexico )/.test(c)) return 'NORDEX MX';
  if (/ nordex /.test(c)) return 'NORDEX';
  if (/ (siemens|gamesa|sgre) /.test(c)) return 'SIEMENS';
  if (/ (ge|vernova|general electric) /.test(c)) return 'GE';
  return 'PADRAO';
}

/* =====================================================================
   MOTOR DE REGRAS — função pura (sem planilha), para dar para testar.
   reg  = { 'rótulo da coluna': valor, ... }  (uma linha de "Reports EHS")
   ->     { perfil, itens:[{nivel, item, texto}] }
   ===================================================================== */
function botEhsAnalisar(reg) {
  var mapa = {};
  Object.keys(reg).forEach(function (k) { mapa[chaveNome(k)] = reg[k]; });

  /* valor por rótulo: exato; se não achar, pelo começo do rótulo */
  function v(rot) {
    var k = chaveNome(rot);
    if (k in mapa) return limpar(mapa[k]);
    for (var m in mapa) if (m.indexOf(k) === 0) return limpar(mapa[m]);
    return '';
  }
  function fotos(rot) {
    var m = v(rot).match(/(\d+)\s*foto/i);
    return m ? +m[1] : 0;
  }
  function eh(rot, valor) { return chaveNome(v(rot)) === chaveNome(valor); }
  function curta(t) { return chaveNome(t).replace(/[^a-z]/g, '').length < 8; }
  /* justificativa que na prática diz "não se aplica" (técnico marcou NÃO FEZ
     quando queria NÃO SE APLICA) -> vira OBS de marcação, não ATENÇÃO */
  function dizNA(t) {
    var k = chaveNome(t).replace(/[^a-z\/ ]/g, ' ').replace(/\s+/g, ' ').trim();
    return /^(n\/?a( |$)|nao se aplica|nao aplica|nao aplicavel|nao utiliz|nao vai ser utiliz|nao sera utiliz|nao necessari|nao houve|nao tem trabalho|nao estamos trabalhando|atividade em solo|trabalho (no|em) solo|atividade acesso por cordas)/.test(k);
  }
  function marcacao(nome, resp, just) {
    add('OBS', nome, 'Marcado "' + resp + '", mas a justificativa ("' + just
      + '") indica que não se aplica — provável marcação trocada no formulário.');
  }

  var chave = botPerfilDe(v('Cliente') || v('CLIENTE'));
  var P = BOT_PERFIS[chave];
  var itens = [];
  function add(nivel, item, texto) { itens.push({ nivel: nivel, item: item, texto: texto }); }

  /* ---- stand by: só registra ---- */
  if (eh('TEVE STAND BY?', 'Sim')) {
    var mot = v('MOTIVO DO STAND BY');
    add('INFO', 'Stand by', 'Report de stand by' + (mot ? ': "' + mot + '".' : ' sem motivo descrito.'));
    if (!mot || curta(mot)) add('OBS', 'Stand by', 'Motivo do stand by muito curto ou vazio — vale pedir detalhe ao supervisor.');
    return { perfil: chave, itens: itens };
  }

  /* ---- identificação ---- */
  var wtg = v('N° DE IDENTIFICAÇÃO DA WTG');
  if (!wtg) add('OBS', 'WTG', 'Número da WTG não preenchido.');

  var tecs = ['TECNICO 01', 'TECNICO 02', 'TECNICO 03'].filter(function (t) {
    return v(t) && !/\(matr/i.test(t);
  }).length;
  if (tecs < P.minTecnicos) {
    add(P.nivelEquipe, 'Equipe', 'Só ' + tecs + ' técnico(s) no report; '
      + (P.nivelEquipe === 'ATENÇÃO' ? P.nome + ' exige' : 'o recomendado é') + ' no mínimo '
      + P.minTecnicos + ' na frente de trabalho em altura.');
  }

  /* ---- DDS ---- */
  if (eh('HOUVE DDS?', 'Não')) {
    add('ATENÇÃO', 'DDS', 'DDS não realizado. Justificativa: "' + (v('JUSTIFICAR O DDS') || '—') + '".');
  } else if (eh('HOUVE DDS?', 'Sim') && !fotos('FOTO DA EQUIPE EM DDS')) {
    add('OBS', 'DDS', 'DDS marcado como feito, mas sem foto da equipe em DDS.');
  }

  /* ---- EPI básico ---- */
  if (!fotos('FOTO DA EQUIPE PORTANDO OS EPIS BASICOS')) add('OBS', 'EPI', 'Sem foto da equipe com EPIs básicos.');

  /* ---- LOTO ---- */
  if (eh('FOI FEITO BLOQUEIO DE MÁQUINA?', 'Não')) {
    var jl = v('JUSTIFICAR — BLOQUEIO DE MÁQUINA');
    if (dizNA(jl)) add('OBS', 'LOTO', 'Sem LOTO, justificado como "' + jl + '". Conferir se a atividade do dia realmente dispensava bloqueio.');
    else if (/cliente/.test(chaveNome(jl))) add('OBS', 'LOTO', 'LOTO informado como feito pelo cliente ("' + jl + '") — vale anexar o registro do cliente.');
    else add(P.lotoDiario ? 'ATENÇÃO' : 'OBS', 'LOTO',
      'Sem bloqueio de máquina (LOTO). Justificativa: "' + (jl || '—') + '".'
      + (P.lotoDiario ? ' ' + P.nome + ' controla LOTO todo dia.' : ''));
  } else if (eh('FOI FEITO BLOQUEIO DE MÁQUINA?', 'Sim')) {
    var faltaLoto = ['GROUND', 'ROTOR HUB', 'BULLON'].filter(function (p) {
      return !fotos('REGISTRO DO LOTO - ' + p);
    });
    if (faltaLoto.length) add('OBS', 'LOTO', 'LOTO marcado como feito, sem foto de: ' + faltaLoto.join(', ') + '.');
  }

  /* ---- PT / PTA / PDR ---- */
  if (!fotos('PERMISSÃO DE TRABALHO EM ALTURA (PTA)')) {
    add('ATENÇÃO', P.rotuloPT, 'Sem foto da ' + P.rotuloPT + '.');
  } else if (chave === 'GE' && fotos('PERMISSÃO DE TRABALHO EM ALTURA (PTA)') < 2) {
    add('OBS', P.rotuloPT, 'GE costuma receber PT e PDR separados; veio só 1 foto em PTA/PT/PDR — conferir se as duas estão na imagem.');
  }

  /* ---- PET / Multigás ---- */
  if (eh('PERMISSÃO DE TRABALHO EM ESPAÇO CONFINADO PET', 'NÃO FEZ') && dizNA(v('JUSTIFIQUE — PET'))) {
    marcacao('PET', 'NÃO FEZ', v('JUSTIFIQUE — PET'));
  } else if (eh('PERMISSÃO DE TRABALHO EM ESPAÇO CONFINADO PET', 'NÃO FEZ')) {
    add('ATENÇÃO', 'PET', 'PET marcada como "não fez". Justificativa: "' + (v('JUSTIFIQUE — PET') || '—') + '".');
  } else if (eh('PERMISSÃO DE TRABALHO EM ESPAÇO CONFINADO PET', 'SIM')) {
    if (!fotos('FOTO DA PET')) add('OBS', 'PET', 'PET marcada como feita, sem foto da PET.');
    if (P.bumpTest) add('OBS', 'Multigás', P.nome + ' pede bump test diário do multigás; a foto não comprova o teste — conferir.');
    if (!eh('EQUIPAMENTO MULTGAS FUNCIONANDO?', 'SIM')) {
      add('ATENÇÃO', 'Multigás', 'Houve espaço confinado (PET = SIM), mas o multigás veio como "'
        + (v('EQUIPAMENTO MULTGAS FUNCIONANDO?') || '—') + '".');
    }
  }
  var petSim = eh('PERMISSÃO DE TRABALHO EM ESPAÇO CONFINADO PET', 'SIM');
  if (eh('EQUIPAMENTO MULTGAS FUNCIONANDO?', 'NÃO') && !petSim && dizNA(v('JUSTIFIQUE — MULTGAS'))) {
    marcacao('Multigás', 'NÃO funcionando', v('JUSTIFIQUE — MULTGAS'));
  } else if (eh('EQUIPAMENTO MULTGAS FUNCIONANDO?', 'NÃO') && !petSim) {
    add('ATENÇÃO', 'Multigás', 'Multigás informado como NÃO funcionando. Justificativa: "' + (v('JUSTIFIQUE — MULTGAS') || '—') + '".');
  } else if (eh('EQUIPAMENTO MULTGAS FUNCIONANDO?', 'SIM') && !fotos('FOTO DO MULTGAS')) {
    add('OBS', 'Multigás', 'Multigás marcado como funcionando, sem foto do aparelho.');
  }

  /* ---- APR ---- */
  if (!fotos('ANALISE PRELIMINAR DE RISCO DA EXTREME WIND')) add('ATENÇÃO', 'APR', 'Sem foto da APR da Extreme Wind.');
  if (eh('FOI FEITA ANALISE PRELIMINAR DE RISCO DO CLIENTE?', 'Não')) {
    var ja = v('JUSTIFIQUE — APR DO CLIENTE');
    if (P.aprCliente) add('ATENÇÃO', 'APR cliente', P.nome + ' espera a APR/JSA do cliente no dia; veio "Não". Justificativa: "' + (ja || '—') + '".');
    else if (!ja || curta(ja)) add('OBS', 'APR cliente', 'APR do cliente não feita e justificativa vazia/curta.');
  } else if (eh('FOI FEITA ANALISE PRELIMINAR DE RISCO DO CLIENTE?', 'Sim') && !fotos('ANALISE PRELIMINAR DE RISCO DO CLIENTE')) {
    add('OBS', 'APR cliente', 'APR do cliente marcada como feita, sem foto.');
  }

  /* ---- registros fixos com foto ---- */
  [['REGISTRO DE FDS', 'FDS'], ['REGISTRO DO KIT DE PRIMEIRO SOCORROS', 'Kit 1º socorros/DEA'],
   ['REGISTRO DO EXTINTOR', 'Extintor'], ['SINALIZAÇÃO DE SEGURANÇA EXTERNO', 'Sinalização'],
   ['5S DO LOCAL DE TRABALHO', '5S']].forEach(function (r) {
    if (!fotos(r[0])) add('OBS', r[1], 'Sem foto de ' + r[1] + '.');
  });

  /* ---- elevador / talha ---- */
  function insp(pergunta, justif, fotoRot, nome, diaria) {
    var val = v(pergunta);
    if (chaveNome(val) === chaveNome('NÃO FEZ') && dizNA(v(justif))) {
      marcacao(nome, 'NÃO FEZ', v(justif));
    } else if (chaveNome(val) === chaveNome('NÃO FEZ')) {
      add(diaria ? 'ATENÇÃO' : 'OBS', nome, 'Inspeção de ' + nome.toLowerCase() + ' não feita. Justificativa: "'
        + (v(justif) || '—') + '".' + (diaria ? ' ' + P.nome + ' controla essa inspeção todo dia.' : ''));
    } else if (chaveNome(val) === 'sim' && !fotos(fotoRot)) {
      add('OBS', nome, 'Inspeção de ' + nome.toLowerCase() + ' marcada como feita, sem foto do registro.');
    }
  }
  insp('FOI FEITO INSP. DE ELEVADOR', 'JUSTIFICAR — INSP. DE ELEVADOR', 'REGISTRO DE INSP. DE ELEVADOR', 'Elevador', P.elevadorDiario);
  insp('INSPE. DA TALHA', 'JUSTIFICAR — INSPE. DA TALHA', 'REGISTRO DE INSP. DA TALHA', 'Talha', P.talhaDiaria);

  /* ---- visão geral ---- */
  Object.keys(mapa).forEach(function (k) {
    if (k.indexOf('visao geral') === 0 && chaveNome(mapa[k]) === 'nao conforme') {
      var pergunta = Object.keys(reg).filter(function (o) { return chaveNome(o) === k; })[0] || k;
      add('ATENÇÃO', 'Visão geral', 'NÃO CONFORME: ' + pergunta.replace(/^VISÃO GERAL\s*—\s*/i, ''));
    }
  });

  /* ---- assinaturas ---- */
  var faltaAss = [['TECNICO 01', 'ASSINATURA TÉC 01'], ['TECNICO 02', 'ASSINATURA TÉC 02'], ['TECNICO 03', 'ASSINATURA TÉC 03']]
    .filter(function (p) { return v(p[0]) && !v(p[1]); }).map(function (p) { return p[0]; });
  if (faltaAss.length) add('ATENÇÃO', 'Assinatura', 'Sem assinatura de: ' + faltaAss.join(', ') + '.');

  /* ---- prazo de envio ---- */
  var atraso = botHorasAtraso(v('Data'), mapa[chaveNome('Recebido_em')]);
  if (atraso != null && atraso > BOT_PRAZO_INTERNO_HORAS) {
    add('OBS', 'Prazo', 'Report enviado ' + Math.round(atraso / 24 * 10) / 10
      + ' dia(s) depois da data do report (prazo interno: ' + BOT_PRAZO_INTERNO_HORAS + 'h).');
  }

  /* ---- PDF ---- */
  if (!v('Link_PDF')) add('OBS', 'PDF', 'Report sem link do PDF no Dropbox.');

  return { perfil: chave, itens: itens };
}

/** Horas entre o fim do dia do report e o recebimento; null se não der para calcular. */
function botHorasAtraso(dataIso, recebido) {
  var d = String(normData(dataIso) || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!d) return null;
  var r;
  if (recebido instanceof Date) r = recebido;
  else {
    var m = String(recebido || '').match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})/);
    if (!m) return null;
    r = new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]);
  }
  var fimDoDia = new Date(+d[1], +d[2] - 1, +d[3], 23, 59);
  return (r - fimDoDia) / 3600000;
}

/** Texto curto para a célula: ATENÇÃO primeiro. */
function botTexto(itens) {
  var ordem = { 'ATENÇÃO': 0, 'OBS': 1, 'INFO': 2 };
  return itens.slice().sort(function (a, b) { return ordem[a.nivel] - ordem[b.nivel]; })
    .map(function (i) { return '[' + i.nivel + '] ' + i.item + ': ' + i.texto; }).join('\n');
}

/* =====================================================================
   PLANILHA
   ===================================================================== */
function botAba(props) {
  var ss = ehsAba(props).getParent();
  var nome = (props.getProperty('EHS_BOT_ABA') || BOT_ABA_PADRAO).trim();
  var sh = acharAbaFlex(ss, nome);
  if (!sh) {
    sh = ss.insertSheet(nome);
    sh.getRange(1, 1, 1, BOT_CAB.length).setValues([BOT_CAB]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.setColumnWidth(BOT_CAB.indexOf('Observacoes') + 1, 520);
  }
  return sh;
}

/** Linhas da aba Reports EHS como objetos {rótulo: valor}. */
function botLerReports(props) {
  var sh = ehsAba(props);
  if (sh.getLastRow() < 2) return [];
  var v = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
  var cab = v[0].map(function (c) { return String(c || '').trim(); });
  return v.slice(1).map(function (l) {
    var o = {};
    cab.forEach(function (c, i) { if (c && !(c in o)) o[c] = l[i]; });
    return o;
  }).filter(function (o) { return o.Protocolo; });
}

/**
 * Analisa os reports ainda não analisados. Report reenviado (substituído) some
 * da aba Reports EHS; a linha dele no bot fica marcada "Substituído".
 * forcar=true refaz tudo (mantém Conferido_por/Comentario de quem já tinha).
 */
function botEhsVarrer(forcar) {
  var props = PropertiesService.getScriptProperties();
  if (String(props.getProperty('EHS_BOT_DESLIGADO') || '').toUpperCase() === 'SIM') return { ok: true, desligado: true };

  var reports = botLerReports(props);
  var sh = botAba(props);
  var ix = {};
  BOT_CAB.forEach(function (c) { ix[c] = c; });
  var largura = Math.max(sh.getLastColumn(), BOT_CAB.length);
  var cab = sh.getRange(1, 1, 1, largura).getValues()[0].map(function (c) { return String(c || '').trim(); });
  function col(n) { return cab.indexOf(n); }

  var existentes = {};
  var linhas = sh.getLastRow() >= 2 ? sh.getRange(2, 1, sh.getLastRow() - 1, largura).getValues() : [];
  linhas.forEach(function (l, i) { existentes[String(l[col('Protocolo')])] = i; });

  var vivos = {};
  reports.forEach(function (r) { vivos[String(r.Protocolo)] = 1; });

  /* marca os substituídos */
  var mudou = false;
  linhas.forEach(function (l) {
    var p = String(l[col('Protocolo')]);
    if (p && !vivos[p] && l[col('Situacao')] !== 'Substituído por reenvio') {
      l[col('Situacao')] = 'Substituído por reenvio'; mudou = true;
    }
  });

  var agora = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm');
  var novas = [], feitos = 0;
  reports.forEach(function (r) {
    var p = String(r.Protocolo);
    var pos = existentes[p];
    if (pos != null && !forcar) return;
    var res;
    try { res = botEhsAnalisar(r); }
    catch (e) { res = { perfil: '?', itens: [{ nivel: 'INFO', item: 'Bot', texto: 'Não consegui analisar: ' + e }] }; }
    var at = res.itens.filter(function (i) { return i.nivel === 'ATENÇÃO'; }).length;
    var ob = res.itens.filter(function (i) { return i.nivel === 'OBS'; }).length;
    var linha = pos != null ? linhas[pos] : cab.map(function () { return ''; });
    function por(n, val) { if (col(n) >= 0) linha[col(n)] = val; }
    por('Protocolo', p);
    por('Analisado_em', agora + ' (' + BOT_VERSAO + ')');
    por('Data', normData(r.Data));
    por('Cliente', limpar(r.Cliente));
    por('Padrao', BOT_PERFIS[res.perfil] ? BOT_PERFIS[res.perfil].nome : res.perfil);
    por('Parque', limpar(r.Parque));
    por('WTG', limpar(r['N° DE IDENTIFICAÇÃO DA WTG']));
    por('Supervisor', limpar(r.Supervisor));
    por('Recebido_em', limpar(r.Recebido_em));
    por('Atencao', at);
    por('Obs', ob);
    por('Observacoes', (botTexto(res.itens) || 'Sem observações.').slice(0, 45000));
    por('Link_PDF', limpar(r.Link_PDF));
    if (!linha[col('Situacao')]) por('Situacao', 'Ativo');
    if (pos != null) mudou = true; else novas.push(linha);
    feitos++;
  });

  if (mudou && linhas.length) sh.getRange(2, 1, linhas.length, largura).setValues(linhas);
  if (novas.length) escreverBloco(sh, novas);
  return { ok: true, analisados: feitos, novos: novas.length };
}

/* =====================================================================
   GATILHOS
   ===================================================================== */
function botEhsGatilho() {
  var cache = CacheService.getScriptCache();
  if (cache.get('BOTEHS_RODANDO')) return;
  cache.put('BOTEHS_RODANDO', '1', 600);
  try { botEhsVarrer(false); }
  catch (e) { console.warn('Bot EHS: ' + e); }
  finally { cache.remove('BOTEHS_RODANDO'); }
}

function botEhsReanalisarTudo() {
  var r = botEhsVarrer(true);
  Logger.log(JSON.stringify(r));
}

function botEhsInstalar() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    var f = t.getHandlerFunction();
    if (f === 'botEhsGatilho' || f === 'botEhsResumoDiario') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('botEhsGatilho').timeBased().everyMinutes(30).create();
  ScriptApp.newTrigger('botEhsResumoDiario').timeBased().atHour(18).everyDays(1).create();
  Logger.log('Bot EHS instalado: varredura a cada 30 min e resumo diário às 18h.');
  botEhsGatilho();
}

/* =====================================================================
   RESUMO DIÁRIO (só se EHS_BOT_EMAILS estiver preenchida)
   Reports do dia + parques que mandaram nos últimos 7 dias e hoje não.
   ===================================================================== */
function botEhsResumoDiario() {
  var props = PropertiesService.getScriptProperties();
  var para = String(props.getProperty('EHS_BOT_EMAILS') || '').trim();
  if (!para || String(props.getProperty('EHS_BOT_DESLIGADO') || '').toUpperCase() === 'SIM') return;
  botEhsGatilho();

  var hoje = hojeIso();
  var sh = botAba(props);
  if (sh.getLastRow() < 2) return;
  var v = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
  var cab = v[0].map(String);
  function c(n) { return cab.indexOf(n); }
  var linhas = v.slice(1).filter(function (l) { return l[c('Situacao')] !== 'Substituído por reenvio'; });

  var doDia = linhas.filter(function (l) { return normData(l[c('Data')]) === hoje; });
  var limite = new Date(); limite.setDate(limite.getDate() - 7);
  var limIso = Utilities.formatDate(limite, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  var recentes = {};
  linhas.forEach(function (l) {
    var d = normData(l[c('Data')]);
    if (d >= limIso && d < hoje) recentes[l[c('Cliente')] + ' | ' + l[c('Parque')]] = 1;
  });
  doDia.forEach(function (l) { delete recentes[l[c('Cliente')] + ' | ' + l[c('Parque')]]; });
  var semReport = Object.keys(recentes).sort();

  var esc = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
  var html = '<div style="font-family:Arial,sans-serif;font-size:13px;color:#0f172a">'
    + '<h3 style="margin:0 0 6px">Bot EHS — observações de ' + esc(hoje.split('-').reverse().join('/')) + '</h3>'
    + '<p style="color:#64748b;margin:0 0 12px">Leitura automática para quem recebe os documentos. '
    + 'São só observações: nenhum técnico foi barrado.</p>';
  if (!doDia.length) html += '<p>Nenhum report recebido hoje até agora.</p>';
  doDia.sort(function (a, b) { return b[c('Atencao')] - a[c('Atencao')]; }).forEach(function (l) {
    html += '<div style="border:1px solid #e2e8f0;border-radius:6px;padding:8px 10px;margin:0 0 8px">'
      + '<b>' + esc(l[c('Cliente')]) + ' — ' + esc(l[c('Parque')]) + '</b> (WTG ' + esc(l[c('WTG')] || '—') + ') · '
      + l[c('Atencao')] + ' atenção, ' + l[c('Obs')] + ' obs'
      + (l[c('Link_PDF')] ? ' · <a href="' + esc(l[c('Link_PDF')]) + '">PDF</a>' : '')
      + '<pre style="white-space:pre-wrap;font-family:inherit;margin:6px 0 0">' + esc(l[c('Observacoes')]) + '</pre></div>';
  });
  var perfisDoDia = {};
  doDia.forEach(function (l) { perfisDoDia[botPerfilDe(l[c('Cliente')])] = 1; });
  Object.keys(perfisDoDia).forEach(function (k) {
    var P = BOT_PERFIS[k];
    if (!P || !P.lembretes.length) return;
    html += '<h4 style="margin:14px 0 4px">Lembretes ' + esc(P.nome) + ' (fora do report, entrega à parte)</h4><ul>'
      + P.lembretes.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>';
  });
  if (semReport.length) {
    html += '<h4 style="margin:14px 0 4px">Sem report hoje (mandaram nos últimos 7 dias)</h4><ul>'
      + semReport.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>';
  }
  html += '<p style="color:#94a3b8;font-size:11px">Bot EHS ' + BOT_VERSAO + ' — Extreme Wind. Não responda.</p></div>';

  MailApp.sendEmail({ to: para, subject: 'Bot EHS — observações do dia ' + hoje.split('-').reverse().join('/'),
                      htmlBody: html, name: 'Bot EHS — Extreme Wind' });
}

/** Diagnóstico: analisa os 5 últimos reports e mostra no log, sem gravar nada. */
function botEhsTestar() {
  var props = PropertiesService.getScriptProperties();
  var rs = botLerReports(props).slice(-5);
  rs.forEach(function (r) {
    var res = botEhsAnalisar(r);
    Logger.log(r.Protocolo + ' | ' + r.Cliente + ' -> ' + res.perfil + '\n' + (botTexto(res.itens) || 'Sem observações.'));
  });
}
