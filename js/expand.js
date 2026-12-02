// Expansão/redução automática da estrutura. Lógica pura (testável em Node).
import { BASES } from './config.js';
import { canPlace, nextFreeSlot, slotCount } from './compat.js';

export const nextBase = (n) => BASES.find((b) => b > n) ?? null;

/** Menor base disponível que comporta `count` módulos. */
export const baseFor = (count) => BASES.find((b) => b >= count) ?? null;

/**
 * Escolhe o módulo onde a peça cabe. Ordem: o preferido, depois módulos que já usam a mesma
 * fração e têm vaga, depois módulos vazios. Retorna índice ou -1.
 */
export function findTarget(modules, piece, catalog, preferred = null) {
  const ok = (i) => canPlace(modules[i], piece, catalog).ok && nextFreeSlot(modules[i], piece.frac) >= 0;
  if (preferred !== null && modules[preferred] && ok(preferred)) return preferred;
  for (let i = 0; i < modules.length; i++) if (modules[i].frac === piece.frac && ok(i)) return i;
  for (let i = 0; i < modules.length; i++) if (!modules[i].frac && ok(i)) return i;
  return -1;
}

/** Quantidade mínima de módulos para manter as peças (índice do último módulo ocupado + 1). */
export const usedModules = (modules) => {
  let last = -1; modules.forEach((m, i) => { if (m.slots.some(Boolean)) last = i; }); return last + 1;
};

/** Base-alvo após remover peças: nunca abaixo da base inicial escolhida pelo cliente. */
export const shrinkTarget = (modules, initialBase) => baseFor(Math.max(initialBase, usedModules(modules)));

const clone = (m) => ({ frac: m.frac, slots: [...m.slots], colors: [...m.colors] });

/**
 * Tenta esvaziar os últimos módulos realocando suas peças em módulos anteriores com espaço
 * (mesma fração ou vazios). Só devolve a nova distribuição se isso reduzir a base.
 * Não altera nenhuma peça: só muda em qual módulo/slot ela está.
 */
export function compact(modules, catalog, initialBase) {
  const m = modules.map(clone);
  for (;;) {
    const used = usedModules(m); if (used <= 1) break;
    const L = used - 1, head = m.slice(0, L), items = [];
    m[L].slots.forEach((id, i) => { if (id) items.push({ id, color: m[L].colors[i] }); });
    const trial = head.map(clone); let ok = true;
    for (const it of items) {
      const p = catalog[it.id]; const t = findTarget(trial, p, catalog, null);
      if (t < 0) { ok = false; break; }
      const mod = trial[t]; if (!mod.frac) mod.frac = p.frac;
      const si = mod.slots.findIndex((x, i) => !x && i < (p.frac === mod.frac ? slotCountOf(mod.frac) : 0));
      if (si < 0) { ok = false; break; }
      mod.slots[si] = it.id; mod.colors[si] = it.color;
    }
    if (!ok) break;
    for (let i = 0; i < L; i++) m[i] = trial[i];
    m[L] = { frac: null, slots: m[L].slots.map(() => null), colors: m[L].colors.map(() => null) };
  }
  const target = shrinkTarget(m, initialBase);
  return target !== null && target < modules.length ? { modules: m, target } : null;
}
import { slotCount as slotCountOf } from './compat.js';
