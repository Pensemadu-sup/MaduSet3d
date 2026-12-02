// Validação geométrica de encaixe. Pura (sem DOM/Three) para ser testável em Node.
import { MODULE, TOL, ALLOW_MIXED_FRACTIONS, FRACTIONS, MAX_SLOTS } from './config.js';

export const fmt = (n, d = 2) => n.toFixed(d).replace('.', ',');

/** Estado de um módulo: { frac: '1/3'|'1/5'|null, slots: [pieceId|null, ...] } */
export function usedDepth(mod, catalog) {
  return mod.slots.reduce((s, id) => s + (id ? catalog[id].d : 0), 0);
}
export function capacityFor(piece) {
  return Math.floor((MODULE.innerD + TOL) / piece.d);
}

/**
 * Pode `piece` ser colocada no módulo `mod`? Retorna {ok, reason, detail}.
 * `replaceIndex`: se informado, a peça nesse slot é desconsiderada (troca).
 */
export function canPlace(mod, piece, catalog, replaceIndex = null) {
  // 1) largura: a peça precisa caber na largura externa do módulo (encaixe lateral nas paredes)
  if (piece.w > MODULE.outerW - TOL) {
    return no(`Largura da peça (${fmt(piece.w)} mm) maior que o módulo (${fmt(MODULE.outerW)} mm).`, { axis: 'w', short: 'Larga demais para o módulo' });
  }
  const others = mod.slots.map((id, i) => (i === replaceIndex ? null : id)).filter(Boolean);
  // 2) fração: sem mistura dentro do módulo (a menos que liberado em config)
  if (!ALLOW_MIXED_FRACTIONS && others.length) {
    const f = catalog[others[0]].frac;
    if (f !== piece.frac) {
      const used = others.reduce((s, id) => s + catalog[id].d, 0);
      return no(
        `Este módulo já usa peças ${f} (${others.length} × ${fmt(catalog[others[0]].d)} = ${fmt(used)} mm de ${fmt(MODULE.innerD)} mm). ` +
        `Peças ${piece.frac} medem ${fmt(piece.d)} mm de profundidade e não completam o módulo junto com as ${f}. ` +
        `Esvazie o módulo para trocar de fração.`, { axis: 'mix', used, short: `Módulo já usa ${f}` });
    }
  }
  // 3) profundidade: soma das profundidades ≤ cavidade útil
  const used = others.reduce((s, id) => s + catalog[id].d, 0);
  if (used + piece.d > MODULE.innerD + TOL) {
    const free = Math.max(0, MODULE.innerD - used);
    return no(
      `Sem espaço: restam ${fmt(free, 1)} mm de ${fmt(MODULE.innerD, 1)} mm úteis e a peça precisa de ${fmt(piece.d)} mm.`,
      { axis: 'd', used, free, short: `Precisa de ${fmt(piece.d)} mm; restam ${fmt(free, 1)} mm` });
  }
  return { ok: true, reason: '', detail: { used, free: MODULE.innerD - used - piece.d } };
}
const no = (reason, detail) => ({ ok: false, reason, detail });

/** Centros Z (relativos ao centro do módulo) dos slots de uma fração, medidos nos GLBs. */
export function slotOffsets(frac) {
  const { slots, pitch } = FRACTIONS[frac];
  return Array.from({ length: slots }, (_, i) => (i - (slots - 1) / 2) * pitch);
}
export const slotCount = (frac) => FRACTIONS[frac].slots;

/** Profundidade livre do módulo (mm). */
export const freeDepth = (mod, catalog) => MODULE.innerD - usedDepth(mod, catalog);

/** Primeiro índice livre do módulo (ou -1). A posição física NÃO depende do índice: ver layoutModule. */
export function nextFreeSlot(mod) {
  for (let i = 0; i < MAX_SLOTS; i++) if (!mod.slots[i]) return i;
  return -1;
}

/**
 * Posição das peças dentro do módulo: empilhadas em sequência ao longo de Z, na ordem dos índices,
 * sempre pelo passo medido nos GLBs de cada fração. Peça 1 começa onde começa no GLB original
 * (módulo cheio daquela fração), então módulos de uma fração só ficam idênticos ao original.
 * Retorna: offs[i] = centro Z da peça no índice i (null se vazio), from/to = trecho livre (Z), free = mm livres.
 */
export function layoutModule(mod, catalog) {
  const items = [];
  mod.slots.forEach((id, i) => { if (id) items.push({ id, i }); });
  const offs = Array(mod.slots.length).fill(null);
  if (!items.length) return { offs, from: -MODULE.innerD / 2, to: MODULE.innerD / 2, free: MODULE.innerD };
  const F = FRACTIONS[catalog[items[0].id].frac];
  let z = -(F.slots * F.pitch) / 2, used = 0;
  for (const { id, i } of items) {
    const p = catalog[id], pitch = FRACTIONS[p.frac].pitch;
    offs[i] = z + pitch / 2; z += pitch; used += p.d;
  }
  return { offs, from: z, to: MODULE.innerD / 2, free: MODULE.innerD - used };
}

/** O que ainda cabe no espaço livre: [{frac, n, depth}] com n = quantas peças dessa fração (isoladamente). */
export function fitsInFree(mod, catalog) {
  const free = freeDepth(mod, catalog), room = MAX_SLOTS - mod.slots.filter(Boolean).length;
  return Object.entries(FRACTIONS)
    .map(([frac, f]) => ({ frac, depth: f.depth, n: Math.min(Math.floor((free + TOL) / f.depth), room) }))
    .filter((x) => x.n > 0);
}

/** Texto curto do conteúdo do módulo: "1 × 1/3 + 1 × 1/2". */
export function fracSummary(mod, catalog) {
  const c = {}; mod.slots.forEach((id) => { if (id) { const f = catalog[id].frac; c[f] = (c[f] || 0) + 1; } });
  return Object.entries(c).map(([f, n]) => `${n} × ${f}`).join(' + ');
}
