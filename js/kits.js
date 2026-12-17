// Pedido em kits (módulos encostados + as peças deles). Lógica pura.
import { dimsLabel } from './juntar.js';
/** Todos os kits do pedido: o kit ativo é o estado atual (plan.sets[idx] pode estar desatualizado). */
export function allKits(state) {
  const cur = { base: state.base, cells: state.cells, modules: state.modules };
  const p = state.plan;
  return p ? p.sets.map((s, i) => (i === p.idx ? cur : s)) : [cur];
}
/** 'módulo solto' | 'formato especial' | 'base padrão' */
export function kitNote(kit) {
  if (kit.base === 1) return 'módulo solto';
  return kit.cells ? 'formato especial' : 'base padrão';
}
/** Rótulo do kit na tela: 'Kit 1', 'Kit 2'… */
export const kitLabel = (i) => `Kit ${i + 1}`;
/** Linha de resumo do kit: "Kit 2 · 5 módulos · 36,2 × 19,3 cm, formato especial". */
export const kitLine = (kit, i) => (kit.base === 1
  ? `${kitLabel(i)} · 1 módulo · módulo solto`
  : `${kitLabel(i)} · ${kit.base} módulos · ${dimsLabel(kit.base, kit.cells)}`);
