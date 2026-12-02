// Gravação do nome na faixa superior de cada Open Set (vista de cima = lado -Z, a faixa livre acima dos furos).
// Tudo aqui é provisório: o texto diminui para caber e só AVISA se a fonte ficar pequena; não existe limite fixo.
import { ENGRAVING } from './config.js';

const areas = new Map();
/** Faixa livre acima dos furos, nas coordenadas locais da peça (mm): {w, h, cz}. null se não houver espaço. */
export function engraveArea(p) {
  if (areas.has(p.id)) return areas.get(p.id);
  let minY = Infinity;
  for (const path of p.holePaths || []) for (const m of path.matchAll(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g)) minY = Math.min(minY, +m[2]);
  const mg = ENGRAVING.margin, z0 = -p.d / 2 + mg, z1 = minY - mg;
  const a = Number.isFinite(minY) && z1 - z0 > 2 ? { w: p.w - 2 * (mg + 1.5), h: z1 - z0, cz: (z0 + z1) / 2 } : null;
  areas.set(p.id, a); return a;
}

let ctx;
/** Largura (mm) de um texto na fonte da gravação com corpo `fs` mm. */
export function measureMm(s, fs) {
  if (!ctx) { ctx = document.createElement('canvas').getContext('2d'); ctx.font = '700 100px Poppins, system-ui, sans-serif'; }
  return (ctx.measureText(s).width / 100) * fs;
}

/** Decide linhas e corpo da fonte: 1 linha, ou 2 linhas quebrando no espaço que equilibra melhor. */
export function layoutText(text, area, measure = measureMm) {
  const t = (text || '').trim().replace(/\s+/g, ' ');
  if (!t || !area) return null;
  const { maxFontMm, minFontMm, maxLines, lineGap } = ENGRAVING;
  let best = { lines: [t], fs: Math.min(maxFontMm, area.h / lineGap, area.w / Math.max(measure(t, 1), 1e-6)) };
  if (maxLines >= 2 && t.includes(' ')) {
    let sp = null;
    for (let i = 1; i < t.length - 1; i++) if (t[i] === ' ') {
      const a = t.slice(0, i), b = t.slice(i + 1), w = Math.max(measure(a, 1), measure(b, 1));
      if (!sp || w < sp.w) sp = { a, b, w };
    }
    if (sp) { const fs = Math.min(maxFontMm, area.h / (2 * lineGap), area.w / Math.max(sp.w, 1e-6)); if (fs > best.fs) best = { lines: [sp.a, sp.b], fs }; }
  }
  return { ...best, ok: best.fs >= minFontMm, chars: t.length };
}

/** Estimativa de caracteres legíveis na fonte mínima (só orientação, não é limite). */
export function engraveCapacity(area, measure = measureMm) {
  if (!area) return 0;
  const { minFontMm, maxLines, lineGap, sampleChars } = ENGRAVING;
  const avg = measure(sampleChars, 1) / sampleChars.length;
  const lines = maxLines >= 2 && area.h >= 2 * minFontMm * lineGap ? 2 : 1;
  return Math.floor((area.w / (avg * minFontMm)) * lines * 0.92);
}
export const lumaOf = (hex) => { const n = parseInt(hex.slice(1), 16); return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; };
