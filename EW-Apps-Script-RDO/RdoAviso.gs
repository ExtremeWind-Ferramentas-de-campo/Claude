/**
 * AVISO ANTES DE ENVIAR O RDO (10/12/2026)
 *
 * Ação 'rdoExistente': o formulário pergunta, antes de enviar, se já existe
 * RDO que este envio vai SUBSTITUIR (mesma regra de acharRdoAnterior no
 * RDO.gs: mesmo parque + data, ou mesmo técnico + data). Só lê a aba
 * Relatorios; não grava nada.
 *
 * Entrada: { token, data_exp: 'yyyy-mm-dd', parque }
 * Saída:   { ok, existentes: [{ parque, data, mat, nome, registrado, mesmoParque, mesmoTecnico }] }
 *
 * Instalação: colar este arquivo + 2 linhas no Code.gs (doPost e doGet).
 */
function rdoExistente(dados) {
  var sess = validarToken(dados && dados.token);
  if (!sess.ok) return { ok: false, sessao: false, erro: 'Sessão inválida. Faça login novamente.' };

  var data = normData(dados.data_exp);
  var parque = chaveNome(dados.parque || '');
  var mat = normMat(sess.mat);
  if (!data) return { ok: true, existentes: [] };

  var ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
  var rel = acharAbaFlex(ss, 'Relatorios');
  if (!rel || rel.getLastRow() < 2) return { ok: true, existentes: [] };

  var iMat = idxCabFlex(rel, 'Matricula_login');
  var iData = idxCabFlex(rel, 'Data_exp');
  var iParq = idxCabFlex(rel, 'Parque');
  var iReg = idxCabFlex(rel, 'Registrado_em');
  if (iData < 0) return { ok: true, existentes: [] };

  var nomes = {};
  try { lerMiniMasterCompleto().forEach(function (t) { var k = normMat(t.mat); if (k && !nomes[k]) nomes[k] = t.nome; }); } catch (e) {}

  var v = rel.getDataRange().getValues();
  var out = [], vistos = {};
  for (var r = 1; r < v.length; r++) {
    var id = String(v[r][0]).trim();
    if (!id || vistos[id] || normData(v[r][iData]) !== data) continue;
    var mesmoParque = iParq >= 0 && !!parque && chaveNome(v[r][iParq]) === parque;
    var mesmoTecnico = iMat >= 0 && !!mat && normMat(v[r][iMat]) === mat;
    if (!mesmoParque && !mesmoTecnico) continue;
    vistos[id] = 1;
    var m = iMat >= 0 ? normMat(v[r][iMat]) : '';
    var reg = iReg >= 0 ? v[r][iReg] : '';
    if (reg instanceof Date) reg = Utilities.formatDate(reg, Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm');
    out.push({
      parque: iParq >= 0 ? limpar(v[r][iParq]) : '',
      data: data, mat: m, nome: nomes[m] || '',
      registrado: limpar(reg),
      mesmoParque: mesmoParque, mesmoTecnico: mesmoTecnico
    });
  }
  return { ok: true, existentes: out };
}
