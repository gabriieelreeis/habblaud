# Novidades

O que entrou em cada versão do Habblaud. Cada versão tem a sua seção aqui, e o texto dela vira as notas da
[release no GitHub](https://github.com/marmottajr/habblaud/releases) (`npm run release`), que o Habblaud abre em
**Configurações › Sobre › Ver o que mudou**.

O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/), e os números seguem o
[versionamento semântico](https://semver.org/lang/pt-BR/): correção sobe o último número (0.2.**1**), novidade sobe o
do meio (0.**3**.0).

## [Não lançado]

### Corrigido

- **Papel do subagente do Codex:** o papel personalizado (por exemplo, "Revisor") aparece assim que o Habblaud lê o
  registro da sessão, mesmo quando o hook chegou antes.

### Mudado

- **Copa:** cozinha nova em linha, com coifa, e ilha com banquetas, viradas para ela, no lugar da mesa
  comprida.

### Corrigido

- **Placas das salas:** menores, com o nome em até duas linhas, e as bolinhas das contas dentro da placa (uma caía no
  canto do quadro).
- **Quadro branco:** voltou a mostrar o kanban das tarefas da sala sobre o quadro do Habbo.
- **Placa das salas:** a lousa atrás do nome voltou a ser desenhada.
- **TV do lounge:** sem ninguém na roda, alterna futebol, novela e desenho no lugar das telas de trabalho.
- **Braços por cima da jaqueta:** a manga do casaco cobre o braço em todas as direções, de pé, andando e sentado.
- **Prévia do personagem parada:** no editor, o boneco fica de pé, sem andar nem girar sozinho; os botões de girar mudam só a
  direção.
- **Emendas das paredes:** cantos fechados, sem degrau na capa, sem vão entre salas vizinhas nem ponta de parede oca;
  as divisórias de vidro seguem a linha das paredes e sumiu a aba de piso além da ponta leste. Saiu a passadeira cinza do
  corredor, que parecia uma parede solta.

### Alterado

- **Mobis do Habbo em resolução cheia:** os móveis passam a usar a arte de 64 px baixada do Habbo sem redução prévia; o
  sprite ocupa o mesmo chão (meio pixel de mundo por pixel da arte), então mesas, cadeiras e sofás mantêm o lugar e a
  profundidade de antes. Com zoom 2 os detalhes aparecem na tela como no Habbo; antes a arte era reduzida para 32 px e
  perdia contorno e brilho. As telas das mesas e a luz da luminária acompanham a escala nova.
- **READMEs dos quatro idiomas:** a instalação agora clona o fork `gabriieelreeis/habblaud` e usa a branch
  `reiscorp/local`, a versão do escritório. Cada README ganhou uma seção com as mudanças do fork (visão isométrica,
  cenário em camadas, personagens novos, editor de visual, modelo/esforço e Enviar agora) e o editor de personagem foi
  atualizado para as abas e a prévia nas 8 direções.
- **Personagens novos no escritório:** bonecos maiores, com cabeça grande e contorno, desenhados nas 8 direções (ao
  virar, o corpo passa pelo meio do giro). Todo mundo mantém as cores, o cabelo e o tipo de roupa que tinha; os
  chapéus, os óculos e os acessórios viram peças próprias. O avatar pequeno é o busto do boneco novo.
- **Editor de visual na gaveta do agente:** abas por peça (corpo, cabelo, chapéu, óculos, roupa de cima e de baixo,
  sapatos e acessório), com miniaturas, cores, prévia girando e andando nas 8 direções e "Aleatório". Funciona no
  celular. Quem escolhe um chapéu fica com ele mesmo no Natal. O Habblaud World continua recebendo só as peças de
  antes (a mais parecida com a escolhida).
- **Escritório em visão isométrica:** a sala deixa de ser vista de cima e passa a ser vista de lado, em 3/4, no estilo
  dos hotéis isométricos em pixel art: piso em losangos, paredes do fundo com quadros, TV, janelas, relógio e a placa
  com o nome inclinados na parede, móveis redesenhados no ângulo novo e personagens de corpo inteiro, em 3/4, nas quatro direções. Clique no agente, na sala
  e na TV, festa, alarme, enfeites de época, noite e celular continuam funcionando. Telas e quadros animados ficam em
  cache e só são refeitos quando mudam.
- **Página abre mais leve:** o player do timelapse e a janela do Habblaud World passam a ser baixados só quando usados
  (o timelapse na primeira abertura; a janela do World quando o servidor do mundo está configurado ou ao abri-la).
  O pedaço principal do client (`app-*.js`) caiu de 718.878 bytes (236.489 com gzip) para 524.796 (173.383 com gzip); somando todo o JS carregado
  na abertura da página, de 827.223 (277.827 com gzip) para 769.582 (261.916 com gzip).
- **Escritório:** móveis do prédio e árvores, cercas e flores do lado de fora são pintados uma vez e reaproveitados
  a cada quadro, em vez de desenhados um a um: 72,8% → 58,5% de CPU a 30 quadros por segundo (medido com GPU).
- **Escritório mais leve:** sem ninguém andando na tela, o escritório desenha a 10 quadros por segundo (5 sem foco)
  em vez de 30; volta a 30 (15 sem foco) assim que alguém anda, uma sala é montada ou cai confete. Arrastar, dar zoom
  e a câmera seguindo alguém continuam no ritmo do monitor. Medido com GPU: 79% → 35% de CPU.

### Adicionado

- **Dispensar funcionário na gaveta:** o botão ao lado de **Seguir** e **Centralizar** encerra a sessão do agente com
  confirmação em dois cliques. No Claude Code usa o terminal interativo (só no próprio computador) e, sem ele, manda
  ao agente a mensagem de despedida pela mesma caixa de mensagens da gaveta (funciona no Docker); no OpenCode
  interrompe o agente no serviço dele e mantém a conversa salva. No Codex o botão fica desativado com o motivo, porque
  não há como encerrar a sessão de fora. Subagentes, demo e timelapse também não podem ser dispensados.
- **Subagentes com avatar do Habbo:** todo subagente chamado de agora em diante nasce com uma figura do Habbo sorteada
  pelo id dele — a mesma em cada reinício — no escritório, nas fotos e no celular. O principal continua com o visual que
  você escolheu; só os subagentes ganham figura automática. As 24 figuras possíveis estão em
  `shared/habbo-sub-figure.ts` e valem para Claude Code, Codex e OpenCode, além do modo demonstração.
- **Sofás Club e totem no escritório:** o lounge ganhou dois sofás verdes do Habbo Club antigo (4 lugares), e as
  poltronas, as cadeiras da copa, o banco de espera, a mesa de centro e as luminárias também são do Club. Há um totem
  completo no lounge, o Mordomo na recepção e a Chocomaster na copa. Quem divide um sofá não encobre mais o colega do
  lado errado, e a raquete de pingue-pongue fica na mão, não no rosto. Rode `npm run habbo:furni` de novo antes do
  `npm run docker:up`.
- **Escritório só com mobis do Habbo (móveis de chão):** as mesas de trabalho são as executivas do Habbo, com a tela do
  agente viva sobre o monitor; fliperama, pufes, cabines de banheiro (com a porta abrindo e fechando), cafeteiras sobre o
  balcão, micro-ondas, divisórias de vidro e a mesa de pingue-pongue também. O desenho veio de 20 referências de quartos
  do Habbo. Os itens de parede também são do Habbo (janela, relógio, quadro branco, TV, espelho, placa, pôsteres, quadro,
  prateleira, interruptor), com o céu, a hora, as tarefas, o programa da TV e o reflexo vivos por cima, e os elevadores
  são a cabine do Elevador Executivo. O desenho próprio só aparece se os arquivos do Habbo faltarem.
- **Escritório em alta resolução:** os mobis do Habbo entram no tamanho nativo (64 px), sem serrilhado, e a arte própria
  (paredes, pisos, móveis, TV, quadro, relógio) é desenhada com o dobro de amostras: arestas finas e contornos de 1
  pixel, como no Habbo. O zoom só para onde a imagem fica nítida (2, 4 e 6 em telas comuns). Custa cerca de 140 MB a mais
  de memória no escritório com 5 salas; em escritórios enormes a resolução cai sozinha. `?raster=1` volta ao desenho
  anterior.
- **Escritório com mobis do Habbo:** cadeiras, poltronas, sofás, bancos, mesas, estantes, plantas, luminária e os
  móveis da copa, da recepção e do banheiro usam mobis do Habbo, nos mesmos lugares. A tela de cada mesa continua
  mostrando o trabalho do agente, e o que tem animação ou função própria (TV, quadro, relógio, cafeteira, fliperama,
  pingue-pongue, cabines, elevador e itens de parede) segue como antes. Rode `npm run habbo:furni` (cerca de 0,4 MB,
  guardados fora do projeto) e depois `npm run docker:up`; sem os arquivos, valem os móveis desenhados. A arte é do
  Habbo: uso pessoal.
- **Personagens com as peças do Habbo:** o editor de personagem monta o visual como no Habbo: **Masculino** ou
  **Feminino**, abas de rosto e pele, cabelo, chapéu, enfeites, óculos, jaqueta, camisa, estampa, cinto, calça, sapato e
  os demais acessórios, com a miniatura de cada peça (inclusive as HC) e uma ou duas cores. O personagem no escritório
  passa a ser esse avatar, nas 8 direções, em pé, andando e sentado. **Aleatório** sorteia um visual, **Colar um look
  do Habbo** aceita um código pronto e **Remover look do Habbo** volta ao desenho próprio. As abas das peças desenhadas
  saíram do editor.
  - Os avatares são montados no próprio computador, com as peças originais baixadas uma vez por
    `npm run habbo:assets` (cerca de 71 MB, fora do repositório): carregam em um ou dois segundos ao abrir o
    escritório, funcionam sem internet e nada é pedido ao Habbo. Sem as peças baixadas, vale o desenho próprio. No
    Docker, rode o `docker:up` depois de baixar.
  - O avatar do Habbo faz todos os movimentos do escritório (digitar, dormir, beber, ler, acenar, conversar, rir,
    comemorar na festa, pingue-pongue, videogame, jokenpô, se arrumar, ficar chateado), com os mesmos objetos na mão e
    as fantasias de época. As fotos pequenas (lista, gaveta e atividade) também passam a ser o avatar escolhido. A
    figura não vale para o Habblaud World.
- **Modelo e esforço na gaveta do agente:** a seção **Modelo e esforço** mostra o modelo da última resposta (e o
  escolhido para as próximas) e o esforço atual de cada sessão, com a origem quando não é certeza: confirmado pelo
  `/effort` desta abertura, aberta com `--effort` ou padrão do `settings.json` (provável). Dá para trocar os dois por
  ali, com a situação na hora (enviando, entregue, confirmado ou o erro), também no celular.
  - **Claude Code:** a troca vira `/effort <nível>` ou `/model <modelo>` (`opus`, `sonnet`, `haiku` ou o id completo)
    pela fila de mensagens, e a saída do comando na conversa confirma. Por padrão vale só para a sessão: o Claude Code
    grava o comando como padrão das sessões novas, e o Habblaud devolve ao `settings.json` só o que ele mudou. A
    caixinha **Também como padrão das sessões novas** deixa gravado. No Docker, quem lê e devolve o padrão é o
    auxiliar do host (`npm run codex:bridge`); sem ele, a troca só na sessão é recusada com o motivo. Até 1 h depois
    da última resposta, o Claude Code pede confirmação na tela da sessão para trocar de modelo (a conversa em cache
    seria relida) e ninguém vê essa tela pelo escritório: nesse intervalo a troca de modelo fica travada, com a hora
    em que libera. O esforço troca a qualquer momento.
  - **OpenCode:** a lista de modelos vem do próprio OpenCode e a troca vale para os próximos turnos da sessão, com o
    nível de raciocínio do modelo quando ele tem (o Big Pickle não tem: o seletor fica desativado com o motivo).
- **Enviar agora:** a caixa de mensagem ganhou a opção **Enviar agora**: o texto entra no turno em andamento do
  Claude Code, sem esperar o agente terminar o que está fazendo. Ela aparece só nas sessões do Claude Code (no Codex
  e no OpenCode fica desativada) e a dica avisa que, num Claude Code sem suporte a esse campo, a mensagem entra na
  fila como antes. Comandos de barra continuam indo pela fila. O plugin `habblaud-mensagens` subiu para **1.0.5**
  (marketplace `habblaud`, versão do pacote e os três `plugin.json` também); em sessões que já tinham o plugin, rode
  `claude plugin update habblaud-mensagens@habblaud` e `/reload-plugins` depois.
- **Áudio nas perguntas e nas entregas:** quando a pergunta (ou a descrição de uma opção) do `AskUserQuestion` traz
  `Ouça: <caminho absoluto>` de um arquivo WAV, MP3, OGG/Opus ou M4A de até 25 MB, o cartão mostra um player com o
  nome do arquivo acima das opções. Nas entregas, anexos de áudio também tocam com um toque. Vale nas mesmas regras
  dos outros arquivos que aparecem no escritório (nada com cara de segredo, só caminho absoluto) e o áudio fica
  liberado só para aquela pergunta. No celular, é preciso ter `permissions` liberado; o arquivo vem do próprio
  Habblaud, com o tipo certo e busca por faixa para tocar no Safari do iPhone.
- **Economia de energia** (Configurações › Escritório, desligada por padrão): desenha o escritório sempre a 10
  quadros por segundo (5 com a janela sem foco), mesmo com gente andando, e o cenário em resolução menor e ampliado;
  nomes e balões continuam na resolução da tela, nítidos, e com o zoom bem afastado (visão geral no celular) o cenário
  ganha resolução para a pixel art não virar borrão. Mexer o mouse, a câmera ou o teclado volta ao ritmo do monitor
  na hora. Medido com GPU, 1440×900 em densidade 2: 81% → 35% de CPU (15% sem foco).

- **O cartão “Pede permissão” explica em linguagem simples o que o agente quer fazer, com um selo de risco.** Quem
  aprova pelo escritório nem sempre é programador: em vez de só `Write`, o caminho e o diff, o cartão agora diz “O
  agente quer gravar o arquivo estado.json no caderno interno do Claude Code (~/.claude).”, “O agente quer copiar o
  arquivo consultas.sql para a pasta docs do projeto salesshark.” ou “O agente quer apagar a pasta dist e tudo que
  há dentro, na pasta do projeto loja.”, com **Risco baixo** (verde), **médio** (amarelo) ou **alto** (vermelho) e o
  porquê. Caminhos viram lugares (“na pasta do projeto X”, “na sua Área de Trabalho”, “nas suas chaves e senhas”);
  num comando com várias partes vale o pior risco; a `description` do agente aparece junto (“O agente descreve: …”,
  com o verbo traduzido quando vem em inglês). Tudo por regras, sem modelo de IA (`shared/explain.ts`), também nos
  pedidos do Codex e no modo demonstração. O nome técnico, o caminho e o comando/diff ficam recolhidos em
  **Detalhes técnicos** (um clique abre); nas perguntas do `AskUserQuestion` nada muda, e um servidor antigo (sem a
  explicação) mostra o cartão como antes.
- **`HABBLAUD_EXPLICAR=claude` (opcional, desligado por padrão):** o servidor pede ao Claude Code deste computador
  (`claude -p --model haiku`, sem hooks, plugins nem sessão gravada; tempo limite de 8 s; cache por pedido) uma frase
  melhor para cada pedido, por cima da explicação automática. Usa o plano de quem roda o Habblaud; o risco nunca
  muda.

- **Notificações no aparelho, com o Habblaud fechado (Web Push).** Em **Configurações › Notificações no aparelho**,
  "Ligar notificações neste aparelho" inscreve o aparelho no serviço de push do próprio navegador (no iPhone, a web
  app adicionada à tela de início) e "Enviar teste" manda uma notificação na hora. O corpo vai cifrado de ponta a
  ponta (RFC 8291): nem o servidor de push lê o texto. A seção só aparece onde o navegador tem `PushManager`.
  Desligado com `HABBLAUD_PUSH=0`; a identidade do servidor sai de `HABBLAUD_PUSH_VAPID_PRIVATE` ou de
  `<dados>/push-vapid.json`, gerado na primeira vez a 600. Sem dependência nova: só `node:crypto`.
- **O aviso "alguém precisa de você" chega ao celular com o Habblaud fechado.** O tipo `needs-you` dispara nos avisos
  de nível `alert` do escritório e a notificação leva só o nome do agente ("Ana 2 precisa de você"): o motivo, a sala
  e o caminho da pasta nunca saem do escritório, porque a notificação aparece na tela de bloqueio. Tocar nela abre o
  Habblaud com o agente selecionado. No máximo um aviso por agente a cada minuto e dez a cada dez minutos; acima
  disso vai um único "{N} avisos novos no Habblaud" e o resto fica na página. Cada tipo liga-se e desliga-se por
  aparelho, nas Configurações.
- **As notificações só vão para servidores de push conhecidos, e um endpoint mal formado é recusado.** O endereço
  da inscrição passa a ser validado com `new URL` e o anfitrião tem de ser de um serviço de push de navegador
  (`.push.apple.com`, `fcm.googleapis.com`, `.push.services.mozilla.com`; alargável com `HABBLAUD_PUSH_HOSTS`).
  O envio não segue redirecionamentos e desiste depois de dez segundos. Há teto de dez aparelhos inscritos e de dez
  pedidos de inscrição por minuto, e cada inscrição ou mudança de preferência deixa uma linha no log, sem o endereço
  inteiro e sem as chaves.
- **Cada tipo de aviso tem o seu teto.** Eram dez pushes por dez minutos no total, logo uma manhã de «alguém precisa
  de você» engolia o aviso que se estava mesmo à espera. Agora o teto é por tipo, e o do processo (vinte por dez
  minutos) fica só como travão. O resumo «{N} avisos novos» volta a sair na transbordagem seguinte da mesma janela, e
  vai só aos aparelhos que têm ligado algum dos tipos que transbordaram.
- **A seção de notificações diz por que não dá, em vez de desaparecer.** Quando o navegador não tem Push API, a app
  não foi aberta pelo ícone da tela de início ou a sessão expirou, a seção continua visível com o motivo e uma linha
  técnica (service worker, `display-mode`, `navigator.standalone`, código de `/api/push/status`).


- **Perguntas e pedidos podem esperar no escritório sem limite de "ninguém olhando".** Configurações › Pedidos de
  permissão ganhou **Devolver perguntas ao terminal quando ninguém estiver vendo** (ligada, como hoje). Desligada, uma
  espera longa não volta ao terminal depois de 5 minutos sem página que possa responder: o pedido fica no escritório
  até você responder ou até o tempo máximo do hook (`HABBLAUD_PERMISSION_TIMEOUT`, até 24 h). A escolha é salva no
  servidor (`~/.habblaud/permissions-settings.json`; no Docker, `/data/permissions-settings.json`) e vale depois de
  reiniciar, no computador e no celular com login.
- **OpenCode no escritório.** As sessões do OpenCode (2.0 ou mais novo: TUI, `opencode run` e o app desktop) entram no
  escritório como as do Claude Code e do Codex: personagem na sala do projeto, atividade ao vivo (lendo, editando,
  rodando comandos...), tarefas, subagentes da ferramenta `task`, mão levantada quando ele pede permissão ou faz uma
  pergunta, e "Concluiu em X" no fim de cada turno. A barra do topo ganha o cartão da conta **OpenCode** com o uso do
  **OpenCode Go** (5 horas e semana nas barras, o mês na dica); sem o Go, o cartão diz "sem limites informados" em vez
  de inventar um 0%. A caixa **Mandar mensagem** também funciona com eles: o texto entra na fila da sessão e vira o
  próximo prompt quando o OpenCode terminar o que está fazendo. Não precisa instalar nada: o Habblaud fala com o serviço
  em segundo plano do OpenCode (o endereço e a senha estão em `~/.local/state/opencode/service.json`), sem tocar no
  banco de dados dele; no Docker, o `npm run docker:up` monta só esse arquivo, somente leitura. `HABBLAUD_OPENCODE=0`
  desliga. Os agentes do OpenCode não sobem para o Habblaud World (o protocolo dele ainda não conhece o OpenCode), e o
  histórico do Habblaud ainda não mostra as sessões encerradas dele.
- **OpenCode: aprovar permissões, responder perguntas, terminal e sessões fixas.** Os pedidos de permissão do OpenCode
  aparecem no cartão do agente como os do Claude Code: **Aprovar**, **Recusar** (com motivo) e **sempre permitir** com a
  regra que o próprio OpenCode guardaria (ex.: `bash(git push *)`), sem precisar abrir um terminal. As perguntas dele
  (a ferramenta `question`) também se respondem por ali, com as opções e o "Outro"; recusar cancela a pergunta. O pedido
  continua no OpenCode (TUI ou app) e vale a primeira resposta. **Abrir terminal** passa a funcionar nos agentes do OpenCode: a conversa da sessão
  ao vivo (pedidos, raciocínio, ferramentas e resultados), lida do serviço dele, com a caixa de mensagem embaixo, também
  no Docker e no celular. E `HABBLAUD_OPENCODE_PINNED` (ids `ses_...` separados por vírgula) deixa sessões fixas no
  escritório o tempo todo com o serviço no ar, em vez de saírem depois de 30 minutos paradas.

- **Festa no escritório.** Um botão novo na barra do topo (e `POST /api/party`) chama todos os personagens presentes,
  principais e subagentes, para comemorar juntos numa sala: por padrão a que tem mais agentes, por 2 minutos (`room` e
  `seconds` escolhem outra sala e outra duração). Cada um vai até um lugar livre, dá pulinhos, ri e conversa debaixo
  de confete, com uma faixa “Festa no escritório!” na sala; no fim, todos voltam para a própria sala e retomam o que
  faziam. Quem está esperando você (mão levantada) fica na mesa. É só visual: as sessões, os agentes e o que vai ao
  Habblaud World não mudam. A festa aparece para todo mundo, celular inclusive; começar e encerrar (`DELETE
  /api/party`, ou o mesmo botão) pelo próprio computador ou pelo celular com login: o botão cabe na barra do celular
  e a festa vale com qualquer `HABBLAUD_REMOTE_ALLOW`, menos `none` (só ver).
- **TV nas salas: apresentações do que o agente fez.** Cada sala ganhou uma TV na parede. Clique nela para pedir ao
  agente principal da sala (pelas mensagens do escritório; com mais de um, você escolhe quem) uma apresentação em
  slides sobre a última tarefa que ele concluiu: o que foi pedido, o que foi feito, antes e depois, decisões, riscos e
  próximos passos. A TV mostra chiado enquanto ele prepara e acende piscando, com o aviso "📺 Apresentação pronta",
  quando fica pronta. A apresentação só começa quando você clica na TV: abre por cima de tudo, numa moldura de TV, com
  o escritório desfocado atrás. Setas, espaço, clique ou deslizar passam os slides, ▶ (ou `P`) passa sozinha, a lista
  mostra as anteriores da sala, e os personagens da sala vão assistir em frente à TV. Funciona no computador e no
  celular. Os slides ficam em `~/.habblaud/apresentacoes` (Markdown, fora do projeto); o `npm run mod:install`
  pergunta antes de liberar os agentes para gravar só nessa pasta sem pedir permissão (`--tv`/`--sem-tv` respondem
  sem perguntar), e o `npm run docker:up` a monta no container, somente leitura. `HABBLAUD_PRESENTATIONS=0` desliga.
  Nas salas, a TV fica sobre o canto de reunião, no lugar do relógio e do pôster.
- **Imagens nas mensagens.** A caixa de mensagem (na gaveta do agente e no terminal) ganhou o clipe para anexar
  imagens, o `Ctrl+V` cola um print e dá para arrastar e soltar; no celular, o clipe abre a galeria ou a câmera. Até 6
  por mensagem, com miniaturas (o × tira), e as grandes são reduzidas para 2000 px antes de sair. As imagens são
  gravadas em `~/.habblaud/attachments` e a mensagem termina com os caminhos delas, que o agente abre para ver (dá para
  mandar só a imagem, sem texto). O `npm run mod:install` pergunta antes de liberar a leitura só dessa pasta sem pedir
  permissão (`--imagens`/`--sem-imagens` respondem sem perguntar); no Docker, o `npm run docker:up` monta essa pasta com
  escrita, a única montagem gravável. `HABBLAUD_MESSAGE_IMAGES=0` desliga.
- **Comandos do Claude Code pela caixa de mensagem:** digitar `/effort high`, `/model opus` ou outro comando de barra
  no terminal do Habblaud agora executa o comando na sessão, como aconteceria digitando no terminal do Claude Code.
  Antes o texto começado por `/` era recusado pelo Claude Code e aparecia como não entregue. O plugin
  `habblaud-mensagens` subiu para **1.0.4** (marketplace `habblaud` também) para que as sessões que já tinham o plugin
  instalado recebam a correção com `claude plugin update habblaud-mensagens@habblaud` — sessões abertas precisam de
  `/reload-plugins` depois.

### Corrigido

- **Topo do elevador cortado:** um dos dois elevadores da recepção aparecia só com as folhas cinzas, sem a moldura e o
  painel do alto. A camada recortava a entidade pela caixa da arte pequena da parede, mas pintava a arte alta do
  elevador; quando havia algo na frente, o que ficava fora da caixa era descartado. A caixa agora usa a mesma arte que
  é pintada.
- **Editar o visual pelo celular:** o acesso remoto não permitia editar personagens (o lápis ficava escondido e o
  servidor recusava a gravação). Agora a edição vale em qualquer sessão remota com login, menos com `none` em
  `HABBLAUD_REMOTE_ALLOW`. No celular, **Editar visual** abre uma tela cheia própria, com a prévia sempre à vista,
  abas e cores em faixas que rolam, miniaturas maiores e **Salvar** e **Cancelar** presos ao rodapé.
- **Visuais perdidos depois de reiniciar o computador:** o Claude Code retomado começa com um id de sessão
  provisório; o escritório sorteava um personagem para ele e, na troca para o id de verdade, gravava o sorteio por
  cima do nome e do visual salvos. Agora a sessão volta como foi salva, um nome ocupado por um instante não apaga o
  guardado e dois registros da mesma sessão (um que sobrou de antes do desligamento) não viram dois personagens.
- **Mensagens pelo celular depois de acordar:** se a primeira leitura das permissões falhava (a página aberta enquanto
  o Tailscale ou a rede ainda subia), a caixa de mensagem ficava presa em "abra o Habblaud por http://localhost" até
  recarregar na mão. Agora as permissões são relidas a cada conexão, a primeira inclusive, e quando o app volta à tela.
- **Escritório isométrico sem engasgos:** quem troca de pose (festa, pipoca, rodas) não trava mais a tela por um
  instante. Os desenhos de cada pessoa ficam prontos aos poucos, nas folgas, antes de aparecer, e o escritório não lê
  mais pixels de volta da placa de vídeo durante o uso; os desenhos de quem vai embora são descartados.
- **Escritório isométrico:** o cenário (paredes, móveis, plantas, postes) é pintado uma vez só e não muda mais conforme
  quem passa perto (na área do bebedouro, a ordem de quem ficava na frente trocava); cada pessoa fica escondida só
  onde o cenário está na frente dela. Quem senta no sofá, na poltrona, no banco e no pufe fica no assento, com o encosto
  e o braço do lado certo. Cabine do banheiro livre com a porta fechada e a luz verde. Estantes, impressora, arquivo e
  bebedouro encostados nas paredes de baixo aparecem de costas com o desenho de costas (antes, caixas lisas).
- **Player de áudio nas perguntas funciona com arquivos fora das pastas montadas no Docker.** Antes o cartão só mostrava o player quando o arquivo existia dentro do container, então um áudio numa pasta comum do computador não aparecia. Agora o player aparece para qualquer caminho absoluto permitido e o arquivo é lido pelo auxiliar do computador na hora de tocar, com as mesmas regras de tipo, tamanho e segredo.
- **Push só quando o Habblaud não está em foco.** Com as notificações ligadas, o aparelho que tem a janela do Habblaud em foco deixa de receber push: o aviso já está na tela. Os outros aparelhos continuam avisando, e o botão **Enviar teste** continua funcionando. A página avisa o servidor quando a janela entra ou sai do foco; se fechar sem avisar, a marca expira em 45 segundos.
- **Imagem quebrada na TV agora vira aviso.** Se uma imagem citada nos slides não carrega — arquivo de fora da pasta que sumiu, auxiliar do computador parado no Docker — a TV mostra no lugar um aviso com o nome do arquivo e o que fazer: copiar a imagem para a pasta da apresentação ou deixar `npm run codex:bridge` rodando. Antes ficava só a quebra com a legenda.
- **A conversa reaberta volta com o mesmo visual.** A aparência sorteada vinha do processo, então `claude --resume`
  (ou fechar e abrir a sessão) trazia o nome de volta, mas com outra cara. Agora a aparência fica guardada com o nome
  da sessão em `names.json`, inclusive a escolhida no editor, que não se perde quando outro agente da sala salva o dele.
- **A sessão não perde mais o próprio nome por causa de um personagem que ela mesma salvou noutra sala** (ex.: num
  worktree apagado depois). No reinício, o nome dela contava como ocupado e ela voltava com outro nome e sem o visual;
  agora o personagem de uma sala nunca bloqueia a dona dele, e um nome trocado por conflito mantém a aparência.

- **Cache de sprites sem engasgo ao encher:** quando um cache de sprites (personagens, móveis, pisos, avatares) enche,
  ele agora descarta só a quarta parte mais antiga, em vez de zerar tudo e regenerar a tela toda de uma vez.
- **Terminal mais leve, principalmente no celular.** O escritório continuava sendo desenhado atrás do terminal em tela
  cheia e ocupava o aparelho inteiro: a digitação chegava com atraso. Agora, com o terminal aberto numa tela de até
  600 px, o desenho do escritório para e volta quando o terminal fecha; nas telas maiores, onde o escritório segue à
  vista, ele é desenhado a 30 quadros por segundo enquanto o terminal está aberto. A rolagem do histórico ficou
  fluida: o terminal não usa mais `backdrop-filter` (com o fundo quase opaco o desfoque não aparecia e era refeito a
  cada quadro) e, no celular, fica opaco e sem sombra.

- **Entregas: o cache dos arquivos deixou de expulsar tudo depois de algumas leituras.** Duas leituras do mesmo
  arquivo ao mesmo tempo (duas abas, ou a mesma imagem em dois lugares) somavam os bytes dele duas vezes no total do
  cache, sem devolver os da entrada substituída. O total passava do teto de 80 MB sem o cache ter 80 MB e, a partir
  daí, cada leitura nova descartava os arquivos antigos: a mesma entrega era lida do disco (ou pedida ao auxiliar do
  computador) outra vez a cada clique. Agora quem remove uma entrada devolve os bytes dela, e o total é sempre a soma
  real do que está guardado.

- **Login remoto: uma tentativa errada de qualquer pessoa não tranca mais o dono:** o freio de senha era um só para
  todos, então quem mandasse uma senha errada por janela mantinha o dono sem poder entrar (com o acesso remoto
  exposto, qualquer um consegue isso). Agora o freio é por origem (o endereço do cliente; IPv6 por /64), com um teto global de
  60 erros por 5 min para chute distribuído e no máximo 4 conferências de senha ao mesmo tempo. Atrás de um proxy
  reverso, `HABBLAUD_REMOTE_TRUST_PROXY=<ip do proxy>` faz o Habblaud ler o endereço real no `X-Forwarded-For` (só vindo
  desse proxy) e marca o cookie de sessão como `Secure` quando o proxy fala HTTPS (`X-Forwarded-Proto: https`). Sem a
  variável, nada muda além do freio por origem.

- **Segurança:** pedidos que mudam o escritório (mensagens, novo agente, permissões) só são aceitos da própria
  página do Habblaud; uma página aberta em outra porta do computador não passa mais.

- **Entregas: o filtro de segredos só conhecia nomes em inglês e deixava passar nomes em português.** Arquivos como
  `credenciais.csv`, `chaves.csv`, `senhas.pdf`, `cofre.kdbx.png` e `api_key.txt` eram mostrados e lidos do disco
  como se não fossem segredo. Agora o nome é lido em português e em inglês, antes da extensão de ver, e esses
  arquivos ficam de fora.

- **Entregas do OpenCode aparecem na caixa de entrada.** A lista de entregas só lia os transcripts do Claude Code e do
  Codex; como o OpenCode guarda as conversas no serviço dele, o trabalho concluído por essas sessões nunca chegava à
  caixa. Agora a fonte do OpenCode também fornece as sessões recentes e as mensagens delas ao índice de entregas —
  inclusive as sessões que já saíram do escritório. Cada entrega sai com o selo do OpenCode e o nome do agente, como as
  das outras ferramentas.
- **Entregas: todas as contas aparecem e o painel filtra por agente.** As sessões do OpenCode vinham no fim da lista e
  eram cortadas quando havia 30 ou mais sessões das outras ferramentas: agora o limite de 30 vale só para elas, e as
  sessões do OpenCode entram sempre. Uma sessão muito ativa também podia ocupar as 60 vagas da caixa: cada sessão passa
  a contribuir com no máximo 10 entregas (as mais recentes) e o total subiu para 150. O painel ganhou **Filtrar por
  agente** (com "Todos os agentes" por padrão) no computador e no celular, com a escolha salva no navegador; o selo de
  novidades e os avisos continuam contando a lista inteira.
- **Celular: tocar na TV das salas volta a abrir a apresentação.** O toque abria a janela no `pointerup`, mas o `click` sintético que o navegador mandava em seguida caía no fundo do `<dialog>` e a fechava na hora — parecia que a TV piscava e sumia. Agora o clique no fundo só desliga depois de uma folga curta desde a abertura; o botão de desligar e o `Esc` continuam imediatos.
- **Celular: a barra do topo voltou a caber numa linha, com o menu "⋮".** Com o botão da festa, os botões da direita
  passaram do espaço e a barra quebrou em duas linhas, cortando os cartões de uso. Até 600 px de largura, os botões
  agora ficam num menu: o "⋮" no canto direito abre a lista de todos (Visão geral, Meu dia, festa, Entregas, Novo
  agente, Timelapse, Habblaud World, Configurações, Ajuda), cada um com o nome, e ganha uma bolinha quando algum deles
  tem novidade (ex.: Entregas novas). Os painéis abertos pelo menu aparecem embaixo do "⋮".
- **Perguntas dos agentes chegam inteiras ao escritório.** No cartão “Pergunta para você” e no alerta da gaveta, a
  pergunta do AskUserQuestion parava em 300 caracteres com “…” (e as opções, em 80 e 200), juntando as linhas numa
  só, e era preciso abrir o terminal para ler o resto. Agora a pergunta e a descrição de cada opção aparecem
  completas, com as quebras de linha (listas, parágrafos). E não só no cartão: o aviso “tem uma pergunta” (e a
  notificação do navegador), a linha do tempo da gaveta, os Detalhes da atividade e o terminal também trazem a
  pergunta inteira, sem “…”, no computador e no celular (um texto muito longo rola dentro do aviso). A linha curta do
  feed diz só “Pergunta para você”, em vez de cortar a pergunta no meio.

## [1.0.5] - 2026-11-25

- Versão dos plugins e do marketplace alinhada em **1.0.5** para levar às sessões que já tinham o plugin instalado a
  entrega imediata das mensagens e os comandos de barra. As mudanças visíveis desta rodada estão em **Não lançado**
  acima.

## [1.0.3] - 2026-10-16

### Corrigido

- **Cidade: “Responder” e “Mostrar no escritório” nos avisos voltam ao escritório e abrem o pedido do agente.** Com
  a cidade aberta, o clique no aviso de um pedido ou pergunta (e na notificação do navegador, no chip de pedidos da
  barra e nas Entregas) não fazia nada visível: o agente era escolhido atrás da cidade. Agora a cidade fecha, a
  gaveta abre no agente e o cartão do pedido recebe o foco.

## [1.0.2] - 2026-10-16

### Corrigido

- **Cidade: entrar e curtir voltaram a funcionar depois de deixar a aba em segundo plano.** Depois de meio minuto com
  o Habblaud em outra aba ou janela, o personagem parava de mandar a posição ao Habblaud World: andava na tela, mas
  "Entrar" e curtir diziam para chegar mais perto da porta.

## [1.0.1] - 2026-10-16

### Corrigido

- **Cidade: as teclas voltaram a andar.** Na 1.0.0, com os popups de lançamento e a janela do Habblaud World na
  página, WASD, as setas e os atalhos do escritório paravam de responder mesmo com tudo fechado: um `<dialog>`
  fechado continua na página e era tomado por um modal aberto. Só os diálogos abertos contam agora.

## [1.0.0] - 2026-10-16

Por que 1.0: o escritório (salas, personagens, subagentes, uso por conta, terminal, timelapse, celular com login) está
estável há várias versões, e o Habblaud World chega inteiro: conta, personagem, prédio, cidade, visitas e o social
leve. Para atualizar: `git pull` e `npm run docker:up`.

### Habblaud World

A cidade online do Habblaud está no ar: cada Habblaud vira um prédio, aceso ao vivo enquanto os agentes trabalham, e
cada pessoa passeia pela cidade com um personagem. **Vem ligado por padrão**, apontando para `server.habblaud.com`;
**nada sai do computador até você criar a conta** e entrar, e `HABBLAUD_WORLD=0` desliga tudo (esconde até as
rotas). O acesso é liberado por lista de espera. O que pode sair e o que nunca sai está em
[`docs/world/privacidade.md`](docs/world/privacidade.md); o README tem a seção **Habblaud World** completa, nos quatro
idiomas.

- **Configurar e testar:** sem `HABBLAUD_WORLD_URL`, o servidor oficial (`https://server.habblaud.com`; o `npm run
  docker:up` e o log do servidor dizem "(padrão)"); definida, vale a definida (só `https://` ou `wss://`; recusada, o
  World fica desligado, com o motivo no log). `HABBLAUD_WORLD=0` desliga tudo, e `HABBLAUD_WORLD_DEV=1` aceita um
  servidor do mundo local sem TLS em `http://127.0.0.1:<porta>` (o `npm run dev` já aceita) ou, de dentro do Docker, em
  `http://host.docker.internal:<porta>`. O `docker-compose.yml` repassa as três variáveis e liga `host.docker.internal`
  ao host (`extra_hosts` com `host-gateway`, inofensivo no macOS), e o `npm run docker:up` termina dizendo se o World
  está ligado e para qual servidor. O build grava `dist/build.json` com o commit e se a cópia estava modificada (vai na
  primeira mensagem da conexão do prédio).
- **Janela própria:** o Habblaud World tem um botão só dele na barra do topo (o ícone de cidade, ao lado de
  Configurações; só aparece com o servidor do mundo configurado) e abre num modal só dele, fora das Configurações: o
  prédio em pixels, o estado da conta no cabeçalho e tudo o que segue num corpo rolável. O chip "no mundo" ao lado da
  versão, os popups de lançamento e o aviso "Enquanto você estava fora" abrem a mesma janela, na tela certa.
- **Conta:** na janela do Habblaud World. **Criar conta** (e-mail e senha de 12
  caracteres ou mais, o resumo do que sai e do que nunca sai do computador, a linha dos dados verdadeiros e o aceite
  obrigatório dos Termos de Uso e da Política de Privacidade; o desafio anti-robô é resolvido pelo próprio Habblaud) ou
  **Já tenho conta**; código de 6 dígitos com reenvio; **Esqueci a senha**; **Dispositivos** (até 3, com revogar) e
  sair. Na lista de espera, só o aviso, sem posição nem previsão, e o Habblaud aberto confere sozinho a cada 30 minutos
  se o acesso foi liberado. Tudo só pelo próprio computador: nunca pela porta do celular, e o que age pela conta só com
  o acesso local (a trava do terminal). O token do dispositivo fica em `~/.habblaud/world.json` (permissão 600; no
  Docker, no volume `/data`) e nunca vai ao navegador, ao snapshot, aos logs nem à URL.
- **Nome de jogador escolhido no cadastro (fica reservado na lista de espera):** o cadastro pede o nome de jogador
  (3 a 20 caracteres, único no mundo) junto com o e-mail e a senha, conferido na hora e, se já estiver em uso, com o
  aviso no próprio campo. Ele fica reservado para a conta enquanto espera na lista (a tela da espera mostra "Seu nome
  de jogador: X (reservado)") e vira o nome do personagem, que nasce com ele sem pedir o nome de novo (dá para trocar
  depois, uma vez a cada 30 dias); contas antigas, sem reserva, seguem escolhendo o nome ao criar o personagem.
  `docs/world/privacidade.md` passa a dizer que o servidor do mundo guarda, além do país, o IP do cadastro e o do
  último login com senha, para auditoria (só a administração vê; apagados com a conta; incluídos em "Baixar meus
  dados"), e nenhum outro.
- **Popups de lançamento:** três avisos em janela modal, por cima do escritório (e de Configurações). **Novidade:
  Habblaud World**, para quem ainda não tem conta, com o botão **Criar conta**: "Agora não" o traz de volta em 3 dias
  (no máximo 3 vezes), "Não mostrar de novo" encerra e, com a conta criada, ele não volta. **Você está na lista de
  espera**, logo depois do cadastro (ou ao abrir a página já na espera), uma vez por navegador. **Acesso liberado!**,
  quando chega a sua vez e o personagem ainda não existe, com **Criar personagem** levando direto à tela dele. Nenhum
  deles aparece pela porta do celular, no timelapse ou no modo demonstração.
- **Personagem:** nome de jogador, dica visual, o mesmo editor de aparência da gaveta do agente, 2 ou 3 traços de
  personalidade (os que não combinam ficam desabilitados) e uma frase de apresentação da lista; dá para criar ainda na
  lista de espera. Se a moderação trocar o nome, a seção pede um nome novo, que entra sem esperar os 30 dias.
- **Visibilidade do prédio:** ao vivo ou discreto, fechado a visitas, esconder o país, tokens (só em faixas), placar,
  compactações e **Avisar quando baterem na porta** (desligado por padrão).
- **Conta e dados** (nova tela da janela do Habblaud World): o interruptor **Avisar por e-mail antes de retirar
  meu prédio por inatividade**; **Baixar meus dados**, que salva `habblaud-world-dados.json` com o que o mundo guarda da
  conta (uma vez por dia); e **Excluir conta** em três etapas: o que some e quando (o prédio e o perfil na hora; a
  conta, os likes, os bloqueios, as denúncias feitas e os dispositivos do banco em 7 dias; dos backups, em até 30), a
  confirmação, que manda um código ao e-mail, e o código. Com a conta excluída (daqui ou de outro computador), a conexão
  do prédio fecha e o `world.json` some deste computador; a seção avisa que a conta foi excluída.
- **Seu prédio no mundo:** com o acesso liberado e o personagem criado, o cartão **Seu prédio** mostra se o prédio está
  conectado, reconectando, pausado ou fora do mundo (ou se ainda falta o personagem), quantos andares e agentes ele
  tem, quando saiu a última remessa e, se o mundo recusar uma remessa, o motivo. Quando o servidor do mundo para o
  prédio, o cartão diz por quê: **Atualize o Habblaud** (versão antiga), **Conectado em outro computador** (com
  **Trazer para este computador**), conta suspensa ou banida (com **Recorrer por e-mail**, que abre um e-mail para
  privacidade@habblaud.com com o id da conta no assunto) ou conta excluída. Um prédio marcado como **não verificado**
  mostra o selo e **Contestar por e-mail**, e o mundo em manutenção aparece como **Em manutenção** (o Habblaud tenta de
  novo sozinho, com espera). **Pausar** interrompe o envio na hora e apaga o prédio, guardando o lote; **Retomar**
  acende de novo. **Sair do mundo** (em dois cliques, com a diferença para a pausa ao lado) retira o prédio na hora e
  libera o lote; a conta e o personagem continuam, e **Voltar ao mundo** cria um prédio novo, em outro lote (sair em
  outro computador também vale aqui). **Ver o que foi enviado** abre o JSON exato da última remessa, com o horário, o
  tamanho em bytes, a resposta do mundo (com os bytes que ele contou) e um botão para copiar: é tudo o que saiu do
  computador. O tema escolhido em **Aparência › Tema do escritório** também vale para o prédio (e o tema guardado para o
  prédio vale para o escritório), e a barra do topo ganha o selo "🏙️ no mundo" / "⏸ pausado" / "⚠️ parado", que abre
  a seção (some na barra apertada e no celular).
- **O prédio sobe ao mundo:** com a conta liberada e o personagem criado, o Habblaud abre uma conexão (WebSocket) com o
  servidor do mundo e manda o prédio ao vivo: um andar por sala com alguém presente e, por agente, só um id aleatório,
  principal ou subagente, a ferramenta, o status, um nome sorteado e a aparência; mais o tema, as tarefas concluídas no
  dia em faixa, os tokens do prédio arredondados (desligável) e, se você ligar, as compactações. Os ids dos andares e
  dos agentes são aleatórios e trocam a cada 24 h (±6 h); caminhos, nomes de sala, títulos, atividades, modelo, branch,
  conta e nomes editados nunca saem. Manda ao mudar (no máximo uma vez a cada 5 s), reconecta sozinho com espera
  crescente (2 s a 60 s, também na manutenção do mundo) e para quando o servidor pede (conta suspensa, banida ou
  excluída, versão antiga, conectada em outro lugar). Agentes do modo demonstração nunca sobem. As tarefas e as
  compactações são contadas também com o prédio pausado ou sem conexão, e vão na remessa seguinte.
- **A cidade (botão Mundo):** com a cena disponível (`meta.world.scene.available`), o botão **Mundo** ao lado do
  Timelapse troca o escritório pela cidade do Habblaud World, em pixel art 3/4 no mesmo estilo: quarteirões de 6 lotes
  com calçada, meio-fio, postes, árvores, faixas de pedestres e a praça central com a fonte, os bancos e o totem; lotes
  vazios viram jardins (parque, lago, pomar, café). Cada prédio tem a altura dos projetos abertos (até 12 andares
  desenhados, com placa "+N" acima disso), janelas acesas na proporção dos agentes trabalhando e piscando em âmbar as de
  quem espera, o tema do dono (abóboras, teias e morcegos no Halloween; neve, luzes, festão e árvore no Natal), tudo
  apagado com a tabuleta "Fechado" quando o prédio está fora, cor e acabamento pela semente do lote e a placa com a
  bandeira, o nome do dono e os ❤️ likes. A fileira de baixo de cada quarteirão mostra a fachada com a vitrine e a
  porta; a de cima, com a porta virada para o norte, mostra o telhado com a marquise da entrada e os fundos. À noite os
  postes e as janelas acendem. Anda com setas/WASD (Shift corre) ou clicando (o A* do escritório); a câmera segue, com o
  zoom de sempre e afastando até ver uns 200 prédios; perto de uma porta aparece **Entrar (E)** (veja "Visitar um
  prédio", abaixo). Passar o mouse num prédio abre o cartão (dono, país, estado, andares até "24+", agentes trabalhando,
  esperando e à toa ou "modo discreto", likes, "no mundo desde"); clicar num jogador abre o perfil (personagem, país,
  traços, frase, prédio e likes recebidos). Os outros jogadores andam suaves, um pouco atrás, no ritmo em que as
  posições chegam (5 por segundo para os 20 mais perto, 2,5 para os outros), com o nome em cima; quem para em cima de um
  banco aparece sentado (você também), e ausente o seu personagem fica parado onde está. O minimapa no canto mostra os
  quarteirões em volta, mais acesos quanto mais prédios ligados, e leva a câmera até onde você clicar. Esc ou
  **Escritório** voltam, e reabrir a cidade volta exatamente onde você estava (o personagem, a câmera e o zoom, sem
  piscar); Configurações continua aberta na cidade, e o escritório para de desenhar enquanto isso. A cena é carregada só
  quando abre. **Pausado ou fora do mundo, seu prédio fica apagado, mas você pode andar pela cidade**: com a cena
  aberta, a conexão leva só a primeira mensagem, o sinal de vida e os comandos da cena, nunca o pacote do prédio, e
  fecha junto com a cena. Conta banida, suspensa ou excluída (ou o prédio parado por versão antiga ou por outro
  computador): o botão Mundo some; ele também só aparece pela página do próprio computador (nunca pela porta do celular
  nem sem o acesso só local).
- **A cidade pelo servidor local:** com a cena aberta, o Habblaud pede ao servidor do mundo o pedaço da cidade em volta
  do seu personagem (`view`) pela mesma conexão do prédio e repassa ao navegador por `GET /api/world/stream` (SSE: o
  estado inteiro ao abrir, depois cada mudança na ordem); fechada a cena, avisa (`view.off`) e nada mais desce. Prédios
  por chunk com revisão (um salto pede a área de novo), jogadores por perto, minimapa e a sua posição ficam só em
  memória. Os comandos do personagem (`POST /api/world/cmd`: andar, perfil, entrar e sair de um prédio e os do social
  leve) são conferidos campo a campo, no máximo 5 lotes por segundo e só o último passo de cada lote; no máximo 4 abas
  com a cidade. Só pelo próprio computador e só pela própria página (nunca por outro site). A geometria da cidade
  (lotes, quarteirões, portas, chunks e o que é caminhável) fica em `shared/world/city.ts`, a mesma do servidor do
  mundo. O seu personagem entra na rua na posição que o servidor do mundo validou (na calçada da sua porta ou na praça).
- **Visitar um prédio:** a até 2 tiles da porta de um prédio, **Entrar (E)** leva para dentro: o escritório do dono como
  ele vê o dele, com o tema dele, as salas com os nomes fictícios do dia ("Projeto Ipê", "Projeto Jade"...) e os agentes
  no status de agora (digitando, de mão levantada, de olho no terminal ou à toa, com a vida social simulada no seu
  navegador), mudando na hora a cada pacote do dono. Você entra pelo elevador com o seu personagem e o crachá de
  **visitante** e anda com o teclado ou clicando (sem sentar nas mesas). A faixa do topo diz de quem é o prédio, quantos
  andares e agentes e se está em modo discreto (salas vazias, com a luz acesa) ou apagado (pausado: tudo escuro); o
  painel ao lado lista as salas e os agentes (nome, papel, ferramenta e status; clicar abre um cartão com isso e nada
  mais). Nada do que vem do mundo tem horário, então lá dentro não existe pipoca, teia, cronômetro nem "espera há X".
  **Sair** pelo botão, pelo Esc ou pelo elevador da recepção volta para a calçada em frente à porta. No painel,
  **Curtir** (com o total; de dentro, sem a distância da porta) e **Deixar um carimbo** (um dos 8 carimbos da portaria,
  um por prédio por dia); o quadro de cortiça da recepção mostra o carimbo que você deixou hoje e, no seu próprio
  prédio, os do "Enquanto você estava fora". Prédio fechado a visitas, cheio (20 visitantes), bloqueado ou longe demais
  dá um aviso na tela. Nada que age no escritório existe na visita (nem terminal, gaveta, feed, avisos, pedidos de
  permissão, mensagens, Meu dia, timelapse, editor ou renomear sala): ela roda num mundo à parte, que só fala com
  `/api/world/*`, e nenhum passo seu lá dentro sai do computador. As moedinhas da vida social dos agentes visitados
  ficam numa chave à parte e somem ao sair. **Ver como os outros veem** (no cartão **Seu prédio** e na porta do seu
  prédio) entra no seu próprio prédio. **Para o dono:** o selo do topo ganha "👀 N" e o cartão **Seu prédio**, "N
  visitantes agora" (só a contagem, nunca quem); o primeiro visitante de cada conexão dá o aviso "Alguém entrou no seu
  prédio", desligável em **Habblaud World › Avisar quando alguém visitar**. Pelo servidor local, o
  stream da cena repassa o interior (`building`, `building.patch` com a revisão conferida e `resync {building}` num
  salto) e os visitantes (`visitors`, também em `meta.world.building.visitors`).
- **O social leve, sem nenhum texto livre:** na cidade, **L** (ou o botão ❤️ que aparece perto da porta, até 4 passos)
  curte um prédio, e o coração voa até a placa, cujo contador pula; **G** abre a roda com os 10 cumprimentos (teclas 1–9
  e 0, setas ou toque), para quem acabou de te cumprimentar, quem está no cartão ou quem está mais perto, com balões de
  5 s sobre as cabeças (um não cobre o outro) e "G para responder" quando alguém te cumprimenta; **K** bate na porta de
  quem aceita (até 2 passos). O cartão do jogador ganha **Cumprimentar**, **Bloquear** (em dois cliques: vocês deixam de
  se ver) e **Denunciar** (motivos fixos, "Denúncia enviada"); o do prédio, **Curtir**, **Bater**, o código do prédio e
  o selo "não verificado". No minimapa, **Ir para HB-XXXX** e **Visitar um prédio aleatório**, com um fade enquanto o
  personagem vai até a calçada da porta. Na praça, o termômetro da meta coletiva da semana ("10 mil horas de agentes
  trabalhando") e a placa da prefeitura (os prédios acesos e "a cidade consumiu ≈ X esta semana", só com 10 prédios ou
  mais); batida a meta, 20 s de fogos (às vezes em forma de coração) e, para todos, bandeirinhas com lampadazinhas e o
  enfeite da estação. Nas fachadas, o medidor de tokens do dia ao lado da porta, o letreiro com 5 intensidades pela
  faixa da semana (de apagado a neon com faíscas) e confete quando um prédio termina o turno. No celular, os botões
  ficam no canto, só com os ícones. **No escritório:** o chip da barra ganha "❤️ N hoje"; ao conectar, o cartão
  **Enquanto você estava fora** (visitas, likes e os carimbos deixados na portaria, sem quem) aparece no canto e também
  em **Seu prédio**, com o código do prédio para mandar a um amigo; **Avisar quando baterem na porta** (Visibilidade,
  desligado por padrão) mostra "Alguém bateu na porta do seu prédio"; **Habblaud World › Bloqueados**
  lista quem você bloqueou, com **Desbloquear**. **Pelo servidor local:** `POST /api/world/summary/seen` e
  `/api/world/unblock`, e os comandos `like`, `unlike`, `greet`, `block`, `unblock`, `report`, `stamp`, `teleport`,
  `knock` e `summary.seen` na cena, conferidos campo a campo.
- **Rotas locais** (`/api/world/*`, só pelo próprio computador): a conta (cadastro, código, entrar, sair, reenviar,
  trocar a senha, personagem, visibilidade com o aviso de inatividade opcional, dispositivos); o prédio
  (`POST /api/world/pause` e `/resume`, que param o envio antes de responder; `/leave`, que só responde depois de o
  servidor do mundo retirar o prédio; `/join`, que pede a volta antes de reconectar; `PUT /api/world/theme`, com o
  automático virando o tema do dia; `GET /api/world/last-uplink`, a última remessa guardada em
  `~/.habblaud/world-last-uplink.json`, permissão 600); e a conta e os dados (`POST /api/world/delete-account` e
  `/delete-account/confirm`, que só responde depois de fechar o prédio e apagar o `world.json`; `GET /api/world/export`,
  o JSON da conta como anexo, só pela própria página). Uma retomada que o servidor do mundo não confirmou tenta de novo
  com a espera da reconexão. O status do World e o snapshot (`meta.world.building`) trazem o resumo do prédio:
  conectado, pausado, fora do mundo, parado, andares, agentes e a última remessa.
- **Protocolo aberto e transparência:** `shared/world/protocol.ts` e `schema.json` definem tudo o que o Habblaud troca
  com o World (a Fase 4 acrescenta os avisos da porta, os visitantes do dono e o `resync` do prédio; a Fase 5, os
  nomes do social leve: carimbos, metas da cidade, likes do dia, o resumo "enquanto você estava fora", bater na porta e
  o código do prédio; a Fase 6, o `goodbye` `deleted`, o erro `maintenance`, a recusa `implausible` do pacote, o
  `notifyInactivity` da visibilidade, o selo `unverified` do prédio e os formatos da exclusão e da exportação); as
  regras do nome de jogador, os 14 traços, as 20 frases de apresentação, os 10 cumprimentos e os 60 nomes fictícios de
  andar ("Projeto Ipê", "Projeto Jade"...) ficam em `shared/world/`. `docs/world/privacidade.md` lista cada campo do
  pacote e da conexão, com um teste que confere a página contra o `schema.json`; os testes da projeção conferem cada
  chave e que nenhum texto do escritório aparece no pacote. O aviso sobre dados verdadeiros, para pessoas e agentes de
  IA, está no `CLAUDE.md`, no `AGENTS.md`, no `shared/world/README.md` e nos arquivos do World, e o `CONTRIBUTING.md`
  tem a regra de revisão de PRs que mexem nele.
- **Modo demonstração:** `?mock=1&world=logged_out` (ou `waiting`, `approved`) simula o servidor (o código é 123456),
  com o prédio e a remessa de exemplo de `docs/world/privacidade.md`; `?mock=1&world=approved&scene=city` abre uma
  cidade de mentira (20 prédios, o seu no lote (3,1), 5 pessoas andando e uma sentada num banco da praça; `&perf=N`
  enche N lotes), com prédios para visitar (ao vivo, discreto e apagado) e o social leve (bots que se cumprimentam e
  respondem, a meta a 80 % e, com `&fireworks=1`, um botão de teste dos fogos). `npm run shots:world` refaz as capturas
  `docs/screenshots/world-predio.png`, `world-enviado.png`, `world-cidade.png`, `world-cartao.png`, `world-visita.png`,
  `world-visita-painel.png`, `world-social.png` e `world-praca.png`.

## [0.11.0] - 2026-10-13

Para atualizar: `git pull` e `npm run docker:up` (ele também atualiza o mod do Habblaud nas contas). O acesso pelo
celular é opcional e fica desligado até você rodar `npm run remote:setup`; o passo a passo está no README, em
"Celular com login e HTTPS". O Novo agente precisa de `HABBLAUD_PTY=1` no `.env`.

### Adicionado

- **Celular com login e HTTPS (opcional, desligado até configurar):** `npm run remote:setup` pergunta usuário, senha
  (guardada só como hash scrypt no `.env`), um nome para o endereço (`https://<nome>.local`) e, se quiser, um endereço
  próprio (ex.: `meuclaude.home`). Ele cria uma CA local e o certificado do servidor e deixa o anúncio do
  `<nome>.local` rodando como serviço. O celular entra numa **segunda porta** (443 se estiver livre, senão 4748), que
  só é publicada depois do setup: toda requisição nela exige login, e por padrão o celular **aprova e recusa pedidos
  de permissão**; mensagens, terminal (com as **Entregas**: o que cada agente terminou, com resumo e anexos) e o
  Novo agente só com `HABBLAUD_REMOTE_ALLOW`. A porta 4747 continua só no computador e sem login. **Configurações ›
  Acesso pelo celular › Sair** encerra o login daquele aparelho (uma cópia do cookie também deixa de valer). Contribuição de
  @jasminaladdn (#96).
- **Novo agente (botão + na barra do topo, opt-in com `HABBLAUD_PTY=1`):** começa uma sessão do Claude Code em
  segundo plano no computador (`claude --bg`), na pasta escolhida (os projetos recentes vêm sugeridos), com o pedido
  escrito e anexos; ela aparece no escritório e recebe mensagens e permissões pelo Habblaud. Numa pasta que o Claude
  Code ainda não conhece, abre a tela de sessão nova do app do Claude preenchida. No Docker, quem começa é o auxiliar
  do host (`npm run codex:bridge`, que agora roda também sem o Codex). Pelo celular, também precisa de `spawn` em
  `HABBLAUD_REMOTE_ALLOW`.
- **Ditado** no Novo agente e na caixa de mensagem: o navegador grava e o **Whisper local** transcreve (`whisper-cli`
  + `ffmpeg` + um modelo multilíngue); a voz não sai do computador. Sem eles, o botão não aparece.
- **Espera de até 24 h pelo escritório:** `HABBLAUD_PERMISSION_TIMEOUT` aceita até 86400 s (antes 1800, e o plugin
  cortava em 330 s). O padrão continua 5 min. Numa espera longa, sem nenhuma página que responda por 5 min (e sem o
  celular com login configurado para responder), o pedido volta ao terminal.
- **Mensagens para sessões do app desktop do Claude:** o plugin `habblaud-mensagens` também pergunta ao Habblaud nas
  sessões com `CLAUDE_CODE_ENTRYPOINT=claude-desktop` (antes só nas que tinham terminal na tela).
- Pedido esperando sem botões no escritório (o hook já devolveu ao terminal, ou a sessão abriu sem o plugin): o
  rodapé do terminal diz para responder no Claude Code (ou no Codex).

### Segurança

- Na porta remota, quem separa "do próprio computador" de "da rede" é a porta em que a conexão chegou, nunca o
  cabeçalho Host. As rotas dos hooks, dos plugins e do auxiliar do host, o terminal interativo, o editor de
  personagem e renomear salas nunca valem por ela, nem com login.
- A CA local só assina `localhost`, nomes `.local`, o endereço próprio e IPs de rede privada (`nameConstraints`
  crítico): mesmo com a chave vazada, um certificado para outro site é recusado. A chave nunca vai para o container.
- Sessão em cookie `HttpOnly`, `SameSite=Strict` e `Secure`, assinado com HMAC (trocar a senha derruba todas). Uma
  conferência de senha por vez, contada antes do scrypt; depois de 5 senhas erradas seguidas, cada tentativa espera
  de 1 s a 5 min.
- No Docker, o auxiliar do host só lê arquivos de entrega de pastas de projeto conhecidas (as que o Claude Code tem em
  `<conta>/projects`), da pasta temporária e dos anexos, e nada com cara de segredo. Arquivos e ditado usam rodadas
  com espera (o servidor só responde quando chega trabalho), em vez de perguntar a cada meio segundo.

### Corrigido

- Celular: tocar num campo de texto não dá mais zoom (o Safari do iPhone amplia campos com letra menor que 16 px).
- No timelapse, os avisos do canto ficam acima da barra de reprodução, em vez de cobrir a linha do tempo e os botões.
- Com muitas contas ou a janela estreita, os cartões de uso vão para uma segunda linha da barra superior, em vez de
  cobrir os botões da direita (zoom, Meu dia, Configurações, Ajuda).
- No celular (até 480 px), a barra superior não corta mais o logo e o botão do painel lateral: os
  contadores descem para a linha dos cartões de uso.
- "Meu dia" no celular: o seletor Demonstração | Dados reais não sai mais da tela (em francês, nem a 390 px).
- Dois pedidos de permissão do mesmo agente no mesmo instante: o detalhe do mais novo não diz mais que há outro
  pedido esperando atrás dele.
- "Meu dia": o limite de 1.000 esperas por dia vale também quando todas estão abertas (antes a lista e o arquivo do
  dia cresciam sem teto).
- Um arquivo de conversa reescrito no mesmo lugar (em vez de só crescer) volta a ser lido do começo; antes o
  conteúdo novo era ignorado ou lido a partir do meio.

## [0.10.0] - 2026-10-13

Para atualizar: `git pull` e `npm run docker:up`. A interface segue o idioma do navegador (ou Configurações › Idioma).
Os textos que o servidor monta continuam em português; para outro idioma, defina `HABBLAUD_LANG` (`en`, `es` ou `fr`)
no `.env` antes do `docker:up`. Em outubro, o tema automático já deixa o escritório no clima de Halloween; para o
visual de sempre, escolha **Nenhum** em Configurações › Aparência.

### Adicionado

- **Temas do escritório** em Configurações › Aparência: decoração em pixel art (árvores com presentes, guirlandas e
  neve nas janelas no Natal; abóboras, fantasmas, teias e morcegos no Halloween), luzes, tapetes e acessórios nos
  personagens. **Automático**, o padrão, segue o calendário: Halloween de 1º a 31 de outubro e Natal de 1º de
  novembro a 26 de dezembro (no resto do ano, o visual de sempre). **Nenhum** deixa o visual de sempre o ano todo, e
  **Natal** e **Halloween** fixam um tema. A escolha fica salva no navegador.
- **Interface em inglês, espanhol e francês.** Os textos passam por `tr()` (`shared/i18n.ts`), com o português como
  língua de origem: um texto sem tradução continua em PT. A interface segue o navegador e pode ser fixada em
  **Configurações › Idioma**. Os textos montados pelo servidor (atividades, avisos, terminal, logs e scripts de
  instalação) seguem `HABBLAUD_LANG` (`pt-BR`, `en`, `es` ou `fr`) e, sem ele, o idioma do sistema, menos o inglês
  (muita máquina e todo container vêm em inglês por padrão): para o servidor em inglês, `HABBLAUD_LANG=en`.
  `npm run i18n:check` lista os textos ainda sem tradução. O francês veio da comunidade (#67).
- **README em inglês**, com versões em português (`README.pt-BR.md`), espanhol e francês, e a linha de idiomas no
  topo de cada um.

## [0.9.0] - 2026-10-13

Para atualizar: `git pull` e `npm run docker:up`. O terminal interativo vem desligado e só funciona fora do Docker:
`npm install`, `npm run build` e `HABBLAUD_PTY=1 npm start` (leia antes o aviso em "Privacidade e segurança" no
README).

### Adicionado

- **Terminal interativo (opt-in, `HABBLAUD_PTY=1`):** o Claude Code de verdade numa janela do escritório, com abas para
  os agentes do mesmo projeto. **Nova sessão** abre um Claude Code na pasta da sala; **Assumir daqui** encerra a sessão
  aberta noutro terminal e continua a mesma conversa aqui (`claude --resume`); **Encerrar** e o X das abas fecham a
  sessão, aqui ou noutro terminal. Só para sessões do Claude Code (nem Codex nem demo). Antes de encerrar um processo de
  fora, o Habblaud confere que o PID ainda é aquele Claude Code. Usa `node-pty` e `@xterm/headless` (dependências
  opcionais); a tela volta inteira ao reconectar ou trocar de aba, com os modos que o Claude ligou. Ao iniciar, abre
  um terminal de teste: se o `node-pty` ou o `claude` não funcionarem, o recurso fica desligado, com o motivo no log
  (no macOS, antes ele corrige a permissão de execução que falta no `spawn-helper` do `node-pty` 1.1.0).
- **Abas e atalho do terminal:** a janela de terminal ganhou abas com os agentes principais do mesmo projeto (com o
  começo do que cada um faz), e a lista lateral, um atalho ao lado de cada agente que abre o terminal dele. Com um
  terminal aberto, clicar noutro agente da lista troca a janela para o dele. Valem também para o terminal ao vivo, com
  o interativo desligado.

### Corrigido

- Mensagem mandada pelo escritório não vai mais para a conversa errada: se o agente trocar de conversa (`/clear`,
  `/resume` ou outro thread no Codex) antes de buscá-la, ela falha com o motivo em vez de entrar na conversa nova.
- As tarefas antigas e seus estados são preservados ao recuperar sessões com histórico longo que ganharam novas tarefas.
- O detalhe da atividade não mostra mais o segredo de webhooks (Slack, Discord e Telegram) nem de tokens `npm_` e
  `hf_` colados num comando.
- Mensagens ao Codex no Docker agora são entregues uma por vez por sessão e confirmadas individualmente, reduzindo
  falhas prematuras e reenvios duplicados.
- Listas de tarefas malformadas do Claude Code não interrompem a leitura; o escritório preserva as demais atividades
  do mesmo lote, inclusive nos subagentes.
- Uma imagem do Codex gravada no Windows (disco `C:` ou pasta de rede `\\servidor\...`) aparecia com o caminho
  errado na atividade e no terminal (`/C:/...`, ou a pasta sem o servidor). Agora o caminho é o do arquivo de origem.
- Salvar um personagem ou voltar ao sorteio não fecha mais outra edição aberta enquanto a resposta chega, nem mostra
  nela um erro da edição anterior.
- Uma linha enorme numa conversa, ou uma linha que nunca fechava, ficava inteira na memória e a leitura
  ia ficando mais lenta. Uma linha acima de 8 MB agora é ignorada, e o Habblaud segue na linha seguinte.
- Sessões do Codex revertidas passam a mostrar o turno atual no escritório e no terminal, mesmo quando o arquivo da
  conversa anterior continua no disco.
- No timelapse, a linha do tempo do agente deixa de mostrar o que aconteceu depois do momento reproduzido quando se
  volta no tempo. Uma resposta de histórico que ainda estava a caminho também não entra durante o replay.
- No timelapse, os tempos dos painéis acompanham a reprodução e ficam parados ao pausar, junto com o escritório e o
  selo do replay.
- O feed pausado guarda só os 50 eventos mais recentes e libera os dados de sessões antigas, mantendo a contagem de
  novidades.
- No timelapse, as setas no controle de velocidade passam a trocar a velocidade, em vez de mover a câmera do escritório.
- O escritório evita conexões ao vivo duplicadas e libera os recursos de rede e fontes ao ser fechado.
- `usage:install`, `hooks:install`, `mod:install` e `codex:install` param quando o arquivo de configuração muda
  no meio da instalação, em vez de apagar essa edição (ela também sumia do backup). Rode o comando de novo; o
  backup passa a ser o arquivo que foi substituído.

## [0.8.0] - 2026-10-09

Para atualizar: `git pull` e `npm run docker:up`. Renomear salas e editar o personagem funcionam só pelo próprio
computador (a mesma trava do terminal). Os nomes das salas ficam em `rooms.json` e os personagens em `names.json`, na
pasta de dados do Habblaud; voltar para a 0.7 faz os personagens escolhidos sumirem na primeira gravação.

### Adicionado

- A lista lateral e a dica do personagem mostram o título da sessão (nos subagentes, a tarefa) embaixo do nome. Na
  lista, o agente principal parado há 1 minuto ou mais mostra **ocioso 12 min** no lugar de "Principal"; na dica, o
  estado vem com há quanto tempo ele está assim (**há 12 min**).
- **Janelas móveis:** o terminal e a gaveta do agente se soltam do lugar arrastando pela barra, mudam de tamanho por
  qualquer borda ou quina e voltam ao lugar com um duplo clique na barra. O terminal ganha o botão **Expandir na tela
  toda**. Posição e tamanho ficam guardados no navegador; em tela estreita tudo continua fixo. Solta, a gaveta deixa de
  reservar a lateral do escritório.
- **Reordenar a lista lateral:** arrastar a linha de um agente principal muda a ordem dos agentes da sala, e arrastar
  o cabeçalho de uma sala muda a ordem das salas (no prédio elas ficam onde estão). A ordem fica guardada no
  navegador; a dos agentes vai pela sessão do Claude Code e sobrevive a retomar a sessão.
- **Renomear sala:** botão direito numa sala (na lista lateral ou no escritório) abre um campo para dar outro nome a
  ela; vazio volta ao nome da pasta. O nome fica no servidor (`rooms.json`, na pasta de dados do Habblaud), por pasta:
  vale em qualquer navegador e sobrevive a reinícios. Na gaveta da sala, um lápis ao lado do nome abre o mesmo campo.
  Só pelo próprio computador; as salas de demonstração não mudam.
- **Editar o personagem de um projeto.** Nos detalhes do agente principal, o lápis ao lado do nome abre um editor
  com o nome, **Sortear** e as peças (pele, cabelo, barba, olhos, roupa, sapatos e acessório), com prévia. A escolha
  vale para o projeto: a próxima sessão na mesma sala chega com o mesmo personagem, e **Voltar ao sorteio** desfaz.
  Só funciona pelo próprio computador, como o terminal.

### Alterado

- A linha do tempo do agente mostra os 15 itens mais recentes, com **Mostrar mais** (mais 15 a cada clique, até
  os 200 guardados) e **Mostrar menos** (volta aos 15). Antes eram 80 de uma vez.

### Corrigido

- No Windows, as mensagens ao Codex procuravam `codex` no PATH e achavam o script que o npm instala ao lado do
  executável: o Habblaud dizia que as mensagens estavam ligadas, mas cada entrega falhava, porque o script não roda
  sem shell. Agora a busca é pelo `codex.exe`. Com o Codex instalado só pelo npm, aponte `HABBLAUD_CODEX_BIN` para um
  `codex.exe`.
- No Windows, o comando de statusline que já existia antes do `npm run usage:install` (o Habblaud o guarda e
  continua rodando) era executado pelo `cmd.exe`, e o que funcionava no Claude Code (aspas simples, variáveis, pipes)
  quebrava. Agora ele roda no Git Bash, como no Claude Code: o de `CLAUDE_CODE_GIT_BASH_PATH` ou o da instalação do
  Git. Sem o Git Bash, continua no `cmd.exe`.
- No Windows, os instaladores (`usage:install`, `hooks:install`, `codex:install` e `mod:install`) mostravam os
  caminhos da pasta do usuário por inteiro (`C:\Users\...`) em vez de `~/...`.
- A suíte de testes (`npm test`) passa no Windows: os testes que supunham caminhos, shell ou permissões do Linux e do
  macOS agora valem nos três sistemas, e os poucos que dependem de algo que o Windows não tem são pulados nele.

## [0.7.0] - 2026-10-09

Para atualizar: `git pull` e `npm run docker:up` (o Codex aparece sozinho, se houver uma pasta `~/.codex`). Para ver o
Codex ao vivo e aprovar pelo escritório: `npm run codex:install` e aprove os hooks do Habblaud em `/hooks` no Codex
(reinicie o Codex antes, se ele estava aberto). Com o Habblaud no Docker, para mandar mensagens ao Codex deixe
`npm run codex:bridge` rodando no Mac.

### Adicionado

- **Codex no escritório.** As sessões do Codex da OpenAI (a CLI `codex` e o app) entram no escritório como as do
  Claude Code: cada projeto é uma sala (a mesma do Claude Code, quando os dois estão no mesmo projeto), cada sessão um
  personagem com o selo **CODEX**, com atividade, subagentes, terminal, histórico, uso de 5 horas e semanal (com a
  idade dos números e "sem cota" quando acabam os créditos) e o Meu dia (só tokens: o Codex não informa custo). Sem
  instalar nada, o Habblaud lê os arquivos do Codex (`~/.codex`, `CODEX_HOME` ou `~/.codex*`; `HABBLAUD_CODEX_DIRS`
  escolhe as pastas e `HABBLAUD_CODEX=0` desliga). Uma sessão entra com a primeira mensagem, que é quando o Codex diz
  a pasta do projeto (uma CLI aberta e ainda sem conversa não aparece). No Docker, só `sessions/`,
  `archived_sessions/` e `thread-writer-locks/` são montadas, somente leitura.
- **Codex ao vivo e aprovar pelo escritório:** `npm run codex:install` acrescenta os hooks do Habblaud no
  `~/.codex/hooks.json` (com backup; os hooks de outros apps ficam no mesmo lugar) e, depois de aprová-los em `/hooks`
  no Codex, a atividade é a de agora (e não só quando cada passo termina) e os pedidos de aprovação esperam a sua resposta no
  escritório por até 25 s (`-- --espera <s>`) antes de irem ao terminal. `codex:status` confere e `codex:uninstall`
  tira.
- **Mensagens ao Codex** pela mesma caixa **Mandar mensagem**, via `codex queue` (entram quando a sessão termina o que
  está fazendo). No Docker, deixe `npm run codex:bridge` rodando no Mac.

### Alterado

- Uma pasta do Codex nunca vira conta do Claude Code, nem listada em `HABBLAUD_CLAUDE_DIRS` ou `CLAUDE_CONFIG_DIR`; o
  servidor e o `docker:up` avisam.
- Com quatro contas ou mais, os cartões de uso do topo ficam mais estreitos e os botões de zoom somem até 1700 px de
  largura, para não invadir os botões da direita.

## [0.6.0] - 2026-10-09

Para atualizar: `git pull`, `npm run docker:up` e `npm run mod:install` (traz o plugin de permissões novo e o de
mensagens); nas sessões já abertas, `/reload-plugins`.

### Adicionado

- **Responder as perguntas do agente pelo escritório.** Quando o agente faz uma pergunta (`AskUserQuestion`), o cartão
  de perguntas mostra cada uma com as opções e as descrições: escolha uma (ou várias, quando a pergunta deixa),
  escreva a sua em "Outro" ou recuse. Como nas permissões, o diálogo continua no terminal e vale o que você responder
  primeiro; a tecla `P` e o contador "precisam de você" também levam às perguntas. Precisa do plugin
  `habblaud-permissoes` desta versão.
- **Mandar mensagens aos agentes pelo escritório.** Os detalhes de cada agente principal ganham a seção "Mandar
  mensagem": o texto entra na sessão como se você tivesse digitado no terminal dela (com o agente ocupado, entra
  quando ele terminar o turno), e a caixa mostra se a mensagem está na fila, foi entregue ou não. Vem de um plugin
  novo, `habblaud-mensagens` (Claude Code 2.1.287+), instalado pelo `npm run mod:install` (`-- --sem-mensagens` deixa
  de fora); o `npm run docker:up` não o instala sozinho, só avisa. Segue a trava do terminal (só acesso local) e
  `HABBLAUD_MENSAGENS=0` desliga. Leia o aviso em "Privacidade e segurança" no README: qualquer programa desta máquina
  consegue mandar mensagem às sessões que têm o plugin.

### Alterado

- **O terminal (tecla `T`) aceita digitação.** Deixou de ser "somente leitura": nos agentes principais, o rodapé
  virou a caixa de mensagem (`Enter` manda, `Shift+Enter` quebra a linha). Subagentes e sessões do histórico continuam
  só para ler.
- `npm run mod:install`, `mod:status` e `mod:uninstall` cuidam também do plugin `habblaud-mensagens`, e o
  `mod:status` diz se o Habblaud está com as mensagens ligadas.

## [0.5.0] - 2026-10-09

### Adicionado

- O cartão "Precisa de você" mostra as perguntas do `AskUserQuestion` completas, com as opções e as descrições
  (até 4 perguntas, com 6 opções cada). É só para ler: a resposta continua sendo dada no Claude Code.
- Verificação automática no GitHub (Actions): a cada push na `main` e a cada pull request, o projeto roda
  `typecheck`, testes e build no Node 22.12, a versão mínima que o `package.json` declara.

### Corrigido

- Quando um arquivo de transcript era apagado e outro, maior, era criado no lugar, o Habblaud podia não perceber a
  troca: alguns sistemas de arquivos reaproveitam o número (inode) do arquivo apagado, e só o inode era comparado.
  Agora também contam o momento de criação do arquivo (quando o sistema o informa) e o começo dele, e a leitura
  recomeça do início do arquivo novo.
- No Windows, com o Node 23 até o 24.19, o hook do plugin `habblaud-permissoes` caía ao sair (código 0xC0000409,
  um bug do Node: nodejs/node#56645) logo depois de receber a resposta do escritório. A decisão chegava antes da
  queda, mas sem decisão (como em "Responder no terminal") a sessão podia registrar um erro do hook. Agora o hook
  sai sem cair.
- O `npm install` alterava o `package-lock.json` (o do repositório estava desatualizado em relação ao
  `package.json`), e por isso o `git pull` da versão seguinte parava com "Your local changes … would be
  overwritten". Agora o arquivo fica igual. Quem já tem a alteração roda uma vez `git checkout -- package-lock.json`
  antes do `git pull`.
- No Windows, o mod não gravava o uso de 5 horas e semanal quando o `HOME` não estava definido (o normal fora do Git
  Bash): agora usa o `USERPROFILE`. E um `CLAUDE_CONFIG_DIR` com `\` (ex.: `C:\Users\voce\.claude-conta2`) virava um
  nome de arquivo inválido; agora dá a mesma conta, inclusive com o Habblaud no Docker.

## [0.4.0] - 2026-10-08

### Alterado

- **O CodeTown agora se chama Habblaud.** O nome muda em toda parte: interface, logotipo, placa da recepção, totem da
  entrada, prévia de link, repositório (`github.com/marmottajr/habblaud`), marketplace e plugins do Claude Code
  (`habblaud` e `habblaud-permissoes`, com o comando `/habblaud`), variáveis de ambiente (`HABBLAUD_*`), pasta de
  estado (`~/.habblaud`) e Docker (container e imagem `habblaud`, volume `habblaud-data`).
- Para quem vem do CodeTown: rode `npm run mod:install` uma vez (troca o marketplace e os plugins antigos pelos novos
  em cada conta) e `npm run docker:up` (tira o container antigo e copia os nomes, a linha do tempo e as estatísticas
  do volume `codetown_codetown-data` para o novo, sem apagar o antigo). A pasta `~/.codetown` e as preferências e
  moedinhas guardadas no navegador passam para os nomes novos sozinhas. As variáveis `CODETOWN_*` não valem mais:
  renomeie para `HABBLAUD_*` no `.env` (o servidor e o `docker:up` avisam). Detalhes no README, em
  "Vindo do CodeTown".

## [0.3.2] - 2026-10-08

### Corrigido

- Quando um terminal fechava e a sala dele era desmontada, ficava um jardim no meio do prédio, entre salas. Agora a
  sala mais distante se muda para a vaga: é montada lá, ainda apagada; o primeiro a chegar acende a luz e cada um
  volta para a mesma mesa. O endereço antigo apaga e é desmontado, e o prédio encolhe. Uma sala que abre ocupa a
  primeira vaga livre, e a carga inicial já vem sem buracos.
- Quem estava a caminho de algo que deixou de existir, como o bebedouro de uma coluna do corredor que sumiu quando o
  prédio encolheu, era teletransportado. Agora muda de plano e segue andando.

## [0.3.1] - 2026-10-08

### Corrigido

- Quem cochilava na mesa (ocioso há mais de 10 minutos) e levantava para uma roda, uma festa ou um passeio saía
  andando com o "zzz" na cabeça. Agora o "zzz" só aparece enquanto o personagem dorme.

## [0.3.0] - 2026-10-08

### Adicionado

- **Mod do Habblaud para o Claude Code** (2.1.287 ou mais novo): `npm run mod:install` instala, em cada conta, o
  marketplace desta pasta com o mod `habblaud` (uso de 5 horas e semanal ao vivo, uma linha no terminal quando outra
  sessão precisa de você e o comando `/habblaud`) e o plugin `habblaud-permissoes` (responder permissões pelo
  escritório; `-- --sem-permissoes` deixa de fora). `npm run mod:status` mostra o que cada conta tem e
  `npm run mod:uninstall` tira tudo. O `npm run docker:up` atualiza o mod de quem já instalou.

### Mudado

- O tap de statusline (`npm run usage:install`) e o hook de permissão (`npm run hooks:install`) viram o jeito antigo,
  para o Claude Code anterior ao 2.1.287. O `npm run mod:install` tira os dois da conta (com backup), porque o mod faz
  o mesmo. A interface e o README passam a ensinar o `npm run mod:install`.
- O script do hook de permissão mudou para `mod/habblaud-permissoes/hooks/permission-hook.mjs`. O caminho antigo
  (`scripts/permission-hook.mjs`) virou um atalho, então quem instalou o hook antes continua funcionando.
- Em Contas e uso, a origem dos números diz quando vêm do mod ("ao vivo (mod do Habblaud)").
- O leitor do uso ao vivo ignora um arquivo lido pela metade e fica com o último número bom, em vez de esconder a
  conta por um ciclo.

## [0.2.0] - 2026-10-08

Primeira versão publicada.

### Adicionado

- **Versão e atualizações:** a versão em uso aparece na barra superior e em Configurações › Sobre. A cada 6 horas o
  Habblaud confere as releases no GitHub; quando sai uma versão nova, aparece o selo **Nova versão**, com um aviso e o
  link do que mudou. `HABBLAUD_UPDATE_CHECK=0` desliga a consulta.
- **Meu dia** (tecla M): para onde foi o tempo dos agentes, quanto tempo esperaram você, tokens e custo, com 30 dias
  de histórico.
- **GitHub no escritório:** PR aberto ou mergeado e release publicada viram festa na sala; CI vermelho liga o alarme,
  até um CI verde.
- **Responder pelo escritório** (tecla P): com o hook instalado (`npm run hooks:install`), aprovar, recusar ou
  "sempre permitir" pedidos de permissão sem ir ao terminal. Só com acesso local.
- **Timelapse do dia** (tecla L): o escritório reproduz o dia em alta velocidade.
- **Terminal somente leitura** (tecla T): a conversa de cada agente, ao vivo, no estilo do Claude Code, com busca,
  filtro, botão de copiar e histórico das sessões dos últimos 7 dias. Só com acesso local.
- **Dia e noite** pela hora local e **sons** sintetizados no navegador (desligados por padrão).
- **Vida social:** quem está à toa se junta em rodas (TV, videogame, pingue-pongue, papo na copa, jokenpô valendo
  moedinhas), com personalidades, amizades e rivalidades.
- **Esperando o shell:** o agente que espera um comando longo fica na mesa com a ampulheta, e a espera vira uma gag.
- Forks de sessão aparecem no escritório.
- A página aberta se recarrega sozinha quando o servidor passa a servir outra versão.
- O container usa o fuso horário do computador.
- **O escritório:** cada projeto aberto no Claude Code vira uma sala e cada sessão, um personagem com nome próprio.
  Subagentes chegam, trabalham e entregam ao principal. Mostra as duas contas, com o uso de 5 horas e semanal de
  cada uma (tap de statusline), além de feed de atividade, avisos e modo demonstração. Roda no Node ou no Docker local.

[Não lançado]: https://github.com/marmottajr/habblaud/compare/v1.0.3...HEAD
[1.0.3]: https://github.com/marmottajr/habblaud/compare/v1.0.2...v1.0.3
[1.0.2]: https://github.com/marmottajr/habblaud/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/marmottajr/habblaud/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/marmottajr/habblaud/compare/v0.11.0...v1.0.0
[0.11.0]: https://github.com/marmottajr/habblaud/releases/tag/v0.11.0
[0.10.0]: https://github.com/marmottajr/habblaud/releases/tag/v0.10.0
[0.9.0]: https://github.com/marmottajr/habblaud/releases/tag/v0.9.0
[0.8.0]: https://github.com/marmottajr/habblaud/releases/tag/v0.8.0
[0.7.0]: https://github.com/marmottajr/habblaud/releases/tag/v0.7.0
[0.6.0]: https://github.com/marmottajr/habblaud/releases/tag/v0.6.0
[0.5.0]: https://github.com/marmottajr/habblaud/releases/tag/v0.5.0
[0.4.0]: https://github.com/marmottajr/habblaud/releases/tag/v0.4.0
[0.3.2]: https://github.com/marmottajr/habblaud/releases/tag/v0.3.2
[0.3.1]: https://github.com/marmottajr/habblaud/releases/tag/v0.3.1
[0.3.0]: https://github.com/marmottajr/habblaud/releases/tag/v0.3.0
[0.2.0]: https://github.com/marmottajr/habblaud/releases/tag/v0.2.0
