import { describe, expect, it } from 'vitest';
import type { AgentInfo } from '../../shared/types';
import { createDismissRoutes, dismissAgentId } from './dismiss';

const agent = (provider: string): AgentInfo => ({
  id: `${provider}:1`,
  kind: 'main',
  roomId: 'r',
  name: 'X',
  look: 'm',
  role: 'Principal',
  sessionId: 's1',
  account: provider,
  status: 'working',
  recent: [],
  tasks: [],
  startedAt: 0,
  lastEventAt: 0,
  statusSince: 0,
  stats: { toolCalls: 0, tokensIn: 0, tokensOut: 0, subagents: 0 },
  seed: 1,
  provider: provider as AgentInfo['provider'],
});

function res() {
  return { status: 0, body: '', writeHead(s: number) { this.status = s; return this; }, end(b?: unknown) { this.body = String(b ?? ''); return this; } };
}

const req = (method = 'POST') => ({ method, socket: { remoteAddress: '127.0.0.1' } });
const settle = () => new Promise<void>((r) => setImmediate(r));

describe('rotas de dispensa', () => {
  it('só reconhece /api/agents/:id/dismiss', () => {
    expect(dismissAgentId('/api/agents/a%3A1/dismiss')).toBe('a:1');
    expect(dismissAgentId('/api/agents/a:1/stop')).toBeNull();
  });

  it('recusa método, agente desconhecido e Codex', () => {
    const h = createDismissRoutes({ agent: (id) => (id === 'codex:1' ? agent('codex') : undefined) });
    const a = res();
    h(req('GET') as never, a as never, '/api/agents/claude:1/dismiss');
    expect(a.status).toBe(405);
    const b = res();
    h(req() as never, b as never, '/api/agents/claude:1/dismiss');
    expect(b.status).toBe(404);
    const c = res();
    h(req() as never, c as never, '/api/agents/codex:1/dismiss');
    expect(c.status).toBe(403);
  });

  it('Claude chama stop e devolve 204', async () => {
    let stopped = '';
    const h = createDismissRoutes({ agent: () => agent('claude'), stopClaude: async (id) => { stopped = id; } });
    const r = res();
    h(req() as never, r as never, '/api/agents/claude%3A1/dismiss');
    await settle();
    expect(stopped).toBe('claude:1');
    expect(r.status).toBe(204);
  });

  it('OpenCode interrompe a sessão; erro vira 502', async () => {
    let session = '';
    const h = createDismissRoutes({
      agent: () => agent('opencode'),
      interruptOpenCode: async (id) => { session = id; return { ok: false, error: 'falha' }; },
    });
    const r = res();
    h(req() as never, r as never, '/api/agents/opencode%3A1/dismiss');
    await settle();
    expect(session).toBe('s1');
    expect(r.status).toBe(502);
  });
});
