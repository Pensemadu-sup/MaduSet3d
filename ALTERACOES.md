# MAD.U SET 3D — alterações (formato Ctrl+F / DE / PARA)

Os arquivos já alterados estão nas mesmas pastas desta entrega (`js/`, `css/`, `index.html`). Se preferir editar à mão, siga abaixo. `expand.js` foi reescrito: substitua o arquivo inteiro. `data.js` não muda.


---
## js/config.js

### js/config.js · alteração 1

**Ctrl+F: procure** `// Combinar frações diferentes no MESMO módulo? Nos GLBs originais isso nunca ac`

**DE:**
```js
// Combinar frações diferentes no MESMO módulo? Nos GLBs originais isso nunca acontece
// e o catálogo prevê uma peça "Divisória" que não foi enviada. Mantido desligado até confirmação.
export const ALLOW_MIXED_FRACTIONS = false;
```
**PARA:**
```js
// Combinar frações diferentes no MESMO módulo: vale a SOMA das profundidades (ex.: 2 × 1/6 no lugar de 1 × 1/3;
// 1/3 + 1/2 juntos). O catálogo prevê uma peça "Divisória" que não foi enviada: o espaço que sobra fica vazio.
// Para voltar à regra antiga (uma fração por módulo), troque para false.
export const ALLOW_MIXED_FRACTIONS = true;
```


---
## js/compat.js

### js/compat.js · alteração 1

**Ctrl+F: procure** `import { MODULE, TOL, ALLOW_MIXED_FRACTIONS, FRACTIONS } from './config.js';`

**DE:**
```js
import { MODULE, TOL, ALLOW_MIXED_FRACTIONS, FRACTIONS } from './config.js';
```
**PARA:**
```js
import { MODULE, TOL, ALLOW_MIXED_FRACTIONS, FRACTIONS, MAX_SLOTS } from './config.js';
```

### js/compat.js · alteração 2

**Ctrl+F: procure** `const cap = capacityFor(piece);`

**DE:**
```js
    const cap = capacityFor(piece);
    return no(
      `Módulo cheio: ${cap} × ${fmt(piece.d)} mm = ${fmt(cap * piece.d, 1)} mm de ${fmt(MODULE.innerD, 1)} mm úteis. ` +
      `Faltam apenas ${fmt(Math.max(0, MODULE.innerD - used), 1)} mm e a peça precisa de ${fmt(piece.d)} mm.`, { axis: 'd', used, short: `Módulo cheio (${cap} × ${fmt(piece.d)} mm)` });
```
**PARA:**
```js
    const free = Math.max(0, MODULE.innerD - used);
    return no(
      `Sem espaço: restam ${fmt(free, 1)} mm de ${fmt(MODULE.innerD, 1)} mm úteis e a peça precisa de ${fmt(piece.d)} mm.`,
      { axis: 'd', used, free, short: `Precisa de ${fmt(piece.d)} mm; restam ${fmt(free, 1)} mm` });
```

### js/compat.js · alteração 3

**Ctrl+F: procure** `/** Primeiro slot livre do módulo para a peça (ou -1). */`

**DE:**
```js
/** Primeiro slot livre do módulo para a peça (ou -1). */
export function nextFreeSlot(mod, frac) {
  const n = slotCount(frac);
  for (let i = 0; i < n; i++) if (!mod.slots[i]) return i;
```
**PARA:**
```js
/** Profundidade livre do módulo (mm). */
export const freeDepth = (mod, catalog) => MODULE.innerD - usedDepth(mod, catalog);

/** Primeiro índice livre do módulo (ou -1). A posição física NÃO depende do índice: ver layoutModule. */
export function nextFreeSlot(mod) {
  for (let i = 0; i < MAX_SLOTS; i++) if (!mod.slots[i]) return i;
```

### js/compat.js · alteração 4

**Ctrl+F: procure** ``

**DE:** (nada; é uma inclusão logo DEPOIS dessa linha)

**PARA:** cole depois da linha encontrada:
```js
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

```


---
## js/ui.js

### js/ui.js · alteração 1

**Ctrl+F: procure** `import { canPlace, fmt } from './compat.js';`

**DE:**
```js
import { canPlace, fmt } from './compat.js';
```
**PARA:**
```js
import { canPlace, fmt, fitsInFree, fracSummary } from './compat.js';
```

### js/ui.js · alteração 2

**Ctrl+F: procure** `const swatchStyle = (c) => c.stripe`

**DE:**
```js
const swatchStyle = (c) => c.stripe
```
**PARA:**
```js
export const swatchStyle = (c) => c.stripe
```

### js/ui.js · alteração 3

**Ctrl+F: procure** `return `<div class="depth" role="img" aria-label="Ocupação do módulo"><div class`

**DE:**
```js
  return `<div class="depth" role="img" aria-label="Ocupação do módulo"><div class="bar">${segs}<i class="free" style="flex:${Math.max(0, total - used)}"></i></div>
    <small>${fmt(used, 1)} de ${fmt(total, 1)} mm de profundidade útil · livre ${fmt(Math.max(0, total - used), 1)} mm</small></div>`;
```
**PARA:**
```js
  const fit = fitsInFree(m, cat), freeMm = Math.max(0, total - used);
  const fitTxt = !used ? '' : fit.length ? `Ainda cabe no espaço livre: ${fit.map((x) => `até ${x.n} × ${x.frac}`).join(' · ')}` : freeMm > 0.05 ? `A sobra de ${fmt(freeMm, 1)} mm é pequena demais para qualquer Open Set.` : 'Módulo completo.';
  return `<div class="depth" role="img" aria-label="Ocupação do módulo"><div class="bar">${segs}<i class="free" style="flex:${Math.max(0, total - used)}"></i></div>
    <small>${fmt(used, 1)} de ${fmt(total, 1)} mm de profundidade útil · livre ${fmt(freeMm, 1)} mm</small>${fitTxt ? `<small class="fit">${fitTxt}</small>` : ''}</div>`;
```

### js/ui.js · alteração 4

**Ctrl+F: procure** `const chips = s.modules.map((mm, i) => `<button class="chip ${i === mi ? 'on' : `

**DE:**
```js
  const chips = s.modules.map((mm, i) => `<button class="chip ${i === mi ? 'on' : ''}" data-act="selmod" data-i="${i}">${moduleLabel(i, n)}<small>${mm.slots.filter(Boolean).length ? mm.frac + ' · ' + mm.slots.filter(Boolean).length : 'vazio'}</small></button>`).join('');
```
**PARA:**
```js
  const chips = s.modules.map((mm, i) => `<button class="chip ${i === mi ? 'on' : ''}" data-act="selmod" data-i="${i}">${moduleLabel(i, n)}<small>${fracSummary(mm, cat) || 'vazio'}</small></button>`).join('');
```

### js/ui.js · alteração 5

**Ctrl+F: procure** `<b>${esc(p.model)}</b><span>${esc(p.desc)}</span><small>${fmt(p.w)} × ${fmt(p.d)`

**DE:** (nada; é uma inclusão logo DEPOIS dessa linha)

**PARA:** cole depois da linha encontrada:
```js
        ${repl === null && r.ok && m.slots.some(Boolean) ? `<small class="left">Sobram ${fmt(r.detail.free, 1)} mm neste módulo</small>` : ''}
```

### js/ui.js · alteração 6

**Ctrl+F: procure** `const why = new Map(); Object.values(cat).forEach((p) => { const r = canPlace(m,`

**DE:**
```js
  const why = new Map(); Object.values(cat).forEach((p) => { const r = canPlace(m, p, cat, repl); if (!r.ok && !why.has(r.detail?.axis)) why.set(r.detail?.axis, r.reason); });
  const whyBox = why.size ? `<div class="note why-box">${ico.lock}<span><b>Por que algumas peças não cabem neste módulo</b><br>${[...why.values()].map(esc).join('<br>')}<br><i>Ao adicionar, o sistema usa outro módulo com espaço ou amplia a base.</i></span></div>` : '';
```
**PARA:**
```js
  const blocked = Object.values(cat).filter((p) => !canPlace(m, p, cat, repl).ok);
  const freeNow = Math.max(0, MODULE.innerD - m.slots.reduce((t, id, i) => t + (id && i !== repl ? cat[id].d : 0), 0));
  const whyBox = blocked.length ? `<div class="note why-box">${ico.lock}<span><b>Espaço livre neste módulo: ${fmt(freeNow, 1)} mm</b><br>${blocked.length} Open Set(s) precisam de mais profundidade e não cabem aqui.<br><i>Ao adicionar, o sistema procura outro módulo com espaço ou amplia a base.</i></span></div>` : '';
```

### js/ui.js · alteração 7

**Ctrl+F: procure** `${repl !== null ? `<div class="sel"><span>Peça selecionada: <b>${esc(cat[m.slots`

**DE:**
```js
  ${repl !== null ? `<div class="sel"><span>Peça selecionada: <b>${esc(cat[m.slots[repl]].model)} ${cat[m.slots[repl]].frac}</b></span><button data-act="remove">Remover</button></div>` : ''}
```
**PARA:**
```js
  ${repl !== null ? `<div class="sel"><span>Peça selecionada: <b>${esc(cat[m.slots[repl]].model)} ${cat[m.slots[repl]].frac}</b></span><button class="danger" data-act="remove">Excluir peça</button></div>` : ''}
```


---
## js/main.js

### js/main.js · alteração 1

**Ctrl+F: procure** `import { canPlace, nextFreeSlot, slotCount, fmt } from './compat.js';`

**DE:**
```js
import { canPlace, nextFreeSlot, slotCount, fmt } from './compat.js';
```
**PARA:**
```js
import { canPlace, nextFreeSlot, fmt } from './compat.js';
```

### js/main.js · alteração 2

**Ctrl+F: procure** `let tt; function toast(msg, kind = '') { const t = $('#toast'); t.textContent = `

**DE:**
```js
let tt; function toast(msg, kind = '') { const t = $('#toast'); t.textContent = msg; t.className = 'show ' + kind; clearTimeout(tt); tt = setTimeout(() => (t.className = ''), 3800); }
```
**PARA:**
```js
let tt; function toast(msg, kind = '', action = null) {
  const t = $('#toast'); t.textContent = msg;
  if (action) { const b = document.createElement('button'); b.type = 'button'; b.className = 'tact'; b.textContent = action.label; b.onclick = () => { clearTimeout(tt); t.className = ''; action.fn(); }; t.append(' ', b); }
  t.className = 'show ' + kind + (action ? ' act' : ''); clearTimeout(tt); tt = setTimeout(() => (t.className = ''), action ? 7000 : 3800);
}
const snap = () => ({ base: state.base, selection: state.selection && { ...state.selection }, modules: state.modules.map((m) => ({ frac: m.frac, slots: [...m.slots], colors: [...m.colors] })) });
async function restore(b) { state.modules = b.modules; await applyBase(b.base); state.selection = b.selection; commit(); toast('Exclusão desfeita.', 'ok'); }
```

### js/main.js · alteração 3

**Ctrl+F: procure** `const others = m.slots.filter((x, i) => x && i !== slot).length;`

**DE:**
```js
  const others = m.slots.filter((x, i) => x && i !== slot).length;
  let si = slot ?? null;
  if (!m.frac || others === 0) { // módulo vazio (ou só com a peça trocada): a fração passa a ser a da nova peça
    if (m.frac && m.frac !== p.frac) { m.slots.fill(null); m.colors.fill(null); si = null; }
    m.frac = p.frac;
  }
  if (si === null) si = nextFreeSlot(m, p.frac);
  if (si < 0 || si >= slotCount(p.frac)) { if (!silent) toast('Módulo cheio.', 'err'); return false; }
```
**PARA:**
```js
  const si = slot ?? nextFreeSlot(m);
  if (si < 0) { if (!silent) toast('Este módulo já tem o máximo de peças.', 'err'); return false; }
```

### js/main.js · alteração 4

**Ctrl+F: procure** `toast(`${c} peça(s) em ${ok} módulo(s)` + (skip ? `; ${skip} ignorado(s) por inc`

**DE:**
```js
    toast(`${c} peça(s) em ${ok} módulo(s)` + (skip ? `; ${skip} ignorado(s) por incompatibilidade de fração ou espaço.` : '.'), skip ? '' : 'ok'); commit(); },
  remove: async () => { const s = state.selection; if (!s || s.slot === null) return; const m = state.modules[s.mod]; m.slots[s.slot] = null; m.colors[s.slot] = null; if (!m.slots.some(Boolean)) m.frac = null; state.selection = { mod: s.mod, slot: null }; commit(); await shrink(); },
```
**PARA:**
```js
    toast(`${c} peça(s) em ${ok} módulo(s)` + (skip ? `; ${skip} ignorado(s) por falta de espaço.` : '.'), skip ? '' : 'ok'); commit(); },
  remove: async () => {
    const s = state.selection; if (!s || s.slot === null || !state.modules[s.mod].slots[s.slot]) return;
    const before = snap(), m = state.modules[s.mod], p = catalog[m.slots[s.slot]], from = state.base;
    m.slots[s.slot] = null; m.colors[s.slot] = null; if (!m.slots.some(Boolean)) m.frac = null;
    state.selection = { mod: s.mod, slot: null }; commit(); await shrink();
    toast(`${p.model} ${p.frac} excluída` + (state.base !== from ? ` · base reduzida para ${state.base} módulos.` : '.'), '', { label: 'Desfazer', fn: () => restore(before) });
  },
  deselect: () => { const s = state.selection; if (s) { state.selection = { mod: s.mod, slot: null }; commit(); } },
```

### js/main.js · alteração 5

**Ctrl+F: procure** `const inp = $('#eng'); if (inp) inp.oninput = () => { state.engraving = inp.valu`

**DE:**
```js
  const inp = $('#eng'); if (inp) inp.oninput = () => { state.engraving = inp.value; $('#engc').textContent = `${inp.value.length}/${ENGRAVING.maxChars}`; viewer.setEngraving(state.engraving); };
```
**PARA:**
```js
  renderSelbar();
  const inp = $('#eng'); if (inp) inp.oninput = () => { state.engraving = inp.value; $('#engc').textContent = `${inp.value.length}/${ENGRAVING.maxChars}`; viewer.setEngraving(state.engraving); };
}
const TRASH = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5M7 7v4M9 7v4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/** Barra de ação sobre o 3D: aparece ao selecionar uma peça (etapas 2 a 4), com o botão Excluir bem visível. */
function renderSelbar() {
  const bar = $('#selbar'); const s = state.selection; const id = state.base && s && s.slot !== null ? state.modules[s.mod]?.slots[s.slot] : null;
  if (!id || state.step < 2 || state.step > 4) { bar.hidden = true; return; }
  const p = catalog[id], c = UI.colorOf(state.modules[s.mod].colors[s.slot]);
  bar.hidden = false;
  bar.innerHTML = `<span class="sb-dot" style="${UI.swatchStyle(c)}"></span><span class="sb-t"><b>${p.model} · ${p.frac}</b><small>${UI.moduleLabel(s.mod, state.modules.length)} · ${fmt(p.d)} mm</small></span>`
    + `<button class="sb-del" type="button" data-act="remove" aria-label="Excluir esta peça">${TRASH}Excluir</button><button class="sb-x" type="button" data-act="deselect" aria-label="Fechar seleção">✕</button>`;
```

### js/main.js · alteração 6

**Ctrl+F: procure** `document.addEventListener('click', (e) => { const el = e.target.closest('[data-a`

**DE:** (nada; é uma inclusão logo DEPOIS dessa linha)

**PARA:** cole depois da linha encontrada:
```js
  document.addEventListener('keydown', (e) => {
    if (e.target.closest('input,textarea') || state.step > 4 || state.selection?.slot == null) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); A.remove(); } else if (e.key === 'Escape') A.deselect();
  });
```


---
## js/viewer.js

### js/viewer.js · alteração 1

**Ctrl+F: procure** `import { slotOffsets } from './compat.js';`

**DE:**
```js
import { slotOffsets } from './compat.js';
```
**PARA:**
```js
import { layoutModule } from './compat.js';
```

### js/viewer.js · alteração 2

**Ctrl+F: procure** `const [cx, cz] = this.layout[w.mi]; m.position.set(cx, 0, cz + slotOffsets(w.fra`

**DE:**
```js
          const [cx, cz] = this.layout[w.mi]; m.position.set(cx, 0, cz + slotOffsets(w.frac)[w.si]);
```
**PARA:**
```js
          const [cx, cz] = this.layout[w.mi]; const off = layoutModule(state.modules[w.mi], this.catalog).offs[w.si] ?? 0; m.position.set(cx, 0, cz + off);
```

### js/viewer.js · alteração 3

**Ctrl+F: procure** `for (const [k, m] of this.pieces) { // reposiciona (a base pode ter mudado de la`

**DE:**
```js
    for (const [k, m] of this.pieces) { // reposiciona (a base pode ter mudado de layout) e repinta
      const w = want.get(k); if (!w) continue;
      const [cx, cz] = this.layout[w.mi]; m.userData.tx = cx; m.userData.tz = cz + slotOffsets(w.frac)[w.si];
```
**PARA:**
```js
    const lays = state.modules.map((mm) => layoutModule(mm, this.catalog));
    for (const [k, m] of this.pieces) { // reposiciona (a base pode ter mudado de layout) e repinta
      const w = want.get(k); if (!w) continue;
      const [cx, cz] = this.layout[w.mi]; m.userData.tx = cx; m.userData.tz = cz + (lays[w.mi].offs[w.si] ?? 0);
```

### js/viewer.js · alteração 4

**Ctrl+F: procure** `const m = state.modules[s.mod];`

**DE:**
```js
    const m = state.modules[s.mod];
    if (m.frac) {   // guias dos slots livres
      const d = FRACTIONS[m.frac].depth;
      slotOffsets(m.frac).forEach((off, i) => {
        if (m.slots[i]) return;
        const hw = 69.41 / 2 - 0.6, hd = d / 2 - 0.6;
        const pts = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd], [-hw, -hd]].map(([x, z]) => new THREE.Vector3(x, 0, z));
        const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: SEL, dashSize: 3, gapSize: 2.2 }));
        l.computeLineDistances(); l.position.set(cx, TOP_Y - 3, cz + off); this.ghosts.add(l);
      });
```
**PARA:**
```js
    const lay = layoutModule(state.modules[s.mod], this.catalog);
    const minD = Math.min(...Object.values(FRACTIONS).map((f) => f.depth));
    if (lay.to - lay.from >= minD - 0.1) {   // guia pontilhada do espaço livre do módulo
      const hw = 69.41 / 2 - 0.6, hd = (lay.to - lay.from) / 2 - 0.6;
      const pts = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd], [-hw, -hd]].map(([x, z]) => new THREE.Vector3(x, 0, z));
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: SEL, dashSize: 3, gapSize: 2.2 }));
      l.computeLineDistances(); l.position.set(cx, TOP_Y - 3, cz + (lay.from + lay.to) / 2); this.ghosts.add(l);
```


---
## index.html

### index.html · alteração 1

**Ctrl+F: procure** `<div id="modbadge" class="modbadge" aria-live="polite"></div>`

**DE:** (nada; é uma inclusão logo DEPOIS dessa linha)

**PARA:** cole depois da linha encontrada:
```html
      <div id="selbar" class="selbar" role="toolbar" aria-label="Peça selecionada" hidden></div>
```


---
## css/styles.css

### css/styles.css · alteração 1

**Ctrl+F: procure** ``

**DE:** (nada; é uma inclusão logo DEPOIS dessa linha)

**PARA:** cole depois da linha encontrada:
```css
/* peça selecionada: barra de ação sobre o 3D (excluir bem visível) */
.selbar{position:absolute;left:50%;bottom:44px;transform:translateX(-50%);display:flex;align-items:center;gap:12px;max-width:calc(100% - 24px);padding:8px 8px 8px 14px;border-radius:999px;background:rgba(255,255,255,.96);color:#1E1B1F;box-shadow:0 12px 32px rgba(30,20,10,.28);z-index:4;animation:sbin .22s ease-out}
.selbar[hidden]{display:none}
.sb-dot{width:22px;height:22px;border-radius:50%;box-shadow:0 0 0 1.5px #d8cbc3;flex:none}
.sb-t{display:flex;flex-direction:column;line-height:1.2;min-width:0} .sb-t b{font-size:13px;white-space:nowrap} .sb-t small{font-size:11px;color:#6c6269;white-space:nowrap}
.sb-del{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 16px;border-radius:999px;background:var(--err);color:#fff;font-weight:600;font-size:13px;flex:none;transition:background .2s,transform .15s}
.sb-del:hover{background:#8f1d17} .sb-del:active{transform:scale(.97)} .sb-del svg{width:16px;height:16px}
.sb-x{width:44px;height:44px;border-radius:50%;font-size:16px;color:#6c6269;flex:none} .sb-x:hover{background:#efe5df}
@keyframes sbin{from{opacity:0;transform:translate(-50%,10px)}}
.sel button.danger{background:var(--err);border-color:var(--err);color:#fff} .sel button.danger:hover{background:#8f1d17;border-color:#8f1d17}
#toast.act{pointer-events:auto} .tact{margin-left:10px;padding:6px 14px;border-radius:999px;background:rgba(255,255,255,.18);font-weight:600;min-height:36px;border:1.5px solid currentColor}
.depth small{display:block} .depth small.fit{margin-top:2px;color:var(--lilac-d)} .card small.left{color:var(--ok);font-weight:500}
@media (max-width:900px){.selbar{bottom:64px;left:8px;right:8px;transform:none;justify-content:space-between;border-radius:22px;padding-left:12px;animation:none}}

```
