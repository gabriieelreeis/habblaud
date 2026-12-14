import { describe, expect, it } from 'vitest';
import type { AgentInfo } from '../../../shared/types';
import { dismissAgent, dismissChoice, dismissMessage, isDismissalCooling } from './dismiss';

const agent = (patch: Partial<AgentInfo> = {}): AgentInfo => ({
  id: '.claude:1',
  kind: 'main',
  roomId: 'r',
  name: 'Bianca',
  look: 'f',
  role: 'Principal',
  sessionId: 's1',
  account: '.claude',
  status: 'working',
  recent: [],
  tasks: [],
  startedAt: 0,
  lastEventAt: 0,
  statusSince: 0,
  stats: { toolCalls: 0, tokensIn: 0, tokensOut: 0, subagents: 0 },
  seed: 1,
  ...patch,
});

const opts = { ptyEnabled: true, replaying: false, canMessage: false };

describe('dismissChoice', () => {
  it('Claude Code com terminal interativo pode ser dispensado', () => {
    expect(dismissChoice(agent(), opts).kind).toBe('claude');
    expect(dismissChoice(agent({ provider: 'claude' }), opts).kind).toBe('claude');
    expect(dismissChoice(agent(), { ...opts, ptyEnabled: false }).kind).toBe('none');
  });

  it('Claude sem PTY usa a mensagem quando a caixa está pronta', () => {
    expect(dismissChoice(agent(), { ...opts, ptyEnabled: false, canMessage: true }).kind).toBe('message');
    expect(dismissChoice(agent({ status: 'offline' }), { ...opts, ptyEnabled: false, canMessage: false }).kind).toBe('none');
  });

  it('OpenCode interrompe a sessão pelo serviço', () => {
    expect(dismissChoice(agent({ id: '.opencode:s1', provider: 'opencode', account: '.opencode' }), opts).kind).toBe('opencode');
  });

  it('Codex, subagentes, demo e timelapse ficam desativados com motivo', () => {
    for (const [a, o] of [
      [agent({ provider: 'codex', account: '.codex' }), opts],
      [agent({ kind: 'sub', parentId: '.claude:0' }), opts],
      [agent({ id: 'demo:1' }), opts],
      [agent(), { ...opts, replaying: true }],
    ] as const) {
      const got = dismissChoice(a, o);
      expect(got.kind).toBe('none');
      expect(got.reason.length).toBeGreaterThan(0);
    }
  });

  it('sem agente não há ação', () => {
    expect(dismissChoice(null, opts).kind).toBe('none');
  });

  it('por mensagem envia uma vez, com o id e o texto certos', async () => {
    const calls: [string, string][] = [];
    await dismissAgent(agent(), 'message', async (id, text) => { calls.push([id, text]); });
    expect(calls).toEqual([['.claude:1', dismissMessage()]]);
  });

  it('erro do envio vira erro', async () => {
    await expect(dismissAgent(agent(), 'message', async () => ({ error: 'recusado' }))).rejects.toThrow('recusado');
  });
});
