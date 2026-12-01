// Editor do personagem na gaveta do agente: nome e as peças (corpo, cabelo, chapéu, roupa...) com prévia que
// gira e "Aleatório" (look-fields.ts; o personagem do Habblaud World usa o appearance-fields.ts, só com as 13 peças de
// sempre). "Salvar" grava o personagem do projeto (a sala) no servidor; as regras puras (quando aparece, rótulos, o que
// vai em `parts`) estão em character-model.ts e look-model.ts.
import { NAME_MAX } from '../../../shared/appearance';
import type { AgentInfo } from '../../../shared/types';
import { appearanceFromSeed } from '../art';
import type { Appearance } from '../art/api';
import { canEditCharacter } from './character-model';
import type { UiContext } from './context';
import { h, iconButton, setAttr, setHidden, setText } from './dom';
import { ICONS } from './icons';
import { LookFields } from './look-fields';
import { editedParts } from './look-model';
import { access } from '../net/access';
import { tr } from '../../../shared/i18n';

/** Largura de celular: o editor sai do painel e vira uma tela própria. */
export const PHONE_EDITOR_QUERY = '(max-width: 600px)';

export class CharacterEditor {
  /** Lápis "Editar personagem", ao lado do nome no topo da gaveta. */
  readonly button: HTMLButtonElement;
  /** Botão grande "Editar visual", que o CSS só mostra no celular. */
  readonly openButton: HTMLButtonElement;
  /** Painel do editor (escondido enquanto não está editando). */
  readonly el: HTMLElement;
  private readonly top: HTMLElement;
  private readonly back: HTMLButtonElement;
  /** Onde o painel estava antes de virar tela própria. */
  private home: { parent: Node; next: Node | null } | null = null;
  private agentId = '';
  private editId = 0;
  private editing = false;
  private busy = false;
  private confirmingReset = false;
  private seed = 0;
  private look: 'f' | 'm' = 'f';
  /** Aparência sorteada pela seed (sem peças): o que não mudar não vai em `parts`. */
  private base: Appearance | null = null;
  private readonly fields = new LookFields();
  private readonly nameInput: HTMLInputElement;
  private readonly error: HTMLElement;
  private readonly saveBtn: HTMLButtonElement;
  private readonly resetBtn: HTMLButtonElement;

  constructor(private ctx: UiContext) {
    this.button = iconButton(ICONS.pencil, tr('Editar personagem'), () => (this.editing ? this.cancel() : this.start()), 'ui-icon-btn--sm ui-char-edit');
    setAttr(this.button, 'aria-expanded', 'false');
    this.button.hidden = true;
    this.openButton = h('button', { class: 'ui-btn ui-btn--primary ui-char-open', type: 'button', text: tr('Editar visual'), hidden: true, on: { click: () => this.start() } });
    this.back = h('button', { class: 'ui-btn ui-char__back', type: 'button', text: `‹ ${tr('Voltar')}`, on: { click: () => this.cancel() } });

    this.nameInput = h('input', { class: 'ui-char__name', type: 'text', attrs: { maxlength: NAME_MAX, autocomplete: 'off', spellcheck: 'false' } });
    this.error = h('p', { class: 'ui-char__error', role: 'alert', hidden: true });
    this.saveBtn = h('button', { class: 'ui-btn ui-btn--primary', type: 'button', text: tr('Salvar'), on: { click: () => void this.save() } });
    const cancel = h('button', { class: 'ui-btn', type: 'button', text: tr('Cancelar'), on: { click: () => this.cancel() } });
    this.resetBtn = h('button', { class: 'ui-link-btn ui-char__reset', type: 'button', text: tr('Voltar ao sorteio'), on: { click: () => void this.reset() } });
    this.top = h(
      'div',
      { class: 'ui-char__top' },
      this.fields.preview,
      h('label', { class: 'ui-char__label' }, h('span', { text: tr('Nome') }), this.nameInput),
    );
    this.el = h(
      'section',
      { class: 'ui-char ui-char--look', hidden: true, attrs: { 'aria-label': tr('Editar personagem') }, on: { keydown: (ev) => this.onKey(ev) } },
      h('header', { class: 'ui-char__header' }, this.back, h('h2', { text: tr('Editar visual') })),
      h(
        'div',
        { class: 'ui-char__body' },
        this.top,
        h('p', { class: 'ui-muted ui-small', text: tr('Vale para o projeto: a próxima sessão nesta sala chega com este personagem.') }),
        this.fields.groups,
        this.error,
      ),
      h('div', { class: 'ui-char__actions' }, this.saveBtn, cancel, this.resetBtn),
    );
  }

  /**
   * No celular o painel vai para a raiz da interface e ocupa a tela inteira (dentro do painel do agente, que desliza,
   * nada consegue ficar fixo na tela). A prévia sobe para fora do que rola, para ficar sempre à vista.
   */
  private enterScreen(): boolean {
    if (typeof matchMedia !== 'function' || !matchMedia(PHONE_EDITOR_QUERY).matches) return false;
    const root = typeof document.getElementById === 'function' ? document.getElementById('ui') : null;
    const parent = this.el.parentNode;
    if (!root || !parent) return false;
    this.home = { parent, next: this.el.nextSibling };
    root.append(this.el);
    this.el.insertBefore(this.fields.preview, this.el.children[1] ?? null);
    this.el.classList.add('ui-char--screen');
    setAttr(this.el, 'role', 'dialog');
    setAttr(this.el, 'aria-modal', 'true');
    return true;
  }

  private leaveScreen(): void {
    if (!this.home) return;
    this.el.classList.remove('ui-char--screen');
    this.el.removeAttribute('role');
    this.el.removeAttribute('aria-modal');
    this.top.insertBefore(this.fields.preview, this.top.firstChild);
    this.home.parent.insertBefore(this.el, this.home.next);
    this.home = null;
  }

  /** O botão que abriu o editor e está à vista (o lápis some no celular). */
  private get opener(): HTMLButtonElement {
    return this.button.offsetParent === null && this.openButton?.offsetParent ? this.openButton : this.button;
  }

  /** Outro agente na gaveta: descarta a edição em andamento. */
  open(id: string): void {
    if (id !== this.agentId) this.close();
    this.agentId = id;
  }

  /** A cada render da gaveta: o lápis só aparece quando dá para editar; o editor fecha se o agente saiu. */
  render(a: AgentInfo, live: boolean): void {
    const store = this.ctx.store;
    const allowed = canEditCharacter(a, {
      live,
      terminal: !!store.snapshot?.meta.terminal,
      local: access().local,
      character: access().character,
      replaying: store.replaying,
      mock: store.mock,
    });
    setHidden(this.button, !allowed);
    setHidden(this.openButton, !allowed);
    if (this.editing && !allowed) {
      this.close();
      if (!live || a.status === 'offline') this.ctx.announce(tr('O agente saiu do escritório.'));
    }
    if (this.editing && !this.confirmingReset) setHidden(this.resetBtn, !a.custom);
  }

  private start(): void {
    const a = this.ctx.agent(this.agentId);
    if (!a) return;
    this.editId++;
    this.seed = a.seed;
    this.look = a.look;
    this.base = appearanceFromSeed(a.seed, { look: a.look });
    this.nameInput.value = a.name;
    this.confirmingReset = false;
    setText(this.resetBtn, tr('Voltar ao sorteio'));
    setHidden(this.resetBtn, !a.custom);
    this.showError(null);
    this.editing = true;
    setHidden(this.el, false);
    setAttr(this.button, 'aria-expanded', 'true');
    const screen = this.enterScreen();
    this.fields.set(appearanceFromSeed(a.seed, { look: a.look, parts: a.parts }));
    // no celular, focar o nome abriria o teclado por cima da tela
    if (screen) this.back.focus();
    else {
      this.nameInput.focus();
      this.nameInput.select();
    }
  }

  /** Fecha o editor e descarta o rascunho (também quando a gaveta fecha ou sai do agente). */
  close(): void {
    if (!this.editing) return;
    this.editing = false;
    this.busy = false;
    this.saveBtn.disabled = false;
    setHidden(this.el, true);
    setAttr(this.button, 'aria-expanded', 'false');
    this.leaveScreen();
  }

  private cancel(): void {
    this.close();
    this.opener.focus();
  }

  private async save(): Promise<void> {
    const draft = this.fields.value;
    if (this.busy || !this.base || !draft) return;
    const name = this.nameInput.value.trim();
    if (!name) return this.showError(tr('Dê um nome ao personagem.'));
    const id = this.agentId;
    const editId = this.editId;
    this.busy = true;
    this.saveBtn.disabled = true;
    const err = await this.ctx.store.saveCharacter(id, { name, seed: this.seed, parts: editedParts(this.base, draft) });
    if (!this.editing || this.agentId !== id || this.editId !== editId) return;
    this.busy = false;
    this.saveBtn.disabled = false;
    if (err) return this.showError(err);
    this.close();
    this.opener.focus();
    this.ctx.announce(tr('Personagem salvo: {0}.', [name]));
  }

  private async reset(): Promise<void> {
    if (this.busy) return;
    if (!this.confirmingReset) {
      this.confirmingReset = true;
      setText(this.resetBtn, tr('Confirmar: voltar ao sorteio'));
      return;
    }
    const id = this.agentId;
    const editId = this.editId;
    this.busy = true;
    const err = await this.ctx.store.resetCharacter(id);
    if (!this.editing || this.agentId !== id || this.editId !== editId) return;
    this.busy = false;
    if (err) return this.showError(err);
    this.close();
    this.opener.focus();
    this.ctx.announce(tr('O personagem voltou ao sorteio.'));
  }

  private showError(message: string | null): void {
    setText(this.error, message ?? '');
    setHidden(this.error, !message);
    if (message) this.nameInput.focus();
  }

  private onKey(ev: KeyboardEvent): void {
    if (ev.key === 'Escape') {
      ev.stopPropagation();
      this.cancel();
    } else if (ev.key === 'Enter' && ev.target === this.nameInput) {
      ev.preventDefault();
      void this.save();
    }
  }
}
