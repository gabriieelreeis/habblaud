// Botão "Dispensar" da gaveta: encerra a sessão real no Claude Code (terminal interativo), manda a mensagem de
// despedida quando o terminal não está disponível, ou interrompe o agente do OpenCode. Codex não expõe encerramento.
import { isDemoId } from '../../../shared/timeline';
import type { AgentInfo } from '../../../shared/types';
import { tr } from '../../../shared/i18n';
import { postPty, stopAgent } from './ptyapi';
import { providerOf } from './provider';

export type DismissKind = 'claude' | 'message' | 'opencode' | 'none';

/** Texto enviado ao agente quando a dispensa é por mensagem, no idioma ativo na hora do envio. */
export function dismissMessage(): string {
  return tr('Pode ir para casa. Termine o que estiver no meio, entregue o seu resumo do dia, se despeça e encerre a sua sessão.');
}

export interface DismissChoice {
  kind: DismissKind;
  reason: string;
}

export interface DismissOpts {
  ptyEnabled: boolean;
  replaying: boolean;
  /** A caixa de mensagem da gaveta está pronta para este agente (composerMode === 'ready'). */
  canMessage: boolean;
}

/** Quem pode ser dispensado e por quê (puro, para teste). */
export function dismissChoice(a: AgentInfo | null | undefined, opts: DismissOpts): DismissChoice {
  const none = (reason: string): DismissChoice => ({ kind: 'none', reason });
  if (!a) return none(tr('Nenhum agente selecionado'));
  if (isDemoId(a.id)) return none(tr('Agente de demonstração não existe de verdade'));
  if (opts.replaying) return none(tr('Sem dispensa no timelapse'));
  if (a.kind !== 'main') return none(tr('Encerre a sessão principal do agente'));
  const provider = providerOf(a);
  if (provider === 'codex') return none(tr('O Codex não pode ser encerrado pelo Habblaud; use o terminal dele'));
  if (provider === 'opencode') return { kind: 'opencode', reason: '' };
  if (provider === 'claude') {
    if (opts.ptyEnabled) return { kind: 'claude', reason: '' };
    return opts.canMessage
      ? { kind: 'message', reason: '' }
      : none(tr('Terminal interativo desligado: encerre no terminal do Claude Code'));
  }
  return none(tr('Este provedor não pode ser encerrado pelo Habblaud'));
}

/** O agente está no intervalo de 60 s depois de uma dispensa por mensagem? */
export function isDismissalCooling(at: ReadonlyMap<string, number>, id: string, now = Date.now()): boolean {
  return now < (at.get(id) ?? 0);
}

export type SendMessage = (agentId: string, text: string) => Promise<unknown | { error: string }>;

/** Executa a dispensa; `none` nunca chega aqui. */
export async function dismissAgent(a: AgentInfo, kind: DismissKind, sendMessage?: SendMessage): Promise<void> {
  if (kind === 'claude') return stopAgent(a.id);
  if (kind === 'opencode') await postPty(`/api/agents/${encodeURIComponent(a.id)}/dismiss`, {});
  if (kind === 'message') {
    if (!sendMessage) throw new Error(tr('caixa de mensagem desligada'));
    const r = await sendMessage(a.id, dismissMessage());
    if (r && typeof r === 'object' && 'error' in r && r.error) throw new Error(String(r.error));
  }
}
