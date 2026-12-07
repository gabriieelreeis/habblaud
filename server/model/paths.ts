// Um caminho de pasta do Windows pode chegar de três jeitos: `D:\x\y` (o Claude Code e o OpenCode do Windows),
// `d:/x/y` (barras normais) e `/mnt/d/x/y` (a mesma pasta vista do WSL). Aqui eles viram um só, o do Windows, que é
// o id das salas e a chave dos nomes e dos personagens já guardados.

/**
 * `/mnt/d/x/y` e `d:/x/y` → `D:\x\y` (a letra em maiúscula, as barras invertidas). Qualquer outro caminho volta como
 * veio. Só texto, sem node:path: dá o mesmo resultado no Windows, no Linux e no contêiner.
 */
export function toWindowsPath(p: string): string {
  const mnt = /^\/mnt\/([A-Za-z])(?:\/+(.*))?$/.exec(p);
  if (mnt) return drive(mnt[1], mnt[2] ?? '');
  const win = /^([A-Za-z]):[\\/]+(.*)$/.exec(p);
  if (win && p.includes('/')) return drive(win[1], win[2]);
  return p;
}

function drive(letter: string, rest: string): string {
  const tail = rest.split(/[\\/]+/).filter(Boolean).join('\\');
  return `${letter.toUpperCase()}:\\${tail}`;
}

/**
 * Chave comparável de uma pasta (apelidos de sala): o caminho do Windows em minúsculas e com barras normais, sem barra
 * final. `D:\GitHub\x`, `d:/github/x` e `/mnt/d/GitHub/x` dão a mesma chave.
 */
export function pathKey(p: string): string {
  return toWindowsPath(p.trim()).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
}
