/** Divide o nome em 2 linhas: no separador (ou na troca de caixa) mais perto do meio; sem nenhum, no meio. */
export function splitSignName(name: string): string[] {
  if (name.length < 6) return [name];
  const mid = name.length / 2;
  let cut = 0;
  for (let i = 2; i < name.length - 1; i++) {
    const boundary = /[ _.-]/.test(name[i - 1]) || (/[a-z0-9]/.test(name[i - 1]) && /[A-Z]/.test(name[i]));
    if (boundary && (!cut || Math.abs(i - mid) < Math.abs(cut - mid))) cut = i;
  }
  cut ||= Math.ceil(mid);
  return [name.slice(0, cut).trim(), name.slice(cut).trim()];
}
