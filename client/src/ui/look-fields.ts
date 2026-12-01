// Editor de visual do personagem (gaveta do agente): prévia grande que gira pelas 8 direções, escolha de gênero e uma
// aba por categoria do Habbo, com a miniatura oficial de cada peça e as cores em bolinhas; a figura é montada a cada
// escolha (regras em habbo-model.ts). Colar uma figura pronta é um extra. Mesma forma pública do AppearanceFields
// (preview, groups, value, set, onChange); quem usa guarda o nome, salva e decide o que mandar.
import { SCREEN_DIRS, type ScreenDir } from '../art/avatar/render';
import { avatarCanvas2, poseFrameCount, poseFrameDuration, AVATAR_H, AVATAR_W } from '../art';
import { habboSprite, habboThumb, toCanvas } from '../art/avatar/habbo';
import { lookFromAppearance } from '../art/avatar/from-appearance';
import { parseFigure, type LookParts } from '../../../shared/appearance';
import type { Appearance } from '../art/api';
import { tr } from '../../../shared/i18n';
import { h, prefersReducedMotion, setHidden, setText } from './dom';
import {
  HABBO_TABS,
  HEAD_TYPES,
  defaultFigure,
  findSet,
  genderOf,
  isRequired,
  paletteOf,
  parseParts,
  randomFigure,
  setsFor,
  thumbFigure,
  withColor,
  withGender,
  withPiece,
  type HabboCatalog,
  type HabboGender,
  type HabboPiece,
} from './habbo-model';

/** Pixels de tela por pixel do personagem na prévia grande. */
const PREVIEW_SCALE = 3;
/** A prévia mostra da linha 2 em diante da folha (o resto é espaço vazio acima do chapéu mais alto). */
const PREVIEW_TOP = 2;
/** A cada quantos ms o giro automático avança uma direção, e quanto tempo sem mexer antes de recomeçar. */
const SPIN_MS = 2600;
const REPAINT_MS = 500;
const IDLE_MS = 5000;
const GENDERS: readonly HabboGender[] = ['M', 'F'];

/** Recorte da miniatura no quadro montado (64 x 110): a largura e o topo de cada categoria. */
const THUMB_LEFT = 8;
const THUMB_WIDTH = 48;
const THUMB_HEIGHT = 56;
const THUMB_TOP: Record<string, number> = { head: 20, ch: 52, cc: 52, ca: 52, cp: 52, wa: 58, lg: 54, sh: 54 };
/** Parte do quadro do Habbo que a prévia mostra, em dobro (a área vazia acima da cabeça fica de fora). */
const PREVIEW_CROP = { x: 2, y: 16, w: 60, h: 93 };

/** O catálogo só é baixado quando alguém abre o editor. */
let catalogLoad: Promise<HabboCatalog> | null = null;
function loadCatalog(): Promise<HabboCatalog> {
  if (!catalogLoad) {
    catalogLoad = import('../art/avatar/habbo-figuredata.json').then((m) => m.default as HabboCatalog);
    catalogLoad.catch(() => (catalogLoad = null));
  }
  return catalogLoad;
}

let uid = 0;

export class LookFields {
  /** Prévia: personagem girando (canvas), botões de girar e "Aleatório". */
  readonly preview: HTMLElement;
  /** Gênero, abas, cores e peças da aba escolhida. */
  readonly groups: HTMLElement;
  private draft: Appearance | null = null;
  private catalog: HabboCatalog | null = null;
  private gender: HabboGender = 'M';
  private tab = 0;
  private view = 0;
  private frame = 0;
  private lastTouch = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private lastSpin = 0;
  private repaint: ReturnType<typeof setTimeout> | null = null;
  /** Do que depende a grade em tela: só é refeita quando isto muda (a rolagem fica onde estava). */
  private gridKey = '';
  /** Botões da grade em tela, cada um com a peça que veste (null = nenhuma). */
  private pieces: { id: number | null; button: HTMLButtonElement }[] = [];
  private tabButtons: HTMLButtonElement[] = [];
  /** Miniaturas que ainda não foram montadas, por caixa na grade. */
  private readonly thumbs = new Map<HTMLElement, () => void>();
  private observer: IntersectionObserver | null = null;
  /** A prévia em tela é do Habbo (fica nela enquanto a figura nova carrega). */
  private habboShown = false;
  private readonly canvas: HTMLCanvasElement;
  private readonly genders: HTMLButtonElement[];
  private readonly tabs: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly colors: HTMLElement;
  private readonly grid: HTMLElement;
  private readonly status: HTMLElement;
  private readonly figureInput: HTMLInputElement;
  private readonly figureError: HTMLElement;
  private readonly figureRemove: HTMLButtonElement;
  private readonly id = ++uid;

  constructor(private readonly onChange: (a: Appearance) => void = () => {}) {
    this.canvas = h('canvas', { class: 'ui-look__canvas', role: 'img', attrs: { 'aria-label': tr('Prévia do personagem') } });
    const spin = (step: number) => () => {
      this.turn(step);
    };
    const rotL = h('button', { class: 'ui-icon-btn ui-look__turn', type: 'button', text: '⟲', title: tr('Girar para a esquerda'), attrs: { 'aria-label': tr('Girar para a esquerda') }, on: { click: spin(-1) } });
    const rotR = h('button', { class: 'ui-icon-btn ui-look__turn', type: 'button', text: '⟳', title: tr('Girar para a direita'), attrs: { 'aria-label': tr('Girar para a direita') }, on: { click: spin(1) } });
    const random = h('button', { class: 'ui-btn ui-btn--sm ui-look__random', type: 'button', text: tr('Aleatório'), title: tr('Sortear todas as peças e cores'), on: { click: () => this.randomize() } });
    this.preview = h('div', { class: 'ui-look__stage' }, h('div', { class: 'ui-look__turner' }, rotL, this.canvas, rotR), random);
    this.genders = GENDERS.map((g) =>
      h('button', {
        class: 'ui-char__chip',
        type: 'button',
        role: 'radio',
        text: g === 'M' ? tr('Masculino') : tr('Feminino'),
        on: { click: () => this.pickGender(g) },
      }),
    );
    this.tabs = h('div', { class: 'ui-look__tabs', role: 'tablist', attrs: { 'aria-label': tr('Peças do personagem') } });
    this.status = h('p', { class: 'ui-muted ui-small', hidden: true });
    this.colors = h('div', { class: 'ui-look__row' });
    this.grid = h('div', { class: 'ui-look__grid ui-look__grid--habbo', role: 'group' });
    this.grid.addEventListener('keydown', (ev) => this.onGridKey(ev));
    this.panel = h('div', { class: 'ui-look__panel', role: 'tabpanel' }, this.status, this.colors, this.grid);
    this.figureInput = h('input', {
      class: 'ui-look__figure-input',
      type: 'text',
      attrs: { placeholder: 'hd-180-1.hr-828-45.ch-3030-92', autocomplete: 'off', spellcheck: 'false', 'aria-label': tr('Look do Habbo') },
    });
    this.figureInput.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        this.applyFigure();
      }
    });
    const figureApply = h('button', { class: 'ui-btn ui-btn--sm', type: 'button', text: tr('Usar look do Habbo'), on: { click: () => this.applyFigure() } });
    this.figureRemove = h('button', { class: 'ui-link-btn', type: 'button', text: tr('Remover look do Habbo'), on: { click: () => this.removeFigure() } });
    this.figureError = h('p', { class: 'ui-char__error', role: 'alert', hidden: true });
    const paste = h(
      'details',
      { class: 'ui-look__habbo' },
      h('summary', { class: 'ui-look__row-label', text: tr('Colar um look do Habbo') }),
      h('div', { class: 'ui-look__figure' }, this.figureInput, figureApply),
      this.figureError,
    );
    this.groups = h(
      'div',
      { class: 'ui-char__groups ui-look' },
      h('div', { class: 'ui-char__opts', role: 'radiogroup', attrs: { 'aria-label': tr('Gênero') } }, ...this.genders),
      this.tabs,
      this.panel,
      paste,
      h('div', { class: 'ui-look__figure-actions' }, this.figureRemove),
    );
    this.tabs.addEventListener('keydown', (ev) => this.onTabKey(ev));
  }

  /** Aparência em edição (null antes do primeiro `set`). */
  get value(): Appearance | null {
    return this.draft;
  }

  /** Troca a aparência inteira (começo da edição, "Sortear") e redesenha. */
  set(a: Appearance): void {
    this.draft = a;
    this.gender = a.look === 'f' ? 'F' : 'M';
    this.gridKey = '';
    this.habboShown = false;
    this.figureInput.value = a.pieces?.figure ?? '';
    this.showFigureError(null);
    this.syncGender();
    this.paint();
    this.startSpin();
    void loadCatalog().then(
      (catalog) => {
        this.catalog = catalog;
        if (!this.canvas.isConnected) return;
        this.syncGender();
        this.paint();
      },
      () => {
        setText(this.status, tr('Não deu para carregar as peças do Habbo. Feche o editor e abra de novo.'));
        setHidden(this.status, false);
      },
    );
  }

  // ------------------------------------------------------------------ escolhas

  private get figure(): string {
    return this.draft?.pieces?.figure ?? '';
  }

  /** O gênero que a figura já tem manda sobre o do personagem. */
  private syncGender(): void {
    if (this.catalog && this.figure) this.gender = genderOf(this.catalog, this.figure, this.gender);
  }

  private pickGender(gender: HabboGender): void {
    if (gender === this.gender) return;
    this.gender = gender;
    if (this.catalog && this.figure) this.setFigure(withGender(this.catalog, this.figure, gender));
    else this.paint();
  }

  /** Veste a peça (null = tirar a categoria); quem ainda não tinha figura começa do padrão do gênero. */
  private pickPiece(type: string, id: number | null): void {
    if (!this.catalog) return;
    const from = this.figure || defaultFigure(this.gender);
    this.setFigure(withPiece(this.catalog, from, type, id, this.gender));
    this.pieces.find((p) => p.id === id)?.button.focus({ preventScroll: true });
  }

  private pickColor(type: string, index: number, color: number): void {
    if (!this.figure) return;
    this.setFigure(withColor(this.figure, type, index, color));
    this.colors.querySelector<HTMLElement>(`[data-color="${index}"] [aria-checked="true"]`)?.focus({ preventScroll: true });
  }

  private randomize(): void {
    if (this.catalog) this.setFigure(randomFigure(this.catalog, this.gender));
  }

  /** "Usar look do Habbo": valida o que foi colado e troca a figura do rascunho. */
  private applyFigure(): void {
    const raw = this.figureInput.value.trim();
    if (!raw) {
      this.removeFigure();
      return;
    }
    const figure = parseFigure(raw);
    if (!figure) {
      this.showFigureError(tr('Look do Habbo inválido. Use o formato hd-180-1.hr-828-45.ch-665-92.'));
      return;
    }
    this.showFigureError(null);
    this.figureInput.value = figure;
    if (this.catalog) this.gender = genderOf(this.catalog, figure, this.gender);
    this.setFigure(figure);
  }

  private removeFigure(): void {
    this.showFigureError(null);
    this.figureInput.value = '';
    this.setFigure(null);
  }

  private setFigure(figure: string | null): void {
    if (!this.draft) return;
    const pieces: LookParts = { ...(this.draft.pieces ?? {}) };
    if (figure) pieces.figure = figure;
    else delete pieces.figure;
    this.draft = { ...this.draft, pieces: Object.keys(pieces).length ? pieces : undefined };
    this.touch();
    this.paint();
    this.onChange(this.draft);
  }

  private showFigureError(message: string | null): void {
    setText(this.figureError, message ?? '');
    setHidden(this.figureError, !message);
  }

  private turn(step: number): void {
    this.touch();
    this.view = (this.view + step + SCREEN_DIRS.length) % SCREEN_DIRS.length;
    this.drawPreview();
  }

  private touch(): void {
    this.lastTouch = Date.now();
    this.startSpin();
  }

  // ------------------------------------------------------------------ desenho

  /** Redesenha prévia, gênero, abas, cores e peças. */
  paint(): void {
    if (!this.draft) return;
    if (document.activeElement !== this.figureInput) this.figureInput.value = this.figure;
    setHidden(this.figureRemove, !this.figure);
    this.genders.forEach((b, i) => b.setAttribute('aria-checked', String(GENDERS[i] === this.gender)));
    this.drawPreview();
    this.paintTabs();
    this.paintPanel();
  }

  private paintTabs(): void {
    if (!this.tabButtons.length) {
      this.tabButtons = HABBO_TABS.map((t, i) =>
        h('button', {
          class: 'ui-look__tab',
          type: 'button',
          role: 'tab',
          text: t.label,
          attrs: { id: this.tabId(i), 'aria-controls': this.panelId },
          on: { click: () => this.selectTab(i, false) },
        }),
      );
      this.tabs.replaceChildren(...this.tabButtons);
    }
    this.tabButtons.forEach((el, i) => {
      el.tabIndex = i === this.tab ? 0 : -1;
      el.setAttribute('aria-selected', String(i === this.tab));
    });
  }

  private get panelId(): string {
    return `ui-look-panel-${this.id}`;
  }

  private tabId(i: number): string {
    return `ui-look-tab-${this.id}-${i}`;
  }

  private selectTab(i: number, focus: boolean): void {
    this.tab = i;
    this.touch();
    this.paintTabs();
    if (focus) this.tabButtons[i]?.focus();
    this.paintPanel();
  }

  /** Setas e Home/End trocam de aba (padrão de tablist, com a aba escolhida ao receber o foco). */
  private onTabKey(ev: KeyboardEvent): void {
    const n = HABBO_TABS.length;
    const step = ev.key === 'ArrowRight' || ev.key === 'ArrowDown' ? 1 : ev.key === 'ArrowLeft' || ev.key === 'ArrowUp' ? -1 : 0;
    if (step) this.selectTab((this.tab + step + n) % n, true);
    else if (ev.key === 'Home') this.selectTab(0, true);
    else if (ev.key === 'End') this.selectTab(n - 1, true);
    else return;
    ev.preventDefault();
  }

  private paintPanel(): void {
    const { type, label } = HABBO_TABS[this.tab];
    this.panel.setAttribute('id', this.panelId);
    this.panel.setAttribute('aria-labelledby', this.tabId(this.tab));
    const catalog = this.catalog;
    if (!catalog) {
      setText(this.status, tr('Carregando as peças do Habbo...'));
      setHidden(this.status, false);
      return;
    }
    setText(this.status, tr('Escolha uma peça para usar o visual do Habbo.'));
    setHidden(this.status, !!this.figure);
    const piece = parseParts(this.figure).get(type);
    this.paintColors(catalog, type, label, piece);
    this.paintGrid(catalog, type, label, piece?.id ?? null);
  }

  /** Uma linha de cores para cada cor que a peça vestida aceita. */
  private paintColors(catalog: HabboCatalog, type: string, label: string, piece: HabboPiece | undefined): void {
    const count = piece ? (findSet(catalog, type, piece.id)?.colors ?? 0) : 0;
    const palette = paletteOf(catalog, type);
    this.colors.replaceChildren(
      ...Array.from({ length: count }, (_, index) => {
        const current = piece!.colors[index];
        const name = count > 1 ? tr('Cor {0}', [index + 1]) : tr('Cor');
        const buttons = palette.map((c) =>
          h('button', {
            class: 'ui-char__swatch ui-look__swatch',
            type: 'button',
            role: 'radio',
            tabIndex: c.id === current ? 0 : -1,
            style: `--swatch: ${c.hex}`,
            title: c.club ? `${c.hex} (HC)` : c.hex,
            attrs: { 'aria-checked': String(c.id === current), 'aria-label': `${label} ${name} ${c.hex}` },
            on: { click: () => this.pickColor(type, index, c.id) },
          }),
        );
        if (buttons.length && !buttons.some((b) => b.tabIndex === 0)) buttons[0].tabIndex = 0;
        const list = h('div', { class: 'ui-look__colors ui-look__colors--habbo', role: 'radiogroup', attrs: { 'aria-label': `${label}: ${name}`, 'data-color': String(index) } }, ...buttons);
        list.addEventListener('keydown', (ev) => this.onRadioKey(ev, buttons));
        return h('div', { class: 'ui-look__row' }, h('span', { class: 'ui-look__row-label', text: name }), list);
      }),
    );
  }

  private paintGrid(catalog: HabboCatalog, type: string, label: string, current: number | null): void {
    const parts = parseParts(this.figure || defaultFigure(this.gender));
    const skin = parts.get('hd');
    const key = [type, this.gender, skin?.colors.join('-'), type === 'hd' ? '' : skin?.id, parts.get(type)?.colors.join('-')].join('|');
    if (key !== this.gridKey) {
      this.gridKey = key;
      this.grid.setAttribute('aria-label', label);
      this.thumbs.clear();
      this.pieces = setsFor(catalog, type, this.gender).map((set) => ({
        id: set.id,
        button: this.pieceButton(type, label, set.id, set.club, thumbFigure(catalog, this.figure, type, set, this.gender)),
      }));
      if (!isRequired(catalog, type, this.gender)) {
        const none = h(
          'button',
          { class: 'ui-look__opt ui-look__piece', type: 'button', on: { click: () => this.pickPiece(type, null) } },
          h('span', { class: 'ui-look__opt-name', text: tr('Nenhum') }),
        );
        this.pieces.unshift({ id: null, button: none });
      }
      this.grid.replaceChildren(...this.pieces.map((p) => p.button));
      this.watchThumbs();
      this.grid.scrollTop = 0;
    }
    for (const p of this.pieces) p.button.setAttribute('aria-pressed', String(!!this.figure && p.id === current));
  }

  private pieceButton(type: string, label: string, id: number, club: boolean, figure: string): HTMLButtonElement {
    const headOnly = HEAD_TYPES.has(type);
    const name = `${label} ${id}${club ? ' (HC)' : ''}`;
    const canvas = h('canvas', { class: 'ui-look__piece-img', attrs: { 'aria-hidden': 'true' } });
    canvas.width = THUMB_WIDTH;
    canvas.height = THUMB_HEIGHT;
    const thumb = h('span', { class: 'ui-look__piece-crop' }, canvas);
    this.thumbs.set(thumb, () => this.drawThumb(thumb, canvas, figure, headOnly, THUMB_TOP[type] ?? THUMB_TOP.head, id));
    return h(
      'button',
      { class: 'ui-look__opt ui-look__piece', type: 'button', title: name, attrs: { 'aria-label': name }, on: { click: () => this.pickPiece(type, id) } },
      thumb,
      club && h('span', { class: 'ui-look__hc', text: 'HC', attrs: { 'aria-hidden': 'true' } }),
    );
  }

  /** A peça montada sobre o personagem, recortada na altura dela; sem as peças baixadas, fica o número. */
  private drawThumb(box: HTMLElement, canvas: HTMLCanvasElement, figure: string, headOnly: boolean, top: number, id: number): void {
    habboThumb(figure, headOnly).then(
      (pixels) => canvas.getContext('2d')?.drawImage(toCanvas(pixels), THUMB_LEFT, top, THUMB_WIDTH, THUMB_HEIGHT, 0, 0, THUMB_WIDTH, THUMB_HEIGHT),
      () => box.replaceChildren(String(id)),
    );
  }

  /** Monta cada miniatura quando ela chega perto da área visível da grade (sem o observador, monta todas). */
  private watchThumbs(): void {
    this.observer?.disconnect();
    if (typeof IntersectionObserver !== 'function') {
      for (const draw of this.thumbs.values()) draw();
      this.thumbs.clear();
      return;
    }
    this.observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          this.observer?.unobserve(entry.target);
          this.thumbs.get(entry.target as HTMLElement)?.();
          this.thumbs.delete(entry.target as HTMLElement);
        }
      },
      { root: this.grid, rootMargin: '120px' },
    );
    for (const box of this.thumbs.keys()) this.observer.observe(box);
  }

  /** Setas mudam a cor dentro da linha (padrão de radiogroup). */
  private onRadioKey(ev: KeyboardEvent, buttons: HTMLButtonElement[]): void {
    const step = ev.key === 'ArrowRight' || ev.key === 'ArrowDown' ? 1 : ev.key === 'ArrowLeft' || ev.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    ev.preventDefault();
    const n = buttons.length;
    const from = Math.max(0, buttons.indexOf(document.activeElement as HTMLButtonElement));
    buttons[(from + step + n) % n].click();
  }

  /** Setas só movem o foco entre as peças da grade (escolher é Enter ou Espaço, como em qualquer botão). */
  private onGridKey(ev: KeyboardEvent): void {
    const step = ev.key === 'ArrowRight' || ev.key === 'ArrowDown' ? 1 : ev.key === 'ArrowLeft' || ev.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    const buttons = this.pieces.map((p) => p.button);
    const from = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (from < 0) return;
    ev.preventDefault();
    buttons[(from + step + buttons.length) % buttons.length].focus();
  }

  // ------------------------------------------------------------------ prévia animada

  private drawPreview(): void {
    const a = this.draft;
    if (!a) return;
    try {
      const c = this.canvas;
      const w = AVATAR_W * PREVIEW_SCALE;
      const hgt = (AVATAR_H - PREVIEW_TOP) * PREVIEW_SCALE;
      if (c.width !== w) c.width = w;
      if (c.height !== hgt) c.height = hgt;
      const g = c.getContext('2d');
      if (!g) return;
      const view: ScreenDir = SCREEN_DIRS[this.view];
      const pose = prefersReducedMotion() ? 'stand' : 'walk';
      const figure = a.pieces?.figure;
      if (figure) {
        const sprite = habboSprite(figure, view, { pose, frame: this.frame % poseFrameCount(pose), seated: false, held: 'none', look: lookFromAppearance(a) });
        if (sprite) {
          g.imageSmoothingEnabled = false;
          g.clearRect(0, 0, w, hgt);
          g.drawImage(sprite.canvas, PREVIEW_CROP.x, PREVIEW_CROP.y, PREVIEW_CROP.w, PREVIEW_CROP.h, 0, 0, w, hgt);
          this.habboShown = true;
          return;
        }
        this.repaintLater();
        if (this.habboShown) return;
      }
      this.habboShown = false;
      const sheet = avatarCanvas2(a, view, pose, this.frame % poseFrameCount(pose));
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, w, hgt);
      g.drawImage(sheet, 0, PREVIEW_TOP, AVATAR_W, AVATAR_H - PREVIEW_TOP, 0, 0, w, hgt);
    } catch (err) {
      // A arte ainda pode estar em construção: o editor continua utilizável sem a prévia.
      console.warn('[ui] falha ao desenhar a prévia do personagem', err);
    }
  }

  /** Sem a animação (movimento reduzido), redesenha quando a imagem do Habbo já deve ter chegado. */
  private repaintLater(): void {
    if (this.timer || this.repaint || !this.canvas.isConnected) return;
    this.repaint = setTimeout(() => {
      this.repaint = null;
      this.drawPreview();
    }, REPAINT_MS);
  }

  /** Anda no lugar e, sem ninguém mexer, gira devagar; para sozinho quando o editor some da tela. */
  private startSpin(): void {
    if (this.timer || !this.canvas.isConnected || typeof setInterval !== 'function' || prefersReducedMotion()) return;
    this.lastSpin = Date.now();
    this.timer = setInterval(() => {
      if (!this.canvas.isConnected || this.canvas.offsetParent === null) {
        this.stopSpin();
        return;
      }
      if (typeof document !== 'undefined' && document.hidden) return;
      this.frame++;
      const now = Date.now();
      if (now - this.lastTouch > IDLE_MS && now - this.lastSpin >= SPIN_MS) {
        this.lastSpin = now;
        this.view = (this.view + 1) % SCREEN_DIRS.length;
      }
      this.drawPreview();
    }, poseFrameDuration('walk'));
  }

  private stopSpin(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
