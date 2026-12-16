// Cores recomendadas por classe de medicamento (ISO 26825 / ASTM D4774): data/cores_recomendadas.json.
// Só sugere. A cor é um apoio de identificação: o rótulo sempre deve ser lido.
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
let classes = new Map(), items = [];

export async function loadCores(root = 'data') {
  try {
    const r = await fetch(`${root}/cores_recomendadas.json`); if (!r.ok) return;
    const j = await r.json();
    classes = new Map((j.classes || []).map((c) => [c.id, c]));
    items = (j.items || []).map((x) => ({ key: norm(x.name), classe: x.classe })).filter((x) => x.key);
  } catch { classes = new Map(); items = []; }
}
/** Classe do medicamento ({nome, padrao, cor}) ou null. Aceita "Lidocaína" para "Lidocaína 2% sem vasoconstritor" e vice-versa. */
export function classOf(name) {
  const k = norm(name); if (!k) return null;
  const hit = items.find((x) => x.key === k) || items.find((x) => x.key.startsWith(`${k} `) || k.startsWith(`${x.key} `));
  return hit ? classes.get(hit.classe) || null : null;
}
/** id da cor do configurador (ex.: 'azul-l') ou null quando o padrão não tem cor equivalente na paleta. */
export const recommendedColor = (name) => classOf(name)?.cor || null;
