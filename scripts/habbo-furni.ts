// Baixa para o computador os mobis do Habbo que o escritório usa (uso só local; nada disto entra no repositório).
// Uso: npm run habbo:furni. O que já veio não é baixado de novo. Os .swf são lidos como dados, nunca executados.
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { usedFurni } from '../client/src/art/furni/habbo-furni-map';

const FURNIDATA = 'https://www.habbo.com.br/gamedata/furnidata_json/1';
const FILES = 'https://images.habbo.com/dcr/hof_furni';

const dir = resolve(process.env.HABBLAUD_HABBO_FURNI_DIR?.trim() || join(homedir(), '.habblaud', 'habbo-furni'));
mkdirSync(dir, { recursive: true });

async function get(url: string): Promise<Response> {
  const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res;
}

const missing = usedFurni().filter((name) => !existsSync(join(dir, `${name}.swf`)));
console.log(`destino: ${dir} (${usedFurni().length} mobis, ${missing.length} por baixar)`);
if (missing.length) {
  type Item = { classname: string; revision: number };
  const data = (await (await get(FURNIDATA)).json()) as { roomitemtypes: { furnitype: Item[] }; wallitemtypes: { furnitype: Item[] } };
  const revision = new Map([...data.roomitemtypes.furnitype, ...data.wallitemtypes.furnitype].map((f) => [f.classname.split('*')[0], f.revision]));
  for (const name of missing) {
    const rev = revision.get(name);
    if (rev === undefined) throw new Error(`mobi fora do catálogo: ${name}`);
    const path = join(dir, `${name}.swf`);
    writeFileSync(`${path}.part`, Buffer.from(await (await get(`${FILES}/${rev}/${name}.swf`)).arrayBuffer()));
    renameSync(`${path}.part`, path);
    console.log(name);
  }
}
console.log('pronto');
