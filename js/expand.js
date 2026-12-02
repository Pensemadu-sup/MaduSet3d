// Expansão/redução automática da estrutura. Lógica pura (testável em Node).
import { BASES } from './config.js';
import { canPlace, nextFreeSlot, freeDepth } from './compat.js';

export const nextBase = (n) => BASES.find((b) => b > n) ?? null;

/** Menor base disponível que comporta `count` módulos. */
export const baseFor = (count) => BASES.find((b) => b >= count) ?? null;

/**
 * Escolhe o módulo onde a peça cabe (regra: soma das profundidades, frações podem se misturar).
 * Ordem: o módulo preferido (o selecionado); depois, entre os módulos que já têm peças, o de encaixe mais justo
 * (menor sobra); por último, módulos vazios. Retorna índice ou -1.
 */
export function findTarget(modules, piece, catalog, preferred = null) {
  const ok = (i) => canPlace(modules[i], piece, catalog).ok && nextFreeSlot(modules[i]) >= 0;
  if (preferred !== null && modules[preferred] && ok(preferred)) return preferred;
  let best = -1, bestLeft = Infinity;
  for (let i = 0; i < modules.length; i++) {
    if (!ok(i)) continue;
    const empty = !modules[i].slots.some(Boolean);
    const left = freeDepth(modules[i], catalog) - piece.d + (empty ? 1000 : 0);
    if (left < bestLeft) { bestLeft = left; best = i; }
  }
  return best;
}

/** Quantidade mínima de módulos para manter as peças (índice do último módulo ocupado + 1). */
export const usedModules = (modules) => {
  let last = -1; modules.forEach((m, i) => { if (m.slots.some(Boolean)) last = i; }); return last + 1;
};

/** Base-alvo após remover peças: nunca abaixo da base inicial escolhida pelo cliente. */
export const shrinkTarget = (modules, initialBase) => baseFor(Math.max(initialBase, usedModules(modules)));

const clone = (m) => ({ frac: m.frac, slots: [...m.slots], colors: [...m.colors], texts: [...(m.texts || m.slots.map(() => ''))] });

/**
 * Tenta esvaziar os últimos módulos realocando suas peças em módulos anteriores com espaço.
 * Só devolve a nova distribuição se isso reduzir a base. Não altera nenhuma peça: só muda em qual módulo ela está.
 */
export function compact(modules, catalog, initialBase) {
  const m = modules.map(clone);
  for (;;) {
    const used = usedModules(m); if (used <= 1) break;
    const L = used - 1, head = m.slice(0, L), items = [];
    m[L].slots.forEach((id, i) => { if (id) items.push({ id, color: m[L].colors[i], text: m[L].texts[i] }); });
    const trial = head.map(clone); let ok = true;
    for (const it of items) {
      const p = catalog[it.id]; const t = findTarget(trial, p, catalog, null);
      if (t < 0) { ok = false; break; }
      const mod = trial[t], si = nextFreeSlot(mod);
      if (si < 0) { ok = false; break; }
      mod.slots[si] = it.id; mod.colors[si] = it.color; mod.texts[si] = it.text;
    }
    if (!ok) break;
    for (let i = 0; i < L; i++) m[i] = trial[i];
    m[L] = { frac: null, slots: m[L].slots.map(() => null), colors: m[L].colors.map(() => null), texts: m[L].slots.map(() => '') };
  }
  const target = shrinkTarget(m, initialBase);
  return target !== null && target < modules.length ? { modules: m, target } : null;
}
