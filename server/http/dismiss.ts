// Dispensar um funcionário pela gaveta: encerra a sessão real do Claude Code (terminal) ou interrompe o agente do
// OpenCode no serviço dele. Codex não tem como encerrar de fora e nunca chega aqui. Só conexões do próprio computador.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { sendJson } from './app';
import { tr } from '../../shared/i18n';
import type { AgentInfo } from '../../shared/types';

const ROUTE = /^\/api\/agents\/([^/]+)\/dismiss$/;

export interface DismissDeps {
  agent(id: string): AgentInfo | undefined;
  stopClaude?: (id: string) => Promise<void>;
  interruptOpenCode?: (sessionId: string) => Promise<{ ok: true } | { ok: false; error: string }>;
}

function noContent(res: ServerResponse): void {
  res.writeHead(204);
  res.end();
}

/** Rota deste handler, ou null. */
export function dismissAgentId(path: string): string | null {
  const m = ROUTE.exec(path);
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]);
  } catch {
    return '';
  }
}

export function createDismissRoutes(deps: DismissDeps): (req: IncomingMessage, res: ServerResponse, path: string) => void {
  return (req, res, path) => {
    const id = dismissAgentId(path);
    if (id === null) return void sendJson(res, 404, { error: tr('rota desconhecida') });
    if (req.method !== 'POST') return void sendJson(res, 405, { error: tr('método não permitido') });
    if (!id) return void sendJson(res, 400, { error: tr('id inválido') });
    const a = deps.agent(id);
    if (!a || a.kind !== 'main') return void sendJson(res, 404, { error: tr('agente não encontrado') });
    const provider = a.provider ?? 'claude';
    if (provider === 'claude') {
      if (!deps.stopClaude) return void sendJson(res, 403, { error: tr('terminal interativo desligado (veja o log do servidor)') });
      deps.stopClaude(id).then(
        () => noContent(res),
        (err) => sendJson(res, 500, { error: err instanceof Error ? err.message : tr('erro interno') }),
      );
      return;
    }
    if (provider === 'opencode') {
      if (!deps.interruptOpenCode) return void sendJson(res, 403, { error: tr('serviço do OpenCode desligado') });
      deps.interruptOpenCode(a.sessionId).then(
        (r) => (r.ok ? noContent(res) : sendJson(res, 502, { error: r.error })),
        (err) => sendJson(res, 500, { error: err instanceof Error ? err.message : tr('erro interno') }),
      );
      return;
    }
    sendJson(res, 403, { error: tr('O Codex não pode ser encerrado pelo Habblaud; use o terminal dele') });
  };
}
