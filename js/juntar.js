// Juntar dois sets em uma base só. O resultado precisa ser uma base que a MAD.U fabrica (config.js: BASES).
import { BASES } from './config.js';

/** Formato da base na grade: até 4 módulos = 1 fileira; de 6 em diante = 2 fileiras. */
const shape = (n) => { const rows = n > 4 ? 2 : 1; return { rows, cols: n / rows }; };
const byShape = new Map(BASES.map((n) => { const s = shape(n); return [`${s.rows}x${s.cols}`, n]; }));

/** Formas possíveis ao juntar `na` (em cima / à esquerda) com `nb`: [{ base, modo: 'lado' | 'cima' }]. Lista vazia = não dá. */
export function joinShape(na, nb) {
  const A = shape(na), B = shape(nb), out = [];
  if (A.rows === B.rows) { const n = byShape.get(`${A.rows}x${A.cols + B.cols}`); if (n) out.push({ base: n, modo: 'lado' }); }
  if (A.cols === B.cols) { const n = byShape.get(`${A.rows + B.rows}x${A.cols}`); if (n) out.push({ base: n, modo: 'cima' }); }
  return out;
}

/** Junta os módulos na ordem de leitura da base nova (linha por linha, de cima para baixo). */
export function joinModules(modsA, na, modsB, nb, modo) {
  if (modo === 'cima') return [...modsA, ...modsB];
  const A = shape(na), B = shape(nb), out = [];
  for (let r = 0; r < A.rows; r++) out.push(...modsA.slice(r * A.cols, (r + 1) * A.cols), ...modsB.slice(r * B.cols, (r + 1) * B.cols));
  return out;
}
