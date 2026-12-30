# Extreme Wind — Ferramentas de Campo

## Histórico de versões

### v1.19.1 — 30/12/2026 — Recebimento de Materiais volta a abrir sem internet
- `sw.js`: volta a linha `recebimento-materiais/index.html` na lista de telas guardadas no aparelho. Tinha entrado em 03/12 e saiu em 09/12, quando uma cópia antiga do `sw.js` foi enviada por cima. O envio do comprovante continua exigindo internet.
- Cache `ew-site-v89` → `ew-site-v90`.

### v1.19.0 — 29/12/2026 — Checklist EI: solicitar envio fora do prazo
- Quem perdeu o prazo vê o botão **Solicitar envio fora do prazo**, escreve o motivo e o Almoxarifado responde no Portal Administrativo (v1.38.0). Liberado, o checklist atrasado abre até a hora marcada, na semana dele, mesmo que o próximo já tenha aberto. Recusado, vale o próximo.
- `Checklist Almoxarifado/equipamentos-individuais.html` e `meus-dados/equipamentos.html`: o botão, a situação do pedido e o prazo que vale para o técnico.
- `EW-Apps-Script-RDO/ChecklistEI.gs`: lê `prazos_extras.json` (gravado só pelo Portal). O envio atrasado leva `foraDoPrazo: true`.
- Ordem: Apps Script do Portal, Apps Script do RDO, depois as páginas.

### v1.18.3 — 29/12/2026 — Checklist EI: envio liberado só em 29/12
- `EW-Apps-Script-RDO/ChecklistEI.gs`: `EI_DIAS_LIBERADOS` lista os dias em que todos podem enviar fora do prazo. Hoje só tem 29/12/2026: aberto até 23:59, conta como W52, e se fecha sozinho. Continua um envio por técnico. Apps Script do RDO: versão 76.

### v1.18.2 — 29/12/2026 — Versão do portal à vista
- Selo azul com a versão na tela de login e na inicial.
  O número fica num lugar só, no fim do `index.html` (`[data-versao]`). **Todo commit de versão troca esse número junto com o topo deste LEIA-ME.**

### v1.18.1 — 29/12/2026 — RDO: observação da atividade gravada em uma linha

- `EW-Apps-Script-RDO/RDO.gs`: a observação digitada com Enter vai para a aba Atividades em uma linha só ("Vento alto / Problema com o elevador"). No Excel a quebra de linha sumia. O PDF, o e-mail e o formulário não mudam.
- Precisa colar o `RDO.gs` no Apps Script do RDO e publicar uma nova versão. O `sw.js` não muda.

### v1.18.0 — 24/12/2026 — Checklist EI: um envio por semana, prazo e PDF em qualquer dia

- `EW-Apps-Script-RDO/ChecklistEI.gs`: um envio por técnico em cada checklist, aberto de quarta 00:00 a segunda 23:59. Depois de enviado, só a foto recusada pode ser reenviada. Quem não enviou no prazo espera o próximo. Apps Script do RDO: versão 74.
- `Checklist Almoxarifado/equipamentos-individuais.html`: quem já enviou ou perdeu o prazo não vê o formulário. O PDF é montado com o que está gravado no servidor, então funciona em qualquer dia e aparelho, já com as fotos corrigidas.
- `meus-dados/equipamentos.html`: a aba Checklist mostra "Ver checklist e baixar PDF" ou o prazo encerrado.

### v1.17.1 — 24/12/2026 — Sino: tenta de novo sozinho e mensagens separadas

- `sino.js`: ao abrir o sino ou marcar como lido, se o servidor falhar o app tenta mais uma vez depois de 2 segundos. A conferência automática de 5 minutos não repete, para não dobrar as consultas ao Google.
- "Sem conexão" aparece só quando o aparelho está sem internet. Se a consulta falhar com internet, aparece "O servidor não respondeu".
- `sw.js`: cache v89. Apps Script não muda.

### v1.17.0 — 24/12/2026 — PDF do checklist de Equipamentos Individuais

- `Checklist Almoxarifado/equipamentos-individuais.html`: depois do envio, o botão "Baixar PDF do checklist" aparece no fim da página. O PDF traz os dados do técnico, as respostas, as observações e as fotos carimbadas de cada item.
- É montado no aparelho (jsPDF, já usado nos checklists de frota) e só depois que o servidor confirma o envio. Vale no dia do envio e no mesmo aparelho; não inclui as fotos reenviadas na correção.
- Apps Script não muda.

### v1.16.0 — 23/12/2026 — Sino de notificações na Ferramenta de Campo

- `sino.js` (novo): sino ao lado do botão de tema, na tela inicial, em Ferramentas de Campo, em Meus Dados e no menu Checklist. Mostra quantos avisos não foram lidos; tocar no aviso marca como lido e abre a tela dele.
- São os mesmos avisos do sino do Portal, só os endereçados à matrícula do técnico (ex.: checklist reprovado com o prazo de correção). Ler num lugar vale para o outro.
- Confere ao abrir, ao voltar para a tela e a cada 5 minutos, nunca duas vezes no mesmo minuto. Não é notificação do celular: com o app fechado, nada aparece.
- `sw.js`: cache `v88`.
- Precisa do Portal v1.34.0 (`Notificacoes.gs`). Antes dele o sino fica escondido.

### v1.15.0 — 23/12/2026 — O checklist de Equipamentos Individuais segue o técnico, não o parque

- A lista traz **todos** os itens no nome do técnico, em qualquer parque, separados por local (primeiro os do parque em que ele está). O campo "Projeto em que você está" continua no topo. Antes, quem mudava de parque sem transferência registrada ficava sem checklist.
- Item registrado em outro parque: o técnico responde **Está comigo** (perguntas e foto normais) ou **Ficou no outro parque** (sem foto, observação obrigatória).
- `ChecklistEI.gs`: a etapa `itens` marca `outroParque`; o envio grava `ficouOutroParque` e `comigoOutroParque`, aceita envio sem foto só quando todos os itens ficaram no outro parque e recusa "Ficou" em item do parque atual.
- A resposta traz o número das fotos do item, para o Portal ligar cada foto ao item certo. O mesmo ID em dois parques não se sobrepõe mais no envio.
- Precisa do Portal v1.33.0 (publicar o Portal antes).

### v1.14.0 — 23/12/2026 — Equipamentos Individuais sai do painel de checklists; sem menção a bônus

- O card **Equipamentos Individuais** saiu do painel Almoxarifado — Segurança (com o aviso de situação que ele mostrava). O checklist fica só na aba **Checklist** de Meus Equipamentos.
- `prazos.js`: o prazo `epi` saiu da lista (e do grupo `almoxarifado` do menu), porque não há mais card para dar baixa; a aba Checklist já mostra a situação da semana.
- Textos para o técnico sem a palavra "bônus": aprovado = "Checklist da semana concluído"; prazo vencido = "Prazo de correção encerrado". A regra de prazos não mudou.
- Lado do Portal: v1.31.1 (avisos do sino e aba Checklists sem "bônus").

### v1.13.0 — 23/12/2026 — Checklist de Equipamentos Individuais dentro de Meus Equipamentos (site no GitHub 921f92e; Apps Script do RDO versão 72)

- **Meus Equipamentos** ganha a 4ª aba **Checklist**: um resumo da semana (Wnn, quantos itens no nome dele e a situação: a fazer, enviado, aprovado, reprovado, correção enviada, prazo perdido)
  e o botão **Fazer checklist** (ou "Ver checklist" / "Corrigir fotos"), que abre `Checklist Almoxarifado/equipamentos-individuais.html` em **tela cheia**. O "‹ Voltar" de lá volta para essa aba.
  O card "Equipamentos Individuais" (Almoxarifado — Segurança) passa a abrir `meus-dados/equipamentos.html#checklist`.
- **Enquanto o `ChecklistEI.gs` novo não for publicado:** o Apps Script no ar não conhece a etapa `itens` (responde "Semana inválida."). A página então lista **todos os itens no nome do técnico**
  (sem filtro por projeto), pela consulta `meusEquipamentos`, e segue enviando para o Apps Script atual, que aceita até 20 fotos por envio (acima disso a página avisa e não envia).
  Quando o `ChecklistEI.gs` novo entrar, o filtro por projeto, a conferência dos itens no servidor e o limite de 60 fotos ligam sozinhos.
- O checklist lista **somente os itens no nome do técnico**: em projeto ativo (aba SUPERVISORES, `projetoDaMatricula`), os do parque do projeto ("112 - CAJUÍNA 1" = "CAJUÍNA 1"); **sem projeto (ex.: Escritório), todos os itens que ele tem no momento**.
  Um cartão por item: os 8 tipos de EPI (cinto, trava-quedas, talabarte Y/posicionamento, kit resgate, maca, lanterna, cadeado LOTO) com as perguntas de sempre; qualquer outro item (notebook, rádio, capacete…) com cartão simples: conforme / não conforme / N/A + 1 foto.
  Saiu o "Não tenho / Tenho, mas não está no meu nome" e a escolha do local: o projeto vem travado.
- Sem nenhum item (no projeto ou no nome dele): a tela explica e mostra onde os equipamentos dele estão registrados. Sem a lista do servidor o checklist não abre.
- `ChecklistEI.gs`: nova etapa `itens`; no envio o servidor refaz a lista e recusa item que não esteja na lista dele, e grava o parque do projeto ou, sem projeto, o local dos itens (nunca o do celular). Limite de fotos 20 → 60.
- Gravação, planilha da semana, validação no Portal, correção até quarta 14:00: sem mudança.

### v1.12.1 — 23/12/2026 — Técnico volta a pedir só o carro do projeto dele

- A Solicitação de Veículo volta a listar e aceitar **somente os carros do projeto do técnico** (parque + condutor da equipe no RDO + `VEICULO_VINCULOS`).
  A v1.11.0 tinha aberto para carros de qualquer projeto ativo; o servidor agora recusa carro de outro projeto ("não pertence ao parque do seu projeto").
- **Continua:** liberação automática só das 06:00 às 18:00 (hora local do veículo; fora disso só a administração) e o aviso de até 15 min. A tela não mudou.
- Apps Script do RDO: versão 71.

### v1.12.0 — 23/12/2026 — Controle de Frota sai do Ferramentas de Campo e vai para o Portal Administrativo

- **Removidos:** a tela `controle-frota/` e o card "Controle de Frota" do menu (v1.11.0). Os administrativos agora usam o módulo **Frota › Controle de veículos**
  do **Portal Administrativo** (repositório `administrativo`), com o login do próprio portal. A regra continua a da coluna C da Mini Master (ADMINISTRATIVO ou DIRETORIA).
- **Servidor (Apps Script do RDO):** as ações `veiculoAdmin*` passaram a aceitar o token do portal (confirmado na ação `sessao` do Apps Script do portal); o token do
  Ferramentas de Campo não vale mais para o controle de frota. A **Solicitação de Veículo do técnico não mudou** (06:00–18:00, carros de projetos ativos, aviso de 15 min).
- `CACHE` do `sw.js` subiu para v87.

### v1.11.0 — 23/12/2026 — Controle de Frota (administrativo), horário 06:00–18:00 e aviso de 15 min

- **Nova tela `controle-frota/index.html` + card "Controle de Frota"** no menu, **só para quem está com ADMINISTRATIVO, ADMINISTRATIVO/ ENG ou DIRETORIA na coluna C da Mini Master** (25 pessoas em 23/12/2026).
  Mostra **todos os carros da Getrak** (inclusive México), com bloqueado/desbloqueado, ignição, condutor, projeto e o último comando, e
  permite **bloquear/desbloquear** um carro ou vários de uma vez. Também lista os **pedidos feitos fora do horário** para a administração
  liberar com um toque. O portal só PEDE: o Apps Script grava na aba `COMANDOS_FROTA` e o bot executa na Getrak (em até ~1 min).
  Quem manda esconder o card é o servidor (`veiculoAdminStatus`); a trava de verdade é no Apps Script (`veiculoAdmin*` recusam quem não é administrativo).
- **Solicitação de Veículo:** o técnico libera sozinho **das 06:00 às 18:00** (hora local do veículo — México = hora do México) e pode escolher
  o carro de **qualquer projeto ativo** (os do projeto dele vêm primeiro). Fora desse horário o pedido vai ao grupo e **só a administração libera**.
- **Aviso depois da solicitação:** "a liberação pode demorar até 15 minutos".
- **Backend:** `SolicitacaoVeiculo.gs` ganhou `veiculoAdminStatus/Lista/Comando` (portal) e `veiculoEstado/CmdFila/CmdAtualizar` (só o bot, com segredo);
  abas novas `COMANDOS_FROTA` e `ESTADO_FROTA` na planilha própria. Coluna C da Mini Master ("RESUMO CHICO VENTANIA"); `MASTER_COL_ADMIN` (opcional) se ela mudar de lugar.
- **Ordem para publicar:** Apps Script (nova versão da implantação) → bot → GitHub. Com o servidor antigo o card nem aparece e a Solicitação continua funcionando.
- `CACHE` do `sw.js` subiu para v86.

### v1.10.0 — 22/12/2026 — Solicitação de Veículo (card TRAVADO, tudo engatilhado)

- **Card novo "Solicitação de Veículo"** no menu *Ferramentas de Campo*, **cinza e sem link ("Em breve")**.
  Quem destrava é o servidor: propriedade `VEICULO_LIBERADO = SIM` no Apps Script (`liberarSolicitacaoVeiculo()`).
  Sem resposta do servidor o card continua travado. Nada a mudar no GitHub para liberar.
- **Tela `solicitacao-veiculo/index.html`:** regras de liberação → espera de **60 s** → balão "declaro que li e estou
  ciente" → formulário (equipe/supervisor/solicitante do login; veículo só do **parque do projeto**; data, saída,
  retorno, destino, motivo; "dentro da cidade e até 20 km?") → protocolo e "Minhas solicitações".
- **Backend `EW-Apps-Script-RDO/SolicitacaoVeiculo.gs`** (+ 2 linhas no `Code.gs` e 1 bloco no `Abastecimento.gs`,
  que agora guarda também uma lista compacta placa/frota/parque **sem cartão e sem senha**): ações `veiculoStatus`,
  `veiculoOpcoes`, `veiculoSolicitar`, `veiculoMinhas` e, só para o bot (com segredo), `veiculoFila`/`veiculoAtualizar`.
  O histórico fica numa **planilha própria** (criada por `instalarSolicitacaoVeiculo()`, id na propriedade `VEICULO_SHEET_ID`),
  aba `SOLICITACOES_VEICULO`; vínculos manuais placa↔parque na aba `VEICULO_VINCULOS`. Não usa a planilha do RDO de propósito:
  o bot consulta a fila a cada 30 s.
- **A espera de 60 s e o aceite das regras são conferidos no servidor** (desafio assinado), não só na tela.
  Pedido depois das 18h não é liberado automaticamente (vai ao grupo para a frota avaliar).
- **O bot do WhatsApp** (Chico Ventania, repositório do bot) lê a fila, manda a mensagem padrão no grupo e desbloqueia na
  Getrak. Veja `SOLICITACAO_VEICULO_LEIAME.md` na pasta `bot_zap`.
- **Ordem:** Apps Script (colar os 3 arquivos, `instalarSolicitacaoVeiculo()`, nova versão da implantação) → GitHub → bot.
  Com o card travado, qualquer ordem é segura.
- `CACHE` do `sw.js` subiu para v85.

### v1.9.0 — 21/12/2026 — Equipamentos Individuais: resultado da avaliação e correção da foto recusada

- **Página do checklist:** painel no topo com o resultado do último envio — aguardando o
  Almoxarifado (até terça 14:00), aprovado ("bônus da semana mantido"), reprovado ou prazo perdido
  ("Você perdeu o prazo de envio e o bônus desta semana").
- **Reprovado:** mostra cada foto recusada com o motivo, o prazo (quarta 14:00) e quanto falta.
  O técnico tira de novo **só essas fotos**, com as mesmas travas (foto de hoje, tremida/preta
  barrada, repetida barrada, igual à foto recusada barrada, carimbo) e reenvia de uma vez.
- **Card "Equipamentos Individuais"** (Almoxarifado — Segurança): linha de aviso com a pendência,
  prazo perdido ou aprovado.
- **Apps Script do RDO (`ChecklistEI.gs`):** a mesma ação `checklistEI` ganhou `etapa: 'status'` e
  `etapa: 'reenvio'` (o Código.gs não muda). Reenvio só das fotos recusadas e só até o prazo;
  grava `R<rodada>_<foto>.jpg` na pasta do envio e `Wnn/reenvios.json`. A planilha mostra
  "REPROVADO (prazo perdido)" quando for o caso.
- Avaliação, avisos no sino do Portal (técnico, líder e Almoxarifado) e marcação do prazo perdido:
  Portal v1.31.0.

### v1.8.0 — 21/12/2026 — Equipamentos Individuais: envio entra sem "aguardando avaliação"

- O envio grava Status e Motivo **em branco**. A avaliação é feita pelo Almoxarifado na aba
  **Checklists** da Solicitação de Materiais (Portal v1.30.0), que grava
  `EQUIPAMENTOS INDIVIDUAIS (APP)/Wnn/decisoes.json` e refaz a planilha.
- `ChecklistEI.gs`: ao refazer a planilha num envio novo, lê o `decisoes.json` para não apagar
  o que já foi avaliado. A aba **Status Consolidado** lista só quem já foi avaliado.
- Tela do técnico: depois do envio, no lugar da tabela "aguardando avaliação", um aviso de que o
  Almoxarifado confere até terça 14:00 e o resultado entra no Status Consolidado.
- **Ordem:** Apps Script do RDO (nova versão) junto com o Apps Script do Portal; depois o GitHub.

### v1.7.0 — 21/12/2026 — Equipamentos Individuais no app, gravando na PENDÊNCIA DE CHECKLIST

- **Card "Equipamentos Individuais"** (Almoxarifado — Segurança) passa a abrir
  `Checklist Almoxarifado/equipamentos-individuais.html` (a página de teste da v1.6.0, agora
  com envio). O link antigo do forms.app ficou guardado num comentário do card.
- **Envio:** ação `checklistEI` no Apps Script do RDO (`EW-Apps-Script-RDO/ChecklistEI.gs` +
  1 linha no `doPost` do Código.gs). Grava no Dropbox, em
  `3 - SUPRIMENTOS/01 - ALMOXARIFADO/05 - BD/6 - PENDENCIA DE CHECKLIST`:
  - `EQUIPAMENTOS INDIVIDUAIS (APP)/Wnn/<data>_mat<mat>_<NOME>/` com `dados.json` e as fotos;
  - `EQUIPAMENTOS INDIVIDUAIS (APP)/Wnn/indice.json` (um registro por técnico na semana);
  - `RELATÓRIO CHECK LIST Wnn - EQUIPAMENTOS INDIVIDUAIS (APP).xlsx`, refeito a cada envio,
    com as abas **EQUIPAMENTOS INDIVIDUAIS** e **Status Consolidado** (status "aguardando
    avaliação" até o Almoxarifado avaliar).
- A página só trava depois que o servidor confirma a gravação; sem internet mostra
  "Enviar de novo" e não perde nada.
- **Ordem:** primeiro o Apps Script (nova versão da implantação), depois o GitHub.
- **Para voltar:** no card, trocar o `href` pelo link do forms.app que está no comentário.

### v1.6.0 — 21/12/2026 — TESTE: Equipamentos Individuais dentro do app, com travas

- **Página nova, só para teste:** `Checklist Almoxarifado/equipamentos-individuais-teste.html`.
  Fora do menu, abre só pelo link. **O card "Equipamentos Individuais" continua abrindo o
  forms.app**; nada muda nele nem nos outros checklists.
- **Mesmas perguntas do forms.app:** cinto, trava-quedas, talabarte Y, talabarte de
  posicionamento, kit resgate, maca envelope, lanterna e cadeado LOTO, com fabricante,
  nº de série, perguntas de inspeção e fotos.
- **Travas:**
  - nome (login), data e semana do relatório (Wnn, janela quarta–terça) travados; o local
    sai dos parques onde estão os equipamentos do técnico;
  - equipamento que **não está no nome do técnico** em Meus Equipamentos (consulta
    `meusEquipamentos`, só leitura): "Não tenho" ou "Tenho" com justificativa;
  - resposta não conforme exige observação no item;
  - foto só de hoje; tremida ou preta barrada; **mesma foto em dois itens barrada**; foto
    igual à do envio anterior barrada; carimbo com data, hora, semana, matrícula e item;
  - depois de "Finalizar", tudo trava. Mostra como a linha entraria na aba EQUIPAMENTOS
    INDIVIDUAIS e no Status Consolidado do RELATÓRIO CHECK LIST da semana.
- **Não grava nada no servidor** (respostas no `localStorage`, fotos no IndexedDB).
- **Para retirar:** apagar o arquivo.

### v1.5.0 — 21/12/2026 — TESTE: checklist dos equipamentos individuais com travas

- **Página nova, só para teste:** `meus-dados/checklist-equipamentos-teste.html`. Fica
  **fora do menu** e abre só pelo link. Nada muda no checklist de materiais nem em
  Meus Equipamentos.
- **Lista:** os equipamentos no nome do técnico logado, pela mesma consulta de Meus
  Equipamentos (`meusEquipamentos`, só leitura). Não dá para incluir nem tirar item.
- **Travas no preenchimento:**
  - nome (do login) e data (hoje) travados;
  - quantidade acima do que está no nome, ou faltando, só com observação;
  - Conforme / Não conforme; não conforme exige observação;
  - foto obrigatória (quando a quantidade é maior que 0): só foto de hoje, foto tremida
    barrada, aviso de foto escura ou repetida, carimbo com data, hora, matrícula, nome,
    ID e local gravado na imagem;
  - depois de "Finalizar", tudo trava e aparece o histórico.
- **Não grava nada no servidor.** Quantidades ficam no `localStorage` e fotos no
  IndexedDB do próprio celular; zera ao virar o dia, se a lista do técnico mudar ou em
  "Recomeçar teste".
- **Para retirar:** apagar o arquivo. Nada no Apps Script nem no `sw.js`.

### v1.4.0 — 10/12/2026 — RDO: lembrete de reparo que ficou parado

- **Problema:** o técnico começa um reparo numa blade, para no meio para atender outro
  mais urgente e, quando volta, não lembra como estava.
- **No RDO (`rdo/index.html`), card "Local e máquina":**
  - lista recolhida **"🔧 Reparos em aberto neste projeto (N)"**: turbina, blade, tipo de
    reparo, avanço, último RDO, há quantos dias está parado e a próxima atividade planejada;
  - ao digitar uma **turbina + blade** de um reparo que ficou em andamento, aparece o
    lembrete: avanço dia a dia, próxima atividade planejada e o que foi feito no último dia
    (com as observações). Reparo já finalizado mostra só um aviso verde; 100% sem
    "finalizado" marcado avisa que faltou marcar.
  - **É só lembrete: nada vai para o RDO** e o técnico não marca nada a mais.
- **Apps Script:** `ReparosAbertos.gs` (novo), ação `reparosAbertos` (só leitura das abas
  Relatorios e Atividades), + 2 trechos no `Code.gs` (doPost e doGet). Projeto = parque sem o
  número da equipe (TUCANO 1 e 2 juntos); turbina/blade comparadas sem "T", espaço e traço;
  últimos 60 dias; Stand by/Feriado não contam como progresso.
- **Ordem:** primeiro o Apps Script, depois o GitHub.

### v1.3.1 — 10/12/2026 — Cópia do RDO.gs igual à do editor (regra por técnico retirada)

- A regra "cada técnico só pode estar em 1 RDO por dia" (`conflitoTecnicosDoDia`) foi
  **retirada em 01/12/2026** (atualização 4 daquele dia), mas a cópia do `RDO.gs` neste
  repositório ainda tinha a regra. Agora a cópia é igual ao Apps Script publicado.
- Vale só **1 RDO por parque (equipe) por dia**: o mesmo técnico pode estar em RDOs de
  equipes diferentes no mesmo dia. A seção de 01/12 mais abaixo que fala da regra por
  técnico vale só até essa mudança.
- Nada muda no Apps Script nem no site.

### v1.3.0 — 10/12/2026 — RDO: aviso de data estranha e de RDO que será substituído

- **Aviso antes de enviar (`rdo/index.html`):** ao tocar em Enviar, depois das validações,
  o formulário confere e avisa num único quadro:
  - data do expediente **no futuro**, de **2 dias atrás ou mais**, ou **domingo** (hoje/ontem);
  - **RDO que este envio vai apagar e substituir** (mesmo projeto + data, com quem enviou e
    quando; ou o mesmo técnico + data em outro projeto);
  - se não der para conferir (sem internet), avisa que um RDO existente seria substituído.
  Cancelar = voltar e corrigir; OK = enviar ciente. Não bloqueia o envio.
- **Tela de sucesso:** quando o envio substituiu um RDO, mostra o aviso em amarelo.
- **Apps Script (`EW-Apps-Script-RDO/`):**
  - `RdoAviso.gs` (novo): ação `rdoExistente` (só leitura da aba Relatorios) + 2 linhas no
    `Code.gs` (doPost e doGet).
  - `RDO.gs`: coluna **Sobrescrito** (Sim/Não) no fim da aba Relatorios, para contar os RDOs
    refeitos. Linhas antigas ficam em branco.
  - `EquipeTemporaria.gs` (novo): aba EQUIPE_TEMPORARIA no Banco de inputs inclui um técnico
    numa equipe até um horário e se desfaz sozinha + 2 linhas no `Code.gs`.
- **Ordem de instalação:** primeiro o Apps Script (RdoAviso.gs + Nova versão), depois o
  GitHub. Com o site novo e o Apps Script antigo, todo envio mostraria "não foi possível
  conferir".

### v1.2.1 — 09/12/2026 — Projeto em atraso continua nas listas até ser concluído

- **Problema:** o TUCANO 2 (previsão de término 08/12) sumiu da lista de parques do
  Report Diário de EHS e do RDO em 09/12, com a equipe ainda em campo. O portal grava
  sozinho a SITUAÇÃO "Em atraso" na aba SUPERVISORES quando a previsão passa, e o
  Apps Script do RDO só aceitava "Em andamento".
- **Regra nova (`EW-Apps-Script-RDO/Code.gs`, `projetoAtivo`):** projeto só sai das listas
  quando é **Concluído**. "Em andamento" e "Em atraso" valem; "A iniciar" ainda não
  aparece. Sem SITUAÇÃO na aba, conta só o início — a previsão de término nunca tira
  o projeto da lista.
- **Instalar:** no projeto do Apps Script do RDO, trocar a função `projetoAtivo` pela
  desta versão e publicar uma Nova versão da implantação.

### v1.2.0 — 07/12/2026 — Bot EHS: observações por padrão de cliente

- **Novo `EW-Apps-Script-RDO/BotEHS.gs`** (mesmo projeto do Apps Script do RDO). Lê cada
  Report Diário de EHS da aba "Reports EHS", confere contra o padrão do cliente (GE,
  NORDEX, NORDEX MX, SIEMENS; outro cliente = padrão EW) e grava **observações leves**
  (ATENÇÃO / OBS / INFO) na aba nova **"Bot EHS - Observações"** da planilha do RDO.
- **Onde a equipe vê:** Portal Administrativo > **Status RD EHS**, botão "Bot: …" em cada
  card de report (portal v1.7.0). É lá que se valida (Autorizado Sim/Não).
- **Não barra ninguém:** não mexe no envio do report, no app, no PDF, nas fotos nem na aba
  "Reports EHS". Roda por gatilho depois do report gravado; se falhar, o técnico não percebe.
- Regras em `BOT_PERFIS`, cada uma com a fonte: GE = Anexos 1, 3 e 5 do BID GE 2027 +
  controle interno; Siemens = Ap.01 e Ap.11; Nordex = controle interno; **Nordex MX =
  provisório**. Nenhum cliente define prazo do report diário: o bot usa 24 h (interno).
  "NÃO FEZ" com justificativa que diz "não se aplica" vira OBS de marcação trocada.
- **Instalar:** colar o arquivo no editor, rodar `botEhsTestar()` (só log), depois
  `botEhsInstalar()` (a cada 30 min + resumo às 18h) e, se quiser o histórico,
  `botEhsReanalisarTudo()`. E-mail só com `EHS_BOT_EMAILS`; desligar com
  `EHS_BOT_DESLIGADO = SIM`. Não precisa de nova implantação (roda por acionador).
- Teste local nos 176 reports reais (07/12): 78 itens, 21 ATENÇÃO (17 Nordex MX, 4 Siemens).

### v1.1.1 — 07/12/2026 — Folha de ponto e banco de horas achados pela matrícula do contracheque

- Os PDFs de folha de ponto e de banco de horas vêm só com o nome (`NOME.pdf`). Agora o
  nome é ligado à matrícula pelo contracheque do mesmo mês (`NOME - MATRÍCULA.pdf`, mesmo
  nome escrito pelo DP), e a conferência é a mesma do contracheque. Antes exigia o nome
  idêntico ao do cadastro, e quase ninguém via os documentos.
- Só backend: colar o `Contracheque.gs` novo e publicar nova versão da implantação
  (o `Code.gs` não muda). Cache passou para `CC3_`.

### v1.1.0 — 07/12/2026 — Meus Dados: folha de ponto e banco de horas no Contracheque-Operacional

- A tela **Contracheque-Operacional** (`meus-dados/contracheque.html`) mostra agora
  3 documentos do mês vigente, um cartão para cada: **Contracheque**, **Folha de ponto**
  e **Banco de horas e horas extras**, cada um com seu botão "Baixar PDF". Documento
  que ainda não saiu aparece num cartão discreto, sem botão.
- **Folha de ponto** não tem matrícula no nome do arquivo: só aparece se o nome no
  arquivo for **exatamente** o nome do cadastro do técnico.
- O contracheque passa a aceitar também arquivos no formato `NOME - MATRÍCULA.pdf`.
- A pasta **FOLHA DE PONTO** não é mais confundida com contracheque.
- Backend: colar o `Contracheque.gs` novo + 1 linha no `Code.gs` e **publicar nova
  versão da implantação** do Apps Script.
- A tela funciona com o backend antigo: sem a lista de documentos na resposta,
  mostra só o contracheque, como antes.
- Card do menu Meus Dados com a nova descrição; `sw.js` em `ew-site-v89`.

### v1.0.0 — estado até 03/12/2026

- Versão de partida: tudo o que está registrado abaixo (o repositório ainda não tinha número de versão).

## Atualização de 01/12/2026 (3) — RDO: regra de projeto + equipe para TODOS os projetos

- A regra que era só da DOLORES vale para **todos**: o campo Projeto mostra só o
  nome ("TUCANO", "SÃO VITOR", "OITIS MCU"…), o número da equipe vai na caixinha
  e no envio o nome é recomposto ("TUCANO 2") — planilha, PDF e Dropbox como antes.
- Caixinha **obrigatória** quando o projeto tem mais de uma equipe, e só aceita
  equipe que existe. Projeto com **uma equipe só** (ex.: BAIXA DO FEIJÃO 1) já vem
  com o número, sem escolha. Trocar de projeto esvazia um número que não existe no novo.
- Lista de técnicos = soma das equipes do projeto, livres entre elas; o aviso mostra
  "N técnicos do projeto X". 1 RDO por técnico por dia continua valendo.
- Rascunho/último RDO antigos guardavam "TUCANO 2": não voltam sozinhos no campo
  Projeto (o técnico escolhe de novo; quem está na aba SUPERVISORES recebe pelo projeto).
- Só mudou o `rdo/index.html` (funções `grupoDoParque`, `ehGrupo`, `sugerirEquipeNum`).
  Cópia de antes: `rdo/index.html.bak-2026-12-01c`. `sw.js` v84, depois v85 (só para forçar
  os celulares a apagarem o cache antigo e baixarem tudo de novo).

## Atualização de 01/12/2026 (2) — RDO: DOLORES como um projeto só + 1 RDO por técnico por dia

**DOLORES (só ela, por enquanto — lista `PROJETOS_AGRUPADOS` no `rdo/index.html`):**
- Na aba SUPERVISORES a Dolores tem uma linha por equipe ("Dolores Eq 1".."Dolores Eq 4",
  3 técnicos cada). No RDO o campo **Projeto** mostra só **DOLORES**, e o número da
  equipe vai na **caixinha Equipe**, que fica **obrigatória** e tem de ser uma
  equipe que existe na aba (hoje 1, 2, 3 ou 4).
- A lista de técnicos da Dolores é a **soma das 4 equipes (12)**, e qualquer um
  pode ir em qualquer equipe. Quem não é da Dolores não aparece e barra o envio;
  ao trocar para a Dolores, quem não é de lá sai da equipe (com aviso).
- Quem está numa linha da Dolores na aba abre o RDO com o projeto travado em
  DOLORES e a caixinha com a equipe dele (pode trocar).
- **No envio o nome é recomposto**: DOLORES + equipe 3 → "Dolores Eq 3" (o nome
  real da aba). Planilha, PDF, e-mail e pastas do Dropbox continuam como antes,
  e cada equipe tem o seu RDO do dia (um não substitui o outro).
- Outros projetos: nada muda (cadastro inteiro na lista, caixinha opcional).
- **Aviso acima dos técnicos**: com a DOLORES escolhida mostra "12 técnicos do projeto
  DOLORES" (e não o cadastro inteiro). `sw.js` v83.
- **O card Equipe nunca trava**: antes, quem recebia a equipe do último RDO ficava
  com os técnicos desabilitados até tocar em "Editar". Agora vêm preenchidos e
  livres para trocar (função `aplicarUltimoRdo`).

**Cada técnico só pode estar em 1 RDO por dia (todos os projetos):**
- Conferido no **Apps Script** (`conflitoTecnicosDoDia`, RDO.gs) antes de gravar,
  pela coluna `Matriculas` da aba Relatorios. O RDO que está sendo refeito (mesma
  equipe + data, ou mesmo técnico logado + data) não conta.
- O técnico vê "RDO NÃO enviado… Já estão em outro RDO de 01/12/2026: Odilon
  (mat. 130) — Dolores Eq 3…" e o rascunho fica salvo para ajustar a equipe.

**Backend:** `resumoProjetos` (Code.gs) devolve `equipes: {'CLIENTE|PARQUE': [matrículas]}`;
cache das listas `INPUTS_V6` (RDO.gs); regra nova `conflitoTecnicosDoDia` (RDO.gs).
**Publicar nova versão da implantação existente.** Sem o Apps Script novo: o
projeto DOLORES, a caixinha obrigatória e a recomposição já funcionam, mas a
lista de técnicos não filtra e a regra de 1 RDO por dia não é conferida.

Cópias de antes: `rdo/index.html.bak-2026-12-01b`, `Code.gs.bak-2026-12-01`, `RDO.gs.bak-2026-12-01`.

## Atualização de 01/12/2026 — RDO: caixinha da equipe (0 a 6)

- No card **Identificação**, ao lado do **Parque**, há uma caixinha **Equipe**
  com 0, 1, 2, 3, 4, 5 e 6 (ou "—", vazio). Escolha livre do técnico, inclusive
  quando cliente e parque vêm travados pelo projeto.
- Se o nome do parque termina com um número de 0 a 6 ("GAMELEIRA 1",
  "Dolores Eq 2"), a caixinha já vem com ele; o técnico pode trocar, e a troca
  dele vale (trocar de parque depois não sobrescreve).
- Vai no rascunho, no PDF gerado no aparelho ("Parque: GAMELEIRA 1 — Equipe 2")
  e no envio (campo `equipe_num`).
- **O Apps Script ainda não grava esse campo**: o PDF do Dropbox, o e-mail e a
  planilha não mostram o número enquanto o `RDO.gs` não for ajustado.
- **No painel do RDO, "Parque" virou "Projeto"**: rótulo do campo, "Selecione o
  projeto…", aviso "Cliente e projeto preenchidos pela aba SUPERVISORES." e as
  mensagens de campo faltando. O PDF, o resumo depois do envio, o e-mail e a
  planilha continuam dizendo "Parque".
- Só mudou o `rdo/index.html`. Cópia do anterior em `rdo/index.html.bak-2026-12-01`.
- `CACHE` do `sw.js` subiu para v82.

## Atualização de 06/10/2026 — RDO: horários da WTG (SIEMENS)

- Com cliente SIEMENS, **Parada da WTG, WTG posto em marcha, Fibra-on e
  Fibra-off** ficam **vazios e bloqueados** (e deixam de ser obrigatórios)
  quando o técnico marca **Solo** em Local de atividade, ou **Stand by** /
  **Feriado (folga)** em Atividade realizada. Aparece o aviso "Não se aplica".
- "Stand by" pega qualquer opção com *stand by* no nome (inclui STAND BY
  CLIENTE). "Feriado" segue a mesma regra do modo feriado (opção ou tipo de
  reparo com *feriado* no nome).
- Se o técnico desmarcar Solo/Stand by/Feriado, o que ele tinha digitado volta.
- No PDF e no Sheets esses campos saem vazios ("—" no PDF).
- **Só mudou o `rdo/index.html`.** O Apps Script não confere esses campos.
- `CACHE` do `sw.js` subiu para v52.

## Atualização de 05/10/2026 — Meus Dados: Disponibilidade

- **Card novo `meus-dados/disponibilidade.html`.** O técnico marca, por mês,
  se **pode** ou **não pode** ser convocado; abrindo o mês, escolhe semana a
  semana (W ISO, segunda a domingo). Tocar de novo na opção marcada desmarca.
  Janela: da semana atual até completar 6 meses (`DISP_MESES`). A semana
  pertence ao mês da sua **quinta-feira** — nenhuma semana aparece em dois meses.
- **Backend em `EW-Apps-Script-RDO/Disponibilidade.gs`** (3º arquivo do mesmo
  projeto). Ações `disponibilidade` e `salvarDisponibilidade`, com plano B por
  GET/JSONP como as outras telas. O servidor só aceita semanas da janela atual.
- **Fonte da verdade = aba `Disponibilidade` de uma planilha Google própria**,
  apontada pela Propriedade do Script **`DISP_SHEET`** (link ou ID). Não usa a
  planilha do RDO; sem `DISP_SHEET` a tela mostra erro.
  O `CONTROLE DISPONIBILIDADE.xlsx` do Dropbox (RH & DP/8 - VAGAS/CONTROLES
  DIVERSOS) é **regerado inteiro** pelo gatilho `dispGatilho` (5 min) quando
  alguém salva ou a semana vira. **Não editar o Excel à mão** — é sobrescrito.
  Layout: A = matrícula, B = nome, uma coluna por semana (cabeçalho em 2 linhas:
  mês mesclado + W/datas), SIM verde / NÃO vermelho / vazio = não respondeu,
  última coluna = data da última atualização do técnico. Só aparece quem já
  salvou pelo menos uma vez. Semanas passadas saem do Excel, mas ficam no Sheets.
- **Para ligar:** criar a propriedade `DISP_SHEET` → colar `Code.gs` + `Disponibilidade.gs` → rodar
  `testarDisponibilidade()` (gera o Excel e mostra o resultado no log) →
  rodar `instalarGatilhoDisponibilidade()` uma vez → publicar **nova versão da
  implantação existente**. A conta do Dropbox do app precisa enxergar a pasta
  do RH; se o teste der 409, é permissão de pasta.
- `CACHE` do `sw.js` subiu para v51.

## Atualização de 01/10/2026

- **RDO — Almoço/Janta com exatamente 1 h.** Cada bloco de Almoço/Janta com
  duração diferente de 60 min (para menos ou para mais) trava o envio. Ao
  escolher Almoço com o início preenchido, o fim já vem +1 h, e o bloco mostra o
  intervalo. Constante `ALMOCO_MIN` no `rdo/index.html` (para aceitar mais de
  1 h, troque o `!==` do envio e do aviso por `<`). Não vale no modo Feriado.
  **A regra é só no app** — o Apps Script não confere.
- **RDO ganhou a seta voltar** no cabeçalho (vai para o menu de ferramentas sem
  sair da conta; grava o rascunho antes e avisa se houver fotos/assinatura).
- **Padrão RDO nos checklists e no EHS.** `ew-form.css` (tela) e `ew-form.js`
  (tema + PDF) na raiz valem para Gerador, Plataforma, Veículo, Abastecimento e
  Report Diário de EHS. O PDF passou a ter o layout do PDF do RDO: cabeçalho
  EXTREME WIND, linha azul, seções, tabela rótulo/valor, fotos 3 por linha e
  assinatura com nome. Nos formulários do construtor, o `ew-form.js` substitui o
  `montarPDF()` do modelo — por isso ele tem de vir no FIM do `<body>`.
  Os dois arquivos estão no `CORE` do `sw.js`: sem eles o PDF não sai offline.
- **`_costurar.js` agora também costura o EHS** e aplica cabeçalho, CSS, PDF e
  crédito. Rode `node _costurar.js` depois de baixar qualquer formulário do
  construtor (ou de rodar o `_gerar.js`).
- **Menus padronizados:** seta voltar sempre redonda no canto superior esquerdo
  (inclusive no menu de Ferramentas), logo no topo, cartões em grade no PC.
  Meus Dados e EHS foram refeitos no mesmo modelo. Corrigido de passagem: no PC
  o título e a descrição dos cartões saíam na mesma linha.
- **Crédito no rodapé:** "Realizado por Ramiro Neto" em Calculadora e Fotocard;
  "Realizado por Ryan Neves" no resto (menus incluídos).
- **EHS exige login** como os outros apps: `guard.js` no menu EHS e no Report
  Diário (`guard: true` no `_costurar.js`). Link direto sem sessão volta para a
  tela de entrada.
- `CACHE` do `sw.js` subiu para v49.


Site único no GitHub Pages: uma tela de entrada, um menu, quatro apps.

## O que mudou nesta versão

- **O login saiu do RDO e virou a porta do site.** Quem abre qualquer página cai na tela de entrada. Depois de entrar, o menu aparece e os quatro apps abrem sem digitar nada de novo.
- **Os quatro apps agora exigem login** — antes, calculadoras, checklist e fotocard abriam para qualquer um com o endereço.
- **Um service worker só.** Eram três (raiz, `fotocard/`, RDO), e cada um apagava o cache dos outros na ativação. Era o motivo de o app "perder o offline" sozinho.
- Cada app ganhou sua pasta.

## Estrutura

```
/
├── index.html                    tela de entrada + hub + menu das ferramentas
├── guard.js                      porteiro de sessão
├── prazos.js                     sinal de prazo semanal nos cartões
├── sw.js                         service worker (offline)
├── manifest.json                 instalação como app
├── logo-ew.png, logo-oem*.png    logos (compartilhados)
├── icon-192.png, icon-512.png    ícones
├── .nojekyll
│
├── meus-dados/                   hub pessoal (vem ANTES das ferramentas)
│   ├── index.html                submenu Meus Dados
│   ├── pe-de-meia.html           consulta dos valores guardados
│   ├── cursos.html               descontos de cursos (gerado)
│   └── dividas.html              valores em aberto (gerado)
│
├── rdo/index.html                Relatório Diário de Operação
├── fotocard/                     Fotocard / Timestamp
│   ├── index.html
│   ├── sw.js                     stub que desinstala o SW antigo
│   ├── manifest.json, icon-*.png, README.md
├── calculadora/
│   ├── index.html                seletor de cliente (era calculadora.html)
│   ├── calculadora-nordex.html
│   ├── calculadora-ge.html
│   └── calculadora-siemens.html
├── Checklist Almoxarifado/
│   ├── menu.html                 submenu: Almoxarifado/Segurança e Frotas (é o que o menu abre)
│   ├── almoxarifado-seguranca.html   Materiais + 5 checklists de inspeção (forms.app)
│   └── index.html                Checklist de Materiais
├── Checklist Frotas/
│   ├── index.html                seletor dos 3 checklists de frota
│   ├── gerador-eletrico.html     gerado pelo construtor
│   ├── plataforma.html           gerado pelo construtor
│   ├── veiculo.html              gerado pelo construtor
│   ├── _costurar.js              guard.js + seta voltar + marcação de prazo
│   └── modelos/                  construtor-formulario_2.html + os 3 .json
│
├── EW-Apps-Script-RDO/Code.gs    backend do RDO (colar no Apps Script)
├── EW-Apps-Script-RDO/Abastecimento.gs  2º arquivo do MESMO projeto (Checklist Frotas)
├── EW-Sheets-Script/Code.gs      backend das calculadoras/checklist
├── ew-dropbox-proxy/worker.js    Cloudflare Worker
└── SEGURANCA.md                  revisão de segurança de 06/08/2026
```

## As duas telas depois do login

Entrando, o técnico cai no **hub**, com duas opções:

| Opção | Vai para |
|---|---|
| Ferramentas de Campo | `index.html#ferramentas` — os quatro apps de sempre |
| Meus Dados | `meus-dados/index.html` |

O hub e o menu de ferramentas moram no **mesmo `index.html`**, trocados pelo
`#hash`. Foi feito assim para não mexer no caminho relativo de nenhum app: se o
menu tivesse virado uma pasta, `rdo/index.html` e companhia teriam que virar
`../rdo/index.html` em todo lugar.

Por causa disso, a seta "voltar" dos apps aponta para `../index.html#ferramentas`,
e não para `../index.html` — senão o técnico voltaria para o hub e teria que dar
dois toques toda vez. Já as saídas por **logout ou sessão expirada** continuam
indo para `../index.html` puro, que é onde mora a tela de entrada.

## Meus Dados — Pé de meia, Cursos e Dívidas

Três consultas, três abas da **mesma planilha**, mesma mecânica:

| Tela | Aba | Busca por | Linhas por pessoa |
|---|---|---|---|
| Pé de meia | `Pé de meia` | CPF | 1 |
| Cursos | `Cursos` | matrícula | N (um curso cada) |
| Dívidas | `Dívidas` | matrícula | N (uma dívida cada) |

Não achou a pessoa → mensagem própria de cada tela ("Não há valor guardado na
sua conta", "Não há desconto relacionado ao pagamento de cursos", "Não há
dívidas registradas na sua conta"). A data da coluna H aparece nos dois casos,
achando ou não.

**Nem o CPF nem a matrícula viajam pelo navegador.** A sessão do site guarda só
token, nome e matrícula. Quem faz a ligação é o backend: o token é assinado e
carrega a matrícula; daí sai o CPF (mini master, coluna H) para o Pé de meia, ou
a própria matrícula para Cursos e Dívidas. Sem sessão válida ninguém consulta
nada, e o CPF nunca volta para a tela.

### Uma consulta só no backend

Tudo passa por `consultaPessoal({token, tipo})`, e o catálogo das três abas mora
em **`CP_CONSULTAS`**, no `Code.gs`. Para acrescentar uma quarta aba amanhã
basta uma entrada lá e um HTML novo — o resto do backend não muda.

A ação antiga `peDeMeia` continua existindo como atalho para
`consultaPessoal({tipo:'peDeMeia'})`. É por isso que o `pe-de-meia.html` não
precisou ser trocado junto: quem já tem a versão antiga no celular continua
funcionando enquanto o service worker não atualiza.

### O que precisa estar configurado

1. **Colar o `EW-Apps-Script-RDO/Code.gs` novo** no projeto do Apps Script do RDO.
2. **Publicar como NOVA VERSÃO da implantação existente** (Implantar → Gerenciar
   implantações → lápis → Versão: Nova versão). Criar uma implantação nova geraria
   outro endereço e o login pararia de funcionar.
3. **Dar acesso de leitura** da planilha à conta que publicou o Apps Script.
   Sem isso a consulta devolve erro de permissão.
4. Rodar **`testarConsultas()`** no editor e ler o log: ele percorre as três abas
   e mostra linha do cabeçalho, colunas achadas, colunas NÃO achadas, data e
   quantas pessoas entraram na tabela. É o teste que diz se a leitura acertou o
   layout — e o único jeito de saber que a aba `Dívidas` foi encontrada.

Propriedades do Script opcionais: `PEDEMEIA_SHEET_ID`, `PEDEMEIA_ABA`,
`CURSOS_ABA`, `DIVIDAS_ABA`. Os padrões já apontam para os nomes atuais.

### Como as abas e as colunas são achadas

**A aba** é achada pelo nome ignorando acento e caixa (`cpAcharAba`), com nome
exato tendo prioridade. `Dívidas`, `DÍvidas` e `dividas` chegam todas na mesma
aba — o nome real da aba estava escrito de dois jeitos diferentes na origem, e
não vale a pena a tela quebrar por causa disso.

**O cabeçalho** não é por posição fixa, porque planilha de administração muda de
lugar. O backend varre as 40 primeiras linhas procurando a linha que tenha a
coluna-chave (`CPF` ou `MAT`) e pelo menos dois dos títulos de valor. A
comparação passa por `pdmNorm()`, que tira acento, sobe para maiúscula e troca
pontuação por espaço — é o que faz `PÉ-DE-MEIA DA SEMANA` casar com
`PE DE MEIA DA SEMANA`.

**O casamento é em dois passes** (`cpCasarCabecalho`): primeiro igualdade exata,
depois "contém" só para o que sobrou, pulando coluna já usada. Isso não é
preciosismo: `VALOR` é pedaço de `VALOR PAGO`. Com um pass só de substring, uma
planilha que trouxesse `VALOR PAGO` antes de `VALOR` grudaria o campo Valor na
coluna errada — e o técnico veria número trocado sem nenhum erro na tela.

**A data** vem de outro caminho: procura na **coluna H**
(`PDM_COL_DATA_PADRAO`) a célula que começa com "Valor atualizado em", e pega a
de baixo (olha até 3 linhas abaixo se estiver vazia). Não achando na H, varre as
outras colunas.

### As telas de Cursos e Dívidas são geradas

`cursos.html` e `dividas.html` saem do mesmo template — só mudam rótulo, ícone,
cor e a mensagem de "não tem nada". **Não edite os dois à mão**: a primeira
correção feita só num deles já faz os dois divergirem. O gerador é o
`meus-dados/_gerar-telas.py` que veio junto; mexa nele e rode de novo.

O `pe-de-meia.html` ficou de fora do gerador de propósito: ele mostra 1 linha,
não uma lista, e forçar os dois formatos no mesmo template deixaria o template
mais complicado que os dois arquivos separados.

### Decisões que valem revisar

- **Sem cache dos valores no aparelho.** Offline a tela diz que precisa de
  internet, em vez de mostrar número velho. Valor de dinheiro desatualizado
  gera mais confusão do que valor nenhum. O cache do lado do servidor é de
  5 minutos (`PDM_CACHE_SEG`).
- **O plano B por JSONP manda o token na URL.** É o mesmo caminho que o login já
  usa, e existe porque em alguns aparelhos o navegador não deixa ler a resposta
  do POST. Para cortar: apague os blocos `p.acao === 'peDeMeia'` e
  `p.acao === 'consultaPessoal'` do `doGet` e a `pedirJsonp()` dos HTML.
- **Total só aparece com mais de um item.** Com um curso só, repetir o mesmo
  número embaixo não informa nada. Está em `consultaPessoal`, no `if
  (regs.length > 1)`.
- **Saldo devedor zerado sai em verde com ✓.** É a informação que o técnico
  procura primeiro. Classe `.quitado` nos HTML gerados.
- **O campo destacado** de cada tela é o `destaque` do `CP_CONSULTAS`: hoje
  `total` no Pé de meia e `saldo` nas outras duas.

## Como o login funciona

1. `index.html` pede matrícula e CPF e manda para o Apps Script do RDO.
2. Deu certo: grava `ew_sessao` no `localStorage` (token, nome, matrícula, validade de 48 h).
3. `guard.js` roda no `<head>` de cada app. Sem sessão válida, a página nem monta — volta para o menu.
4. O RDO manda o `token` junto em cada envio, e o Apps Script confere.

O `guard.js` deriva o endereço da raiz pelo próprio `src`, então funciona tanto em `usuario.github.io` quanto em `usuario.github.io/Repositorio/`.

## Publicar

1. Suba o conteúdo desta pasta para a raiz do repositório.
2. Settings → Pages → Branch `main`, pasta `/ (root)`.
3. Abra num celular e teste a entrada.

## Publicou versão nova e o técnico continua vendo a antiga?

O service worker busca pela rede primeiro, então a versão nova chega sozinha na primeira abertura com internet. Para forçar, suba o número em `sw.js`:

```js
const CACHE = 'ew-site-v25';   // v26, v27...
```

Se `CORE` ganhar um arquivo que não existe, a instalação inteira do service worker falha e ninguém fica com offline. Ao renomear ou mover arquivo, ajuste a lista.

## Trocar o endereço do Apps Script do RDO

Aparece em dois lugares, e os dois precisam ser iguais:

- `index.html` — constante `ENDPOINT`, no bloco de login
- `rdo/index.html` — constante `ENDPOINT`

## Detalhes que vale saber

- **Sem internet só entra quem já entrou antes.** A conferência de matrícula e CPF é feita pelo servidor. Dentro das 48 h da sessão tudo funciona offline; passado o prazo, o técnico precisa de sinal uma vez.
- **A fila offline do RDO não se perde no logout.** Ela mora no IndexedDB, separada da sessão. Mas só volta a subir depois de entrar de novo.
- **`fotocard/sw.js` virou um stub de desinstalação.** Os celulares que já usaram o Fotocard têm o service worker antigo instalado naquela pasta; é de lá que o navegador busca a atualização. Ele se desinstala e apaga o cache próprio. Dá para apagar o arquivo daqui a alguns meses, quando todo mundo já tiver aberto o app uma vez com internet.
- **`html2canvas.min.js` ficou de fora** (198 KB). O Fotocard só o citava num comentário — o card é desenhado no Canvas 2D nativo desde a v38.
- **`fotocard - Atalho.lnk` ficou de fora.** É atalho do Windows, não serve no site.
- **O `guard.js` não é segurança, é conveniência.** Qualquer pessoa grava uma sessão falsa pelo console e abre as telas. O que protege os dados é o backend conferir o token — o Apps Script do RDO faz isso, com bloqueio de 10 minutos após tentativas demais.

## Os quatro checklists de inspeção (forms.app)

Ficam em `Checklist Almoxarifado/almoxarifado-seguranca.html` e são só atalhos: abrem em nova
aba os formulários hospedados no forms.app. Não guardam nada no aparelho e não
funcionam offline — o técnico precisa de sinal para preencher e enviar, e as
respostas caem no painel do forms.app, não no Sheets nem no Dropbox da EW.

| Botão | Endereço |
|---|---|
| Acesso por Cordas | `https://099hu7e7.forms.app/checklistquipamentosindividuais-1` |
| Equipamentos Individuais | `https://099hu7e7.forms.app/checklistquipamentosindividuais` |
| Ferramentas Gerais | `https://checklist.forms.app/formulario-de-ferramentas` |
| Kit LOTO | `https://checklist.forms.app/formulario-de-ferramentas-1` |

O checklist de **Plataforma saiu desta lista em 27/08/2026**: ele virou página
do próprio site, em `Checklist Frotas/plataforma.html`. Deixar os dois no ar
geraria duas versões da mesma conferência, cada uma mandando a resposta para um
lugar diferente.

Para trocar um endereço, mexa só no `href` do cartão correspondente.

## Prazo semanal dos checklists

`prazos.js` (raiz) pinta o cartão do checklist de vermelho conforme o prazo se
aproxima. A janela abre toda **sexta**:

| Checklist | Id | Prazo | Baixa |
|---|---|---|---|
| Materiais | `materiais` | segunda | automática (ao enfileirar o envio) |
| Acesso por Cordas | `cordas` | segunda | manual |
| Equipamentos Individuais | `epi` | segunda | manual |
| Ferramentas Gerais | `ferramentas` | segunda | manual |
| Kit LOTO | `loto` | segunda | manual |
| Veículos (Frotas) | `veiculo` | terça | automática (ao gerar o PDF) |

Prazo de segunda → cartão volta ao normal na terça. Prazo de terça → volta na
quarta.

**Baixa manual**: os quatro de inspeção moram no forms.app, que não tem como
avisar o site que foram preenchidos. Nesses, o técnico toca na etiqueta
vermelha e confirma. A etiqueta tem ✓ e alvo de toque de 30 px, e o toque não
abre o formulário (`preventDefault` — o cartão é um link).

O tom fecha a cada dia — âmbar na sexta, vermelho forte no dia do vencimento,
com a etiqueta piscando. Passado o prazo o cartão volta ao normal, tenha sido
feito ou não, e fica assim até a sexta seguinte.

**Feito** baixa o alerta na hora e vale até o fim do ciclo, por checklist —
dar baixa no Kit LOTO não apaga o alerta dos outros quatro.

Onde aparece: os **seis cartões** de checklist, mais três cartões-resumo que
juntam vários — **Checklist** no menu principal, e **Almoxarifado — Segurança**
e **Frotas** no submenu. O resumo mostra o mais urgente e quantos ainda faltam
("4 pendentes · Vence amanhã").

Para pôr num cartão, basta `data-ew-prazo`. Aceita um id (`veiculo`), um grupo
(`almoxarifado`, `frotas`) ou vários separados por vírgula. Os grupos ficam em
`GRUPOS`, no `prazos.js` — checklist novo entra ali e todos os cartões-resumo
passam a contar com ele, sem mexer em HTML nenhum.

**É sinal visual, não é controle.** O "feito" mora no `localStorage`, que é por
aparelho e por navegador: o telefone do técnico não sabe que o do colega já
fez. Quem tem a verdade é a planilha. Isto serve para lembrar quem está com o
aparelho na mão.

Para mudar prazo ou escala de cor, mexa em `PRAZOS` e `cor()` no `prazos.js` —
os dois valem para o site inteiro.

## Checklist Frotas

Três checklists que **não** dependem do forms.app: rodam no próprio site, geram
o PDF no aparelho e funcionam offline depois da primeira abertura.

| Checklist | Arquivo | Origem |
|---|---|---|
| Gerador elétrico | `Checklist Frotas/gerador-eletrico.html` | `https://checklist.forms.app/check-list-gerador-eletrico` |
| Plataforma | `Checklist Frotas/plataforma.html` | `https://checklist.forms.app/formulario-plataforma-` |
| Veículo (semanal) | `Checklist Frotas/veiculo.html` | `https://checklist.forms.app/formulario-de-inspecao-do-veiculo` |

Os três HTML são **gerados**, não escritos à mão. Quem manda é o modelo JSON em
`Checklist Frotas/modelos/`. Para mudar uma pergunta:

1. Abra `Checklist Frotas/modelos/construtor-formulario_2.html`.
2. **Abrir modelo** → escolha o `.json` do checklist.
3. Edite, **Gerar formulário**, **Baixar arquivo** e substitua o HTML na pasta.
4. Baixe também o modelo atualizado (**Salvar modelo**) por cima do `.json`.

O passo 4 não é opcional: se o `.json` ficar velho, a próxima edição parte de
uma versão anterior e desfaz o que você acabou de fazer.

Depois de substituir qualquer um dos três HTML, rode `node _costurar.js` na
pasta.

**Duas costuras** são aplicadas ao que sai do construtor, e é o `_costurar.js`
que faz isso: o `<script src="../guard.js">` (senão o link direto pula o login)
e a seta "voltar" no cabeçalho (no PWA não existe barra de navegador). Sem a
seta, quem entra num checklist fica preso e o menu parece não funcionar.

### O que mudou em relação ao forms.app

- **Matriz de seleção** virou uma pergunta de escolha única por linha — o
  construtor não tem tabela de rádios. As opções (Conforme / Não conforme / N/A)
  são as mesmas, e o PDF sai linha a linha.
- **Vídeo** virou registro fotográfico sequencial. O PDF é montado no aparelho
  pelo jsPDF e não embute vídeo.
- **Nome completo** (Parque / Veículo) virou dois campos de texto, com os
  mesmos rótulos que o forms.app usava.
- **Página de boas-vindas e quebras de página** não existem: o formulário é uma
  rolagem só. Os textos de instrução foram para o campo de ajuda logo abaixo.
- A matriz eletromecânica do gerador tem **"Quanto ao marcador de combustível?"
  repetido** — o erro está no formulário original. Ficou como
  `... ? (2)` para dar para distinguir no PDF. Vale corrigir na fonte.

Texto de pergunta ficou igual ao original, erros de digitação inclusive
(`PLATAFOMRA`, `RESGISTRO`) — é o que o técnico reconhece. Opção de resposta e
texto de ajuda com erro foram corrigidos, porque saem impressos no PDF:
`não alicado` → `não aplicado`, `RIGIÃO` → `REGIÃO`. O `LEIA-ME.md` da pasta
`Checklist Frotas/` lista tudo item a item.

### Para onde vai o PDF

Hoje: só para os downloads do aparelho. O campo **Endereço do Apps Script** está
vazio de propósito nos três modelos. Preenchendo esse campo no construtor (e
regerando), o formulário passa a mandar o PDF para o Dropbox e a linha para a
planilha, como o RDO faz. As pastas de destino já estão escritas nos modelos:
`/EW - CHECKLIST FROTAS/<EQUIPAMENTO>/<MM-AAAA>/`.

## Checklist de Materiais — revisão de 27/08/2026

**Nordex e GE deixaram de dividir a mesma lista.** Eram `LISTA_NORDEX_GE`; hoje
são `LISTA_NORDEX` (43 itens) e `LISTA_GE` (47). Mexer numa não mexe na outra.

| Mudança | Nordex | GE | Siemens |
|---|---|---|---|
| TECIDO BIAX 750 | saiu | saiu | — |
| BALSA CORE 50 | saiu | saiu | — |
| BALSA CORE 32MM / 45MM | — | entraram | — |
| ESPUMA 20MM | ficou | virou `ESPUMA DE PVC S/ GROOVING 20MM` | — |
| RESINA LR-135 + ENDURECEDOR LH-135 | saíram | saíram | — |
| ENDURECEDOR LH-637 | entrou | entrou | — |
| TYVEK 60% | virou `TYVEK` | virou `TYVEK` | já era `TYVEK` |
| LOCTITE | virou `LOCTITE-243` | virou `LOCTITE-243` | — |
| COMBI | virou `COMBI 900` | virou `COMBI 900` | já era `COMBI 900` |
| MACACÃO 100% | saiu | saiu | — |
| Resina/endurecedor alternativos de balanceamento | — | entraram | já tinha |
| CYTEC — SCOTER | — | — | saiu |
| BASE MASSA — CRYSTIC X401 | — | — | virou `MASSA FILLER POLYESTER` |
| MASSA GT60 | — | — | entrou |
| ENDURECEDOR MASSA / GEL COAT — MEKP | — | — | saíram |
| BASE ADESIVO — SIKAFORCE-818 L07 | — | — | virou `ADESIVO — SIKAFORCE 818-L07` |
| ENDURECEDOR ADESIVO — SIKAFORCE-050 | — | — | saiu |

Os preços novos vieram da lista mestra: LH-637 = 708 (R$ 286,38), BALSA 32MM =
726 (R$ 346,00), BALSA CORE 45MM = 363 (R$ 550,20), ESPUMA S/ GROOVING = 202
(R$ 232,50), MASSA FILLER POLIESTER = 733 (R$ 70,52), ADESIVO SIKAFORCE = 338
(R$ 212,00), alternativos = 720/721.

**Só a MASSA GT60 ficou sem preço** — não existe código com "GT60" na lista
mestra. Ela conta normalmente no checklist e aparece no bloco "MATERIAIS SEM
PREÇO" do relatório. Enquanto estiver lá, o total da Siemens está subestimado.

**Duas traduções do `MAPA_MAT` foram REMOVIDAS, não redirecionadas**: o par
Hexion LR-135/LH-135 e o SikaForce-050. Se a calculadora ainda lançar esses
materiais, eles aparecem como "material não encontrado no checklist" — visível,
em vez de somar em silêncio no material errado. Quando a engenharia disser qual
é o substituto, aponte no `MAPA_MAT`.

**Um bug foi corrigido de passagem**: `["LH637", "ENDURECEDOR LH 635"]` mandava
todo consumo de LH-637 da calculadora para o LH-635, porque o LH-637 não existia
no checklist. Agora existe e aponta para si.

### Material fora da lista

O parque recebe coisa que a lista mestra não prevê, e isso não era contado.
Agora tem, no fim da lista, **"Há material em campo que não está na lista?"** —
Sim abre linhas de Material + Quantidade + unidade. As linhas vão para a
planilha como qualquer outro item; como não têm preço cadastrado, caem sozinhas
no bloco "MATERIAIS SEM PREÇO", que é o lugar certo para alguém decidir se
viram item de lista. Guardado por cliente E por modo (estoque/entrada), igual às
quantidades. Linha pela metade (só nome ou só quantidade) trava o envio.

**Quantidade zero não pede foto** — já era assim antes desta revisão
(`Number(qtd) > 0` em `pendencias()`): item zerado não tem tambor no parque
para fotografar.

### Entrada de material está DESLIGADA

Desativada a pedido da engenharia em 27/08/2026. A aba continua na tela,
apagada e com o selo `off`, para o técnico saber que a função existe e está
desativada — e não achar que sumiu do app.

**Para religar: `const ENTRADA_ATIVA = true;` no `index.html` do checklist.**
Só isso. O estado da aba, o bloqueio do clique e a coerção do modo salvo saem
todos dessa flag — não há segundo lugar para lembrar.

O código da entrada continua inteiro: o modo, as chaves separadas de
armazenamento (`ew_checklist_ent_*` / `ew_checklist_fent_*` / `ew_checklist_xent_*`),
a exigência de lote e validade, e o tratamento de linhas ENTRADA no Apps Script.
Nada foi apagado.

Quem tinha o aparelho salvo no modo entrada cai em "contagem de estoque" ao
abrir, e o valor salvo é corrigido — em vez de ficar preso numa aba que não
responde. O que já foi enviado como ENTRADA continua na planilha e continua
sendo usado pelas análises.

Enquanto estiver desligada, o consumo calculado pela análise semanal **não
desconta reabastecimento**: um material que foi reposto no parque aparece como
se tivesse sido consumido menos do que foi. Contagem de estoque não é afetada.

## Checklist de Materiais — unidades, fotos e PDF

**A unidade não é mais escolhida em campo.** Ela vem das planilhas de
acompanhamento de materiais e está fixa no `index.html` do checklist, em
`UNIDADE_NORDEX_GE` (aba "Contagem") e `UNIDADE_SIEMENS` (aba "PADRÃO"). O
motivo é a conferência semanal: se o app mandar `un` onde a planilha espera
`kg`, a comparação não fecha. Traduções aplicadas: `KG`→`kg`, `M²`→`m²`,
`ML` (metro linear) e `M`→`m`, `UN`/`UND`→`un`, `LT`→`L`.

Ao incluir material novo na lista, acrescente a unidade nesses dois mapas —
sem entrada no mapa, o item cai no `un` padrão.

Duas exceções deliberadas: **macacão 100%** e **fita crepe larga** estão na
planilha como `KG` e classificados como QUÍMICOS. São consumíveis, e no app
valem `un` — a engenharia decidiu assim em 26/08/2026. Na aba PADRÃO a "FITA
CREPE" já é `UN`, o que confirma que o `KG` da aba Contagem é erro de digitação.
Enquanto a planilha não for corrigida, a coluna Unidade da aba `Checklist_*`
vai dizer `un` para esses dois e a planilha de acompanhamento vai dizer `KG`.
Não quebra cálculo nenhum (a análise só usa a quantidade), mas é divergência
visível — corrija a planilha quando der.

Seis itens Siemens não existem em nenhuma das duas abas — massa, gel coat e
adesivo (Crystic, MEKP, SikaForce) e a fita 3M WPT2. A unidade deles é
suposição nossa e está marcada com comentário no arquivo.

**Foto dos químicos.** Resina, endurecedor, pintura, adesivo, massa, gel coat,
diluente e parafina ganharam campo de foto (é a mesma lista de `PERECIVEIS`,
via `ehQuimico`). A foto é reduzida para 1000 px no maior lado e gravada como
JPEG de qualidade 0,6 — dá uns 80 KB, o bastante para ler rótulo de lote. Ela
mora em chave separada da contagem (`ew_checklist_fest_*` / `ew_checklist_fent_*`)
para que estourar a cota do navegador gravando foto não leve a contagem embora.
`Limpar QTDs` apaga as fotos do modo atual junto.

Só é cobrada foto de químico **com quantidade** — item zerado não tem tambor no
parque para fotografar.

**Os botões só liberam com tudo preenchido.** `Enviar para a planilha` e
`Compartilhar (PDF)` ficam travados até: cabeçalho completo, TODOS os itens com
quantidade (zero conta — numa contagem "não tem nenhum" é resposta), todo
químico com quantidade com foto, e — na entrada — lote e validade dos
perecíveis. A tarja acima dos botões diz o que falta.

**O zero vai para a planilha.** `coletados()` manda todo item que tem valor,
inclusive `0` — é o que diz "conferi e não tem nenhum". Sem essa linha o
material desaparecia da janela da análise semanal e `consumoPeloChecklist` não
tinha base nem fim para fechar o consumo daquele material.

O `Code.gs` não precisou de mudança: ele já gravava `Number(item.qtd) || 0`, o
upsert por Semana+Parque+Material+Tipo não filtra valor, e `coletarLotes_()`
ignora linha sem validade — então perecível zerado não gera alerta falso. O
efeito prático é que cada envio agora grava a lista inteira (45 a 47 linhas por
cliente/parque/semana) em vez de só os itens com sobra.

Cuidado ao mexer em `pendenciasLote()`: lote e validade só são cobrados de
perecível com quantidade **maior que zero**. Sem esse filtro, desde que o
`coletados()` passou a trazer os zeros, o app passaria a exigir rótulo de
material que nem foi recebido.

**Compartilhar gera o PDF no próprio aparelho.** `gerarPDF()` escreve o PDF à
mão, sem biblioteca: o app precisa funcionar offline e a política de segurança
da página não deixa carregar script de fora. São páginas A4 com Helvetica
(WinAnsiEncoding, que cobre o português) e as fotos embutidas como JPEG via
filtro `DCTDecode` — sem recompressão. Depois vai para o `navigator.share` com
o arquivo anexado, que é o que abre o WhatsApp. Onde o navegador não sabe
compartilhar arquivo, o PDF é baixado para anexar à mão.

`Exportar CSV` e `Imprimir / PDF` saíram.

## Gasto em R$ (Apps Script)

O preço unitário mora no `EW-Sheets-Script/Code.gs`, em `PRECO_NORDEX_GE` e
`PRECO_SIEMENS`. Veio das duas planilhas de acompanhamento: aba
"Comparativo W30 vs W31" (Nordex) e aba "PADRÃO" (Siemens). A tabela é por
cliente porque as duas planilhas divergem — TECIDO BIAX 450 é R$ 41,48 na
Nordex e R$ 44,20 na Siemens.

A busca passa por `norm()`, então travessão, acento e caixa não atrapalham, e o
material que vem da calculadora é traduzido por `traduzirMaterial()` antes —
uma tabela serve às duas fontes.

**Duas colunas novas nas abas `Checklist_*`:** `Valor unit (R$)` e
`Valor total (R$)`. Elas guardam o valor da LINHA (QTD × preço): numa linha de
ESTOQUE é quanto vale o que está parado no parque, numa de ENTRADA é quanto
entrou. **Não é gasto.** Entraram no fim do cabeçalho, então nenhuma linha
antiga saiu de lugar.

**Gasto é consumo × preço**, e sai em duas abas novas:

| Aba | Janela | O que traz |
|---|---|---|
| `Gasto Semanal (R$)` | 8 semanas | resumo por parque/semana, detalhe por material, materiais sem preço |
| `Gasto Mensal (R$)` | mês corrente + 6 meses de histórico | fechamento mês a mês, por parque, por material |

Consumo pelo checklist entre duas contagens é
`estoque(anterior) + entradas no meio − estoque(atual)`, com as entradas
filtradas por DATA (não por número de semana — na virada do ano a semana 1 é
menor que a 52 e comparar número daria janela errada). Material com uma
contagem só não gera gasto: sem duas medições não há como saber o que saiu.
Consumo negativo aparece com aviso na coluna Obs — é contagem errada ou entrada
não lançada.

Consumo pela calculadora é a quantidade pesada na aba `Consumo_Reparos`. As duas
fontes quase nunca dão igual, e a diferença é o que interessa: material que saiu
do estoque e não apareceu em reparo nenhum.

**Cobertura em 26/08/2026: 92 de 92 itens com preço** (47 Nordex/GE + 45
Siemens). Mesmo assim, o bloco "MATERIAIS SEM PREÇO" das abas de gasto continua
valendo: material novo que entrar na lista do checklist e não for cadastrado
aqui cai nele, com o consumo certo e gasto zero — nunca escondido.

A fonte é a **lista mestra** de materiais (TIPO / ID / QUÍMICOS E CONSUMÍVEIS /
UM / CLASSE / DEMANDA / ESTOQUE ATUAL / ÚLTIMA COMPRA), e o valor usado é o da
ÚLTIMA COMPRA. Cada linha das tabelas tem, no comentário ao lado, o ID e o nome
de lá — é assim que se confere. Só o TYVEK segue com valor de lista antiga,
porque não aparece na lista mestra.

São **três** tabelas de preço: `PRECO_NORDEX_GE` (o que os dois dividem),
`PRECO_SO_NORDEX` e `PRECO_SO_GE` (os exclusivos de cada um), mais
`PRECO_SIEMENS`. O `precoIndice_()` junta comum + exclusivo por cliente.

## Resumo Semanal — quanto tem em campo, em R$

Aba nova (menu **⚙️ Automação EW → 📅 Resumo semanal**), janela de 8 semanas.
Três blocos:

1. **ESTOQUE EM PARQUE (R$)** — uma coluna por semana com o valor do material
   parado no parque, mais `Δ vs semana anterior` e `Δ vs 1ª semana do mês`.
   Linha TOTAL no fim. Célula vazia é "não houve contagem naquela semana" — e
   fica vazia mesmo, porque somar como zero derrubaria o total do parque.
2. **QTD DE MATERIAIS EM PARQUE** — quantos materiais distintos com estoque
   acima de zero, semana a semana.
3. **MATÉRIA PRIMA POR PARQUE**, um bloco por cliente, no formato do relatório
   gerencial "Matéria Prima por HH", com TOTAL por cliente e TOTAL GERAL.

As colunas **DEVOLUÇÃO MP, SOMA DE HH, Produtividade, FIM, TRIMESTRE e
Custo EPI/HH saem em branco de propósito**: nada disso passa pelo checklist, e
preencher com zero daria a impressão de que o dado existe e vale zero.

O que é preenchido:

| Coluna | De onde |
|---|---|
| PROJETOS | parque |
| R$ MATÉRIA-PRIMA | soma das ENTRADAS lançadas na janela. **Depende de a equipe lançar entrada** — se não lançar, fica subestimada. É por isso que vem acompanhada do estoque e do consumo, que não dependem disso |
| R$ MP PARQUE W_n | estoque em R$ na semana corrente |
| CONSUMO R$ | mesma fonte do Gasto Semanal, para os dois não divergirem |
| R$ EPI'S | soma dos itens marcados em `EPIS` (hoje só o TYVEK) |
| OBS | avisa quando o parque tem material sem preço cadastrado |

**Sete valores não vieram direto da lista mestra.** Todos estão marcados no
arquivo; se algum estiver errado, o gasto daquele material sai errado:

| Item | Valor | De onde |
|---|---|---|
| COMBI 900 | 44,20 | **a lista dá por metro, o app conta em kg** |
| TOP COAT 12 RAL 7035 (GRAY) e RAL 3020 (RED) | 392,40 | a lista só tem o 348 (vermelho). Em 27/08/2026 a engenharia fixou o **cinza como referência** e mandou o vermelho seguir ele; como o único valor de nota é esse, os dois ficam iguais |
| TYVEK (Nordex/GE) | 20,80 | lista Nordex antiga — a Siemens tem o mesmo produto a R$ 22,00 na tabela dela. **Vale unificar** quando alguém conferir a nota |
| MASSA GT60 | — | **sem preço**, não existe na lista mestra |

Os itens que antes estavam nesta tabela — BIAX 750, CRYSTIC X401, os dois MEKP e
o SikaForce-050 — saíram das listas em 27/08/2026 e não têm mais preço cadastrado.

O **SikaForce-050** não tem preço público: windsourcing e Castro Composites só
mostram valor após login, e o único número aberto é € 56,55 pelo cartucho de
195 ml do 818 L07 já misturado — preço de cartucho fica 2 a 3 vezes acima do
barril por quilo, então não serve de base. Os R$ 300,00 estão ancorados no
material comparável da própria lista da EW: o EPOXY ENDURECEDOR 137GF,
endurecedor de adesivo estrutural de pá, a R$ 303,65/kg. **Trocar pelo valor
real na primeira nota fiscal.**

O **COMBI** é o outro ponto frágil: o preço é por metro e o checklist conta em
kg, então aquele gasto só fecha quando as duas unidades baterem.

**Os dois TOP COAT coloridos foram renomeados** no `checklist.html` em
26/08/2026: era "TOP COAT 12 RAL 3020 RED" e "TOP COAT 12 RED 3020" (dois
vermelhos, que era o erro), virou "TOP COAT 12 RAL 7035 (GRAY)" e
"TOP COAT 12 RAL 3020 (RED)". Mexer nesse nome exige mexer em quatro lugares:
`LISTA_NORDEX_GE`, `UNIDADE_NORDEX_GE` e `PERECIVEIS` no HTML, e `MAPA_MAT` mais
a tabela de preço no `Code.gs`. No `MAPA_MAT` as entradas do colorido precisam
vir ANTES do "TOP COAT 12" genérico: a busca é por substring e o genérico
capturaria o colorido, creditando o consumo do vermelho ao cinza.

O vermelho é **RAL 3020**, igual à lista mestra. O `MAPA_MAT` ainda aceita as
grafias "RAL 7020" e "RED 3020" como origem, para registro antigo de calculadora
não deixar de casar.

Para acrescentar preço: mexa só nos números dos dois mapas. O nome tem de bater
com a grafia do `checklist.html`.

## RDO: equipe sempre atual (24/11/2026)

- `rdo/index.html`: o rascunho guarda a equipe do projeto (`equipeProjeto`). Se a equipe do projeto
  mudar depois (troca feita na Reunião Diária → portal → aba SUPERVISORES), ao abrir o RDO a equipe
  nova substitui a do rascunho e o técnico vê o aviso "A equipe do seu projeto foi atualizada".
  Sem mudança, as edições do rascunho (ex.: alguém de folga) continuam valendo.
- `EW-Apps-Script-RDO/Code.gs`: cache da aba SUPERVISORES caiu de 10 min para 1 min; matrícula da
  equipe sem nome força uma releitura da MINI MASTER (técnico recém-cadastrado). Web app Versão 52.
- `sw.js`: cache `ew-site-v76`.

## Calculadoras: químicos de pintura retirados (27/11/2026)

Saíram das três calculadoras os químicos de pintura/acabamento:
- **GE:** abas Filler (Alexit Profile Filler 3) e Pintura (Top Coat 12 + Hardener 12 + Thinner).
- **Nordex:** abas Filler 3, Pore Filler 6 e Pintura (TopCoat 12 + endurecedor + Thinner 12).
- **Siemens:** abas Massa (Crystic X401), Gel Coat (Crystic RAL 7035), Top Coat 12 e a aba Pá LM
  (que só tinha Top Coat 12 e Filler 3). "Aplicação Fita PBU" ficou só com a aba Fita PBU.

Ficaram: laminação/estrutural, núcleo (GE), adesivo e Fita PBU (Siemens). O catálogo de materiais
da Nordex e da Siemens mantém as entradas antigas só para cálculos já salvos no celular que ainda
estão na fila de sincronização. `sw.js` passou para `ew-site-v77`.
