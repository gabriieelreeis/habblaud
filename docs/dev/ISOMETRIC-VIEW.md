# Visão isométrica do escritório

O escritório é desenhado em visão isométrica 2:1, no estilo dos hotéis isométricos em pixel art: câmera de sudeste,
piso em losangos, paredes do fundo (norte e oeste) com quadros, TV e janelas, móveis e personagens vistos em 3/4.
Toda a arte é desenhada por código e é original.

A simulação não mudou. Salas, caminhos, assentos, agentes, servidor e o que vai para o Habblaud World continuam no
plano visto de cima (px de mundo, `TILE` = 16 por tile). Mudaram só o desenho, a câmera e os cliques. A cena da cidade
do Habblaud World (`client/src/world/city/`) continua 2D, com câmera e desenho próprios.

## Mapa dos arquivos

| O quê | Onde |
| --- | --- |
| Projeção, ordem de desenho, ordenação topológica | `client/src/world/iso.ts` (+ `iso.test.ts`) |
| Renderizador por quadro | `client/src/world/render/renderer.ts` |
| Visuais de uma área: piso projetado, paredes fatiadas, itens de parede | `client/src/world/render/iso-area.ts` |
| Textos em espaço de tela (placas, pílulas, balões, contorno da sala) | `client/src/world/render/overlay.ts` |
| Luz da noite (mapa projetado e paredes) | `client/src/world/render/lighting.ts` (`drawAmbientIso`) |
| Câmera, visão geral, foco, cliques | `client/src/world/index.ts` (`buildingRect`, `focusRoom`, `pick`, `roomAt`) |
| Kit de desenho isométrico (caixas, faces, cilindros) | `client/src/art/iso/kit.ts` |
| Móveis | `client/src/art/iso/office.ts`, `office2.ts`, `cafe.ts`, `lounge.ts`; despacho em `iso/index.ts` |
| Paredes, elevador, carros | `client/src/art/iso/walls.ts`, `elevator.ts`, `car.ts` |
| Personagens | `client/src/art/avatar/` (`render.ts` é a entrada); editor em `client/src/ui/look-*.ts` |
| Contrato da arte (funções opcionais `iso*`) | `client/src/art/api.ts` |

## Projeção e coordenadas

```
ix = x − y
iy = (x + y) / 2 − z
```

`x`, `y` são px de mundo no chão; `z` é a altura em px de tela. Um tile vira um losango de 32 x 16. A volta para o
chão é `fromIso(ix, iy)`. Para desenhar algo chapado no chão (piso, tapete, tom vermelho do alarme, tiles na
montagem da sala), basta desenhar em px de mundo sob `ctx.transform(...FLOOR_MATRIX, 0, 0)`.

A câmera (`client/src/world/camera.ts`) não mudou: ela só amplia e desloca um plano 2D. No escritório, esse plano é
o isométrico. Então `camera.screenToWorld` devolve coordenadas isométricas (use `fromIso` para chegar ao chão), e
`renderer.heads`, `renderer.tvRects`, `signRect` e `paintingRect` estão no plano isométrico. Balões, nomes, perguntas,
celular e a cena Visita leem a posição da cabeça na tela por `screenPositionOf`, sem saber da projeção.

## Ordem de desenho

1. Grama de fundo e o chão externo projetado uma vez (grama, calçada, rua, pátios dos lotes), com os props de trás
   do prédio já pintados (`buildBase`).
2. Pisos das áreas (`iso.floor`, projetado uma vez por área). Na montagem da sala, os tiles aparecem um a um sob a
   matriz do chão.
3. Camada estática (`layerFor`): fatias de parede, móveis, encostos e fachadas dos lotes vazios de todas as áreas
   estáveis, ordenados uma vez por `isoSort` e pintados UMA vez, com o dono de cada pixel (ver "Camadas e
   profundidade"). Ela só é refeita quando muda o conjunto de áreas (sala nova, sala que fecha, tema).
4. Entidades do quadro (personagens, telas dos monitores, cafeteira e cabine, itens de parede animados, props
   dinâmicos, carros e áreas em montagem), ordenadas por `isoSort` entre si e desenhadas por cima da camada; onde o
   cenário fica na frente de uma delas, os pixels da própria camada entram por cima dela (`paintMasked`).
5. Props da frente do prédio (sul e leste), pinguepongue, teias, partículas.
6. Luz: mapa da noite, salas apagadas (o volume da sala escurece) e brilhos. Depois as luzinhas de época, o
   giroflex do alarme e os ícones sobre as cabeças.

### Quem fica na frente

Cada coisa desenhável tem uma caixa no chão (`Box`, px de mundo). `boxOrder` decide pela separação das caixas: quem
tem x ou y maiores, sem sobrepor, fica na frente. Quando as caixas se cruzam (quem senta dentro do assento, item
pendurado na parede), o desempate é a profundidade do centro mais o `bias`:

| bias | o quê |
| --- | --- |
| 0 | base do móvel, fatia de parede |
| 0,25 | tela animada do monitor/fliperama (sobre a própria mesa) |
| 0,5 | personagem |
| 1 | `front` do móvel (encosto ao sul/leste, porta da cabine): por cima de quem senta |
| 100 | item animado na parede do fundo (sempre à frente das fatias da própria parede) |

## Camadas e profundidade

O cenário é pintado uma vez só, na abertura, e nunca é redesenhado por causa de quem passa (`client/src/world/render/compose.ts`):

- `composeLayer(order)`: mistura, em JavaScript, os pixels de cada pedaço (já na ordem do `isoSort`) num buffer RGBA
  do tamanho da camada e grava, por pixel, o DONO: o índice do último pedaço com alfa ≥ 128 ali (`OWNER_ALPHA`;
  sombras e vidro bem claro não viram donos). O buffer vira o canvas da camada (`putImageData`); a cor e o mapa de
  donos (`Uint16Array`) ficam em memória (no prédio de 7 colunas, 15 MB e 7,6 MB). Os pixels de cada sprite são lidos
  uma vez (`pixelsOf`).
- A cada quadro, para cada entidade: `markFront` marca os pedaços da camada que cruzam o desenho dela e ficam na
  frente pela ordem das caixas (`drawsBefore`, a mesma regra da ordenação; a grade de 64 px acha os candidatos). Sem
  nada na frente, ela vai direto para o quadro. Com algo na frente:
  1. `frontPixels` monta, da memória, o recorte da camada só com os pixels cujo dono está marcado (sem ler pixels
     de volta da placa de vídeo, o que faria a CPU esperar a GPU a cada pessoa andando);
  2. a entidade é desenhada num canvas próprio, alinhado aos pixels da tela (o mesmo desenho que sairia direto);
  3. o recorte entra por cima com `source-atop`, só onde ela tem pixel, e o resultado vai para o quadro.
  O recorte fica em cache enquanto o retângulo e os pedaços da frente não mudam; o desenho da entidade, enquanto a
  assinatura dela (sprite, posição, anel, transparência), os pedaços da frente e a câmera não mudam.
   O retângulo do recorte vem da mesma arte que é pintada: `wallOverlaySprite` (`iso-area.ts`) devolve a arte alta do
   elevador, não a arte pequena da parede. Antes, a caixa pequena cortava a moldura e o painel do alto da porta da
   esquerda quando havia algo na frente.
- Resultado: o quadro é igual ao cenário vazio em todo pixel em que a entidade não pinta. Atrás de um móvel alto some
  só a parte coberta; na frente, a pessoa aparece inteira; atrás de vidro (garrafão do bebedouro, divisória de
  vidro), ela aparece através dele e o vidro não muda quando ela passa (antes, devolver o recorte inteiro misturava o
  vidro duas vezes). `compose.test.ts` confere com a arte e as plantas de verdade, em centenas de posições no
  corredor dos bebedouros (com as salas dos dois lados, muretas e portas), na copa e em salas.
- A cafeteira e a cabine do banheiro mudam de desenho com o uso: ficam fora da camada, como entidades.
- O antigo redesenho em cascata dos móveis na frente de cada personagem (vindo do PR #204, `redrawSet`) saiu; de lá
  ficaram só `layerProps`/`isStaticProp` (props do lado de fora pintados uma vez). Era ele que fazia o desenho mudar
  conforme a posição de quem passava (a planta atrás da mureta do bebedouro, por exemplo, voltava por cima dela).
- Onde fica cada parede no plano (`wallPlan`, em `wall-plan.ts`) é puro: o renderizador e o teste usam o mesmo.

Desempenho, comparado com o `reiscorp/local` no mesmo procedimento (modo demonstração, 1920 x 945, 60 s de
aquecimento e 3 rodadas de 25 s em cada vista): mediana de CPU por quadro numa sala, 3,7 → 3,1 ms; no prédio inteiro à
noite, 4,6 → 3,7 ms. A cauda (p90) era parecida nas duas versões e vinha do sprite de personagem novo, o que foi
resolvido depois (ver "Sprites prontos antes de aparecer"); com tudo pronto, a sala fica em 1,9 ms de mediana e 2,9 ms
de p90. A montagem da camada, só na abertura e quando o prédio muda, leva ~69 ms na abertura e ~18 ms por sala nova
(prédio de 7 colunas, 653 pedaços, 2694 x 1410 px: no Node, 2 ms de ordenação e 32 ms de pintura).

## Paredes

Os segmentos do layout continuam os mesmos (`face`, `south`, `cap`) e viram:

- `face` (a antiga face da parede norte, de 2 tiles): parede alta (`WALL_H` = 64 px) voltada para o sul, com o plano
  no rodapé antigo (`y + 32`). As duas linhas da face antiga viram chão de corredor na frente dela.
- `cap` vertical do lado oeste da área: parede alta voltada para o leste. Do lado leste: mureta baixa.
- `south` e `cap` horizontal: mureta baixa (`LOW_WALL_H` = 10 px), as "paredes da frente cortadas".
- Todas têm espessura `WALL_T` e ficam dentro do retângulo da área, com as laterais rentes às bordas; cada quadrado de
  canto é de uma parede só (`wall-plan.test.ts`).
- Vãos de porta (`doorways`) saem vazados até `DOOR_H` (58 px), com batentes.

Cada parede vira um sprite (`art.isoWall`) cortado em fatias de 1 tile, cada fatia com a sua caixa. Quadros, pôsteres
e prateleiras são pintados inclinados no canvas da parede antes do corte (`bakeItem`). Janela, relógio, quadro
kanban, TV, placa, espelho, interruptor e elevador são entidades por quadro (`WallOverlay`). A arte deles é a de
sempre, de frente, pintada num canvas próprio e inclinada no plano da parede (`shearMatrix`). Esse canvas só é refeito
quando o conteúdo muda ou no ritmo da animação (`OVERLAY_PERIOD`). `wallLift` sobe cada item na parede, que é mais alta
que a face antiga.

## Direção dos móveis

A vista de cima mostrava tudo de frente para a câmera. Aqui a direção de cada móvel sai de uma função só,
`furnitureFacing` (`client/src/world/layout/facing.ts`), a partir da planta:

1. Assentos com a direção na variante (cadeira de café, poltrona, sofá): a variante é para onde quem senta olha.
2. Posto de trabalho: a `office_chair` olha para o norte, para a `desk` (tela para o sul); a `office_chair_front` olha
   para o sul, para a `desk_back` (tela para o norte).
3. Móveis de parede (`WALL_FACING`: estantes, arquivo, impressora, bebedouro, bancadas, geladeira, máquinas, pia,
   fliperama, cabine): ficam de costas para a parede que tocam, na ordem norte, oeste, leste e sul.
4. O resto não tem frente.

O pufe não tem a direção na variante (é a cor): ele olha para onde aponta o lugar que o usa.

A arte desenha a frente para o sul. Para o leste, usa o espelho; para o norte, as costas desenhadas de cada móvel de
parede (`BACKS` em `client/src/art/iso/index.ts`, lista em `ISO_BACK_KINDS`: estantes com a lateral aberta e as
pastas, impressora com bandeja e cabos, arquivo, bebedouro, geladeira, máquina de venda, bancadas, pia, cafeteira,
micro-ondas, fliperama e cabine); para o oeste, o espelho das costas (`renderIsoFurniture(..., facing)`). A cabine do
banheiro fica sempre com a porta fechada: estado 0 com a luz verde (livre) e 1 com a vermelha (ocupada). O
`client/src/world/layout/facing.test.ts` confere em 48 salas e nas áreas comuns:

- cadeira e mesa do mesmo posto ficam frente a frente;
- cada assento olha para onde o móvel aponta;
- cadeiras de café e poltronas olham para a mesa mais próxima;
- móveis de parede ficam de costas para ela.

O `art/iso/iso.test.ts` confere o lado do encosto na arte, nas 4 direções; `art/iso/backs.test.ts`, que todo móvel
de parede da planta tem costas próprias e que a cabine livre e a ocupada só diferem na luz.

### Quem senta

O ponto do assento na planta vai para o centro do tile (`SEAT_SHIFT` desfaz o deslocamento que a planta antiga
dava). Dali, `art.isoSeatAnchor(kind, variante, direção)` (`client/src/art/iso/seats.ts`) diz onde fica o quadril e
quanto o boneco sobe: a altura do quadril (topo da almofada + 1,5) menos `SEAT_HIP_Z` (11,5, o quadril do personagem
sentado). Cadeira de café, poltrona e sofá puxam o quadril para longe do encosto (0,75, 1,5 e 2 px); banco e banqueta
sobem 2 px; o pufe afunda 4,5 px. Quem senta usa a caixa do assento na ordem de desenho, entre a base e o `front`,
só enquanto está junto dele.

O que fica do lado de cá de quem senta vai no `front` (por cima dele): o encosto e o braço ao sul ou ao leste da
poltrona e do sofá, o encosto da cadeira de café, a borda da frente do pufe virado para o norte (os próprios pixels
do pufe abaixo da cova: vazio, ele não muda). Prévia em PNG, sem navegador: `npx tsx scripts/seat-preview.ts <pasta>`
(assentos com pessoas nas 4 direções, costas dos móveis e cabines); testes em `art/iso/seats.test.ts`.

## Como acrescentar ou mudar um móvel

1. Desenhe com o kit (`Iso`): `new Iso(w, h, alturaLivre)` cria a folha com a origem no canto de trás (noroeste) do
   footprint. Use `box`, `top`, `south`, `east`, `cyl`, `disc`, `blob`, `line`, `shadow`. O contorno sai em
   `finish()`. Luz: topo claro, face sul média, face leste escura (`rampMat`).
2. A âncora (`ax`, `ay`) é o canto de trás do footprint. O renderizador põe esse ponto em `isoX/isoY` do canto
   `(tx, ty)` do móvel, somando o `dx/dy` da colocação.
3. O que fica na frente de quem senta ou entra (encosto ao sul ou ao leste, porta da cabine) vai no `front`.
4. Telas animadas: `southRect('screen', ...)` ou `eastRect(...)` registram o retângulo com `skew`. O renderizador
   desenha `drawScreen` de frente e inclina.
5. Ligue o kind no despacho (`client/src/art/iso/index.ts`) e ajuste `ISO_HEIGHT` (a caixa provisória usa).
6. Confira em PNG, sem navegador: `npx tsx scripts/iso-preview.ts <pasta> <kind...>`. Carros e elevador:
   `npx tsx scripts/iso-extra-preview.ts <pasta>`. Testes: `npx vitest run client/src/art/iso`.

Um kind sem desenho próprio sai como uma caixa neutra do tamanho do footprint: o mundo nunca fica sem o móvel. Os
enfeites de época (árvore de Natal, presentes, abóboras) continuam sprites de frente, no centro do footprint da
planta que substituem.

## Personagens

Bonecos originais por peças, no gênero "hotel em pixel art" (cabeça de ~1/3 da altura, contorno de 1 px, sombra em 3
tons). A arte é toda desenhada por código; não imita o visual de nenhum jogo.

- Entrada: `renderAvatar(look, direção, { pose, frame, held, seated, costume })` em `client/src/art/avatar/render.ts`,
  exposta como `art.isoCharacterSprite`. Folha de 40 x 64, âncora no centro dos pés (20, 59); em pé ~47 px. Sentado,
  a base do quadril fica `AVATAR_SEAT_HIP_Z` (6 px) acima da âncora (é o que o `isoSeatAnchor` usa).
- Arquivos: `look.ts` (ids e rótulos das peças), `rig.ts` e `poses.ts` (esqueleto com cotovelo e joelho, as 20
  poses), `body.ts`, `head.ts`, `hair.ts`, `gear.ts` (roupa, chapéu, óculos, acessórios, fantasias), `items.ts`
  (o que vai na mão), `paint.ts` (camadas, contorno, espelho).
- 8 direções NA TELA (`s`, `sw`, `w`, `nw`, `n`, `ne`, `e`, `se`): 5 desenhadas e 3 espelhadas antes do
  sombreamento (a luz continua vindo da esquerda). O renderizador escolhe em `world/render/facing-view.ts`: andando, a
  direção do movimento (na diagonal do mundo, reto na tela); parado, a diagonal da direção do mundo (`down` = `sw`,
  `right` = `se`, `up` = `ne`, `left` = `nw`); ao virar 90° ou mais, um instante na direção do meio.
- Catálogo: 8 tons de pele, 2 corpos, 21 cabelos (com a careca), 8 chapéus, 4 óculos, 10 partes de cima, 5 de baixo,
  4 sapatos, 6 acessórios, 5 barbas, cada um com a sua cor; crachá nos subagentes. Fantasias de época por cima
  (gorro de Natal, bruxa, abóbora, capa de vampiro); quem escolheu um chapéu no editor fica com ele (`costumeFor`).
- Prévias: `npx tsx scripts/avatar-preview.ts <pasta> [--only elenco|andando|escala|poses|itens|fantasias|cabelos|roupas]`
  e `npx tsx scripts/seat-preview.ts <pasta>` (assentos com gente). Testes: `client/src/art/avatar/*.test.ts`.

A arte antiga (`client/src/art/character/`) continua no personagem do Habblaud World (cidade e editor das
configurações), que só conhece as 13 peças de sempre.

### Editor de visual e compatibilidade

- Na gaveta do agente (lápis ao lado do nome, só local): `ui/look-fields.ts` (abas por peça, miniaturas, cores,
  prévia girando e andando nas 8 direções, "Aleatório") sobre o modelo puro `ui/look-model.ts`
  (`applyLook`, `randomLook`, `editedParts`). Salva pelo `PUT /api/agents/:id/character` de sempre.
- `shared/appearance.ts`: `PART_KEYS` (as 13 peças de sempre) e `LOOK_KEYS` (`body`, `cut`, `hat`,
  `hatColor`, `glasses`, `topCut`, `bottomCut`, `shoesCut`, `extra`, `extraColor`). O servidor aceita as duas
  nos agentes (`parseAgentParts`, também no `names.json`).
- Quem não escolheu nada ganha a peça mais parecida com a que já tinha (`avatar/from-appearance.ts`,
  `lookFromAppearance`): mesmas cores, mesmo tipo de cabelo e de roupa.
- **Habblaud World:** nada novo sobe. O pacote continua saindo de `flattenAppearance` com as 13 peças. Ao escolher
  uma peça nova, o editor ajusta também a peça antiga mais parecida (`legacyOfLook`), para o prédio na cidade ficar
  parecido. `shared/world/` e `server/world/` não foram alterados.
- O avatar pequeno (lista, gaveta, balões) é o busto do boneco novo, de frente, recortado a partir do alto do cabelo
  ou do chapéu.

### Look do Habbo (peças oficiais)

O editor da gaveta (`ui/look-fields.ts`) monta o personagem com as peças do Habbo, como o habbomaker: **Masculino** ou
**Feminino**, uma aba por categoria (`hd`, `hr`, `ha`, `he`, `ea`, `fa`, `cc`, `ch`, `ca`, `cp`, `wa`, `lg`, `sh`), uma
miniatura por peça (as de clube com um selo "HC") e uma ou duas fileiras de cores. Cada escolha monta a figura
(`hd-180-1.ch-3030-92`); colar uma pronta é um extra. Sem figura, vale o desenho próprio descrito acima, que também é a
reserva sem conexão. O editor não mostra mais as abas das peças desenhadas (o modelo delas continua em
`ui/look-model.ts`, usado ao salvar).

- **Catálogo:** `client/src/art/avatar/habbo-figuredata.json` (~51 KB, só uso local) é a cópia compacta do figuredata
  oficial: peças e cores selecionáveis das 13 categorias, gênero, clube, quantas cores cada peça aceita e o que é
  obrigatório. Para atualizar: abra `https://www.habbo.com.br/gamedata/figuredata/1` no navegador (por `curl` o Habbo
  bloqueia, e não há CORS), salve o XML fora do repositório e rode `npx tsx scripts/habbo-figuredata.ts <xml>`. O
  editor só baixa o catálogo quando é aberto.
- **Regras** (`ui/habbo-model.ts`, puro, com testes): o que cada gênero veste, cores ao trocar de peça, peças
  obrigatórias (cabeça, camisa e calça não têm "Nenhum"), sorteio e a figura das miniaturas.
- **Gênero:** o serviço de imagens ignora o parâmetro `gender`; quem manda é a cabeça. Com cabeça de um gênero, ele
  não desenha a roupa só do outro (o `ch-665`, feminino, some numa cabeça masculina). Por isso, ao trocar entre
  masculino e feminino, saem as peças que não combinam e entram as padrão.
- `shared/appearance.ts`: `parseFigure` valida a figura (`aa-0[-0[-0]]`, até duas cores por peça, separadas por pontos,
  até `FIGURE_MAX` caracteres), e `figure` entra em `LookParts`/`AgentParts` (o servidor aceita em `parseAgentParts`,
  também no `names.json`). `partsKey` e `appearanceKey` incluem a figura.
- **Peças no computador:** `npm run habbo:assets` baixa para `~/.habblaud/habbo-assets` (fora do repositório) o
  figuredata, o figuremap e as 3.077 bibliotecas `.swf` do endereço que o próprio Habbo publica nas variáveis do jogo
  (~71 MB em disco). Pode ser interrompido e repetido. Para pegar peças novas, rode de novo e atualize também o
  catálogo do editor. O servidor entrega a pasta em `/habbo-assets/` (`server/http/habbo-assets.ts`: só `.swf` e
  `.xml` por nome simples; muda com `HABBLAUD_HABBO_ASSETS_DIR`). No Docker, o `docker:up` monta a pasta somente
  leitura quando ela existe. Os `.swf` são lidos como dados, nunca executados. Nada é pedido ao Habbo para desenhar.
- **Montagem** (`art/avatar/habbo-compose.ts`, puro, com testes de dados inventados): lê símbolos, XML e bitmaps do
  `.swf`, os deslocamentos e apelidos do manifesto e as peças do figuredata; empilha na ordem de `drawOrder`, tinge
  pela cor e espelha as direções 4, 5 e 6 a partir de 2, 1 e 0 trocando esquerda e direita. Monta na escala grande
  (`h_`, 64 x 110), a única que corpo, cabeça, cabelo, calça e sapato têm. A ordem das camadas não é publicada: foi
  escrita à mão e conferida contra o serviço de imagens oficial (`size=m`, 4 figuras): em pé e andando 93 a 96% dos
  pixels iguais, sentado 85 a 90% (linhas de 1 px e algumas mangas sobrepostas).
- **No escritório** (`art/avatar/habbo.ts`): a primeira vez que uma figura aparece, parado, andando e sentado nas 8
  direções (64 quadros) são montados de uma vez, soltando a vez entre uma direção e outra (11 figuras, 704 quadros:
  0,9 s, com três engasgos de até 0,27 s nesse intervalo); as outras poses são montadas quando aparecem. Até lá, ou
  sem as peças baixadas, fica o desenho próprio; o que falha só é tentado de novo depois de 60 s. Cache de 6000
  quadros. Sentado, só as diagonais. Direções de tela: `s` = 3, `se` = 2, `e` = 1, `ne` = 0, `n` = 7, `nw` = 6,
  `w` = 5, `sw` = 4.
- **As 20 poses** (`art/avatar/habbo-poses.ts`, puro): `habboRecipe` monta cada quadro com o corpo parado, sentado ou
  andando e, por cima, os movimentos das peças: braço levantado (`wav`), carregando (`crr`), bebendo (`drk`), beijo
  (`blw`), boca falando (`spk`), expressões e olhos fechados, mais pequenos deslocamentos (pulo, digitação,
  cochilo). O braço direito levantado, que o Habbo não tem, é o espelho do esquerdo. Para mudar uma animação, é aí.
  Acenar, beber, carregar e as expressões foram conferidos contra o serviço oficial (90 a 97% dos pixels em 5
  direções); a combinação de cada pose é nossa.
- **Objetos e fantasias** (`habbo-overlay.ts`): raquete, controle, pipoca, notebook, livro, celular, papéis, caixa,
  copos, batom, pente, jokenpô e o gorro de Natal e as outras fantasias são os desenhos próprios (`renderHeld` e
  `renderCostume` em `render.ts`), em dobro, presos ao centro da mão ou da cabeça que a montagem devolve.
- **Fotos pequenas** (`ui/avatar.ts` + `habboBust`): lista, gaveta, atividade e balões da interface mostram cabeça e
  ombros do avatar montado; até ficar pronta (ou sem as peças), vale o busto próprio.
- **Tamanho:** o sprite sai com `Sprite.scale = 0,5` (um pixel dele vale meio pixel de mundo; com zoom 2 ou mais os
  detalhes aparecem inteiros). Âncoras no quadro: pés em (32, 104), quadril sentado em (32, 100). Em pé o avatar tem
  43 a 44 px; o boneco próprio, 50 (medidos com contorno e sombra).
- **Editor:** a prévia usa os mesmos quadros; as miniaturas são montadas no navegador quando chegam perto da área
  visível da grade (~0,1 s por aba).
- **Subagentes** (`shared/habbo-sub-figure.ts`): cada subagente novo recebe `parts.figure` em `Office.addSub`
  (`server/model/office.ts`) e no simulador da demo (`shared/demo/simulator.ts`), com 24 figuras sorteadas pelo
  `hash32(id)` — o mesmo id dá sempre a mesma figura, sem gravar nada em disco. As figuras foram sorteadas com as regras
  do editor e conferidas no catálogo e nas bibliotecas `.swf` locais. Não dependem do pai, cobrem os três provedores
  (Claude Code, Codex e OpenCode) e valem no escritório e nas fotos; o agente principal segue com o visual que o usuário
  escolheu. Subagente continua sem editar personagem (`Office.editable()` só aceita principal). Para trocar as figuras,
  edite a lista em `shared/habbo-sub-figure.ts` e rode os testes (`habbo-sub-figure.test.ts` valida o formato).

Limitações: não há desenho oficial de dança nem de pingue-pongue nas peças de roupa, então a comemoração da festa e o
jogo são combinações dos movimentos acima; sentado, o Habbo só olha para as diagonais; o Habblaud World segue com o
desenho próprio, e nada novo sobe no pacote do World. A arte, as peças e o catálogo pertencem ao Habbo: uso local, sem
envio ao projeto oficial.

Para remover: reverta o merge desta função e apague `~/.habblaud/habbo-assets`.

### Editor no celular

Com até 600 px de largura, o painel do agente mostra o botão **Editar visual** (o lápis some) e o editor sai do painel
para a raiz da interface (`CharacterEditor.enterScreen`; dentro do painel, que desliza, nada fica fixo na tela): cabeçalho
com **Voltar**, prévia sempre à vista, o resto rolando e **Salvar**/**Cancelar** no rodapé, com a área segura do iPhone.
É o mesmo `LookFields` do computador; o que muda é o CSS de `.ui-char--screen` (alvos de 44 px, abas e cores em faixas
que rolam, campos com 16 px para o Safari não dar zoom). Pelo acesso remoto, a edição depende de `character`, que vale
em toda sessão com login, menos com `HABBLAUD_REMOTE_ALLOW=none` (`server/http/remote.ts`; `GET /api/access` informa a
página). Os avatares usam `DecompressionStream`: no iPhone, Safari 16.4 ou mais novo.

### Mobis do Habbo

`npm run habbo:furni` baixa para `~/.habblaud/habbo-furni` (fora do repositório) só os mobis de
`client/src/art/furni/habbo-furni-map.ts` (cerca de 0,4 MB); o servidor entrega a pasta em `/habbo-furni/` e o
`npm run docker:up` a monta somente para leitura (`HABBLAUD_HABBO_FURNI_DIR`).

- **Mesmo chão:** cada mobi ocupa o footprint do móvel que substitui; caminhos, lugares e interações não mudam.
- **Desenho:** `habbo-furni-compose.ts` monta as camadas do .swf (sombra, cor, luz) na resolução cheia (64 px). O sprite
  vem com `scale = 0,5` (`FURNI_SCALE`), então ocupa o mesmo chão de antes; a escala viaja pela camada estática
  (`Piece.scale` → `LayerItem.scale`, `composeLayer` amostra a arte cheia), por `drawPiece`, pelas telas das mesas e
  pelo ponto de luz da luminária. Com zoom 2 os 64 px da arte viram 64 px na tela; sem a escala eles ocupariam o dobro
  do footprint. Nos assentos, as camadas com `z > 0` são a frente, desenhada por cima de quem senta.
- **Lado:** as cadeiras de escritório olham para o lado do tipo; os outros assentos, para o da variante. O mapa fixa a
  direção (`direction`) quando o mobi só serve numa delas.
- **Mobi de 2 tiles:** o Habbo soma 1000 à profundidade das peças de cada tile seguinte; a frente é medida dentro do
  tile (`inFront`). Quem divide o assento é desenhado pela posição nele (`seatBias`, em `world/iso.ts`).
- **Club e enfeites:** `club_decor` é um enfeite de 1x1 (totem, Mordomo, Chocomaster; sem os mobis, uma planta). O
  totem são três mobis empilhados (`stack` no mapa). O lado leste da recepção fica atrás da parede da copa: enfeite
  ali não aparece.
- **Raquete:** vai no punho (`rightGrip`, a ponta do braço), não no meio dele.
- **Funções:** na mesa, o monitor, o teclado e a tela viva continuam os nossos sobre o tampo do mobi; a luminária
  ganha o ponto de luz no topo. Seguem com o desenho próprio: cafeteira, TV, quadro, relógio, fliperama,
  pingue-pongue, cabine, elevador e os itens de parede (têm estado, animação ou tela), além de pufe, micro-ondas e
  divisória (sem mobi do mesmo tamanho).
- **Abertura:** `main.ts` carrega os mobis antes de criar o escritório (no máximo 4 s). O que faltar fica com o
  desenho próprio, sem erro.

Para trocar um mobi, mude o mapa e rode `npm run habbo:furni`; confira os assentos nas quatro direções. Para voltar ao
desenho próprio, apague `~/.habblaud/habbo-furni` e rode `npm run docker:up`.

### Mobis em todo o chão

Todo móvel de chão tem mobi (`habbo-furni-map.ts`); o desenho próprio só aparece sem os arquivos. O analisador lê as
animações (`FurniSpec.animations`): `furniPieces(..., state, tick)` escolhe o quadro de cada camada, como na cabine
(porta aberta e fechada) e no indicador piscando. O mapa também guarda `rects`: onde o jogo desenha conteúdo vivo, em px
nativos a partir do ponto de apoio (a tela do monitor da `exe_wrkdesk`, 35x24 em `direction: 4`; a do `arcade_cab`).
Para achar o retângulo de um monitor novo: monte o mobi ampliado com uma régua e meça. Mudaram de tamanho:
`glass_partition` (2x1) e `glass_partition_v` (1x2, pontas do corredor), `toilet_stall` (1x1) e `pingpong_table` (2x1,
Bubble Ping-pong). ### Itens de parede do Habbo

`habbo-wall-map.ts` diz que item do Habbo faz o papel de cada item de parede e onde fica o conteúdo vivo (`rects`, em
px nativos a partir do canto da arte desinclinada). O arquivo do Habbo vem em perspectiva: `unshearWall` devolve a vista
de frente (a base sobe 1 px a cada 2 colunas) e o jogo inclina de novo, como faz com qualquer item de parede. O sprite
sai com `scale` 0,5 e quem lê sprites de parede (`wallItemOrigin`, `bakeItem`, `overlayFor`, `prepOverlay`,
`signRect`, `paintingRect`, `windowGlass`) multiplica por ele. O relógio cobre o mostrador antes dos ponteiros (o
mobi já traz ponteiros pintados). A TV tem duas variantes (`room`, a pequena; `wide`, a tela grande do lounge).
O elevador é a cabine `exe_elevator`: `Sprite.floorMounted` marca o item de parede que é um mobi de chão encostado
nela, com os estados do jogo (0 a 4) mapeados nos do mobi. Para medir um item novo: `wall2.mts`-style (desinclinar,
ampliar com régua de 8 px) e anotar o retângulo.

### Resolução da arte (RASTER)

O mundo continua em 16 px por tile; o que mudou foi quantas amostras cada pixel de mundo tem no desenho. `RASTER`
(`art/api.ts`, 2 por padrão, `?raster=1` volta ao antigo) vale para:

- **Camada estática** (`world/render/compose.ts`): paredes, móveis e props são pintados em `res` x `res` amostras por
  pixel de mundo, com o dono de cada amostra e os recortes de oclusão na mesma grade. Os mobis do Habbo (64 px) entram 1:1,
  sem reduzir antes da câmera. Se a camada passar de 16 milhões de pixels (limite de canvas do iPhone), `layerResolution`
  baixa a resolução só dela.
- **Arte própria** (`art/iso/kit.ts`): `Iso` rasteriza com `res` amostras; as arestas 2:1 e o contorno ficam de 1 pixel
  da grade fina. `px`/`line`/`blob` e os padrões (tijolo, madeira) continuam do tamanho de um pixel de mundo, para a
  forma não mudar. O sprite sai com `scale` (px de mundo por pixel da arte); quem lê sprites de móvel ou parede precisa
  usá-lo (`Piece.scale`, `wallSlices` com `grain`, `bakeItem`). Retângulos de tela (`rects`) saem em px da arte.
- **Pisos e chão externo** (`projectFloor`): projetados na mesma resolução.
- **Itens de parede animados** (`prepOverlay`): o canvas do item é pintado com `RASTER` amostras (texto e ponteiros
  ficam nítidos) e só então inclinado na parede.
- **Zoom**: `Camera.levels()` só pousa onde cada amostra cobre pixels inteiros do dispositivo (zoom x dpr múltiplo de
  `RASTER`); abaixo disso a camada é reduzida suavizada (`blit`).
- **Custo medido** (escritório real, 5 salas, dpr 1): camada 1742x833 → 3484x1666 amostras; pintura dos pedaços ~134 →
  ~215 ms; memória do navegador ~177 → ~314 MB; 60 quadros por segundo nos dois. `habblaud:layer` em
  `performance.getEntriesByName` mostra tamanho e tempo.
- **Ficaram em 1x** (desenhados como entidades ou por outro caminho): carros, personagens (já 64x110 nativos), telas dos
  monitores e arte de fora do prédio (árvores, grama).

Para reverter só a arte própria: `setIsoResolution(1)` em `art/index.ts`; só a camada: `?raster=1`.

### Sprites prontos antes de aparecer

Gerar um sprite de personagem leva ~1,7 ms no navegador. O que fazia quadros lentos de 6 a 37 ms era ler o canvas
novo de volta para achar o retângulo visível (`getImageData` obriga a CPU a esperar a placa de vídeo). Agora a arte
mede esse retângulo no próprio buffer (`Sprite.opaque`), e o renderizador não lê mais pixels do canvas de ninguém
durante o uso.

`SpriteWarmer` (`client/src/world/render/sprite-warm.ts`) gera nas folgas do quadro (`requestIdleCallback`,
fatias de até 4 ms; sem ele, um intervalo curto) os sprites de quem está no escritório:

- na abertura e quando alguém chega, muda de aparência ou de fantasia de época: a lista `BASE_COMBOS` (em pé e
  andando para todos primeiro, depois sentado, digitando, a mão levantada, a espera e a pipoca, as reações), nas 4
  direções e em todos os quadros. No celular (toque), só as 8 primeiras (`MOBILE_BASE`);
- antes de usar: as poses do passo atual e do próximo (o que a pessoa carrega ao andar, parar e conversar), as da
  roda de que ela participa (`GATHER_COMBOS`: videogame, pedra-papel-tesoura, espelho...) e as outras direções e
  quadros de uma pose nova;
- o que ainda não estiver pronto quando for preciso continua sendo gerado na hora (nada some);
- quem sai: 20 s depois, os sprites dele são esquecidos (`isoCharacterForget`), se ninguém presente tem a mesma
  aparência.

A camada estática também não lê mais pixels da placa de vídeo: os sprites de móveis e paredes guardam o buffer da arte
junto do canvas (`spritePixels`), e a cópia da parede com os quadros pintados é um canvas em memória
(`willReadFrequently`). A primeira montagem caiu de 255 para 69 ms; a de uma sala nova, de ~40 para ~18 ms.

Medido contra o `reiscorp/local` no modo demonstração, 3 rodadas de cada, com festa em todas as salas, pipoca para
metade e todas as rodas ao mesmo tempo (25 s na sala e 25 s no prédio, à noite):

| | antes | depois |
| --- | --- | --- |
| quadros acima de 16 ms na sala | 15, 14, 23 | 5, 2, 5 |
| quadros acima de 16 ms no prédio | 17, 20, 29 | 2, 1, 1 |
| pior quadro na sala (ms) | 43, 89, 104 | 50, 27, 190 |
| pior quadro no prédio (ms) | 33, 51, 83 | 41, 29, 18 |
| mediana (ms), sala / prédio | 2,2–3,3 / 2,7–4,5 | 2,0–2,4 / 3,1–3,8 |
| abertura (20 s): acima de 16 ms | 13, 17, 12 | 4, 7, 7 |

Nenhum personagem passou de 2 ms num quadro depois disso. Os quadros lentos que sobram vêm da sala nova que aparece
(remontar a camada e gerar os móveis dela, 13 a 45 ms juntos; o de 190 ms foi um caso desses junto com a troca de
câmera) e do primeiro quadro do app (~0,6 s antes, ~0,8 s no `reiscorp/local`).

## Onde ajustar

- Câmera: zoom do foco na sala e no agente (`focusRoom` e `focusAgent` em `client/src/world/index.ts`), limites
  (`updateBounds`), enquadramento da visão geral (`overviewFrame` em `camera.ts`).
- Alturas: `WALL_H`, `LOW_WALL_H` e `WALL_T` em `client/src/world/iso.ts`; `DOOR_H` em `art/iso/walls.ts`;
  `wallLift` em `iso-area.ts`; `DESK_Z` e `SEAT_Z` em `art/iso/office.ts`.
- Ícones sobre a cabeça, anéis, teias: `drawCharacter`, `drawRing`, `drawCobwebs` em `renderer.ts`.

## Luz da noite

O mapa de luz continua sendo feito no plano de mundo (`paintMap`). `drawAmbientIso` projeta esse mapa no plano
isométrico quando ele muda. Depois pinta cada parede do fundo com a faixa do mapa logo à frente dela, para a parede de
uma sala acesa não pegar a escuridão de fora, que fica atrás dela na tela. A cada quadro, um recorte do tamanho da vista é
multiplicado sobre a cena. Os brilhos (monitores, luminárias, faróis) ainda são desenhados no plano do chão.

## Desempenho

- Estático em cache: chão externo, pisos, camada de paredes/móveis (com o dono de cada pixel), props da frente e
  mapa de luz projetado.
- Telas dos monitores (~7 vezes por segundo) e itens de parede animados ficam em canvas próprios. Abaixo de zoom 1,2,
  o ritmo cai para um terço.
- Cenário na frente das entidades pelo mapa de donos, com grade espacial e recortes em cache (ver "Camadas e
  profundidade", onde estão os números medidos).
- Sprites de personagem gerados nas folgas, antes de aparecer, e nenhuma leitura de pixels da placa de vídeo durante o
  uso (ver "Sprites prontos antes de aparecer").

## Testes

`npx vitest run client/src/world/iso.test.ts client/src/world/render client/src/art/iso client/src/art/avatar client/src/ui`
(projeção, ordem, camada com dono por pixel, kit, todos os móveis em todas as variantes, costas, assentos, paredes,
elevador, carros, personagens), além de `npm run typecheck` e
`npm run build`. A conferência visual é no servidor de desenvolvimento com `?mock=1`. Para rodar sem mexer no
escritório do Docker, use outra porta: `VITE_PORT=5788 npx vite --config vite.config.ts`. Para ver os dados reais em
outra porta e numa pasta de dados à parte, sem World, mensagens e linha do tempo:
`HABBLAUD_PORT=4790 HABBLAUD_DATA_DIR=<pasta> HABBLAUD_WORLD=0 HABBLAUD_MENSAGENS=0 HABBLAUD_TIMELINE=0 npx tsx server/index.ts --dev`.
A depuração no console: `habblaud.world.debug.lookAtRoom(nome, zoom)`, `.setHour(21.5)`,
`.roomEffect(nome, 'party' | 'alarm')`.

## Como reverter

A visão entrou em `reiscorp/local` num único merge `--no-ff` da branch `feature/visao-isometrica`. Para voltar à
vista de cima:

```sh
# o hash do merge também está na memória da Bianca e na apresentação 2026-11-26-0120-visao-hotel da TV
git revert -m 1 $(git log reiscorp/local --merges --format=%h -n 1 --grep="feature/visao-isometrica")
npm run typecheck && npm run build
npm run docker:up                 # só com o ok do Reis
```

As correções de camadas, assentos, costas e cabines vieram num segundo merge `--no-ff`, da branch
`fix/visao-isometrica-camadas`. Para desfazer só elas (antes de desfazer a visão inteira, se for o caso):

```sh
git revert -m 1 $(git log reiscorp/local --merges --format=%h -n 1 --grep="fix/visao-isometrica-camadas")
```

A pré-geração dos sprites de personagem veio num terceiro merge, da branch `fix/sprites-na-abertura`:

```sh
git revert -m 1 $(git log reiscorp/local --merges --format=%h -n 1 --grep="fix/sprites-na-abertura")
```

Os personagens novos e o editor de visual vieram no merge da branch `feature/visual-habbo`:

```sh
git revert -m 1 $(git log reiscorp/local --merges --format=%h -n 1 --grep="feature/visual-habbo")
```

**Antes de reverter, copie o `names.json` da pasta de dados** (`~/.habblaud/names.json`, ou o do volume do Docker).
A versão antiga não conhece as peças novas: o personagem salvo para um projeto que use alguma delas é descartado
inteiro (nome e peças, voltando ao sorteio), e o arquivo é regravado sem ele.

## Limitações conhecidas

- Paredes do fundo são opacas: quem anda junto à parede norte das salas do lado sul do corredor fica parcialmente
  atrás dela.
- Os brilhos da noite (monitores, luminárias) ainda são desenhados chapados no chão.
- Uma sala nova ainda custa um quadro lento (remontar a camada e gerar os móveis dela, 13 a 45 ms).
- A ordem pelas caixas é aproximada para quem está colado numa parede ou no batente de uma porta (dentro da espessura
  dela): o desempate é a profundidade do centro.
- Boneco novo: o corpo "cintura marcada" é sutil; punhos, laço, brinco e os gestos do pedra-papel-tesoura são de
  poucos pixels; o cachecol visto de cima parece uma faixa.
- O editor não foi testado com leitor de tela.
- A pintura gerada por IA sem moldura pronta cai no quadro procedural.
- As setas do teclado na Visita andam nos eixos do mundo (para cima = norte, que na tela é para cima à direita).
