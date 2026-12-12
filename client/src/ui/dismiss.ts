// Botão "Dispensar" da gaveta: encerra a sessão real no Claude Code (terminal interativo) ou interrompe o agente no
// OpenCode (POST /api/agents/:id/dismiss). Codex não expõe encerramento pelo Habblaud; o botão fica desativado.
import { isDemoId } from '../../../shared/timeline';
import type { AgentInfo } from '../../../shared/types';
import { tr } from '../../../shared/i18n';
import { postPty, stopAgent } from './ptyapi';
import { providerOf } from './provider';

export type DismissKind = 'claude' | 'opencode' | 'none';

export interface DismissChoice {
  kind: DismissKind;
  reason: string;
}

/** Quem pode ser dispensado e por quê (puro, para teste). */
export function dismissChoice(a: AgentInfo | null | undefined, opts: { ptyEnabled: boolean; replaying: boolean }): DismissChoice {
  const none = (reason: string): DismissChoice => ({ kind: 'none', reason });
  if (!a) return none(tr('Nenhum agente selecionado'));
  if (isDemoId(a.id)) return none(tr('Agente de demonstração não existe de verdade'));
  if (opts.replaying) return none(tr('Sem dispensa no timelapse'));
  if (a.kind !== 'main') return none(tr('Encerre a sessão principal do agente'));
  const provider = providerOf(a);
  if (provider === 'codex') return none(tr('O Codex não pode ser encerrado pelo Habblaud; use o terminal dele'));
  if (provider === 'opencode') return { kind: 'opencode', reason: '' };
  if (provider === 'claude') {
    return opts.ptyEnabled
      ? { kind: 'claude', reason: '' }
      : none(tr('Terminal interativo desligado: encerre no terminal do Claude Code'));
  }
  return none(tr('Este provedor não pode ser encerrado pelo Habblaud'));
}

/** Executa a dispensa; `none` nunca chega aqui. */
export async function dismissAgent(a: AgentInfo, kind: DismissKind): Promise<void> {
  if (kind === 'claude') return stopAgent(a.id);
  if (kind === 'opencode') await postPty(`/api/agents/${encodeURIComponent(a.id)}/dismiss`, {});
}
