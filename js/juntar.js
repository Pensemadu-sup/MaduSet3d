// Juntar sets e montar formatos livres (ex.: L). Cada módulo ocupa uma casa [coluna, fileira] numa grade.
// Quando as casas formam uma base que a MAD.U fabrica (config.js: BASES), voltamos ao modelo padrão dela.
import { BASES, BASE_DIMS } from './config.js';

/** Formato da base padrão: até 4 módulos = 1 fileira; de 6 em diante = 2 fileiras. */
const shape = (n) => { const rows = n > 4 ? 2 : 1; return { rows, cols: n / rows }; };
/** Casas da base padrão, na ordem de leitura (fileira por fileira). */
export const standardCells = (n) => { const { cols } = shape(n); return Array.from({ length: n }, (_, i) => [i % cols, Math.floor(i / cols)]); };
const cellsOf = (s) => s.cells || standardCells(s.base);

/**
 * Se as casas formam uma base fabricada, devolve { base, cells: null } com os módulos na ordem dela.
 * Senão, devolve { base, cells } (formato livre), com as casas começando em [0, 0].
 */
export function normalize({ cells, modules }) {
  const minC = Math.min(...cells.map((c) => c[0])), minR = Math.min(...cells.map((c) => c[1]));
  const idx = cells.map((_, i) => i).sort((i, j) => cells[i][1] - cells[j][1] || cells[i][0] - cells[j][0]);
  const n = cells.length, std = BASES.includes(n) ? standardCells(n) : null;
  const sorted = idx.map((i) => [cells[i][0] - minC, cells[i][1] - minR]);
  if (std && sorted.every((c, k) => c[0] === std[k][0] && c[1] === std[k][1])) return { base: n, cells: null, modules: idx.map((i) => modules[i]) };
  return { base: n, cells: cells.map(([c, r]) => [c - minC, r - minR]), modules };
}

/** Junta A e B. 'cima' = B embaixo de A (alinhado à esquerda); 'lado' = B à direita de A (alinhado em cima). */
export function joinSets(a, b, modo) {
  const ca = cellsOf(a), cb = cellsOf(b);
  const maxC = Math.max(...ca.map((c) => c[0])), maxR = Math.max(...ca.map((c) => c[1]));
  const minCb = Math.min(...cb.map((c) => c[0])), minRb = Math.min(...cb.map((c) => c[1]));
  const moved = cb.map(([c, r]) => (modo === 'cima' ? [c - minCb, r - minRb + maxR + 1] : [c - minCb + maxC + 1, r - minRb]));
  return normalize({ cells: [...ca, ...moved], modules: [...a.modules, ...b.modules] });
}

/** Medidas para mostrar: catálogo da MAD.U (base padrão) ou a caixa que envolve o formato livre. */
export function dimsLabel(n, cells) {
  if (!cells) return BASE_DIMS[n]?.catalog ?? '';
  const cols = Math.max(...cells.map((c) => c[0])) + 1, rows = Math.max(...cells.map((c) => c[1])) + 1;
  const f = (v) => v.toFixed(1).replace('.', ',');
  return `${f(cols * 7.24)} × ${f(rows * 19.3)} cm, formato especial`;
}
