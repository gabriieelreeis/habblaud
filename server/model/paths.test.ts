import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { NameStore } from './names';
import { Office, type OfficeDeps } from './office';
import { pathKey, toWindowsPath } from './paths';
import { RoomAliases } from './room-aliases';
import { normalizeCwd } from './rooms';

const WIN = String.raw`D:\GitHub\app-dhara-rdo`;
const FORMS = [
  WIN,
  'D:/GitHub/app-dhara-rdo',
  'd:/GitHub/app-dhara-rdo',
  '/mnt/d/GitHub/app-dhara-rdo',
  '/mnt/d/GitHub/app-dhara-rdo/',
  String.raw`\\?\D:\GitHub\app-dhara-rdo`,
  'file:///d:/GitHub/app-dhara-rdo',
];

describe('caminho canônico da pasta (Windows, barras normais e /mnt do WSL)', () => {
  it('as formas da mesma pasta dão a mesma sala', () => {
    for (const f of FORMS) expect(normalizeCwd(f), f).toBe(WIN);
    expect(normalizeCwd('/mnt/c')).toBe('C:\\');
    expect(normalizeCwd('c:/')).toBe('C:\\');
  });

  it('caminhos que não são de unidade do Windows não mudam', () => {
    for (const p of ['/home/x', '/mnt/dados/x', '/mnt/dd', '/mnt', '/srv/mnt/c/x', String.raw`\\srv\share\x`]) expect(toWindowsPath(p), p).toBe(p);
    expect(normalizeCwd('/mnt/dados/x')).toBe('/mnt/dados/x');
  });

  it('a chave do apelido ignora a forma e as maiúsculas', () => {
    for (const f of FORMS.slice(0, 4)) expect(pathKey(f), f).toBe('d:/github/app-dhara-rdo');
  });

  it('o apelido guardado como "d:/github/x" vale para a pasta em qualquer forma', () => {
    const dir = mkdtempSync(join(tmpdir(), 'habblaud-paths-'));
    try {
      const file = join(dir, 'rooms.json');
      writeFileSync(file, JSON.stringify({ version: 1, aliases: { 'd:/github/app-dhara-rdo': 'RDO' } }));
      const aliases = new RoomAliases(file);
      aliases.load();
      for (const f of FORMS.slice(0, 5)) expect(aliases.get(f), f).toBe('RDO');
      aliases.set('/mnt/c/Users/Reis/habblaud', 'Habblaud');
      expect(aliases.get(String.raw`C:\Users\Reis\habblaud`)).toBe('Habblaud');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

function makeOffice(extra: Partial<OfficeDeps> = {}) {
  const clock = 1_000_000;
  const office = new Office({
    names: new NameStore(null),
    version: 't',
    startedAt: clock,
    accounts: (s) => [{ id: 'acc', short: 'C', name: 'Conta C', color: '#f08a3c', configDir: '/x', sessions: s.get('acc') ?? 0, usageStatus: 'disabled' }],
    sources: () => [],
    accountName: () => 'Conta C',
    now: () => clock,
    ...extra,
  });
  return { office, now: () => clock };
}

describe('uma pasta, uma sala', () => {
  it('Claude em /mnt/c/... e OpenCode em C:\\... na mesma pasta ficam na mesma sala, chamada "habblaud"', () => {
    const { office, now } = makeOffice();
    office.addMain({ id: 'acc:1', account: 'acc', sessionId: 's1', cwd: '/mnt/c/Users/Reis/habblaud', role: 'x', startedAt: now(), status: 'working' });
    office.addMain({ id: 'oc:1', provider: 'opencode', account: 'oc', sessionId: 's2', cwd: String.raw`C:\Users\Reis\habblaud`, role: 'x', startedAt: now(), status: 'working' });
    const a = office.get('acc:1')!;
    const b = office.get('oc:1')!;
    expect(a.roomId).toBe(String.raw`C:\Users\Reis\habblaud`);
    expect(b.roomId).toBe(a.roomId);
    expect(office.roomName(a.roomId)).toBe('habblaud');
  });

  it('o apelido vale na sala mesmo quando o cwd chega como /mnt/d/...', () => {
    const aliases = new RoomAliases(null);
    aliases.set('d:/github/app-dhara-rdo', 'RDO');
    const { office, now } = makeOffice({ roomAlias: (p) => aliases.get(p) });
    office.addMain({ id: 'acc:1', account: 'acc', sessionId: 's1', cwd: '/mnt/d/GitHub/app-dhara-rdo', role: 'x', startedAt: now(), status: 'working' });
    expect(office.roomName(office.get('acc:1')!.roomId)).toBe('RDO');
  });

  it('o personagem guardado por sala (chave do Windows) volta quando o cwd chega como /mnt/d/...', () => {
    const dir = mkdtempSync(join(tmpdir(), 'habblaud-paths-'));
    try {
      const file = join(dir, 'names.json');
      writeFileSync(file, JSON.stringify({ version: 1, names: {}, rooms: { [String.raw`D:\GitHub\dhara-beneficiamento`]: { name: 'Alex', look: 'm', seed: 7, owner: 'sx', at: 5 } } }));
      const names = new NameStore(file);
      names.load();
      expect(names.character(normalizeCwd('/mnt/d/GitHub/dhara-beneficiamento'))?.name).toBe('Alex');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('chaves antigas da mesma pasta em duas formas viram uma só ao carregar o names.json', () => {
    const dir = mkdtempSync(join(tmpdir(), 'habblaud-paths-'));
    try {
      const file = join(dir, 'names.json');
      const room = (name: string, at: number) => ({ name, look: 'f', seed: 3, owner: 'sx', at });
      writeFileSync(file, JSON.stringify({ version: 1, names: {}, rooms: { [String.raw`D:\GitHub\x`]: room('Ana', 1), '/mnt/d/GitHub/x': room('Bia', 9) } }));
      const names = new NameStore(file);
      names.load();
      expect(names.character(String.raw`D:\GitHub\x`)?.name).toBe('Bia');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
