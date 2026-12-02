// Validação geométrica de encaixe. Pura (sem DOM/Three) para ser testável em Node.
import { MODULE, TOL, ALLOW_MIXED_FRACTIONS, FRACTIONS } from './config.js';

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
    const cap = capacityFor(piece);
    return no(
      `Módulo cheio: ${cap} × ${fmt(piece.d)} mm = ${fmt(cap * piece.d, 1)} mm de ${fmt(MODULE.innerD, 1)} mm úteis. ` +
      `Faltam apenas ${fmt(Math.max(0, MODULE.innerD - used), 1)} mm e a peça precisa de ${fmt(piece.d)} mm.`, { axis: 'd', used, short: `Módulo cheio (${cap} × ${fmt(piece.d)} mm)` });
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

/** Primeiro slot livre do módulo para a peça (ou -1). */
export function nextFreeSlot(mod, frac) {
  const n = slotCount(frac);
  for (let i = 0; i < n; i++) if (!mod.slots[i]) return i;
  return -1;
}
