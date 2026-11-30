// Gera a cópia compacta do catálogo de peças do Habbo usada pelo editor de visual.
// Uso: npx tsx scripts/habbo-figuredata.ts <figuredata.xml> [saida.json]
// O XML é o de https://www.habbo.com.br/gamedata/figuredata/1 (abre pelo navegador) e não entra no repositório.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const TYPES = ['hd', 'hr', 'ha', 'he', 'ea', 'fa', 'cc', 'ch', 'ca', 'cp', 'wa', 'lg', 'sh'];

const [input, output = fileURLToPath(new URL('../client/src/art/avatar/habbo-figuredata.json', import.meta.url))] = process.argv.slice(2);
if (!input) throw new Error('usage: tsx scripts/habbo-figuredata.ts <figuredata.xml> [out.json]');
const xml = readFileSync(input, 'utf8');

function attrs(text: string): Record<string, string> {
  return Object.fromEntries([...text.matchAll(/([\w]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
}

/** [id, hex, clube] de cada cor que dá para escolher, na ordem do Habbo. */
const palettes: Record<string, [number, string, number][]> = {};
for (const [, head, body] of xml.matchAll(/<palette ([^>]*)>(.*?)<\/palette>/gs)) {
  const colors = [...body.matchAll(/<color ([^>]*)>([0-9a-fA-F]+)<\/color>/g)].map((m) => ({ ...attrs(m[1]), hex: m[2] }) as Record<string, string>);
  palettes[attrs(head).id] = colors
    .filter((c) => c.selectable === '1')
    .sort((a, b) => Number(a.index) - Number(b.index))
    .map((c) => [Number(c.id), c.hex.toLowerCase(), c.club === '0' ? 0 : 1]);
}

/**
 * Por categoria: a paleta, se é obrigatória ([masculino, feminino], para quem não é HC) e as peças como
 * [id, gênero, clube, quantas cores].
 */
const types: Record<string, { palette: string; required: [number, number]; sets: [number, string, number, number][] }> = {};
for (const [, head, body] of xml.matchAll(/<settype ([^>]*)>(.*?)<\/settype>/gs)) {
  const t = attrs(head);
  if (!TYPES.includes(t.type)) continue;
  const sets: [number, string, number, number][] = [];
  for (const [, setHead, parts = ''] of body.matchAll(/<set ([^>]*?)(?:\/>|>(.*?)<\/set>)/gs)) {
    const s = attrs(setHead);
    if (s.selectable !== '1') continue;
    const colorable = [...parts.matchAll(/<part ([^>]*?)\/?>/g)].map((m) => attrs(m[1])).filter((p) => p.colorable === '1');
    const colors = s.colorable === '1' ? Math.min(2, Math.max(0, ...colorable.map((p) => Number(p.colorindex)))) : 0;
    sets.push([Number(s.id), s.gender, s.club === '0' ? 0 : 1, colors]);
  }
  types[t.type] = { palette: t.paletteid, required: [Number(t.mand_m_0), Number(t.mand_f_0)], sets: sets.sort((a, b) => a[0] - b[0]) };
}

for (const type of TYPES) if (!types[type]?.sets.length) throw new Error(`categoria sem peças: ${type}`);
const json = JSON.stringify({ palettes, types });
writeFileSync(output, `${json}\n`);
console.log(`${output}: ${(json.length / 1024).toFixed(1)} KB, ${Object.values(types).reduce((n, t) => n + t.sets.length, 0)} peças`);
