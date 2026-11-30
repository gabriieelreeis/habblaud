// Baixa para o computador as peças originais do Habbo usadas para montar os avatares (uso só local; nada disto entra
// no repositório). Uso: npm run habbo:assets. Pode ser interrompido e rodado de novo: o que já veio não é baixado.
// Os .swf são lidos como dados (bitmaps e XML), nunca executados.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

const VARIABLES = 'https://www.habbo.com.br/gamedata/external_variables/1';
const FIGUREDATA = 'https://www.habbo.com.br/gamedata/figuredata/1';
const PARALLEL = 6;

const dir = resolve(process.env.HABBLAUD_HABBO_ASSETS_DIR?.trim() || join(homedir(), '.habblaud', 'habbo-assets'));
mkdirSync(dir, { recursive: true });

async function download(url: string): Promise<Buffer> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (err) {
      if (attempt === 3) throw new Error(`${url}: ${(err as Error).message}`);
    }
  }
}

/** Grava por um arquivo temporário: um download cortado não vale como baixado. */
async function save(url: string, name: string, refresh = false): Promise<number> {
  const path = join(dir, name);
  if (!refresh && existsSync(path)) return 0;
  const data = await download(url);
  writeFileSync(`${path}.part`, data);
  renameSync(`${path}.part`, path);
  return data.length;
}

const variables = (await download(VARIABLES)).toString('utf8');
const base = /^flash\.client\.url=(https:\/\/images\.habbo\.com\/gordon\/[\w-]+\/)\s*$/m.exec(variables)?.[1];
if (!base) throw new Error('endereço das peças não encontrado nas variáveis do Habbo');
console.log(`origem: ${base}\ndestino: ${dir}`);

await save(FIGUREDATA, 'figuredata.xml', true);
await save(`${base}figuremap.xml`, 'figuremap.xml', true);

// os efeitos (fx) não são peças de roupa, mas fazem parte da lista: vêm junto
const libs = [...readFileSync(join(dir, 'figuremap.xml'), 'utf8').matchAll(/<lib id="([\w-]+)"/g)].map((m) => m[1]);
let done = 0;
let bytes = 0;
const failed: string[] = [];
const queue = [...libs];
await Promise.all(
  Array.from({ length: PARALLEL }, async () => {
    for (let lib = queue.shift(); lib; lib = queue.shift()) {
      try {
        const size = await save(`${base}${lib}.swf`, `${lib}.swf`);
        bytes += size;
      } catch (err) {
        failed.push((err as Error).message);
      }
      if (++done % 250 === 0) console.log(`${done}/${libs.length} (${(bytes / 1048576).toFixed(1)} MB novos)`);
    }
  }),
);
console.log(`pronto: ${libs.length - failed.length}/${libs.length} bibliotecas, ${(bytes / 1048576).toFixed(1)} MB novos`);
if (failed.length) {
  console.log(`falharam ${failed.length}:\n${failed.slice(0, 20).join('\n')}`);
  process.exitCode = 1;
}
