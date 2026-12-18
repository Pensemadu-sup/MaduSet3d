import { normalize, standardCells } from './juntar.js';

// Mesa do modo "Mover módulos": geometria pura (sem DOM nem Three), testável em Node.
// Cada módulo da mesa é { id, x, z, data? }: centro em mm no mundo da mesa; `data` é o objeto do módulo (peças, cores, textos).
export const GRID = { px: 72.4, pz: 193.12 };   // casa da grade (X × Z), mm
export const EPS = 0.5;       // tolerância de medida, mm
export const MAGNET = 60;     // distância mínima entre faces de módulos que não se encostam, mm
export const MAX_KIT = 12;

const rel = (a, b) => ({ dx: Math.abs(b.x - a.x), dz: Math.abs(b.z - a.z) });

/** Os dois módulos ocupam a mesma região? */
export function overlapping(a, b) {
  const { dx, dz } = rel(a, b);
  return dx < GRID.px - EPS && dz < GRID.pz - EPS;
}
/** Lados colados e alinhados na grade (canto com canto não conta). */
export function touching(a, b) {
  const { dx, dz } = rel(a, b);
  return (Math.abs(dx - GRID.px) <= EPS && dz <= EPS) || (Math.abs(dz - GRID.pz) <= EPS && dx <= EPS);
}
/** Lados se encostam, mas deslocados para fora da grade (a placa física não permite). */
export function misaligned(a, b) {
  const { dx, dz } = rel(a, b);
  return (Math.abs(dx - GRID.px) <= EPS && dz > EPS && dz < GRID.pz - EPS)
    || (Math.abs(dz - GRID.pz) <= EPS && dx > EPS && dx < GRID.px - EPS);
}

const reading = (a, b) => (Math.abs(a.z - b.z) > EPS ? a.z - b.z : a.x - b.x);

/** Kits por encosto: ids de cada kit; kits e ids em ordem de leitura (menor z, depois menor x). */
export function clusters(mods) {
  const sorted = [...mods].sort(reading), seen = new Set(), out = [];
  for (const start of sorted) {
    if (seen.has(start.id)) continue;
    const group = [start]; seen.add(start.id);
    for (let i = 0; i < group.length; i++) for (const m of sorted) {
      if (!seen.has(m.id) && touching(group[i], m)) { seen.add(m.id); group.push(m); }
    }
    out.push(group.sort(reading).map((m) => m.id));
  }
  return out;
}

/** A mesa é válida? Sem sobreposição, sem encosto fora da grade e nenhum kit acima de MAX_KIT. */
export function validate(mods) {
  for (let i = 0; i < mods.length; i++) for (let j = i + 1; j < mods.length; j++) {
    if (overlapping(mods[i], mods[j])) return { ok: false, reason: 'overlap' };
    if (misaligned(mods[i], mods[j])) return { ok: false, reason: 'misaligned' };
  }
  if (clusters(mods).some((c) => c.length > MAX_KIT)) return { ok: false, reason: 'too-big' };
  return { ok: true, reason: null };
}

/** Distância entre as faces de duas casas (0 quando encostam ou se sobrepõem). */
const faceGap = (a, b) => {
  const { dx, dz } = rel(a, b);
  return Math.hypot(Math.max(0, dx - GRID.px), Math.max(0, dz - GRID.pz));
};

/** Algum módulo `isMover` está "quase encostado" (a menos de MAGNET, sem encostar) num módulo parado de OUTRO kit? */
function crowded(list, isMover) {
  const cid = new Map(); clusters(list).forEach((c, i) => c.forEach((id) => cid.set(id, i)));
  for (const a of list) if (isMover(a)) for (const b of list) {
    if (!isMover(b) && !touching(a, b) && cid.get(a.id) !== cid.get(b.id) && faceGap(a, b) < MAGNET) return true;
  }
  return false;
}

/** Com o grupo `ids` deslocado por (dx, dz): mesa válida e nenhum módulo do grupo quase encostado em outro kit. */
function acceptable(mods, ids, dx, dz) {
  const set = new Set(ids);
  const moved = mods.map((m) => (set.has(m.id) ? { ...m, x: m.x + dx, z: m.z + dz } : m));
  return validate(moved).ok && !crowded(moved, (m) => set.has(m.id));
}

/**
 * Ímã: dado o deslocamento pedido (dx, dz) do grupo `ids`, devolve o deslocamento a aplicar.
 * Livre se for válido; senão a casa vizinha válida mais próxima (até 2 casas de distância); senão null.
 */
export function snapMove(mods, ids, dx, dz) {
  const result = (rx, rz) => ({ dx: rx, dz: rz, snapped: Math.hypot(rx - dx, rz - dz) > EPS });
  if (acceptable(mods, ids, dx, dz)) return result(dx, dz);
  const set = new Set(ids), movers = mods.filter((m) => set.has(m.id)), fixed = mods.filter((m) => !set.has(m.id));
  const slots = [[GRID.px, 0], [-GRID.px, 0], [0, GRID.pz], [0, -GRID.pz]], cands = new Map();
  for (const m of movers) for (const s of fixed) for (const [ox, oz] of slots) {
    const cx = s.x + ox - m.x, cz = s.z + oz - m.z;
    cands.set(`${Math.round(cx * 10)}:${Math.round(cz * 10)}`, [cx, cz]);
  }
  const sorted = [...cands.values()].map(([cx, cz]) => ({ cx, cz, d: Math.hypot(cx - dx, cz - dz) }))
    .filter((c) => c.d <= 2 * GRID.px).sort((p, q) => p.d - q.d);
  for (const c of sorted) if (acceptable(mods, ids, c.cx, c.cz)) return result(c.cx, c.cz);
  return null;
}

/** Kit = { base, cells: [col, fileira][] | null, modules } (mesmo formato de plan.sets). */
/** Coloca os kits lado a lado na mesa (alinhados em cima), `gap` mm entre as faces. Ids m0, m1… em ordem plana. */
export function mesaFromKits(kits, gap = 150) {
  const mods = []; let x0 = 0, n = 0;
  for (const k of kits) {
    const cells = k.cells || standardCells(k.base);
    cells.forEach(([c, r], i) => mods.push({ id: `m${n++}`, x: x0 + c * GRID.px, z: r * GRID.pz, data: k.modules[i] }));
    x0 += (Math.max(...cells.map((c) => c[0])) + 1) * GRID.px + gap;
  }
  return mods;
}

/** Kits formados pelo que está encostado na mesa (em ordem de leitura); cada kit volta à base padrão se o formato bater. */
export function kitsFromMesa(mods) {
  const byId = new Map(mods.map((m) => [m.id, m]));
  return clusters(mods).map((ids) => {
    const ms = ids.map((id) => byId.get(id));
    const minX = Math.min(...ms.map((m) => m.x)), minZ = Math.min(...ms.map((m) => m.z));
    const cells = ms.map((m) => [Math.round((m.x - minX) / GRID.px), Math.round((m.z - minZ) / GRID.pz)]);
    const r = normalize({ cells, modules: ids });
    return { base: r.base, cells: r.cells, ids: r.modules, modules: r.modules.map((id) => byId.get(id).data) };
  });
}

/** Casas vizinhas (4 lados) do kit `ids` onde dá para acrescentar um módulo: mesa válida e sem módulo "quase encostado". */
export function addSlots(mods, ids) {
  const set = new Set(ids), out = new Map();
  for (const m of mods) if (set.has(m.id)) for (const [ox, oz] of [[GRID.px, 0], [-GRID.px, 0], [0, GRID.pz], [0, -GRID.pz]]) {
    const x = m.x + ox, z = m.z + oz, k = `${Math.round(x * 10)}:${Math.round(z * 10)}`;
    if (out.has(k)) continue;
    const n = { id: '__novo', x, z };
    if (!validate([...mods, n]).ok) continue;
    if (crowded([...mods, n], (m) => m.id === '__novo')) continue;
    out.set(k, { x, z });
  }
  return [...out.values()];
}

/** ids dos módulos cujo centro está dentro do retângulo de cantos p1 e p2 (em qualquer ordem). */
export function idsInRect(mods, p1, p2) {
  const x0 = Math.min(p1.x, p2.x), x1 = Math.max(p1.x, p2.x), z0 = Math.min(p1.z, p2.z), z1 = Math.max(p1.z, p2.z);
  return mods.filter((m) => m.x >= x0 && m.x <= x1 && m.z >= z0 && m.z <= z1).map((m) => m.id);
}

const KIT_COLORS = ['#1E1B1F', '#DE7116', '#026C94', '#018B42', '#D31C1F', '#9F629B'];
/** Miniatura em SVG da mesa: um retângulo por módulo (selecionados com class="sel"), borda por kit. */
export function miniMapSvg(mods, selected = new Set()) {
  if (!mods.length) return '';
  const kit = new Map(); clusters(mods).forEach((c, i) => c.forEach((id) => kit.set(id, i)));
  const x0 = Math.min(...mods.map((m) => m.x)) - GRID.px / 2, x1 = Math.max(...mods.map((m) => m.x)) + GRID.px / 2;
  const z0 = Math.min(...mods.map((m) => m.z)) - GRID.pz / 2, z1 = Math.max(...mods.map((m) => m.z)) + GRID.pz / 2, pad = 24;
  const rects = mods.map((m) => `<rect class="${selected.has(m.id) ? 'sel' : 'mod'}" x="${(m.x - GRID.px / 2 + 4).toFixed(1)}" y="${(m.z - GRID.pz / 2 + 4).toFixed(1)}" width="${GRID.px - 8}" height="${GRID.pz - 8}" rx="10" stroke="${KIT_COLORS[kit.get(m.id) % KIT_COLORS.length]}"/>`).join('');
  return `<svg viewBox="${(x0 - pad).toFixed(1)} ${(z0 - pad).toFixed(1)} ${(x1 - x0 + 2 * pad).toFixed(1)} ${(z1 - z0 + 2 * pad).toFixed(1)}" aria-label="Miniatura da montagem" role="img">${rects}</svg>`;
}
