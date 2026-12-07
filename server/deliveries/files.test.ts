import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkFile, DELIVERY_FILE_MAX_BYTES, fileType, insideKnownFolder, pathProblem } from './files';

describe('áudio nos arquivos de ver', () => {
  it('accepts the audio extensions with the right content type', () => {
    expect(fileType('/tmp/voz.WAV')).toEqual({ kind: 'audio', type: 'audio/wav' });
    expect(fileType('/tmp/a.mp3')).toEqual({ kind: 'audio', type: 'audio/mpeg' });
    expect(fileType('/tmp/a.ogg')).toEqual({ kind: 'audio', type: 'audio/ogg' });
    expect(fileType('/tmp/a.opus')).toEqual({ kind: 'audio', type: 'audio/ogg' });
    expect(fileType('/tmp/a.m4a')).toEqual({ kind: 'audio', type: 'audio/mp4' });
    for (const p of ['/tmp/voz.wav', '/tmp/voz.mp3', '/tmp/voz.ogg', '/tmp/voz.opus', '/tmp/voz.m4a']) expect(pathProblem(p), p).toBeUndefined();
  });

  it('accepts absolute Windows paths and still refuses secrets, relative paths and large files', () => {
    expect(pathProblem('D:/ReisCorp/voz.wav')).toBeUndefined();
    expect(pathProblem('D:\\ReisCorp\\voz.wav')).toBeUndefined();
    for (const bad of ['D:/Users/a/.ssh/id_rsa.wav', 'D:/Users/a/.env.wav', 'D:/a/../b.wav', 'voz.wav', 'C:voz.wav', 'D:/a/senha.wav']) {
      expect(pathProblem(bad), bad).toBeDefined();
    }
    const fs = (real: string, size = 10) => ({ realpath: () => real, stat: () => ({ isFile: () => true, size }) });
    expect(checkFile('D:/tmp/voz.wav', fs('D:\\tmp\\voz.wav'))).toEqual({ path: 'D:\\tmp\\voz.wav', size: 10 });
    expect(checkFile('/tmp/voz.wav', fs('/tmp/voz.wav', DELIVERY_FILE_MAX_BYTES + 1))).toHaveProperty('error');
  });
});

describe('arquivos das entregas', () => {
  it('só tipos de ver e nada com cara de segredo', () => {
    expect(fileType('/a/b.PNG')).toEqual({ kind: 'image', type: 'image/png' });
    expect(fileType('/a/b.pdf')?.kind).toBe('pdf');
    expect(fileType('/a/b.json')).toBeUndefined();
    expect(pathProblem('/Users/a/p/relatorio.pdf')).toBeUndefined();
    for (const bad of ['/Users/a/.ssh/x.png', '/Users/a/p/.env.png', '/Users/a/p/secret-plan.pdf', '/Users/a/p/server.key', '/Users/a/.aws/c.txt', '/Users/a/.habblaud/remote-tls/ca.pdf', 'rel.png', '/a/../b.png', '/a/b.sh', '/a/id_ed25519']) {
      expect(pathProblem(bad), bad).toBeDefined();
    }
  });

  it('nomes em português e chaves sem prefixo também são segredo', () => {
    // O nome ganha extensão de ver: `kdbx`, `txt`, `csv` não passam sozinhos, mas o nome mostra o segredo.
    for (const bad of ['/Users/a/p/credenciais.csv', '/Users/a/p/credenciais-bancarias.txt', '/Users/a/p/senhas.pdf', '/Users/a/p/chaves.csv', '/Users/a/p/claves.csv', '/Users/a/p/segredo.txt', '/Users/a/p/cofre.kdbx.png', '/Users/a/p/id_ed25519.png', '/Users/a/p/id_rsa.pdf', '/Users/a/p/api_key.txt', '/Users/a/p/apikey.txt', '/Users/a/p/auth.yaml.png', '/Users/a/p/access-key.csv']) {
      expect(pathProblem(bad), bad).toBeDefined();
    }
    // Palavras que só lembram segredo de longe continuam aparecendo.
    for (const ok of ['/Users/a/p/relatorio.pdf', '/Users/a/p/chaveamento.pdf', '/Users/a/p/conclave.pdf', '/Users/a/p/monkey.png', '/Users/a/p/carteira-de-identidade.png']) {
      expect(pathProblem(ok), ok).toBeUndefined();
    }
  });

  it('checkFile: confere o caminho real (link para segredo cai), tamanho e tipo', () => {
    const fs = (real: string, size = 10, file = true) => ({ realpath: () => real, stat: () => ({ isFile: () => file, size }) });
    expect(checkFile('/Users/a/p/x.png', fs('/Users/a/p/x.png'))).toEqual({ path: '/Users/a/p/x.png', size: 10 });
    expect(checkFile('/Users/a/p/x.png', fs('/Users/a/.ssh/x.png'))).toEqual({ error: 'arquivo protegido' });
    expect(checkFile('/Users/a/p/x.png', fs('/Users/a/p/api_key.txt'))).toEqual({ error: 'arquivo protegido' });
    expect(checkFile('/Users/a/p/x.png', fs('/Users/a/p/x.png', DELIVERY_FILE_MAX_BYTES + 1))).toHaveProperty('error');
    expect(checkFile('/Users/a/p/x.png', fs('/Users/a/p/x.png', 1, false))).toEqual({ error: 'não é um arquivo' });
    expect(checkFile('/nao/existe.png')).toEqual({ error: 'arquivo não encontrado' });
  });

  it('insideKnownFolder: só pastas de projeto que alguma conta conhece, as temporárias e os anexos', () => {
    const known = new Set([join('/h/.claude', 'projects', '-Users-ana-loja'), join('/h/.claude-2', 'projects', '-Users-ana-x-y')]);
    const opts = { accountDirs: ['/h/.claude', '/h/.claude-2'], roots: ['/tmp', '/h/.habblaud/attachments'], exists: (p: string) => known.has(p) };
    expect(insideKnownFolder('/Users/ana/loja/docs/print.png', opts)).toBe(true);
    expect(insideKnownFolder('/Users/ana/x-y/a.pdf', opts)).toBe(true);
    expect(insideKnownFolder('/tmp/claude/scratch/tela.png', opts)).toBe(true);
    expect(insideKnownFolder('/h/.habblaud/attachments/20261013-ab/foto.jpg', opts)).toBe(true);
    // Fora dos projetos: o resto da pasta pessoal, outra pasta de projeto que ninguém usou e o próprio "/Users".
    expect(insideKnownFolder('/Users/ana/Documents/extrato.pdf', opts)).toBe(false);
    expect(insideKnownFolder('/Users/ana/lojas/a.png', opts)).toBe(false);
    expect(insideKnownFolder('/tmpx/a.png', opts)).toBe(false);
  });

  it('caminhos do Windows', () => {
    // isAbsolute e dirname só entendem C:\ no Windows; o resto das regras vale em qualquer sistema.
    expect(pathProblem('C:\\Users\\a\\.ssh\\x.png')).toBeDefined();
    expect(pathProblem('C:\\a\\..\\b.png')).toBeDefined();
    const temp = { accountDirs: [], roots: ['C:\\Temp\\'] };
    expect(insideKnownFolder('C:\\Temp\\x.png', temp)).toBe(true);
    expect(insideKnownFolder('C:\\Tempo\\x.png', temp)).toBe(false);
    if (process.platform === 'win32') {
      expect(pathProblem('C:\\Users\\a\\p\\relatorio.pdf')).toBeUndefined();
      const project = join('C:\\h\\.claude', 'projects', 'C--Users-ana-loja');
      const known = { accountDirs: ['C:\\h\\.claude'], roots: [], exists: (p: string) => p === project };
      expect(insideKnownFolder('C:\\Users\\ana\\loja\\docs\\print.png', known)).toBe(true);
      expect(insideKnownFolder('C:\\Users\\ana\\Documents\\x.pdf', known)).toBe(false);
    }
  });
});
