// Tabela da MAD.U: medicamento + volume (ml) -> tamanho médio da ampola. Opcional: data/ampolas.json.
// Formato: { "items": [ { "name": "Dipirona", "ml": 2, "diameter": 15, "kind": "round" } ] }
//   diameter = tamanho médio do corpo da ampola em mm; kind = round (padrão) | square | blister.
// O cliente NÃO vê os mm: o sistema escolhe o furo (o menor furo redondo >= diameter; o planner pode subir de furo).
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const num = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
let rows = [];

export async function loadAmpolas(root = 'data') {
  try {
    const r = await fetch(`${root}/ampolas.json`); if (!r.ok) return;
    const j = await r.json();
    rows = (j.items || j).map((x) => ({ name: x.name, key: norm(x.name), ml: num(x.ml), diameter: num(x.diameter), kind: x.kind || 'round', estimated: !!x.estimated })).filter((x) => x.key && (x.diameter || x.kind !== 'round'));
  } catch { rows = []; }
}
export const hasAmpolas = () => rows.length > 0;
export const ampolaNames = () => [...new Set(rows.map((r) => r.name))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
export const ampolaVolumes = (name) => [...new Set(rows.filter((r) => r.key === norm(name) && r.ml !== null).map((r) => r.ml))].sort((a, b) => a - b);
/** {kind, diameter} ou null. Sem volume informado, só resolve se o medicamento tiver um único tamanho. */
export function lookupAmpola(name, ml) {
  const k = norm(name); if (!k) return null;
  const same = rows.filter((r) => r.key === k); if (!same.length) return null;
  const v = num(ml);
  if (v !== null) { const hit = same.find((r) => r.ml === v); return hit ? { kind: hit.kind, diameter: hit.diameter, estimated: hit.estimated } : null; }
  return new Set(same.map((r) => `${r.kind}:${r.diameter}`)).size === 1 ? { kind: same[0].kind, diameter: same[0].diameter, estimated: same[0].estimated } : null;
}

/* ---- Lista de apoio: medicamentos e apresentações (data/medicamentos.json). Só sugere nome, volume e concentração. ---- */
let meds = [];
export async function loadMedicamentos(root = 'data') {
  try {
    const r = await fetch(`${root}/medicamentos.json`); if (!r.ok) return;
    meds = ((await r.json()).items || []).map((x) => ({ name: x.name, key: norm(x.name), apres: x.apres || [] }));
  } catch { meds = []; }
}
export const allNames = () => [...new Set([...ampolaNames(), ...meds.map((m) => m.name)])].sort((a, b) => a.localeCompare(b, 'pt-BR'));
export const allVolumes = (name) => {
  const k = norm(name), fromMeds = meds.filter((m) => m.key === k).flatMap((m) => m.apres.map((a) => num(a.ml)));
  return [...new Set([...ampolaVolumes(name), ...fromMeds.filter((v) => v !== null)])].sort((a, b) => a - b);
};
/** Concentração sugerida quando medicamento + volume têm uma única apresentação na lista de apoio; senão ''. */
export function medConc(name, ml) {
  const m = meds.find((x) => x.key === norm(name)), v = num(ml); if (!m || v === null) return '';
  const hit = m.apres.filter((a) => num(a.ml) === v && a.conc);
  return new Set(hit.map((a) => a.conc)).size === 1 ? hit[0].conc : '';
}
/* ---- Estimativa pelo volume (padrão ISO 9187-1): data/ampolas_referencia.csv. Só sugere; nunca decide sozinho. ---- */
let ref = [];
export async function loadReferencia(root = 'data') {
  try {
    const r = await fetch(`${root}/ampolas_referencia.csv`); if (!r.ok) return;
    ref = (await r.text()).replace(/^\uFEFF/, '').split(/\r?\n/).slice(1).map((l) => l.split(';')).map((c) => ({ ml: num(c[0]), diameter: num(c[2]) })).filter((x) => x.ml && x.diameter).sort((a, b) => a.ml - b.ml);
  } catch { ref = []; }
}
/** Menor ampola padrão que comporta o volume: {ml, diameter} ou null. */
export function estimateDiameter(ml) {
  const v = num(ml); if (v === null || v <= 0) return null;
  const hit = ref.find((x) => x.ml >= v); return hit ? { ml: hit.ml, diameter: hit.diameter } : null;
}
