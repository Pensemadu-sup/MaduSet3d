// Calcula, a partir da lista de medicamentos do cliente, quais Open Sets, módulos e sets (bases) são necessários.
// Lógica pura (sem DOM). Usa as mesmas regras de encaixe do configurador (compat.js).
import { BASES, PLANNER } from './config.js';
import { canPlace, nextFreeSlot } from './compat.js';

/** Tipo do furo de um Open Set: "15 mm ×3" -> "15 mm". */
export const holeType = (p) => p.model.replace(/\s*×\d+\s*$/, '');
export const kindOf = (t) => (/^\d+ mm$/.test(t) ? 'round' : t === 'Blister' ? 'blister' : 'square');
export function holeTypes(cat) {
  return [...new Set(Object.values(cat).map(holeType))].sort((a, b) => (parseInt(a) || 999) - (parseInt(b) || 999));
}
/** Quantas ampolas cabem numa peça, lido da descrição do catálogo ("2 rasgos de 3 furos" = 6; "12 furos" = 12). */
export function capacityOf(p) {
  let m = p.desc.match(/(\d+)\s+rasgos?\s+de\s+(\d+)\s+furos/i); if (m) return +m[1] * +m[2];
  m = p.desc.match(/(\d+)\s+furos?/i); return m ? +m[1] : p.nholes;
}
export const labelOf = (l) => [l.name.trim(), (l.strength || '').trim(), l.ml ? `${String(l.ml).trim()} ml` : ''].filter(Boolean).join(' ');
const newMod = () => ({ frac: null, slots: Array(6).fill(null), colors: Array(6).fill(null), texts: Array(6).fill('') });
const TIE = 0.5; // mm: diferenças menores que isso contam como empate (prefere menos peças)

/** Combinação de peças de UM tipo de furo para `qty` ampolas: menos peças primeiro; depois menor profundidade. */
function bestForType(cat, type, qty) {
  const C = Object.values(cat).filter((p) => holeType(p) === type).map((p) => ({ p, c: capacityOf(p) }));
  if (!C.length) return null;
  const N = qty + Math.max(...C.map((x) => x.c)), best = Array(N + 1).fill(null);
  best[0] = { n: 0, depth: 0, from: -1, item: null };
  const less = (a, b) => !b || a.n < b.n || (a.n === b.n && a.depth < b.depth - 1e-6);
  for (let k = 1; k <= N; k++) for (const it of C) {
    if (k < it.c || !best[k - it.c]) continue;
    const pv = best[k - it.c], cand = { n: pv.n + 1, depth: pv.depth + it.p.d, from: k - it.c, item: it.p };
    if (less(cand, best[k])) best[k] = cand;
  }
  let pick = null;
  for (let k = qty; k <= N; k++) if (best[k] && (!pick || less(best[k], pick.b))) pick = { k, b: best[k] };
  if (!pick) return null;
  const pieces = []; for (let k = pick.k; k > 0; k = best[k].from) pieces.push(best[k].item);
  return { pieces, capacity: pick.k, n: pick.b.n, depth: pick.b.depth, hole: parseInt(type) || 0, type };
}

/**
 * Escolhe as peças para `qty` ampolas do tipo `type`. Com PLANNER.allowLargerHole, ampolas redondas também podem ir em
 * furos MAIORES (ex.: 12 ampolas de 12 mm em 1 peça 1/2 de 15 mm, em vez de 3 peças 1/6). Critério: menos peças,
 * depois menor profundidade, depois o furo mais justo. Retorna {pieces, capacity, type} ou null.
 */
export function pickPieces(cat, type, qty) {
  if (qty < 1) return null;
  const types = PLANNER.allowLargerHole && kindOf(type) === 'round'
    ? holeTypes(cat).filter((t) => kindOf(t) === 'round' && parseInt(t) >= parseInt(type)) : [type];
  let best = null;
  for (const t of types) {
    const r = bestForType(cat, t, qty); if (!r) continue;
    if (!best || r.n < best.n || (r.n === best.n && (r.depth < best.depth - TIE || (Math.abs(r.depth - best.depth) <= TIE && r.hole < best.hole)))) best = r;
  }
  return best;
}

/** Distribui as peças em módulos (maiores primeiro, encaixe mais justo), pelas mesmas regras do configurador. */
export function pack(items, cat) {
  const mods = [];
  for (const it of [...items].sort((a, b) => b.p.d - a.p.d)) {
    let best = -1, left = Infinity;
    mods.forEach((m, i) => { const r = canPlace(m, it.p, cat); if (r.ok && nextFreeSlot(m) >= 0 && r.detail.free < left) { left = r.detail.free; best = i; } });
    if (best < 0) { mods.push(newMod()); best = mods.length - 1; }
    const m = mods[best], si = nextFreeSlot(m);
    m.slots[si] = it.p.id; m.colors[si] = it.color; m.texts[si] = it.text;
  }
  return mods;
}

/** Combina bases existentes para `n` módulos: menos sets possível; em empate, menos módulos sobrando. */
export function splitBases(n) {
  if (n < 1) return [];
  for (let k = 1; k <= 12; k++) {
    let reach = new Map([[0, []]]);
    for (let i = 0; i < k; i++) {
      const nx = new Map();
      for (const [s, l] of reach) for (const b of BASES) { const t = s + b; if (t <= n + 12 && !nx.has(t)) nx.set(t, [...l, b]); }
      reach = nx;
    }
    let best = null; for (const [s, l] of reach) if (s >= n && (!best || s < best.s)) best = { s, l };
    if (best) return best.l.sort((a, b) => b - a);
  }
  return [];
}

/** lines: [{id,name,strength,maker,type,qty,kit,color}] -> plano completo. */
/** Divide `n` módulos em sets de `size` módulos (o resto vira o menor conjunto de bases). size 0 = automático. */
export function splitBy(n, size) {
  if (!size || size >= n) return splitBases(n);
  const full = Math.floor(n / size), rest = n - full * size;
  return [...Array(full).fill(size), ...(rest ? splitBases(rest) : [])];
}

export function planOrder(lines, cat, splitSize = 0) {
  const perLine = new Map(), kitMap = new Map(), pending = [], warnings = [];
  for (const l of lines) {
    const q = Math.floor(+l.qty);
    if (!l.name?.trim() || !(q >= 1)) { perLine.set(l.id, { status: 'incomplete' }); continue; }
    if (!l.type) { perLine.set(l.id, { status: 'pending' }); pending.push({ line: l, why: 'tipo de ampola a confirmar' }); continue; }
    const pk = pickPieces(cat, l.type, q);
    if (!pk) { perLine.set(l.id, { status: 'nopiece' }); pending.push({ line: l, why: `ainda não há Open Set de ${l.type}` }); continue; }
    perLine.set(l.id, { status: 'ok', pieces: pk.pieces, capacity: pk.capacity, qty: q, type: pk.type });
    const kit = (l.kit || '').trim() || 'Meu kit';
    if (!kitMap.has(kit)) kitMap.set(kit, []);
    pk.pieces.forEach((p) => kitMap.get(kit).push({ p, color: l.color || 'branco', text: labelOf(l), line: l }));
  }
  const kits = []; let tight = 0;
  for (const [name, items] of kitMap) {
    const mods = pack(items, cat), bases = splitBy(mods.length, splitSize); let i = 0;
    if (mods.length === 1) warnings.push(`"${name}" cabe em 1 módulo, mas a base de 1 módulo ainda não tem modelo 3D: usamos a de 2 módulos.`);
    const sets = bases.map((b) => { const ms = mods.slice(i, i + b); i += b; while (ms.length < b) ms.push(newMod()); return { base: b, modules: ms }; });
    mods.forEach((m) => { const ps = m.slots.filter(Boolean).map((id) => cat[id]); const free = 187.37 - ps.reduce((t, p) => t + p.d, 0); if (new Set(ps.map((p) => p.frac)).size > 1 && free < 0.5) tight++; });
    kits.push({ name, pieces: items.length, moduleCount: mods.length, sets });
  }
  if (tight) warnings.push(`${tight} módulo(s) combinam frações diferentes com folga menor que 0,5 mm: a MAD.U precisa confirmar o encaixe físico.`);
  const ok = [...perLine.values()].filter((x) => x.status === 'ok');
  const totals = { kits: kits.length, sets: kits.reduce((t, k) => t + k.sets.length, 0), modules: kits.reduce((t, k) => t + k.sets.reduce((u, s) => u + s.base, 0), 0),
    modulesUsed: kits.reduce((t, k) => t + k.moduleCount, 0), pieces: ok.reduce((t, x) => t + x.pieces.length, 0), ampoules: ok.reduce((t, x) => t + x.qty, 0) };
  return { kits, perLine, totals, pending, warnings };
}
