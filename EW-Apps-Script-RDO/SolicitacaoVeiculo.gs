/**
 * SOLICITAÇÃO DE VEÍCULO — desbloqueio do carro pelo app (22/12/2026)
 *
 * Arquivo separado do MESMO projeto do Apps Script do RDO (usa funções do
 * Code.gs e do Abastecimento.gs: validarToken, assinar, normMat, chaveNome,
 * projetoDaMatricula, lerMiniMasterCompleto, abSincronizar...).
 *
 * COMO FUNCIONA
 *   1. O técnico abre "Solicitação de Veículo" no app (solicitacao-veiculo/).
 *   2. A tela mostra as regras de liberação, espera 60 s e só então pede o
 *      "declaro que li e estou ciente". O servidor confere o tempo (desafio
 *      assinado em veiculoOpcoes) — não adianta burlar a tela.
 *   3. O técnico preenche destino, motivo, data e horários. Equipe, supervisor
 *      e solicitante saem do login; a placa só pode ser de um veículo do
 *      PARQUE DO PROJETO dele (aba SUPERVISORES x planilha da frota).
 *   4. veiculoSolicitar grava uma linha na aba SOLICITACOES_VEICULO (status
 *      PENDENTE). O BOT do WhatsApp (Chico Ventania) lê a fila (veiculoFila),
 *      manda a mensagem padrão no grupo, desbloqueia na Getrak e devolve o
 *      resultado (veiculoAtualizar). Quem aparece como "solicitante" no grupo
 *      é sempre o nome do login, nunca o que a tela mandar.
 *
 * MODO
 *   AUTO   pedido feito até as 18 h: o bot libera sozinho.
 *   FROTA  pedido feito depois das 18 h: o bot só avisa o grupo; a liberação
 *          depende do setor de frota (regra da empresa).
 *
 * TRAVA GERAL (nada funciona sem isto)
 *   Propriedade do script VEICULO_LIBERADO = SIM  (rodar liberarSolicitacaoVeiculo())
 *   Qualquer outro valor = bloqueado: o card do app fica cinza e o servidor
 *   recusa qualquer ação. bloquearSolicitacaoVeiculo() volta a travar.
 *
 * PROPRIEDADES DO SCRIPT
 *   VEICULO_LIBERADO     SIM libera / (vazio ou NAO) bloqueia
 *   VEICULO_BOT_SEGREDO  senha entre o Apps Script e o bot (criada por
 *                        instalarSolicitacaoVeiculo; copie para o .env do bot)
 *   VEICULO_SHEET_ID     planilha própria dos pedidos (criada por instalarSolicitacaoVeiculo)
 *   Opcionais: ABAST_FROTA_ARQUIVO / ABAST_FROTA_ABA (os mesmos do Abastecimento)
 *
 * PLANILHA PRÓPRIA (criada por instalarSolicitacaoVeiculo; id na propriedade VEICULO_SHEET_ID).
 *   Fica separada do RDO de propósito: o bot lê a fila a cada 30 s.
 *   Aba SOLICITACOES_VEICULO   uma linha por pedido (é também o histórico)
 *   VEICULO_VINCULOS       opcional: PARQUE | PLACA | FROTA | ATIVO (SIM/NAO).
 *                          Use para ligar uma placa a um projeto quando o nome
 *                          do parque na planilha da frota não bate com o do
 *                          projeto. Não precisa mexer em código.
 *
 * INSTALAÇÃO
 *   1. Cole este arquivo (Arquivo > + > Script, nome "SolicitacaoVeiculo").
 *   2. Cole o Code.gs e o Abastecimento.gs atualizados (2 linhas no Code.gs,
 *      1 bloco no Abastecimento.gs).
 *   3. Rode instalarSolicitacaoVeiculo()  -> cria as abas e o segredo do bot.
 *   4. Rode testarSolicitacaoVeiculo()    -> lista cada projeto e as placas.
 *   5. Implantar > Gerenciar implantações > editar > NOVA VERSÃO.
 *   6. Quando for liberar: liberarSolicitacaoVeiculo().
 */

var VC_ABA = 'SOLICITACOES_VEICULO';
var VC_ABA_VINC = 'VEICULO_VINCULOS';
var VC_PLANILHA_NOME = 'Solicitações de Veículo — Extreme Wind (app)';
var VC_TZ = 'America/Recife';
var VC_TZ_MX = 'America/Mexico_City';   /* carros do México (placa NC7493D): data e hora do pedido valem no relógio do México */
var VC_PLACA_RE = /^([A-Z]{3}[0-9][A-Z0-9][0-9]{2}|[A-Z]{2}[0-9]{4}[A-Z])$/;   /* Brasil (ABC1D23, ABC1234) ou México (NC7493D) */
var VC_REGRAS_VERSAO = '2026-12-23';
var VC_ESPERA_REGRAS_S = 60;          /* o balão do "declaro" só vale depois disto */
var VC_DESAFIO_MAX_S = 2 * 3600;      /* passou disto, o técnico lê as regras de novo */
var VC_HORA_INICIO = 6;               /* 23/12/2026: o técnico libera sozinho das 06:00 às 18:00 (relógio do país do carro) */
var VC_HORA_LIMITE = 18;              /* fora dessa janela a liberação é só do pessoal da administração */
var VC_DIAS_ADIANTE = 3;              /* data máxima do pedido: hoje + 3 dias */
var VC_MAX_POR_DIA = 5;               /* pedidos por matrícula no dia */
var VC_CAB = ['id', 'chave', 'criado_em', 'matricula', 'solicitante', 'cliente', 'equipe', 'supervisor',
              'placa', 'frota', 'data', 'saida', 'retorno', 'destino', 'motivo',
              'aceite_em', 'regras_versao', 'modo', 'status', 'detalhe', 'atualizado_em', 'liberado_em'];
var VC_STATUS_BOT = ['PROCESSANDO', 'LIBERADO', 'AGENDADO', 'AGUARDA_FROTA', 'FALHA', 'CANCELADO', 'RECUSADO', 'ENCERRADO'];
var VC_STATUS_ATIVOS = ['PENDENTE', 'PROCESSANDO', 'LIBERADO', 'AGENDADO', 'AGUARDA_FROTA'];

/* Texto único das regras: a tela mostra isto e o servidor grava a versão aceita. */
var VC_REGRAS = [
  'Fora da cidade e acima de 20 km: a solicitação é feita ao seu supervisor, que encaminha ao setor responsável. Esta ferramenta não vale nesses casos.',
  'Proibido o uso de bebidas alcoólicas e drogas.',
  'Proibido o uso do veículo por terceiros.',
  'Proibido dar carona.',
  'Respeite os limites de velocidade.',
  'Respeite os horários estipulados.',
  'Esta solicitação vale para o uso de até 20 km. Depois disso o veículo é bloqueado e uma nova solicitação é necessária para mais 20 km.',
  'A liberação automática por esta ferramenta vale das 06:00 às 18:00 (horário local do veículo). Fora desse horário a liberação é feita somente pelo pessoal da administração.',
  'Avarias e multas ocorridas no período da solicitação são de responsabilidade do solicitante.'
];
var VC_DECLARACAO = 'Declaro que li e estou ciente de todas as restrições acima e que o descumprimento de qualquer uma delas é de minha responsabilidade.';

/* ===================== roteamento ===================== */

function rotaVeiculo_(d) {
  switch (String(d.acao)) {
    case 'veiculoStatus':     return veiculoStatus();
    case 'veiculoOpcoes':     return veiculoOpcoes(d);
    case 'veiculoSolicitar':  return veiculoSolicitar(d);
    case 'veiculoMinhas':     return veiculoMinhas(d);
    case 'veiculoAdminStatus':  return veiculoAdminStatus(d);
    case 'veiculoAdminLista':   return veiculoAdminLista(d);
    case 'veiculoAdminComando': return veiculoAdminComando(d);
    /* só o bot (segredo): */
    case 'veiculoFila':       return veiculoFila(d);
    case 'veiculoAtualizar':  return veiculoAtualizar(d);
    case 'veiculoLinha':      return veiculoLinha(d);
    case 'veiculoEstado':     return veiculoEstado(d);
    case 'veiculoCmdFila':    return veiculoCmdFila(d);
    case 'veiculoCmdAtualizar': return veiculoCmdAtualizar(d);
  }
  return { ok: false, erro: 'Ação desconhecida: ' + d.acao };
}

/** GET (plano B por JSONP): só o que o navegador precisa. Ações do bot não entram. */
function rotaVeiculoGet_(p) {
  var a = String(p.acao);
  if (a === 'veiculoStatus') return veiculoStatus();
  if (a === 'veiculoOpcoes') return veiculoOpcoes({ token: p.token });
  if (a === 'veiculoMinhas') return veiculoMinhas({ token: p.token });
  if (a === 'veiculoAdminStatus') return veiculoAdminStatus({ token: p.token });
  if (a === 'veiculoAdminLista') return veiculoAdminLista({ token: p.token });
  if (a === 'veiculoAdminComando') return veiculoAdminComando({ token: p.token, comando: p.comando, placas: p.placas, protocolo: p.protocolo });
  if (a === 'veiculoSolicitar') {
    return veiculoSolicitar({
      token: p.token, chave: p.chave, desafio: p.desafio, placa: p.placa, data: p.data, saida: p.saida,
      retorno: p.retorno, destino: p.destino, motivo: p.motivo, aceite: p.aceite, dentroLimite: p.dentroLimite
    });
  }
  return { ok: false, erro: 'Ação não disponível por GET.' };
}

/* ===================== trava geral ===================== */

function vcLiberado_() {
  var v = String(PropertiesService.getScriptProperties().getProperty('VEICULO_LIBERADO') || '').trim().toUpperCase();
  return v === 'SIM' || v === 'TRUE' || v === '1';
}

/** Público (sem token): o card do menu pergunta isto para saber se destrava. */
function veiculoStatus() {
  return { ok: true, liberado: vcLiberado_() };
}

function liberarSolicitacaoVeiculo() {
  PropertiesService.getScriptProperties().setProperty('VEICULO_LIBERADO', 'SIM');
  Logger.log('Solicitação de veículo LIBERADA. O card destrava em até 5 minutos (cache do app).');
}

function bloquearSolicitacaoVeiculo() {
  PropertiesService.getScriptProperties().setProperty('VEICULO_LIBERADO', 'NAO');
  Logger.log('Solicitação de veículo BLOQUEADA. O servidor já recusa tudo; o card fica cinza em até 5 minutos.');
}

/* ===================== utilidades ===================== */

function vcAgora_() { return new Date(); }
function vcFmt_(d, f) { return Utilities.formatDate(d, VC_TZ, f); }
function vcHoje_() { return vcFmt_(vcAgora_(), 'yyyy-MM-dd'); }
function vcEhMexico_(placa) { return /^[A-Z]{2}[0-9]{4}[A-Z]$/.test(vcPlaca_(placa)); }
function vcTzDaPlaca_(placa) { return vcEhMexico_(placa) ? VC_TZ_MX : VC_TZ; }
function vcFmtTz_(d, f, tz) { return Utilities.formatDate(d, tz || VC_TZ, f); }
function vcBool_(v) { return v === true || v === 'true' || v === '1' || v === 1 || v === 'sim' || v === 'SIM'; }
function vcTxt_(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 200); }
/* Texto livre (destino/motivo): sem quebra de linha e sem = + - @ no começo (a planilha leria como fórmula). */
function vcLivre_(v, max) { return vcTxt_(v, max).replace(/^[=+\-@\s]+/, ''); }

function vcSessao_(dados) {
  var sess = validarToken(dados && dados.token);
  if (!sess.ok) {
    return { ok: false, sessao: false,
             erro: sess.expirado ? 'Sessão expirada. Faça login novamente.' : 'Sessão inválida. Faça login novamente.' };
  }
  return { ok: true, mat: normMat(sess.mat) };
}

function vcNomeDaMat_(mat) {
  var nome = '';
  try {
    lerMiniMasterCompleto().forEach(function (t) { if (!nome && normMat(t.mat) === mat) nome = t.nome; });
  } catch (e) { /* sem mini master */ }
  return nome;
}

/** Chave do parque, em duas formas (a planilha da frota ora perde o acento — "S\uFFFDO VITOR" —, ora o traz sem acento — "CAJUINA"):
 *  modo 0 = letra acentuada e \uFFFD SAEM da chave; modo 1 = acento só vira a letra comum. Os parques casam se QUALQUER chave bater.
 *  Também saem o /UF, "(...)", EQ/EQUIPE, MCU (tipo de equipe) e CONSTRUÇÃO:
 *  "LDV MCU 1" = "LDV 1/PI", "CAJUÍNA CONSTRUÇÃO 1" = "CAJUINA 1/RN", "SÃO VITOR 2/BA" = "São Vitor 2". */
function vcChaveParque_(s, modo) {
  var t = String(s == null ? '' : s).replace(modo === 1 ? /\uFFFD/g : /[\uFFFD\u00C0-\u017F]/g, '');
  t = chaveNome(t);
  t = t.replace(/\([^)]*\)/g, ' ').replace(/\/[a-z]{2,4}\b/g, ' ');
  t = t.toUpperCase().replace(/\b(EQ|EQP|EQUIPE|MCU)\b\.?/g, ' ').replace(/\bCONSTRU\w*/g, ' ');
  return t.replace(/[^A-Z0-9]+/g, '');
}
function vcParqueBate_(a, b) {
  var x = [vcChaveParque_(a, 0), vcChaveParque_(a, 1)], y = [vcChaveParque_(b, 0), vcChaveParque_(b, 1)];
  return x.some(function (k) { return k && y.indexOf(k) >= 0; });
}

/* Erros de digitação conhecidos na planilha da frota: placa da planilha -> placa real (a da Getrak). Corrija também na planilha. */
var VC_PLACAS_CORRIGIDAS = { TEN7D05: 'TEN7D85' };
function vcPlacaOk_(v) { var p = vcPlaca_(v); return VC_PLACAS_CORRIGIDAS[p] || p; }

var VC_STOP_NOME = { DE: 1, DA: 1, DO: 1, DOS: 1, DAS: 1, E: 1 };
/** Grafias parecidas viram a mesma (VICTOR = VITOR, PH = F, W = V, Y = I...). */
function vcFoneto_(w) { return w.replace(/PH/g, 'F').replace(/CT/g, 'T').replace(/TH/g, 'T').replace(/W/g, 'V').replace(/Y/g, 'I').replace(/H/g, '').replace(/([A-Z])\1+/g, '$1'); }
function vcTokensNome_(s) {
  return chaveNome(s).toUpperCase().replace(/[^A-Z ]+/g, ' ').split(/\s+/)
    .filter(function (x) { return x && !VC_STOP_NOME[x]; }).map(vcFoneto_).filter(function (x) { return x.length > 1; });
}
/** O condutor da frota ("SAMUEL SANTOS", "LENNON", "FRANCISCO ÁVILA") é este técnico do RDO ("SAMUEL SANTOS ARAUJO")? */
function vcNomeBate_(condutor, tecnico) {
  var c = vcTokensNome_(condutor), m = vcTokensNome_(tecnico);
  if (!c.length || !m.length) return false;
  if (c.length === 1) return m[0] === c[0] || (c[0].length >= 5 && m.indexOf(c[0]) >= 0);   /* um nome só: o primeiro nome do técnico (ou nome/sobrenome incomum) */
  return c.every(function (x) { return m.indexOf(x) >= 0; });
}

function vcPlaca_(v) { return String(v == null ? '' : v).toUpperCase().replace(/[^A-Z0-9]/g, ''); }

/** "EXTREME WIND 12" (cartão) -> "EW 12". Sem número no cartão, usa a coluna Frota. */
function vcRotuloFrota_(frota, cartao) {
  var m = /EXTREME\s*WIND\s*(\d+)/i.exec(String(cartao || ''));
  if (m) return 'EW ' + m[1];
  var f = vcTxt_(frota, 30);
  return f;
}

/* ===================== frota por parque ===================== */

/** Lista da planilha da frota (sem cartão e sem senha). Vem do cache do Abastecimento. */
function vcListaFrota_() {
  var cache = CacheService.getScriptCache();
  function ler() {
    var gen = cache.get(AB_PFX + 'GEN');
    if (!gen) return null;
    var j = cache.get(AB_PFX + gen + '_LISTA');
    return j ? JSON.parse(j) : null;
  }
  var lista = ler();
  if (!lista) {
    var r = abSincronizar(true);
    if (r && r.ocupado) throw new Error('A planilha da frota está sendo atualizada. Tente de novo em 1 minuto.');
    lista = ler();
  }
  if (!lista) throw new Error('Não consegui ler a planilha da frota agora.');
  return lista;
}

function vcVinculos_() {
  var out = [];
  try {
    var sh = vcPlanilha_(false).getSheetByName(VC_ABA_VINC);
    if (!sh || sh.getLastRow() < 2) return out;
    var v = sh.getDataRange().getValues();
    var cab = v[0].map(function (x) { return chaveNome(x); });
    var col = function (t) { for (var c = 0; c < cab.length; c++) if (cab[c].indexOf(t) === 0) return c; return -1; };
    var iPq = col('parque'), iPl = col('placa'), iFr = col('frota'), iAt = col('ativo');
    if (iPq < 0 || iPl < 0) return out;
    for (var r = 1; r < v.length; r++) {
      var placa = vcPlaca_(v[r][iPl]), parque = vcTxt_(v[r][iPq], 80);
      if (!placa || !parque) continue;
      if (iAt >= 0 && String(v[r][iAt]).trim() !== '' && chaveNome(v[r][iAt]) !== 'sim') continue;
      out.push({ placa: placa, parque: parque, frota: iFr >= 0 ? vcTxt_(v[r][iFr], 30) : '' });
    }
  } catch (e) { Logger.log('VEICULO_VINCULOS ignorada: ' + e.message); }
  return out;
}

/** Veículos que o parque do projeto pode usar: [{placa, frota, condutor}]. */
function vcVeiculosDoParque_(parque) {
  var vistos = {}, out = [];
  var frota = vcListaFrota_();
  frota.forEach(function (v) {
    var placa = vcPlacaOk_(v.p);
    /* só placa do Brasil ou do México (formatos que a Getrak e o bot conhecem) */
    if (!placa || vistos[placa] || !VC_PLACA_RE.test(placa) || !vcParqueBate_(v.q, parque)) return;
    vistos[placa] = 1;
    out.push({ placa: placa, frota: vcRotuloFrota_(v.f, v.e ? 'EXTREME WIND ' + v.e : ''), condutor: vcTxt_(v.c, 60) });
  });
  vcVinculos_().forEach(function (vi) {
    if (!vcParqueBate_(vi.parque, parque) || vistos[vi.placa]) return;
    vistos[vi.placa] = 1;
    var base = null;
    frota.forEach(function (v) { if (!base && vcPlacaOk_(v.p) === vi.placa) base = v; });
    out.push({ placa: vi.placa, frota: vi.frota || (base ? vcRotuloFrota_(base.f, base.e ? 'EXTREME WIND ' + base.e : '') : ''),
               condutor: base ? vcTxt_(base.c, 60) : '' });
  });
  return out;
}

/** Veículos que o técnico pode pedir: os do PARQUE do projeto (planilha da frota) + os cujo CONDUTOR é um técnico da equipe
 *  no RDO (o nome casa) + os da aba VEICULO_VINCULOS. Placa estrangeira fica de fora. */
function vcVeiculosDoProjeto_(proj) {
  var out = vcVeiculosDoParque_(proj.parque), vistos = {};
  out.forEach(function (v) { vistos[v.placa] = 1; });
  var nomes = (proj.equipe || []).map(function (e) { return e && e.nome; }).filter(Boolean);
  if (!nomes.length) return out;
  vcListaFrota_().forEach(function (v) {
    var placa = vcPlacaOk_(v.p);
    if (!placa || vistos[placa] || !VC_PLACA_RE.test(placa) || !v.c) return;
    if (!nomes.some(function (n) { return vcNomeBate_(v.c, n); })) return;
    vistos[placa] = 1;
    out.push({ placa: placa, frota: vcRotuloFrota_(v.f, v.e ? 'EXTREME WIND ' + v.e : ''), condutor: vcTxt_(v.c, 60) });
  });
  return out;
}

/* ===================== planilha ===================== */

/** Planilha PRÓPRIA da Solicitação de Veículo (propriedade VEICULO_SHEET_ID). O bot consulta a fila a cada
 *  30 s; por isso não usa a planilha grande do RDO (que chegou a estourar o tempo do serviço Planilhas). */
function vcPlanilha_(criar) {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('VEICULO_SHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  if (!criar) throw new Error('A planilha das solicitações ainda não foi criada. Rode instalarSolicitacaoVeiculo().');
  var ss = SpreadsheetApp.create(VC_PLANILHA_NOME);
  props.setProperty('VEICULO_SHEET_ID', ss.getId());
  return ss;
}

function vcAba_(criar) {
  var ss = vcPlanilha_(criar);
  var sh = ss.getSheetByName(VC_ABA);
  if (!sh && criar) {
    var padrao = ss.getSheets()[0];
    if (padrao && ss.getSheets().length === 1 && padrao.getLastRow() === 0) { sh = padrao; sh.setName(VC_ABA); }   /* aproveita a aba vazia de uma planilha nova */
    else sh = ss.insertSheet(VC_ABA);
    sh.getRange(1, 1, 1, VC_CAB.length).setValues([VC_CAB]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  if (!sh) throw new Error('Aba ' + VC_ABA + ' não existe. Rode instalarSolicitacaoVeiculo().');
  return sh;
}

function vcLinhas_(sh) {
  if (sh.getLastRow() < 2) return [];
  var v = sh.getRange(1, 1, sh.getLastRow(), VC_CAB.length).getValues();
  var out = [];
  for (var r = 1; r < v.length; r++) {
    var o = { _linha: r + 1 };
    for (var c = 0; c < VC_CAB.length; c++) o[VC_CAB[c]] = String(v[r][c] == null ? '' : v[r][c]);
    if (o.id) out.push(o);
  }
  return out;
}

function vcPublica_(o) {
  return { id: o.id, criado_em: o.criado_em, equipe: o.equipe, placa: o.placa, frota: o.frota, data: o.data,
           saida: o.saida, retorno: o.retorno, destino: o.destino, motivo: o.motivo, modo: o.modo,
           status: o.status, detalhe: o.detalhe, atualizado_em: o.atualizado_em };
}

/* ===================== ação: veiculoOpcoes ===================== */

function veiculoOpcoes(dados) {
  if (!vcLiberado_()) return { ok: false, bloqueado: true, erro: 'A Solicitação de Veículo ainda não foi liberada.' };
  var s = vcSessao_(dados);
  if (!s.ok) return s;

  var proj = projetoDaMatricula(s.mat);
  var agora = vcAgora_();
  var base = {
    ok: true, mat: s.mat, nome: vcNomeDaMat_(s.mat),
    hoje: vcHoje_(), agora: vcFmt_(agora, 'HH:mm'), horaLimite: VC_HORA_LIMITE, horaInicio: VC_HORA_INICIO,
    diasAdiante: VC_DIAS_ADIANTE, regrasVersao: VC_REGRAS_VERSAO, regras: VC_REGRAS, declaracao: VC_DECLARACAO,
    espera: VC_ESPERA_REGRAS_S
  };
  if (!proj) {
    base.projeto = null;
    base.veiculos = [];
    base.aviso = 'Você não está em nenhum projeto em andamento. Fale com o seu supervisor.';
    return base;
  }
  var veiculos = [];
  try { veiculos = vcVeiculosParaTecnico_(proj); }
  catch (e) { return { ok: false, erro: String(e && e.message || e) }; }

  var meusV = veiculos.filter(function (v) { return v.meu; });
  if (meusV.length && meusV.every(function (v) { return vcEhMexico_(v.placa); })) {   /* equipe do México: a tela usa o relógio de lá */
    base.hoje = vcFmtTz_(agora, 'yyyy-MM-dd', VC_TZ_MX); base.agora = vcFmtTz_(agora, 'HH:mm', VC_TZ_MX); base.fuso = VC_TZ_MX; base.pais = 'MX';
  }
  var ts = String(Math.floor(agora.getTime() / 1000));
  base.desafio = ts + '.' + assinar('vc|' + s.mat + '|' + ts);
  base.projeto = { cliente: proj.cliente, equipe: proj.parque, supervisor: proj.supervisor };
  base.veiculos = veiculos;
  if (!veiculos.length) base.aviso = 'Não há veículo cadastrado em nenhum projeto ativo. Avise o setor de frota.';
  base.minhas = vcMinhas_(s.mat);
  return base;
}

function vcDesafioOk_(desafio, mat) {
  var p = String(desafio || '').split('.');
  if (p.length !== 2 || !/^\d{9,11}$/.test(p[0])) return { ok: false, erro: 'Leia as regras de novo para continuar.' };
  if (assinar('vc|' + mat + '|' + p[0]) !== p[1]) return { ok: false, erro: 'Leia as regras de novo para continuar.' };
  var idade = Math.floor(vcAgora_().getTime() / 1000) - Number(p[0]);
  if (idade < VC_ESPERA_REGRAS_S - 3) {
    return { ok: false, erro: 'Aguarde o fim da leitura das regras (' + VC_ESPERA_REGRAS_S + ' segundos) antes de enviar.' };
  }
  if (idade > VC_DESAFIO_MAX_S) return { ok: false, vencido: true, erro: 'Passou muito tempo. Leia as regras de novo para continuar.' };
  return { ok: true };
}

/* ===================== ação: veiculoSolicitar ===================== */

function veiculoSolicitar(d) {
  if (!vcLiberado_()) return { ok: false, bloqueado: true, erro: 'A Solicitação de Veículo ainda não foi liberada.' };
  var s = vcSessao_(d);
  if (!s.ok) return s;
  function falha(m, extra) { var o = { ok: false, erro: m }; if (extra) for (var k in extra) o[k] = extra[k]; return o; }

  var ch = vcDesafioOk_(d.desafio, s.mat);
  if (!ch.ok) return falha(ch.erro, { releia: true });
  if (!vcBool_(d.aceite)) return falha('É preciso declarar que leu e está ciente das restrições.');
  if (!vcBool_(d.dentroLimite)) {
    return falha('Fora da cidade ou acima de 20 km a solicitação é feita ao seu supervisor, não por aqui.');
  }

  var chave = vcTxt_(d.chave, 60);
  var data = vcTxt_(d.data, 10), saida = vcTxt_(d.saida, 5), retorno = vcTxt_(d.retorno, 5);
  var destino = vcLivre_(d.destino, 120), motivo = vcLivre_(d.motivo, 160), placa = vcPlaca_(d.placa);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return falha('Informe a data.');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(saida)) return falha('Informe o horário de saída.');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(retorno)) return falha('Informe o horário de retorno.');
  if (retorno <= saida) return falha('O horário de retorno precisa ser depois do de saída (no mesmo dia).');
  if (destino.length < 3) return falha('Informe o destino.');
  if (motivo.length < 3) return falha('Informe o motivo.');
  if (!placa) return falha('Escolha o veículo.');

  var tzV = vcTzDaPlaca_(placa);   /* data e hora do pedido no relógio do país do veículo (México = hora do México) */
  var agora = vcAgora_(), hoje = vcFmtTz_(agora, 'yyyy-MM-dd', tzV);
  var limite = vcFmtTz_(new Date(agora.getTime() + VC_DIAS_ADIANTE * 86400000), 'yyyy-MM-dd', tzV);
  if (data < hoje) return falha('A data não pode ser anterior a hoje.');
  if (data > limite) return falha('A data pode ser, no máximo, daqui a ' + VC_DIAS_ADIANTE + ' dias.');
  if (data === hoje && retorno <= vcFmtTz_(agora, 'HH:mm', tzV)) return falha('O horário de retorno já passou.');

  var proj = projetoDaMatricula(s.mat);
  if (!proj) return falha('Você não está em nenhum projeto em andamento. Fale com o seu supervisor.');
  var veiculos;
  try { veiculos = vcVeiculosParaTecnico_(proj); } catch (e) { return falha(String(e && e.message || e)); }
  var veic = null;
  veiculos.forEach(function (v) { if (v.placa === placa) veic = v; });
  if (!veic) return falha('Esse veículo não está cadastrado em nenhum projeto ativo.');

  var lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (e) { return falha('Servidor ocupado. Tente de novo em instantes.'); }
  try {
    var sh = vcAba_(true);
    var linhas = vcLinhas_(sh);
    /* repetição do mesmo envio (resposta perdida no celular): devolve o que já existe */
    if (chave) {
      var igual = linhas.filter(function (o) { return o.chave === chave && o.matricula === s.mat; })[0];
      if (igual) return { ok: true, repetido: true, id: igual.id, modo: igual.modo, status: igual.status };
    }
    var doDia = linhas.filter(function (o) { return o.matricula === s.mat && o.criado_em.slice(0, 10) === vcHoje_().split('-').reverse().join('/'); });
    if (doDia.length >= VC_MAX_POR_DIA) return falha('Limite de ' + VC_MAX_POR_DIA + ' solicitações por dia atingido.');
    var ativa = linhas.filter(function (o) {
      return o.placa === placa && o.data === data && VC_STATUS_ATIVOS.indexOf(o.status) >= 0;
    })[0];
    if (ativa) return falha('Já existe uma solicitação ativa para esta placa nesta data (protocolo ' + ativa.id + ').');

    var modo = vcDentroDoHorario_(Number(vcFmtTz_(agora, 'H', tzV))) ? 'AUTO' : 'FROTA';   /* 06:00–18:00: libera sozinho; fora disso só a administração */
    var id = 'VC-' + vcFmt_(agora, 'yyMMdd-HHmmss') + '-' + Utilities.getUuid().slice(0, 3).toUpperCase();
    var nome = vcNomeDaMat_(s.mat) || ('matrícula ' + s.mat);
    var lin = {
      id: id, chave: chave, criado_em: vcFmt_(agora, 'dd/MM/yyyy HH:mm:ss'), matricula: s.mat, solicitante: nome,
      cliente: proj.cliente, equipe: proj.parque, supervisor: proj.supervisor, placa: placa, frota: veic.frota,
      data: data, saida: saida, retorno: retorno, destino: destino, motivo: motivo,
      aceite_em: vcFmt_(agora, 'dd/MM/yyyy HH:mm:ss'), regras_versao: VC_REGRAS_VERSAO, modo: modo,
      status: 'PENDENTE', detalhe: '', atualizado_em: vcFmt_(agora, 'dd/MM/yyyy HH:mm:ss'), liberado_em: ''
    };
    var proxima = Math.max(sh.getLastRow() + 1, 2);
    sh.getRange(proxima, 1, 1, VC_CAB.length).setNumberFormat('@')
      .setValues([VC_CAB.map(function (c) { return lin[c]; })]);
    return { ok: true, id: id, modo: modo, status: 'PENDENTE', equipe: proj.parque, placa: placa, frota: veic.frota };
  } finally {
    lock.releaseLock();
  }
}

/* ===================== ação: veiculoMinhas ===================== */

function vcMinhas_(mat) {
  var sh;
  try { sh = vcAba_(false); } catch (e) { return []; }   /* aba ainda não criada: lista vazia */
  return vcLinhas_(sh).filter(function (o) { return o.matricula === mat; })
    .sort(function (a, b) { return b._linha - a._linha; }).slice(0, 8).map(vcPublica_);
}

function veiculoMinhas(dados) {
  var s = vcSessao_(dados);
  if (!s.ok) return s;
  if (!vcLiberado_()) return { ok: false, bloqueado: true, erro: 'A Solicitação de Veículo ainda não foi liberada.' };
  try { return { ok: true, minhas: vcMinhas_(s.mat) }; }
  catch (e) { return { ok: true, minhas: [] }; }
}

/* ===================== ações do BOT (segredo) ===================== */

function vcSegredoOk_(d) {
  var esperado = String(PropertiesService.getScriptProperties().getProperty('VEICULO_BOT_SEGREDO') || '');
  var enviado = String(d && d.segredo || '');
  if (!esperado || esperado.length < 16 || enviado.length !== esperado.length) return false;
  var dif = 0;
  for (var i = 0; i < esperado.length; i++) dif |= esperado.charCodeAt(i) ^ enviado.charCodeAt(i);
  return dif === 0;
}

/** Pedidos PENDENTES (e PROCESSANDO esquecidos há mais de 10 min). O bot trata um por um. */
function veiculoFila(d) {
  if (!vcSegredoOk_(d)) return { ok: false, erro: 'Não autorizado.' };
  if (!vcLiberado_()) return { ok: true, liberado: false, fila: [] };
  var sh = vcAba_(true);
  var linhas = vcLinhas_(sh), agora = vcAgora_().getTime(), fila = [];
  linhas.forEach(function (o) {
    if (o.status === 'PENDENTE') { fila.push(o); return; }
    if (o.status === 'PROCESSANDO') {
      var m = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2}):(\d{2})$/.exec(o.atualizado_em);
      var quando = m ? new Date(Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4] + 3, +m[5], +m[6])).getTime() : 0;
      if (agora - quando > 10 * 60000) { o.reprocessar = true; fila.push(o); }
    }
  });
  return { ok: true, liberado: true, fila: fila.slice(0, 10).map(function (o) {
    var p = {}; VC_CAB.forEach(function (c) { p[c] = o[c]; });
    p.reprocessar = !!o.reprocessar;
    return p;
  }) };
}

/** O bot informa o andamento: status, detalhe e (se liberou) o horário. */
function veiculoAtualizar(d) {
  if (!vcSegredoOk_(d)) return { ok: false, erro: 'Não autorizado.' };
  var status = String(d.status || '').toUpperCase();
  if (VC_STATUS_BOT.indexOf(status) < 0) return { ok: false, erro: 'Status inválido: ' + status };
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = vcAba_(false);
    var alvo = vcLinhas_(sh).filter(function (o) { return o.id === String(d.id || ''); })[0];
    if (!alvo) return { ok: false, erro: 'Protocolo não encontrado.' };
    var agora = vcFmt_(vcAgora_(), 'dd/MM/yyyy HH:mm:ss');
    var iSt = VC_CAB.indexOf('status') + 1, iDe = VC_CAB.indexOf('detalhe') + 1,
        iAt = VC_CAB.indexOf('atualizado_em') + 1, iLi = VC_CAB.indexOf('liberado_em') + 1;
    sh.getRange(alvo._linha, iSt).setValue(status);
    sh.getRange(alvo._linha, iDe).setNumberFormat('@').setValue(vcTxt_(d.detalhe, 400));
    sh.getRange(alvo._linha, iAt).setNumberFormat('@').setValue(agora);
    if (status === 'LIBERADO') sh.getRange(alvo._linha, iLi).setNumberFormat('@').setValue(agora);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

/** Uma linha pelo protocolo (para o bot conferir o que já aconteceu). */
function veiculoLinha(d) {
  if (!vcSegredoOk_(d)) return { ok: false, erro: 'Não autorizado.' };
  var o = vcLinhas_(vcAba_(false)).filter(function (x) { return x.id === String(d.id || ''); })[0];
  return o ? { ok: true, linha: o } : { ok: false, erro: 'Protocolo não encontrado.' };
}

/* ===================== instalação e testes (rodar à mão) ===================== */

function instalarSolicitacaoVeiculo() {
  vcAba_(true);
  var ss = vcPlanilha_(true);
  if (!ss.getSheetByName(VC_ABA_VINC)) {
    var v = ss.insertSheet(VC_ABA_VINC);
    v.getRange(1, 1, 1, 4).setValues([['PARQUE', 'PLACA', 'FROTA', 'ATIVO']]).setFontWeight('bold');
    v.getRange(2, 1, 1, 4).setValues([['(exemplo) São Vitor 2', 'UWD1H88', 'EW 12', 'NAO']]);
    v.setFrozenRows(1);
  }
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('VEICULO_BOT_SEGREDO')) {
    props.setProperty('VEICULO_BOT_SEGREDO', Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''));
  }
  if (!props.getProperty('VEICULO_LIBERADO')) props.setProperty('VEICULO_LIBERADO', 'NAO');
  Logger.log('Instalado. Planilha: ' + ss.getUrl());
  Logger.log('Abas: ' + VC_ABA + ' (histórico dos pedidos) e ' + VC_ABA_VINC + ' (ligações manuais placa x parque).');
  Logger.log('VEICULO_LIBERADO = ' + props.getProperty('VEICULO_LIBERADO') + ' (rode liberarSolicitacaoVeiculo() só quando for liberar).');
  Logger.log('Segredo do bot: rode mostrarSegredoBotVeiculo() e copie para o .env do bot (VEICULO_SEGREDO).');
}

/** Mostra o segredo só no registro de execução (quem tem acesso ao editor já pode ler as propriedades). */
function mostrarSegredoBotVeiculo() {
  Logger.log('VEICULO_SEGREDO=' + PropertiesService.getScriptProperties().getProperty('VEICULO_BOT_SEGREDO'));
}

/** Para cada projeto em andamento, mostra as placas ligadas ao parque. Aponta o que não bateu. */
function testarSolicitacaoVeiculo() {
  var hoje = hojeIso(), vistos = {}, semVeiculo = [];
  var lista = lerProjetos();
  Logger.log('Planilha da frota: ' + vcListaFrota_().length + ' veículo(s) com placa.');
  lista.forEach(function (p) {
    if (!projetoAtivo(p, hoje)) return;
    var k = p.cliente + '|' + p.parque;
    if (vistos[k]) return;
    vistos[k] = 1;
    var pr = null; try { pr = projetoDaMatricula(p.mats[0], hoje); } catch (e0) { /* sem nomes */ }
    var v = pr ? vcVeiculosDoProjeto_(pr) : vcVeiculosDoParque_(p.parque);
    Logger.log(p.cliente + ' / ' + p.parque + ' (equipe ' + p.mats.length + ') -> ' +
      (v.length ? v.map(function (x) { return x.placa + ' [' + (x.frota || 'sem frota') + ']'; }).join(', ') : 'NENHUM VEÍCULO'));
    if (!v.length) semVeiculo.push(p.parque);
  });
  if (semVeiculo.length) {
    Logger.log('ATENÇÃO — projetos sem veículo (ajuste o nome do parque na planilha da frota ou use a aba ' + VC_ABA_VINC + '): ' + semVeiculo.join(' | '));
  }
  Logger.log('Liberado agora? ' + (vcLiberado_() ? 'SIM' : 'NAO'));
}


/* ===================== CONTROLE DE FROTA PELA ADMINISTRAÇÃO (23/12/2026) =====================
   Quem tem cargo ADMINISTRATIVO na mini master vê todos os carros da Getrak e bloqueia/desbloqueia pelo portal.
   Fluxo: portal -> veiculoAdminComando -> linha PENDENTE em COMANDOS_FROTA -> o bot (veiculoCmdFila) executa na Getrak
   -> veiculoCmdAtualizar. A situação dos carros vem do bot (veiculoEstado), que lê a Getrak a cada 10 min.
   Técnico: libera sozinho das 06:00 às 18:00 (relógio do país do carro) qualquer carro de projeto ativo; fora disso, só a administração. */
var VC_ABA_CMD = 'COMANDOS_FROTA';
var VC_CAB_CMD = ['id', 'criado_em', 'matricula', 'nome', 'acao', 'placa', 'protocolo', 'status', 'detalhe', 'atualizado_em'];
var VC_STATUS_CMD = ['PENDENTE', 'PROCESSANDO', 'EXECUTADO', 'FALHA'];
var VC_ABA_EST = 'ESTADO_FROTA';
var VC_CAB_EST = ['placa', 'motorista', 'projeto', 'bloqueado', 'ignicao', 'velocidade', 'atualizado_em', 'estado', 'lido_em'];
var VC_ADMIN_MAX_PLACAS = 30;

/** Hora cheia (0–23) dentro da janela em que o técnico libera sozinho? */
function vcDentroDoHorario_(hora) { return hora >= VC_HORA_INICIO && hora < VC_HORA_LIMITE; }

/* ---------- quem é administrativo (cargo na mini master) ---------- */
/* 23/12/2026 (regra do usuário): administrativo = COLUNA C da mini master ("RESUMO CHICO VENTANIA") com ADMINISTRATIVO
   (inclui "ADMINISTRATIVO/ ENG") ou DIRETORIA. Propriedade opcional MASTER_COL_ADMIN: letra ou texto do cabeçalho, se a coluna mudar de lugar. */
function vcMapaCargos_() {
  var cache = null;
  try { cache = CacheService.getScriptCache(); } catch (e) { /* sem cache */ }
  if (cache) { var hit = cache.get('VC_ADMCOL_V2'); if (hit) { try { return JSON.parse(hit); } catch (e2) { /* relê */ } } }
  var props = PropertiesService.getScriptProperties();
  var ss = SpreadsheetApp.openById(props.getProperty('MASTER_SHEET_ID'));
  var sh = ss.getSheetByName((props.getProperty('MASTER_ABA') || MM_ABA_PADRAO).trim()) || ss.getSheets()[0];
  var v = sh.getDataRange().getValues();
  var map = acharColunas(v, props.getProperty('MASTER_COL_NOME') || MM_COL_NOME_PADRAO, props.getProperty('MASTER_COL_MAT') || MM_COL_MAT_PADRAO);
  var iCol = 2;   /* coluna C */
  var reserva = props.getProperty('MASTER_COL_ADMIN');
  if (reserva) { var j = colMiniMaster(v, map.linhaCab, function () { return false; }, reserva); if (j >= 0) iCol = j; }
  var out = {};
  for (var r = map.linhaCab + 1; r < v.length; r++) {
    var m = normMat(limpar(v[r][map.mat]));
    if (m) out[m] = limpar(v[r][iCol]);
  }
  if (cache) { try { cache.put('VC_ADMCOL_V2', JSON.stringify(out), 600); } catch (e3) { /* grande demais: segue sem cache */ } }
  return out;
}
/** Coluna C = ADMINISTRATIVO, ADMINISTRATIVO/ ENG ou DIRETORIA? */
function vcEhAdmin_(mat) {
  var c = '';
  try { c = vcMapaCargos_()[normMat(mat)] || ''; } catch (e) { return false; }
  c = chaveNome(c);
  return c.indexOf('administrativ') >= 0 || c.indexOf('diretoria') >= 0;
}
/* 23/12/2026: o Controle de veículos fica no PORTAL ADMINISTRATIVO (repositório administrativo, módulo Frota). A pessoa entra lá com o
   login do portal; aqui o token é conferido no Apps Script do portal (ação "sessao") e depois vale a regra da coluna C (vcEhAdmin_). */
var VC_PORTAL_API = 'https://script.google.com/macros/s/AKfycbyIT6qWi8CXQog8eQ6EHg65_CDVc1JPevbCGUj9wziNuhHDhyWXmOXvk-9shPrNwuxe/exec';
function vcHashToken_(t) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(t));
  return b.map(function (x) { return ('0' + (x & 0xff).toString(16)).slice(-2); }).join('');
}
/** Token do portal -> { ok, mat, nome, perfil }. Resposta do portal fica 5 min no cache (não consulta o portal a cada clique). */
function vcSessaoPortal_(token) {
  token = String(token || '').trim();
  if (!token || token.length > 500) return { ok: false, sessao: false, erro: 'Sessão inválida. Entre de novo no portal.' };
  var cache = null, chave = 'VC_PORTAL_S_' + vcHashToken_(token);
  try { cache = CacheService.getScriptCache(); } catch (e) { /* sem cache */ }
  if (cache) {
    var hit = cache.get(chave);
    if (hit) { try { var j = JSON.parse(hit); return { ok: true, mat: j.mat, nome: j.nome, perfil: j.perfil }; } catch (e2) { /* refaz */ } }
  }
  var r;
  try {
    r = JSON.parse(UrlFetchApp.fetch(VC_PORTAL_API, {
      method: 'post', contentType: 'text/plain;charset=utf-8', payload: JSON.stringify({ acao: 'sessao', token: token }),
      followRedirects: true, muteHttpExceptions: true
    }).getContentText());
  } catch (e3) { return { ok: false, erro: 'Não consegui confirmar a sessão do portal agora. Tente de novo.' }; }
  var u = r && r.ok === true && r.usuario;
  var mat = u ? normMat(u.matricula) : '';
  if (!mat) return { ok: false, sessao: false, erro: 'Sessão do portal inválida ou expirada. Entre de novo no portal.' };
  var s = { mat: mat, nome: String(u.nome || ''), perfil: String(u.perfil || '') };
  if (cache) { try { cache.put(chave, JSON.stringify(s), 300); } catch (e4) { /* segue sem cache */ } }
  return { ok: true, mat: s.mat, nome: s.nome, perfil: s.perfil };
}
function vcSessaoAdmin_(dados) {
  var s = vcSessaoPortal_(dados && dados.token);
  if (!s.ok) return s;
  if (!vcLiberado_()) return { ok: false, bloqueado: true, erro: 'A Solicitação de Veículo ainda não foi liberada.' };
  if (!vcEhAdmin_(s.mat)) return { ok: false, admin: false, erro: 'Acesso restrito ao pessoal administrativo (ADMINISTRATIVO ou DIRETORIA na Mini Master).' };
  return s;
}
/** O módulo Frota do portal pergunta isto para mostrar (ou não) a opção "Controle de veículos". */
function veiculoAdminStatus(d) {
  var s = vcSessaoPortal_(d && d.token);
  if (!s.ok) return s;
  return { ok: true, admin: vcLiberado_() && vcEhAdmin_(s.mat) };
}

/* ---------- abas ---------- */
function vcAbaGen_(nome, cab, criar) {
  var ss = vcPlanilha_(criar), sh = ss.getSheetByName(nome);
  if (!sh && criar) {
    sh = ss.insertSheet(nome);
    sh.getRange(1, 1, 1, cab.length).setValues([cab]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
function vcLinhasGen_(sh, cab) {
  if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getRange(1, 1, sh.getLastRow(), cab.length).getValues(), out = [];
  for (var r = 1; r < v.length; r++) {
    var o = { _linha: r + 1 };
    for (var c = 0; c < cab.length; c++) o[cab[c]] = String(v[r][c] == null ? '' : v[r][c]);
    if (o[cab[0]]) out.push(o);
  }
  return out;
}

/* ---------- situação dos carros (o BOT grava, o portal lê) ---------- */
function veiculoEstado(d) {
  if (!vcSegredoOk_(d)) return { ok: false, erro: 'Não autorizado.' };
  var itens = (d.itens || []).slice(0, 200), agora = vcFmt_(vcAgora_(), 'dd/MM/yyyy HH:mm:ss');
  var sh = vcAbaGen_(VC_ABA_EST, VC_CAB_EST, true);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, VC_CAB_EST.length).clearContent();
    var linhas = itens.map(function (e) {
      return [vcPlaca_(e.placa), vcTxt_(e.motorista, 60), vcTxt_(e.projeto, 60),
        e.bloqueado === true ? 'SIM' : (e.bloqueado === false ? 'NAO' : ''),
        e.ignicao == null ? '' : String(e.ignicao), e.velocidade == null ? '' : String(e.velocidade),
        vcTxt_(e.atualizadoEm, 30), vcTxt_(e.estado, 2), agora];
    }).filter(function (l) { return l[0]; });
    if (linhas.length) sh.getRange(2, 1, linhas.length, VC_CAB_EST.length).setNumberFormat('@').setValues(linhas);
    return { ok: true, n: linhas.length };
  } finally {
    lock.releaseLock();
  }
}
function vcEstadoFrota_() {
  var sh = null;
  try { sh = vcAbaGen_(VC_ABA_EST, VC_CAB_EST, false); } catch (e) { sh = null; }
  var itens = vcLinhasGen_(sh, VC_CAB_EST).map(function (o) {
    return { placa: o.placa, motorista: o.motorista, projeto: o.projeto,
      bloqueado: o.bloqueado === 'SIM' ? true : (o.bloqueado === 'NAO' ? false : null),
      ignicao: o.ignicao === '' ? null : Number(o.ignicao), velocidade: o.velocidade === '' ? null : Number(o.velocidade),
      atualizadoEm: o.atualizado_em, estado: o.estado, lidoEm: o.lido_em };
  });
  return { em: itens.length ? itens[0].lidoEm : '', itens: itens };
}

/* ---------- lista para o portal ---------- */
function vcUltimosComandos_() {
  var sh = null;
  try { sh = vcAbaGen_(VC_ABA_CMD, VC_CAB_CMD, false); } catch (e) { sh = null; }
  var linhas = vcLinhasGen_(sh, VC_CAB_CMD), porPlaca = {};
  linhas.forEach(function (o) { porPlaca[o.placa] = o; });   /* a última linha da planilha vence */
  return { porPlaca: porPlaca, recentes: linhas.slice(-15).reverse() };
}
function vcPedidosAguardando_() {
  var sh = null;
  try { sh = vcAba_(false); } catch (e) { return []; }
  return vcLinhas_(sh).filter(function (o) { return o.status === 'AGUARDA_FROTA'; }).slice(-15).reverse().map(function (o) {
    return { id: o.id, criado_em: o.criado_em, solicitante: o.solicitante, equipe: o.equipe, placa: o.placa, frota: o.frota,
             data: o.data, saida: o.saida, retorno: o.retorno, destino: o.destino, motivo: o.motivo };
  });
}
function vcAdminLista_() {
  var est = vcEstadoFrota_(), fr = vcListaFrota_(), porPlaca = {}, estPlaca = {}, cmds = vcUltimosComandos_();
  fr.forEach(function (v) { var p = vcPlacaOk_(v.p); if (p && VC_PLACA_RE.test(p) && !porPlaca[p]) porPlaca[p] = v; });
  est.itens.forEach(function (e) { estPlaca[e.placa] = e; });
  var placas = Object.keys(estPlaca);
  if (!placas.length) placas = Object.keys(porPlaca);   /* bot ainda não mandou a situação: lista da planilha, sem estado */
  var veiculos = placas.map(function (p) {
    var e = estPlaca[p] || {}, f = porPlaca[p], u = cmds.porPlaca[p];
    return {
      placa: p, pais: vcEhMexico_(p) ? 'MX' : 'BR',
      frota: f ? vcRotuloFrota_(f.f, f.e ? 'EXTREME WIND ' + f.e : '') : '',
      condutor: vcTxt_((f && f.c) || e.motorista, 60), projeto: vcTxt_((f && f.q) || e.projeto, 60),
      bloqueado: e.bloqueado === undefined ? null : e.bloqueado, ignicao: e.ignicao == null ? null : e.ignicao, estado: e.estado || '',
      ultimo: u ? { acao: u.acao, status: u.status, detalhe: u.detalhe, quando: u.criado_em, por: u.nome } : null
    };
  });
  veiculos.sort(function (a, b) { return (a.projeto || 'zzz').localeCompare(b.projeto || 'zzz', 'pt-BR') || a.placa.localeCompare(b.placa); });
  return { veiculos: veiculos, estadoEm: est.em, pendentes: vcPedidosAguardando_(),
           comandos: cmds.recentes.map(function (o) { return { placa: o.placa, acao: o.acao, status: o.status, detalhe: o.detalhe, quando: o.criado_em, por: o.nome }; }) };
}
function veiculoAdminLista(d) {
  var s = vcSessaoAdmin_(d);
  if (!s.ok) return s;
  var r = vcAdminLista_();
  r.ok = true; r.admin = true; r.nome = vcNomeDaMat_(s.mat);
  return r;
}

/* ---------- comando do administrativo ---------- */
function vcAdminComando_(mat, acao, placasBrutas, protocolo) {
  acao = String(acao || '').toLowerCase();
  if (acao !== 'bloquear' && acao !== 'desbloquear') return { ok: false, erro: 'Ação inválida.' };
  var vistos = {}, placas = [];
  (placasBrutas || []).forEach(function (x) { var p = vcPlacaOk_(x); if (p && !vistos[p]) { vistos[p] = 1; placas.push(p); } });
  if (!placas.length) return { ok: false, erro: 'Escolha pelo menos um veículo.' };
  if (placas.length > VC_ADMIN_MAX_PLACAS) return { ok: false, erro: 'No máximo ' + VC_ADMIN_MAX_PLACAS + ' veículos por vez.' };
  var conhecidas = {};
  vcAdminLista_().veiculos.forEach(function (v) { conhecidas[v.placa] = 1; });
  for (var i = 0; i < placas.length; i++) {
    if (!VC_PLACA_RE.test(placas[i]) || !conhecidas[placas[i]]) return { ok: false, erro: 'Veículo desconhecido: ' + placas[i] + '.' };
  }
  var nome = vcNomeDaMat_(mat) || ('matrícula ' + mat);
  var lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (e) { return { ok: false, erro: 'Servidor ocupado. Tente de novo em instantes.' }; }
  try {
    var sh = vcAbaGen_(VC_ABA_CMD, VC_CAB_CMD, true), linhas = vcLinhasGen_(sh, VC_CAB_CMD);
    var agora = vcFmt_(vcAgora_(), 'dd/MM/yyyy HH:mm:ss'), ids = [], ignorados = [], novas = [];
    placas.forEach(function (p, k) {
      var repetido = linhas.some(function (o) { return o.placa === p && o.acao === acao && (o.status === 'PENDENTE' || o.status === 'PROCESSANDO'); });
      if (repetido) { ignorados.push(p); return; }
      var id = 'FR-' + vcFmt_(vcAgora_(), 'yyMMdd-HHmmss') + '-' + k + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 6).toUpperCase();
      ids.push(id);
      novas.push([id, agora, mat, nome, acao, p, vcTxt_(protocolo, 40), 'PENDENTE', '', agora]);
    });
    if (novas.length) sh.getRange(Math.max(sh.getLastRow() + 1, 2), 1, novas.length, VC_CAB_CMD.length).setNumberFormat('@').setValues(novas);
    return { ok: true, ids: ids, ignorados: ignorados, acao: acao, total: placas.length };
  } finally {
    lock.releaseLock();
  }
}
function veiculoAdminComando(d) {
  var s = vcSessaoAdmin_(d);
  if (!s.ok) return s;
  var placas = Array.isArray(d.placas) ? d.placas : String(d.placas || '').split(',');
  return vcAdminComando_(s.mat, d.comando, placas, d.protocolo);
}

/* ---------- fila do BOT (segredo) ---------- */
function veiculoCmdFila(d) {
  if (!vcSegredoOk_(d)) return { ok: false, erro: 'Não autorizado.' };
  if (!vcLiberado_()) return { ok: true, liberado: false, fila: [] };
  var sh = vcAbaGen_(VC_ABA_CMD, VC_CAB_CMD, true), agora = vcAgora_().getTime(), fila = [];
  vcLinhasGen_(sh, VC_CAB_CMD).forEach(function (o) {
    if (o.status === 'PENDENTE') { fila.push(o); return; }
    if (o.status === 'PROCESSANDO') {
      var m = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2}):(\d{2})$/.exec(o.atualizado_em);
      var quando = m ? new Date(Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4] + 3, +m[5], +m[6])).getTime() : 0;
      if (agora - quando > 10 * 60000) fila.push(o);
    }
  });
  return { ok: true, liberado: true, fila: fila.slice(0, 20).map(function (o) {
    return { id: o.id, acao: o.acao, placa: o.placa, matricula: o.matricula, nome: o.nome, protocolo: o.protocolo };
  }) };
}
function veiculoCmdAtualizar(d) {
  if (!vcSegredoOk_(d)) return { ok: false, erro: 'Não autorizado.' };
  var status = String(d.status || '').toUpperCase();
  if (VC_STATUS_CMD.indexOf(status) < 0) return { ok: false, erro: 'Status inválido: ' + status };
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = vcAbaGen_(VC_ABA_CMD, VC_CAB_CMD, true);
    var alvo = vcLinhasGen_(sh, VC_CAB_CMD).filter(function (o) { return o.id === String(d.id || ''); })[0];
    if (!alvo) return { ok: false, erro: 'Comando não encontrado.' };
    var agora = vcFmt_(vcAgora_(), 'dd/MM/yyyy HH:mm:ss');
    sh.getRange(alvo._linha, VC_CAB_CMD.indexOf('status') + 1).setValue(status);
    sh.getRange(alvo._linha, VC_CAB_CMD.indexOf('detalhe') + 1).setNumberFormat('@').setValue(vcTxt_(d.detalhe, 300));
    sh.getRange(alvo._linha, VC_CAB_CMD.indexOf('atualizado_em') + 1).setNumberFormat('@').setValue(agora);
    /* o administrativo liberou um pedido que aguardava a frota: o pedido vira LIBERADO */
    if (status === 'EXECUTADO' && alvo.acao === 'desbloquear' && alvo.protocolo) vcMarcarLiberadoPelaAdm_(alvo.protocolo, alvo.nome, agora);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}
function vcMarcarLiberadoPelaAdm_(protocolo, nome, agora) {
  try {
    var sh = vcAba_(false);
    var o = vcLinhas_(sh).filter(function (x) { return x.id === protocolo; })[0];
    if (!o || o.status === 'LIBERADO') return;
    sh.getRange(o._linha, VC_CAB.indexOf('status') + 1).setValue('LIBERADO');
    sh.getRange(o._linha, VC_CAB.indexOf('detalhe') + 1).setNumberFormat('@').setValue(vcTxt_('Liberado pela administração (' + nome + ').', 300));
    sh.getRange(o._linha, VC_CAB.indexOf('atualizado_em') + 1).setNumberFormat('@').setValue(agora);
    sh.getRange(o._linha, VC_CAB.indexOf('liberado_em') + 1).setNumberFormat('@').setValue(agora);
  } catch (e) { /* o comando já foi executado; só não conseguiu marcar o pedido */ }
}

/** Conferência (rodar à mão, só leitura): o que há na coluna C da mini master e quem será reconhecido como administrativo. */
function testarAdminFrota() {
  var props = PropertiesService.getScriptProperties();
  var ss = SpreadsheetApp.openById(props.getProperty('MASTER_SHEET_ID'));
  var sh = ss.getSheetByName((props.getProperty('MASTER_ABA') || MM_ABA_PADRAO).trim()) || ss.getSheets()[0];
  var v = sh.getDataRange().getValues();
  var map = acharColunas(v, props.getProperty('MASTER_COL_NOME') || MM_COL_NOME_PADRAO, props.getProperty('MASTER_COL_MAT') || MM_COL_MAT_PADRAO);
  Logger.log('COLUNA USADA - cabecalho: ' + limpar((v[map.linhaCab] || [])[2]));
  try { CacheService.getScriptCache().remove('VC_ADMCOL_V2'); } catch (e) { /* sem cache */ }
  var mapa = vcMapaCargos_(), cont = {}, admins = [];
  Object.keys(mapa).forEach(function (m) { var c = mapa[m] || '(vazio)'; cont[c] = (cont[c] || 0) + 1; });
  Object.keys(cont).forEach(function (c) { Logger.log('C: ' + c + ' (' + cont[c] + ')'); });
  lerMiniMasterCompleto().forEach(function (t) { if (vcEhAdmin_(t.mat)) admins.push(t.nome.split(' ').slice(0, 2).join(' ') + ' [' + (mapa[normMat(t.mat)] || '') + ']'); });
  Logger.log('RECONHECIDOS COMO ADMINISTRATIVO (' + admins.length + ')');
  for (var i = 0; i < admins.length; i += 4) Logger.log('  ' + admins.slice(i, i + 4).join(' | '));
}

/* ---------- técnico: carros de QUALQUER projeto ativo ---------- */
/** Carros ligados a algum projeto em andamento: [{placa, frota, condutor, projeto}] (uma passada só, rápida). */
function vcVeiculosDeProjetosAtivos_() {
  var hoje = hojeIso(), porChave = {}, ativos = [];
  lerProjetos().forEach(function (p) {
    if (!p.parque || !projetoAtivo(p, hoje)) return;
    var k = chaveNome(p.cliente) + '|' + chaveNome(p.parque), a = porChave[k];
    if (!a) { a = porChave[k] = { cliente: p.cliente, parque: p.parque, mats: [] }; ativos.push(a); }
    (p.mats || []).forEach(function (m) { if (a.mats.indexOf(m) < 0) a.mats.push(m); });
  });
  var nomePorMat = {};
  lerMiniMasterCompleto().forEach(function (t) { var k = normMat(t.mat); if (k && !nomePorMat[k]) nomePorMat[k] = t.nome; });
  ativos.forEach(function (a) { a.nomes = a.mats.map(function (m) { return nomePorMat[m]; }).filter(Boolean); });

  var out = [], vistos = {};
  function projetoDoCarro(parqueCarro, condutor) {
    var achou = null;
    ativos.forEach(function (a) { if (!achou && parqueCarro && vcParqueBate_(parqueCarro, a.parque)) achou = a; });
    if (!achou && condutor) ativos.forEach(function (a) { if (!achou && a.nomes.some(function (n) { return vcNomeBate_(condutor, n); })) achou = a; });
    return achou;
  }
  var fr = vcListaFrota_();
  fr.forEach(function (v) {
    var placa = vcPlacaOk_(v.p);
    if (!placa || vistos[placa] || !VC_PLACA_RE.test(placa)) return;
    var a = projetoDoCarro(v.q, v.c);
    if (!a) return;
    vistos[placa] = 1;
    out.push({ placa: placa, frota: vcRotuloFrota_(v.f, v.e ? 'EXTREME WIND ' + v.e : ''), condutor: vcTxt_(v.c, 60), projeto: a.parque });
  });
  vcVinculos_().forEach(function (vi) {
    if (vistos[vi.placa]) return;
    var a = projetoDoCarro(vi.parque, '');
    if (!a) return;
    vistos[vi.placa] = 1;
    var base = null;
    fr.forEach(function (v) { if (!base && vcPlacaOk_(v.p) === vi.placa) base = v; });
    out.push({ placa: vi.placa, frota: vi.frota || (base ? vcRotuloFrota_(base.f, base.e ? 'EXTREME WIND ' + base.e : '') : ''), condutor: base ? vcTxt_(base.c, 60) : '', projeto: a.parque });
  });
  return out;
}
/** O que o técnico vê: primeiro os carros do projeto dele (meu: true), depois os de outros projetos ativos. */
function vcVeiculosParaTecnico_(proj) {
  var meus = vcVeiculosDoProjeto_(proj).map(function (v) { return { placa: v.placa, frota: v.frota, condutor: v.condutor, projeto: proj.parque, meu: true }; });
  var vistos = {};
  meus.forEach(function (v) { vistos[v.placa] = 1; });
  var outros = vcVeiculosDeProjetosAtivos_().filter(function (v) { return !vistos[v.placa]; })
    .map(function (v) { return { placa: v.placa, frota: v.frota, condutor: '', projeto: v.projeto, meu: false }; });
  return meus.concat(outros);
}
