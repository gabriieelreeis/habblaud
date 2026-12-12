import { describe, expect, it } from 'vitest';
import type { AgentInfo } from '../../../shared/types';
import { dismissChoice } from './dismiss';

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

const opts = { ptyEnabled: true, replaying: false };

describe('dismissChoice', () => {
  it('Claude Code com terminal interativo pode ser dispensado', () => {
    expect(dismissChoice(agent(), opts).kind).toBe('claude');
    expect(dismissChoice(agent({ provider: 'claude' }), opts).kind).toBe('claude');
    expect(dismissChoice(agent(), { ...opts, ptyEnabled: false }).kind).toBe('none');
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
});
