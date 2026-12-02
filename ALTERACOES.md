# MAD.U SET 3D — alterações (formato Ctrl+F / DE / PARA)

Estas alterações são sobre a versão anterior que enviei (a das 3 mudanças de encaixe/excluir). Os arquivos já alterados estão nas pastas desta entrega. Se preferir editar à mão: **arquivos novos, copie inteiros:** `js/engrave.js`, `js/planner.js`, `js/form.js`. **Substitua inteiros:** `js/expand.js`, `js/compat.js`. `js/data.js` não muda. Os demais, siga abaixo.


---
## js/config.js

### js/config.js · alteração 1

**Ctrl+F: procure** `export const ENGRAVING = { maxChars: 24, provisional: true };`

**DE:**
```js
export const ENGRAVING = { maxChars: 24, provisional: true };
```
**PARA:**
```js
// Gravação do nome na faixa superior de cada Open Set (vista de cima). TUDO provisório (a MAD.U ainda não confirmou):
// não há limite de caracteres; o texto diminui para caber (até 2 linhas) e o sistema só avisa se a fonte ficar pequena.
export const ENGRAVING = { provisional: true, margin: 1.2, maxFontMm: 5, minFontMm: 2.2, maxLines: 2, lineGap: 1.12, sampleChars: 'Dipirona sódica 500 mg' };
// Destino do pedido do assistente "Montar pela minha lista". Preencha quando houver: endpoint (POST JSON) e/ou WhatsApp (somente números, com DDI).
export const ASSISTANT = { endpoint: '', whatsapp: '', email: '' };
```


---
## js/ui.js

### js/ui.js · alteração 1

**Ctrl+F: procure** `import { findTarget, nextBase } from './expand.js';`

**DE:** (nada; é uma inclusão logo DEPOIS dessa linha)

**PARA:** cole depois da linha encontrada:
```js
import { engraveArea, layoutText, engraveCapacity } from './engrave.js';
```

### js/ui.js · alteração 2

**Ctrl+F: procure** `export function stepEngrave(s) {`

**DE:**
```js
export function stepEngrave(s) {
  return `<h2>Gravação personalizada</h2><p class="lead">Digite o texto que será gravado no seu MAD.U SET. Ele aparece na hora no modelo 3D.</p>
  <label class="fld" for="eng"><span>Texto da gravação</span><input id="eng" type="text" maxlength="${ENGRAVING.maxChars}" value="${esc(s.engraving)}" placeholder="Ex.: LABORATÓRIO CENTRAL" autocomplete="off"><em id="engc">${s.engraving.length}/${ENGRAVING.maxChars}</em></label>
  <div class="note warn">${ico.lock}<span><b>Posição provisória.</b> Os GLBs não trazem a área de gravação. O texto está na face frontal da base, em capitais. Preciso do local, da fonte e do limite de caracteres reais para fechar esta etapa.</span></div>`;
```
**PARA:**
```js
export function engraveHint(p, text) {
  const area = engraveArea(p);
  if (!area) return 'Esta peça não tem faixa livre para gravação.';
  const t = (text || '').trim();
  if (!t) return `Faixa de ${fmt(area.w, 0)} × ${fmt(area.h, 1)} mm · cabem cerca de ${engraveCapacity(area)} caracteres legíveis (estimativa)`;
  const L = layoutText(t, area);
  return L.ok ? `${t.length} caracteres · fonte ≈ ${fmt(L.fs, 1)} mm${L.lines.length > 1 ? ' · 2 linhas' : ''}` : `<span class="warn">Texto longo: a fonte ficaria em ≈ ${fmt(L.fs, 1)} mm. Vai para o 3D, mas pode ficar pequena demais para ler.</span>`;
}
export function stepEngrave(s, a, cat) {
  const placed = [];
  s.modules.forEach((m, mi) => m.slots.forEach((id, si) => { if (id) placed.push({ mi, si, id }); }));
  if (!placed.length) return `<h2>Gravação personalizada</h2><p class="lead">Adicione ao menos um Open Set na etapa anterior.</p><button class="pri" data-act="goto" data-step="2">Voltar aos Open Sets</button>`;
  const sel = s.selection && s.selection.slot !== null ? s.selection : null;
  const rows = placed.map((p) => { const pc = cat[p.id], m = s.modules[p.mi], t = m.texts?.[p.si] || '', on = sel && sel.mod === p.mi && sel.slot === p.si;
    return `<div class="eg ${on ? 'on' : ''}"><button class="eg-h" type="button" data-act="selpiece" data-mi="${p.mi}" data-si="${p.si}"><i style="${swatchStyle(colorOf(m.colors[p.si]))}"></i><b>${esc(pc.model)} · ${pc.frac}</b><small>${moduleLabel(p.mi, s.modules.length)}</small></button>
      <input type="text" id="eg-${p.mi}-${p.si}" data-eng="${p.mi}:${p.si}" value="${esc(t)}" placeholder="Ex.: FENTANILA 0,05 mg/ml" autocomplete="off" aria-label="Gravação de ${esc(pc.model)} ${pc.frac}">
      <span class="egh">${engraveHint(pc, t)}</span></div>`; }).join('');
  return `<h2>Gravação personalizada</h2><p class="lead">Escreva o nome de cada Open Set (por exemplo, o medicamento). O texto aparece na faixa superior da peça, vista de cima. Não há limite de caracteres: o texto diminui para caber.</p>
  <div class="eglist">${rows}</div>
  <div class="note warn">${ico.lock}<span><b>Medidas provisórias.</b> A faixa é a área livre acima dos furos de cada peça. A MAD.U ainda precisa confirmar a área real, a fonte e o limite de caracteres.</span></div>`;
```

### js/ui.js · alteração 3

**Ctrl+F: procure** `const n = s.modules.length; const rows = []; let total = 0;`

**DE:**
```js
  const n = s.modules.length; const rows = []; let total = 0;
  s.modules.forEach((m, mi) => m.slots.forEach((id, si) => { if (!id) return; const p = cat[id]; total++;
    rows.push(`<tr><td>${moduleLabel(mi, n)}</td><td><b>${esc(p.model)}</b> ${p.frac}<small>${esc(p.desc)}</small></td><td>${fmt(p.w)} × ${fmt(p.d)} × ${fmt(p.h)}</td><td><i class="dot" style="${swatchStyle(colorOf(m.colors[si]))}"></i>${colorOf(m.colors[si]).name}</td></tr>`); }));
```
**PARA:**
```js
  const n = s.modules.length; const rows = []; let total = 0, engraved = 0;
  s.modules.forEach((m, mi) => m.slots.forEach((id, si) => { if (!id) return; const p = cat[id]; total++; if ((m.texts?.[si] || '').trim()) engraved++;
    rows.push(`<tr><td>${moduleLabel(mi, n)}</td><td><b>${esc(p.model)}</b> ${p.frac}<small>${esc(p.desc)}</small></td><td>${fmt(p.w)} × ${fmt(p.d)} × ${fmt(p.h)}</td><td><i class="dot" style="${swatchStyle(colorOf(m.colors[si]))}"></i>${colorOf(m.colors[si]).name}</td><td>${esc(m.texts?.[si] || '—')}</td></tr>`); }));
```

### js/ui.js · alteração 4

**Ctrl+F: procure** `<dl class="kv"><div><dt>Base</dt><dd>${s.base} módulos · ${bs.catalog}${s.initia`

**DE:**
```js
  <dl class="kv"><div><dt>Base</dt><dd>${s.base} módulos · ${bs.catalog}${s.initialBase !== s.base ? `<small>escolhida: ${s.initialBase} · ampliada para ${s.base}</small>` : ''}</dd></div><div><dt>Open Sets</dt><dd>${total} ${total === 1 ? 'peça' : 'peças'}</dd></div><div><dt>Gravação</dt><dd>${s.engraving ? esc(s.engraving.toUpperCase()) : '—'}</dd></div></dl>
  ${total ? `<div class="tw"><table><thead><tr><th>Módulo</th><th>Open Set</th><th>Medidas (mm)</th><th>Cor</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>` : '<p class="lead">Nenhum Open Set adicionado ainda.</p>'}
```
**PARA:**
```js
  <dl class="kv"><div><dt>Base</dt><dd>${s.base} módulos · ${bs.catalog}${s.initialBase !== s.base ? `<small>escolhida: ${s.initialBase} · ampliada para ${s.base}</small>` : ''}</dd></div><div><dt>Open Sets</dt><dd>${total} ${total === 1 ? 'peça' : 'peças'}</dd></div><div><dt>Gravações</dt><dd>${engraved} ${engraved === 1 ? 'peça' : 'peças'}</dd></div></dl>
  ${total ? `<div class="tw"><table><thead><tr><th>Módulo</th><th>Open Set</th><th>Medidas (mm)</th><th>Cor</th><th>Gravação</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>` : '<p class="lead">Nenhum Open Set adicionado ainda.</p>'}
```


---
## js/main.js

### js/main.js · alteração 1

**Ctrl+F: procure** `import * as UI from './ui.js';`

**DE:** (nada; é uma inclusão logo DEPOIS dessa linha)

**PARA:** cole depois da linha encontrada:
```js
import { initAssistant } from './form.js';
```

### js/main.js · alteração 2

**Ctrl+F: procure** `const state = { base: null, initialBase: null, modules: [], selection: null, act`

**DE:**
```js
const state = { base: null, initialBase: null, modules: [], selection: null, activeColor: 'laranja', step: 1, engraving: '', snapshot: null };
let catalog, viewer;
const newModule = () => ({ frac: null, slots: Array(6).fill(null), colors: Array(6).fill(null) });
```
**PARA:**
```js
const state = { base: null, initialBase: null, modules: [], selection: null, activeColor: 'laranja', step: 1, snapshot: null };
let catalog, viewer;
const newModule = () => ({ frac: null, slots: Array(6).fill(null), colors: Array(6).fill(null), texts: Array(6).fill('') });
```

### js/main.js · alteração 3

**Ctrl+F: procure** `const snap = () => ({ base: state.base, selection: state.selection && { ...state`

**DE:**
```js
const snap = () => ({ base: state.base, selection: state.selection && { ...state.selection }, modules: state.modules.map((m) => ({ frac: m.frac, slots: [...m.slots], colors: [...m.colors] })) });
```
**PARA:**
```js
const snap = () => ({ base: state.base, selection: state.selection && { ...state.selection }, modules: state.modules.map((m) => ({ frac: m.frac, slots: [...m.slots], colors: [...m.colors], texts: [...m.texts] })) });
```

### js/main.js · alteração 4

**Ctrl+F: procure** `commit();`

**DE:** (nada; é uma inclusão logo DEPOIS dessa linha)

**PARA:** cole depois da linha encontrada:
```js
}
/** Carrega no configurador um set calculado pelo assistente ({base, modules}). */
async function loadPlan(set) {
  state.initialBase = set.base;
  state.modules = set.modules.map((m) => ({ frac: null, slots: [...m.slots], colors: [...m.colors], texts: [...m.texts] }));
  state.selection = { mod: 0, slot: null };
  await applyBase(set.base); go(2, true);
```

### js/main.js · alteração 5

**Ctrl+F: procure** `m.slots[s.slot] = null; m.colors[s.slot] = null; if (!m.slots.some(Boolean)) m.f`

**DE:**
```js
    m.slots[s.slot] = null; m.colors[s.slot] = null; if (!m.slots.some(Boolean)) m.frac = null;
```
**PARA:**
```js
    m.slots[s.slot] = null; m.colors[s.slot] = null; m.texts[s.slot] = ''; if (!m.slots.some(Boolean)) m.frac = null;
```

### js/main.js · alteração 6

**Ctrl+F: procure** `state.modules = state.modules.map(newModule); await applyBase(state.initialBase)`

**DE:**
```js
    state.modules = state.modules.map(newModule); await applyBase(state.initialBase); state.engraving = ''; state.selection = { mod: 0, slot: null }; state.activeColor = 'laranja'; go(2, true); toast('Montagem reiniciada.'); },
```
**PARA:**
```js
    state.modules = state.modules.map(newModule); await applyBase(state.initialBase); state.selection = { mod: 0, slot: null }; state.activeColor = 'laranja'; go(2, true); toast('Montagem reiniciada.'); },
```

### js/main.js · alteração 7

**Ctrl+F: procure** `modules: state.modules.map((m, i) => ({ index: i + 1, fraction: m.frac, items: m`

**DE:**
```js
    modules: state.modules.map((m, i) => ({ index: i + 1, fraction: m.frac, items: m.slots.map((id, si) => id && { openSet: id, model: catalog[id].model, fraction: catalog[id].frac, sizeMm: [catalog[id].w, catalog[id].d, catalog[id].h], color: m.colors[si] }).filter(Boolean) })),
    engraving: state.engraving || null, engravingPositionConfirmed: !ENGRAVING.provisional };
```
**PARA:**
```js
    modules: state.modules.map((m, i) => ({ index: i + 1, fraction: m.frac, items: m.slots.map((id, si) => id && { openSet: id, model: catalog[id].model, fraction: catalog[id].frac, sizeMm: [catalog[id].w, catalog[id].d, catalog[id].h], color: m.colors[si], engraving: m.texts?.[si] || null }).filter(Boolean) })),
    engravingAreaConfirmed: !ENGRAVING.provisional };
```

### js/main.js · alteração 8

**Ctrl+F: procure** `if (step === 4) viewer.setView('front'); else if (step === 5) { viewer.setView('`

**DE:**
```js
  if (step === 4) viewer.setView('front'); else if (step === 5) { viewer.setView('persp'); }
```
**PARA:**
```js
  if (step === 4) viewer.setView('top'); else if (step === 5) { viewer.setView('persp'); }
```

### js/main.js · alteração 9

**Ctrl+F: procure** `const inp = $('#eng'); if (inp) inp.oninput = () => { state.engraving = inp.valu`

**DE:**
```js
  const inp = $('#eng'); if (inp) inp.oninput = () => { state.engraving = inp.value; $('#engc').textContent = `${inp.value.length}/${ENGRAVING.maxChars}`; viewer.setEngraving(state.engraving); };
```
**PARA:**
```js
  const onRow = body.querySelector('.eg.on'); if (onRow && state.step === 4) onRow.scrollIntoView({ block: 'nearest' });
```

### js/main.js · alteração 10

**Ctrl+F: procure** `function commit() { render(); viewer.sync(state); viewer.setEngraving(state.engr`

**DE:**
```js
function commit() { render(); viewer.sync(state); viewer.setEngraving(state.engraving, !!state.base); }
```
**PARA:**
```js
function commit() { render(); viewer.sync(state); }
```

### js/main.js · alteração 11

**Ctrl+F: procure** `document.fonts?.ready?.then(() => viewer.setEngraving(state.engraving));`

**DE:**
```js
    document.fonts?.ready?.then(() => viewer.setEngraving(state.engraving));
```
**PARA:**
```js
    document.fonts?.ready?.then(() => viewer.invalidateText(state));
    initAssistant({ catalog, loadPlan, button: $('#openAssist') });
```

### js/main.js · alteração 12

**Ctrl+F: procure** `if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); A.remove(`

**DE:** (nada; é uma inclusão logo DEPOIS dessa linha)

**PARA:** cole depois da linha encontrada:
```js
  });
  const body = $('#panelBody');   // gravação: digitar não re-renderiza o painel (mantém o foco)
  body.addEventListener('input', (e) => {
    const k = e.target.dataset?.eng; if (!k) return; const [mi, si] = k.split(':').map(Number), m = state.modules[mi];
    m.texts[si] = e.target.value; viewer.sync(state); e.target.parentElement.querySelector('.egh').innerHTML = UI.engraveHint(catalog[m.slots[si]], e.target.value);
  });
  body.addEventListener('focusin', (e) => {
    const k = e.target.dataset?.eng; if (!k) return; const [mi, si] = k.split(':').map(Number);
    if (state.selection?.mod === mi && state.selection?.slot === si) return;
    state.selection = { mod: mi, slot: si }; viewer.sync(state); renderSelbar();
    body.querySelectorAll('.eg').forEach((r) => r.classList.toggle('on', r.contains(e.target)));
```


---
## js/viewer.js

### js/viewer.js · alteração 1

**Ctrl+F: procure** `import { MODULE, COLORS, BASE_COLOR, FRACTIONS } from './config.js';`

**DE:**
```js
import { MODULE, COLORS, BASE_COLOR, FRACTIONS } from './config.js';
```
**PARA:**
```js
import { MODULE, COLORS, BASE_COLOR, FRACTIONS, ENGRAVING } from './config.js';
import { engraveArea, layoutText, measureMm, lumaOf } from './engrave.js';
```

### js/viewer.js · alteração 2

**Ctrl+F: procure** `state.modules.forEach((m, mi) => m.slots.forEach((id, si) => { if (id) want.set(`

**DE:**
```js
    state.modules.forEach((m, mi) => m.slots.forEach((id, si) => { if (id) want.set(`${mi}:${si}`, { id, color: m.colors[si], mi, si, frac: m.frac }); }));
```
**PARA:**
```js
    state.modules.forEach((m, mi) => m.slots.forEach((id, si) => { if (id) want.set(`${mi}:${si}`, { id, color: m.colors[si], mi, si, frac: m.frac, text: m.texts?.[si] || '' }); }));
```

### js/viewer.js · alteração 3

**Ctrl+F: procure** `mesh.material = this.colorMat(w.color, sel);`

**DE:** (nada; é uma inclusão logo DEPOIS dessa linha)

**PARA:** cole depois da linha encontrada:
```js
    this.applyText(mesh, w);
```

### js/viewer.js · alteração 4

**Ctrl+F: procure** `/* ---------- gravação ---------- */`

**DE:**
```js
  /* ---------- gravação ---------- */
  setEngraving(text, enabled = true) {
    if (this.engrave) { this.root.remove(this.engrave); this.engrave.geometry.dispose(); this.engrave.material.map?.dispose(); this.engrave.material.dispose(); this.engrave = null; }
    const t = (text || '').trim(); if (!t || !enabled || !this.baseN) return;
    const maxW = Math.min(this.bounds.w - 14, 170), H = 9;
    const cv = document.createElement('canvas'); cv.width = 1536; cv.height = Math.round(1536 * H / maxW);
    const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height);
    let fs = cv.height * 0.72; g.font = `700 ${fs}px Poppins, system-ui, sans-serif`;
    const tw = g.measureText(t.toUpperCase()).width; if (tw > cv.width * 0.96) fs *= (cv.width * 0.96) / tw;
    g.font = `700 ${fs}px Poppins, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(40,36,42,0.78)'; g.fillText(t.toUpperCase(), cv.width / 2, cv.height / 2 + fs * 0.04);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const wCm = Math.min(maxW, (g.measureText(t.toUpperCase()).width / cv.width) * maxW + 4);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(maxW, H), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
    const zFront = this.bounds.cz + this.bounds.d / 2 + 0.08;
    mesh.position.set(this.bounds.cx, MOD_Y, zFront); this.root.add(mesh); this.engrave = mesh;
```
**PARA:**
```js
  /* ---------- gravação (texto na faixa superior de cada peça, vista de cima) ---------- */
  invalidateText(state) { this.fontRev = (this.fontRev || 0) + 1; return this.sync(state); }
  applyText(mesh, w) {
    const key = `${(w.text || '').trim()}|${w.color}|${this.fontRev || 0}`;
    if (mesh.userData.txtKey === key) return; mesh.userData.txtKey = key;
    if (mesh.userData.txt) { const o = mesh.userData.txt; mesh.remove(o); o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); mesh.userData.txt = null; }
    const p = this.catalog[w.id], area = engraveArea(p), L = area && layoutText(w.text, area, measureMm); if (!L) return;
    const PX = 28, cw = Math.round(area.w * PX), ch = Math.round(area.h * PX), cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
    const g = cv.getContext('2d'), c = COLORS.find((x) => x.id === w.color) || COLORS[0];
    g.font = `700 ${L.fs * PX}px Poppins, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = lumaOf(c.hex) < 0.5 ? 'rgba(255,255,255,0.93)' : 'rgba(35,30,36,0.88)';
    const lh = L.fs * ENGRAVING.lineGap * PX, y0 = ch / 2 - ((L.lines.length - 1) * lh) / 2;
    L.lines.forEach((s, i) => g.fillText(s, cw / 2, y0 + i * lh + L.fs * PX * 0.04));
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(area.w, area.h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    plane.rotation.x = -Math.PI / 2; plane.position.set(0, mesh.geometry.boundingBox.max.y + 0.05, area.cz); plane.raycast = () => {};
    mesh.add(plane); mesh.userData.txt = plane;
```


---
## index.html

### index.html · alteração 1

**Ctrl+F: procure** `<span id="count" class="count"></span>`

**DE:** (nada; é uma inclusão logo DEPOIS dessa linha)

**PARA:** cole depois da linha encontrada:
```html
    <button id="openAssist" class="pri sm" type="button">Montar pela minha lista</button>
```

### index.html · alteração 2

**Ctrl+F: procure** `</main>`

**DE:** (nada; é uma inclusão logo DEPOIS dessa linha)

**PARA:** cole depois da linha encontrada:
```html
  <dialog id="assist" class="assist" aria-labelledby="as-title"></dialog>
```


---
## css/styles.css

### css/styles.css · alteração 1

**Ctrl+F: procure** ``

**DE:** (nada; é uma inclusão logo DEPOIS dessa linha)

**PARA:** cole depois da linha encontrada:
```css
/* gravação por peça */
.eglist{display:grid;gap:10px;margin:8px 0 4px}
.eg{background:var(--surface-2);border:2px solid transparent;border-radius:14px;padding:10px 12px;display:grid;gap:6px;transition:border-color .2s}
.eg.on{border-color:var(--lilac);background:var(--surface)}
.eg-h{display:grid;grid-template-columns:22px 1fr auto;gap:10px;align-items:center;text-align:left;font-size:13px;min-height:36px}
.eg-h i{width:20px;height:20px;border-radius:50%;box-shadow:0 0 0 1.5px var(--line)} .eg-h small{color:var(--muted);font-size:11px}
.eg input{width:100%;padding:12px 14px;border-radius:12px;border:2px solid var(--line);background:var(--surface);font-size:15px;font-weight:600;min-height:46px}
.eg input:focus{outline:none;border-color:var(--lilac)} .egh{font-size:11.5px;color:var(--muted);line-height:1.4} .egh .warn{color:var(--err)}

/* assistente: montar pela lista */
.pri.sm{min-height:40px;padding:6px 16px;font-size:13px;background:var(--orange);color:#1E1B1F}
.pri.sm:hover:not(:disabled){background:var(--lilac);color:#fff}
.assist{border:0;padding:0;width:min(920px,calc(100vw - 24px));max-height:calc(100dvh - 24px);border-radius:28px;background:var(--surface);color:var(--text);box-shadow:0 30px 80px rgba(20,10,0,.45);overflow:hidden}
.assist::backdrop{background:rgba(30,20,40,.55);backdrop-filter:blur(3px)}
.assist[open]{display:flex} .as{display:flex;flex-direction:column;width:100%;max-height:calc(100dvh - 24px)}
.as-h{display:flex;justify-content:space-between;gap:16px;padding:22px 24px 12px} .as-h h2{margin:0 0 4px;font-size:24px;letter-spacing:-.03em} .as-h p{margin:0;color:var(--muted);font-size:14px;line-height:1.5}
.x{width:40px;height:40px;border-radius:50%;color:var(--muted);flex:none} .x:hover{background:var(--surface-2);color:var(--text)} .x.big{width:44px;height:44px;font-size:18px}
.as-scroll{flex:1;overflow:auto;padding:4px 24px 16px}
.as-f{display:flex;gap:12px;justify-content:space-between;align-items:center;flex-wrap:wrap;padding:14px 24px calc(16px + env(safe-area-inset-bottom));border-top:1px solid var(--line)}
.as-fr{display:flex;gap:8px;flex-wrap:wrap} .as-live{font-size:13px;color:var(--muted)} .as-live b{color:var(--text)} .as-live .err{color:var(--err)}
.as-tools{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 14px} .filebtn{cursor:pointer;display:inline-flex;align-items:center}
.rows{list-style:none;margin:0;padding:0;display:grid;gap:14px}
.row{background:var(--surface-2);border-radius:20px;padding:16px;display:grid;gap:12px}
.r-top{display:grid;grid-template-columns:30px 1.1fr 1fr 40px;gap:12px;align-items:end} .r-n{display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:var(--lilac);color:#fff;font-size:12px;font-weight:600;align-self:center;margin-top:20px}
.r-mid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;align-items:start}
.f{display:grid;gap:6px;min-width:0} .f>span{font-size:12.5px;font-weight:500}
.f input,.step input{width:100%;padding:12px 14px;border-radius:12px;border:2px solid var(--line);background:var(--surface);font-size:15px;min-height:48px}
.f input:focus,.step input:focus{outline:none;border-color:var(--lilac)} .f input[aria-invalid="true"]{border-color:var(--err)}
.seg{display:flex;flex-wrap:wrap;gap:6px} .sg,.ch{min-height:44px;padding:8px 14px;border-radius:999px;border:2px solid var(--line);background:var(--surface);font-size:13px;font-weight:500;transition:border-color .15s,background .15s}
.sg:hover,.ch:hover{border-color:var(--text)} .sg.on,.ch.on{background:var(--lilac);border-color:var(--lilac);color:#fff}
.chips2{display:flex;flex-wrap:wrap;gap:6px} .ch{min-width:48px;display:inline-flex;align-items:baseline;justify-content:center;gap:2px;padding:8px 10px} .ch small{font-size:10px;opacity:.8}
.step{display:flex;gap:6px;align-items:center} .step button{width:44px;height:44px;border-radius:50%;border:2px solid var(--line);font-size:20px;flex:none} .step button:hover{border-color:var(--text)} .step input{text-align:center;font-weight:600}
.help{margin:0;font-size:12px;color:var(--muted);line-height:1.4} .err{font-style:normal;font-size:12px;color:var(--err)} em.err,em.help{font-style:normal}
.more summary{cursor:pointer;font-size:13px;color:var(--lilac-d);min-height:36px;display:flex;align-items:center} .r-more{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;padding-top:6px}
.dotc{width:30px;height:30px;border-radius:50%;box-shadow:0 0 0 1.5px var(--line);border:3px solid var(--surface-2)} .dotc.on{box-shadow:0 0 0 3px var(--lilac)}
.r-res{margin:0;font-size:12.5px;color:var(--ok);min-height:1em} .r-res:empty{display:none}
.add{margin:14px 0 4px;width:100%;min-height:52px;border-radius:18px;border:2px dashed var(--lilac);color:var(--lilac-d);font-weight:600;font-size:14px} .add:hover{background:rgba(123,117,177,.12)}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:6px 0 16px} .kpis div{background:var(--surface-2);border-radius:16px;padding:14px;text-align:center} .kpis b{display:block;font-size:30px;letter-spacing:-.04em;line-height:1} .kpis span{font-size:12px;color:var(--muted)}
.kits{list-style:none;margin:0 0 16px;padding:0;display:grid;gap:10px} .kit{background:var(--surface-2);border-radius:18px;padding:14px 16px;display:grid;gap:10px} .kit>div:first-child{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap} .kit span{color:var(--muted);font-size:13px}
.sets{display:flex;flex-wrap:wrap;gap:8px} .setb{display:grid;gap:2px;text-align:left;padding:12px 16px;border-radius:16px;background:var(--surface);border:2px solid var(--line);min-height:64px} .setb:hover{border-color:var(--lilac)} .setb b{font-size:14px} .setb small{color:var(--muted);font-size:11.5px} .setb span{font-size:12px;color:var(--lilac-d);font-weight:600}
.cust{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-bottom:10px} .cust .wide{grid-column:1/-1}
.chk{display:flex;gap:10px;align-items:flex-start;font-size:13px;line-height:1.4;min-height:44px} .chk input{width:22px;height:22px;margin-top:0;flex:none;accent-color:var(--lilac)}
.msg{min-height:1.4em;margin:8px 0 0;font-size:13px} .msg.err{color:var(--err)} .msg.ok{color:var(--ok)}
@media (max-width:700px){.assist{width:100vw;max-height:100dvh;border-radius:0;height:100dvh} .as{max-height:100dvh} .r-top{grid-template-columns:30px 1fr 40px} .r-top .f-str{grid-column:2/3;grid-row:2} .kpis{grid-template-columns:repeat(2,1fr)} .as-f{flex-direction:column;align-items:stretch} .as-fr{justify-content:stretch} .as-fr>*{flex:1}}

```
