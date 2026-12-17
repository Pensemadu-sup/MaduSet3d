import { loadCatalog } from './data.js';
import { Viewer } from './viewer.js';
import { canPlace, nextFreeSlot, fmt } from './compat.js';
import { joinSets, normalize, standardCells } from './juntar.js';
import { findTarget, nextBase, compact } from './expand.js';
import { COLORS, ENGRAVING, MODULE } from './config.js';
import * as UI from './ui.js';
import { initAssistant, sendConfig } from './form.js';
import { initMover } from './mover.js';
import { allKits, kitNote } from './kits.js';

const $ = (q) => document.querySelector(q);
const STEPS = ['Base', 'Open Sets', 'Cores', 'Gravação', 'Resumo'];
const state = { base: null, initialBase: null, modules: [], selection: null, activeColor: 'laranja', step: 1, snapshot: null, plan: null, cells: null };
let catalog, viewer, mover;
const newModule = () => ({ frac: null, slots: Array(6).fill(null), colors: Array(6).fill(null), texts: Array(6).fill('') });

/* ---------- toast ---------- */
let tt; function toast(msg, kind = '', action = null) {
  const t = $('#toast'); t.textContent = msg;
  if (action) { const b = document.createElement('button'); b.type = 'button'; b.className = 'tact'; b.textContent = action.label; b.onclick = () => { clearTimeout(tt); t.className = ''; action.fn(); }; t.append(' ', b); }
  t.className = 'show ' + kind + (action ? ' act' : ''); clearTimeout(tt); tt = setTimeout(() => (t.className = ''), action ? 7000 : 3800);
}
const snap = () => ({ base: state.base, cells: state.cells, selection: state.selection && { ...state.selection }, modules: state.modules.map((m) => ({ frac: m.frac, slots: [...m.slots], colors: [...m.colors], texts: [...m.texts] })) });
async function restore(b) { state.modules = b.modules; if (b.cells) await applyCells(b.cells); else await applyBase(b.base); state.selection = b.selection; commit(); toast('Exclusão desfeita.', 'ok'); }

/** Foto da vista superior (sem seleção), em PNG com o fundo laranja da MAD.U; a câmera volta como estava. */
async function topPhoto() {
  const v = viewer, pos = v.camera.position.clone(), tg = v.controls.target.clone(), view = v.currentView;
  await v.sync({ ...state, selection: null }); v.setView('top', false);
  const url = v.snapshot();
  v.camera.position.copy(pos); v.controls.target.copy(tg); v.controls.update(); v.currentView = view; v.sync(state);
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d');
  g.fillStyle = '#F39227'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0);
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  return new File([blob], 'madu-set-vista-superior.png', { type: 'image/png' });
}

/* ---------- ações ---------- */
async function applyBase(n) {
  const old = state.modules; state.base = n; state.cells = null;
  state.modules = Array.from({ length: n }, (_, i) => old[i] || newModule());
  const dropped = old.slice(n).reduce((a, m) => a + m.slots.filter(Boolean).length, 0);
  if (state.selection && state.selection.mod >= n) state.selection = null;
  $('#stage').classList.add('loading');
  try { await viewer.setBase(n); } catch (e) { console.error(e); toast('Não foi possível carregar o modelo 3D desta base.', 'err'); }
  $('#stage').classList.remove('loading');
  state.selection = state.selection || { mod: 0, slot: null };
  if (dropped) toast(`${dropped} peça(s) removida(s): a nova base tem menos módulos.`);
  commit();
}
/** Carrega no configurador um set calculado pelo assistente ({base, modules}). */
/** Formato livre (ex.: L): `cells` = [coluna, fileira] de cada módulo. */
async function applyCells(cells) {
  const old = state.modules; state.cells = cells; state.base = cells.length;
  state.modules = Array.from({ length: cells.length }, (_, i) => old[i] || newModule());
  if (state.selection && state.selection.mod >= cells.length) state.selection = null;
  $('#stage').classList.add('loading');
  try { await viewer.setCells(cells); } catch (e) { console.error(e); toast('Não foi possível montar o modelo 3D deste formato.', 'err'); }
  $('#stage').classList.remove('loading');
  state.selection = state.selection || { mod: 0, slot: null };
  commit();
}
/* Lista as formas de juntar cada par de kits. */
function drawJoin() {
  const p = state.plan, cur = (k) => (k === p.idx ? { base: state.base, cells: state.cells, modules: state.modules } : p.sets[k]), opts = [];
  for (let i = 0; i < p.sets.length; i++) for (let j = i + 1; j < p.sets.length; j++) for (const modo of ['cima', 'lado']) {
    const r = joinSets(cur(i), cur(j), modo);
    opts.push(`<button type="button" data-act="juntarpar" data-i="${i}" data-j="${j}" data-m="${modo}"><b>Kit ${i + 1} + Kit ${j + 1}</b><small>${modo === 'cima' ? `Kit ${j + 1} embaixo do Kit ${i + 1}` : `Kit ${j + 1} ao lado do Kit ${i + 1}`} · ${r.cells ? 'formato especial' : 'base padrão'} de ${r.base} módulos</small></button>`);
  }
  $('#joinpanel').innerHTML = `<p>Juntar em uma base só:</p>${opts.join('')}`;
}
async function loadPlan(set, plan) {
  state.plan = plan && plan.sets.length > 1 ? plan : null;   // vários sets no pedido: barra para alternar entre eles
  state.initialBase = set.base;
  state.modules = set.modules.map((m) => ({ frac: null, slots: [...m.slots], colors: [...m.colors], texts: [...m.texts] }));
  state.selection = { mod: 0, slot: null };
  if (set.cells) await applyCells(set.cells); else await applyBase(set.base);
  go(2, true);
}
/** Aplica a lista de kits (ordem de leitura) como pedido: o kit `idx` fica em edição; mantém a etapa atual. */
async function applyKits(kits, idx) {
  const step = state.step;
  await loadPlan(kits[idx], { sets: kits, idx });
  go(step, true);
}
const chooseBase = async (n) => { state.plan = null; state.initialBase = n; await applyBase(n); };
async function expandTo(nb) { const from = state.base; await applyBase(nb); toast(`Estrutura ampliada: ${from} → ${nb} módulos.`, 'ok'); pulse(); }
function pulse() { const b = $('#modbadge'); b.classList.add('grew'); setTimeout(() => b.classList.remove('grew'), 1600); }
async function shrink() {
  if (state.cells) return;   // formato livre não encolhe sozinho
  const r = compact(state.modules, catalog, state.initialBase); if (!r) return;
  const from = state.base; state.modules = r.modules; await applyBase(r.target);
  toast(`Estrutura reduzida: ${from} → ${r.target} módulos.`);
}
function place(mi, id, slot, silent = false) {
  const m = state.modules[mi], p = catalog[id];
  const r = canPlace(m, p, catalog, slot ?? null); if (!r.ok) { if (!silent) toast(r.reason, 'err'); return false; }
  const si = slot ?? nextFreeSlot(m);
  if (si < 0) { if (!silent) toast('Este módulo já tem o máximo de peças.', 'err'); return false; }
  m.slots[si] = id; if (!m.colors[si]) m.colors[si] = state.activeColor; return si;
}
const A = {
  base: (el) => chooseBase(+el.dataset.n),
  selmod: (el) => { state.selection = { mod: +el.dataset.i, slot: null }; commit(); },
  add: async (el) => {
    const p = catalog[el.dataset.id], sel = state.selection;
    if (sel && sel.slot !== null) { const si = place(sel.mod, p.id, sel.slot); if (si !== false) { state.selection = { mod: sel.mod, slot: null }; commit(); } return; }
    let t = findTarget(state.modules, p, catalog, sel?.mod ?? 0), grew = false;
    if (t < 0) {
      const nb = state.cells ? null : nextBase(state.base);
      if (!nb) { toast(state.cells ? 'Sem espaço nesta montagem: ela não amplia sozinha. Remova uma peça ou junte outro set.' : 'Capacidade máxima: 12 módulos. Remova uma peça para continuar.', 'err'); return; }
      const first = state.modules.length; await expandTo(nb); grew = true;
      t = findTarget(state.modules, p, catalog, first);
      if (t < 0) { toast('Não foi possível posicionar a peça.', 'err'); return; }
    }
    const si = place(t, p.id, null); if (si === false) return;
    state.selection = { mod: t, slot: null }; commit();
    if (!grew && sel && t !== sel.mod) toast(`Peça colocada no ${UI.moduleLabel(t, state.modules.length).toLowerCase()}, onde há espaço.`);
  },
  fill: (el) => { const mi = state.selection?.mod ?? 0; let c = 0; while (place(mi, el.dataset.id, null, true) !== false) c++; state.selection = { mod: mi, slot: null }; if (c) toast(`${c} peça(s) adicionada(s) ao módulo.`); commit(); },
  all: (el) => { let ok = 0, skip = 0, c = 0; state.modules.forEach((m, mi) => { if (!canPlace(m, catalog[el.dataset.id], catalog).ok) { skip++; return; } ok++; while (place(mi, el.dataset.id, null, true) !== false) c++; });
    toast(`${c} peça(s) em ${ok} módulo(s)` + (skip ? `; ${skip} ignorado(s) por falta de espaço.` : '.'), skip ? '' : 'ok'); commit(); },
  remove: async () => {
    const s = state.selection; if (!s || s.slot === null || !state.modules[s.mod].slots[s.slot]) return;
    const before = snap(), m = state.modules[s.mod], p = catalog[m.slots[s.slot]], from = state.base;
    m.slots[s.slot] = null; m.colors[s.slot] = null; m.texts[s.slot] = ''; if (!m.slots.some(Boolean)) m.frac = null;
    state.selection = { mod: s.mod, slot: null }; commit(); await shrink();
    toast(`${p.model} ${p.frac} excluída` + (state.base !== from ? ` · base reduzida para ${state.base} módulos.` : '.'), '', { label: 'Desfazer', fn: () => restore(before) });
  },
  deselect: () => { const s = state.selection; if (s) { state.selection = { mod: s.mod, slot: null }; commit(); } },
  clearmod: async () => { const s = state.selection; if (!s) return; Object.assign(state.modules[s.mod], newModule()); state.selection = { mod: s.mod, slot: null }; commit(); await shrink(); },
  goto: (el) => go(+el.dataset.step),
  color: (el) => { const id = el.dataset.c; state.activeColor = id; const s = state.selection; if (s && s.slot !== null) state.modules[s.mod].colors[s.slot] = id; else toast(`${COLORS.find((c) => c.id === id).name} será a cor das próximas peças.`); commit(); },
  colorscope: (el) => { const s = state.selection; const id = state.activeColor;
    state.modules.forEach((m, mi) => { if (el.dataset.scope === 'all' || (s && s.mod === mi)) m.slots.forEach((x, si) => { if (x) m.colors[si] = id; }); }); commit(); },
  selpiece: (el) => { state.selection = { mod: +el.dataset.mi, slot: +el.dataset.si }; const c = state.modules[state.selection.mod].colors[state.selection.slot]; if (c) state.activeColor = c; commit(); },
  delmod: async () => { const s = state.selection; if (!s || state.modules.length < 2) return;
    const before = snap(), i = s.mod, r = normalize({ cells: (state.cells || standardCells(state.base)).filter((_, k) => k !== i), modules: state.modules.filter((_, k) => k !== i) });
    state.modules = r.modules; state.initialBase = r.base; state.selection = { mod: 0, slot: null };
    if (r.cells) await applyCells(r.cells); else await applyBase(r.base);
    toast(`Módulo ${i + 1} excluído · ${r.base} módulos.`, '', { label: 'Desfazer', fn: () => restore(before) }); },
  mover: () => (mover.active ? mover.exit(true) : mover.enter()),
  moverdone: () => mover.exit(true),
  moverundo: () => mover.undo(),
  juntar: () => { const j = $('#joinpanel'); j.hidden = !j.hidden; if (!j.hidden) drawJoin(); },
  juntarpar: async (el) => { const p = state.plan, i = +el.dataset.i, j = +el.dataset.j; if (!p) return;
    p.sets[p.idx] = { base: state.base, cells: state.cells, modules: state.modules };
    const merged = joinSets(p.sets[i], p.sets[j], el.dataset.m);
    p.sets = p.sets.filter((_, k) => k !== j).map((x, k) => (k === i ? merged : x)); p.idx = i; $('#joinpanel').hidden = true;
    await loadPlan(merged, p); toast(`Kits juntados: ${merged.cells ? 'formato especial' : 'base'} de ${merged.base} módulos.`); },
  plan: async (el) => { const p = state.plan, i = +el.dataset.i; if (!p || i === p.idx) return;
    p.sets[p.idx] = { base: state.base, cells: state.cells, modules: state.modules }; p.idx = i; await loadPlan(p.sets[i], p); },
  home: (el) => { const has = state.modules.some((m) => m.slots.some(Boolean));
    if (has && el.dataset.arm !== '1') { const lbl = el.textContent; el.dataset.arm = '1'; el.textContent = 'Confirmar: apagar e voltar'; setTimeout(() => { el.dataset.arm = ''; if (el.isConnected) el.textContent = lbl; }, 3000); return; }
    el.dataset.arm = ''; viewer.clearAll(); viewer.baseN = null; $('#modbadge').innerHTML = '';
    Object.assign(state, { base: null, initialBase: null, modules: [], selection: null, activeColor: 'laranja', step: 1, snapshot: null, plan: null, cells: null }); commit(); },
  reset: async (el) => { if (el.dataset.arm !== '1') { const lbl = el.textContent; el.dataset.arm = '1'; el.textContent = 'Confirmar: apagar tudo'; setTimeout(() => { el.dataset.arm = ''; if (el.isConnected) el.textContent = lbl; }, 3000); return; }
    el.dataset.arm = '';
    state.modules = state.modules.map(newModule); await applyBase(state.initialBase); state.selection = { mod: 0, slot: null }; state.activeColor = 'laranja'; go(2, true); toast('Montagem reiniciada.'); },
  cart: () => { const payload = buildPayload(); window.dispatchEvent(new CustomEvent('madu:add-to-cart', { detail: payload }));
    if (window.MADU_CART && typeof window.MADU_CART.addItem === 'function') window.MADU_CART.addItem(payload);
    toast('Configuração pronta. A integração com o carrinho da loja ainda precisa ser conectada.', 'ok'); },
  whats: async () => {
    if (!allKits(state).some((k) => k.modules.some((m) => m.slots.some(Boolean)))) return;
    let photo = null; if (!state.plan) { try { photo = await topPhoto(); } catch (e) { console.error(e); } }   // a foto mostra um kit só: com vários kits, vai só a planilha
    sendConfig(state, (t, k, html) => toast(html ? t.replace(/<[^>]+>/g, '') : t, k), photo ? [photo] : []);
  },
  copy: async () => { const txt = JSON.stringify(buildPayload(), null, 2); try { await navigator.clipboard.writeText(txt); toast('Configuração copiada.', 'ok'); } catch { const ta = document.createElement('textarea'); ta.value = txt; document.body.append(ta); ta.select(); try { document.execCommand('copy'); toast('Configuração copiada.', 'ok'); } catch { toast('Não foi possível copiar automaticamente.', 'err'); } ta.remove(); } },
};
export function buildPayload() {
  return { schema: 'madu-set-config/1', base: { initialModules: state.initialBase, modules: state.base, expanded: state.base !== state.initialBase, cells: state.cells },
    modules: state.modules.map((m, i) => ({ index: i + 1, fraction: m.frac, items: m.slots.map((id, si) => id && { openSet: id, model: catalog[id].model, fraction: catalog[id].frac, sizeMm: [catalog[id].w, catalog[id].d, catalog[id].h], color: m.colors[si], engraving: m.texts?.[si] || null }).filter(Boolean) })),
    kits: allKits(state).map((k, i) => ({ index: i + 1, modules: k.base, shape: kitNote(k), cells: k.cells })),
    engravingAreaConfirmed: !ENGRAVING.provisional };
}

/* ---------- navegação ---------- */
function canGo(step) { if (step === 1) return true; if (!state.base) return false; if (step >= 3 && !allKits(state).some((k) => k.modules.some((m) => m.slots.some(Boolean)))) return false; return true; }
function go(step, force) {
  if (!force && !canGo(step)) { toast(!state.base ? 'Escolha uma base primeiro.' : 'Adicione ao menos um Open Set primeiro.', 'err'); return; }
  state.step = step;
  if (step === 4) viewer.setView('top'); else if (step === 5) { viewer.setView('persp'); }
  if (step === 5) { state.snapshot = null; commit(); requestAnimationFrame(() => { state.snapshot = viewer.snapshot(); render(); }); return; }
  commit();
}

/* ---------- render ---------- */
function render() {
  UI.setCustom(!!state.cells);
  const body = $('#panelBody'); const keepScroll = body.scrollTop;
  const html = [UI.stepBase, UI.stepOpen, UI.stepColors, UI.stepEngrave, UI.stepSummary][state.step - 1](state, A, catalog, state.snapshot);
  body.innerHTML = html; body.scrollTop = keepScroll;
  $('#steps').innerHTML = STEPS.map((l, i) => `<button class="st ${state.step === i + 1 ? 'on' : ''} ${canGo(i + 1) ? '' : 'lock'}" data-act="goto" data-step="${i + 1}" aria-current="${state.step === i + 1}"><i>${i + 1}</i><span>${l}</span></button>`).join('');
  const prev = $('#prev'), next = $('#next'); prev.disabled = state.step === 1; next.hidden = state.step === 5;
  next.disabled = !canGo(state.step + 1); next.textContent = state.step === 4 ? 'Ver resumo' : 'Continuar';
  const pieces = state.modules.reduce((a, m) => a + m.slots.filter(Boolean).length, 0);
  $('#app').classList.toggle('has-base', !!state.base); $('#homeTop').hidden = !state.base;
  const sb = $('#setbar'), pl = state.plan; sb.hidden = !(pl && state.base);
  if (pl) sb.innerHTML = pl.sets.map((s, i) => `<button type="button" class="${i === pl.idx ? 'on' : ''}" data-act="plan" data-i="${i}" aria-pressed="${i === pl.idx}">Kit ${i + 1}<small>${i === pl.idx ? state.base : s.base} módulos</small></button>`).join('') + '<button type="button" class="join" data-act="juntar">Juntar</button>';
  if (!pl) $('#joinpanel').hidden = true;
  if (state.base) $('#modbadge').innerHTML = `<span>Base inicial: ${state.initialBase}</span><b>${state.base} ${state.base === 1 ? 'módulo' : 'módulos'}</b>` + (state.base !== state.initialBase ? `<span>ampliada automaticamente</span>` : '');
  $('#count').textContent = state.base ? `${state.base} ${state.base === 1 ? 'módulo' : 'módulos'} · ${pieces} ${pieces === 1 ? 'peça' : 'peças'}` : 'Escolha uma base';
  renderSelbar();
  const onRow = body.querySelector('.eg.on'); if (onRow && state.step === 4) onRow.scrollIntoView({ block: 'nearest' });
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
}
function commit() { render(); if (!mover?.active) viewer.sync(state); }

/* ---------- boot ---------- */
async function boot() {
  try {
    const c = document.createElement('canvas'); if (!(c.getContext('webgl2') || c.getContext('webgl'))) throw new Error('webgl');
    catalog = await loadCatalog();
    viewer = new Viewer($('#viewer'), { catalog, onPick: (p) => {
      if (!state.base) return;
      if (!p) { state.selection = null; commit(); return; }
      state.selection = { mod: p.mod, slot: p.slot };
      if (p.slot !== null) { const c = state.modules[p.mod].colors[p.slot]; if (c) state.activeColor = c; }
      commit(); } });
    document.fonts?.ready?.then(() => viewer.invalidateText(state));
    initAssistant({ catalog, loadPlan, button: $('#openAssist') });
    mover = initMover({ viewer, state, toast, applyKits, $ });
  } catch (e) { console.error(e); $('#viewer').innerHTML = '<div class="fallback"><b>Não foi possível iniciar o 3D.</b><span>Seu navegador precisa de WebGL. Tente atualizar o navegador ou abrir em outro.</span></div>'; return; }
  document.addEventListener('click', (e) => { const el = e.target.closest('[data-act]'); if (!el || el.disabled) return; const f = A[el.dataset.act]; if (f) { if (el.tagName === 'A') { /* download nativo */ if (!el.href) e.preventDefault(); return; } f(el); } });
  document.addEventListener('keydown', (e) => {
    if (e.target.closest('input,textarea') || state.step > 4 || state.selection?.slot == null || mover?.active) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); A.remove(); } else if (e.key === 'Escape') A.deselect();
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
  });
  $('#startManual')?.addEventListener('click', () => {
    const first = document.querySelector('.card.base'), grid = document.querySelector('.bases');
    first?.scrollIntoView({ behavior: 'smooth', block: 'center' }); first?.focus({ preventScroll: true });
    grid?.classList.remove('nudge'); void grid?.offsetWidth; grid?.classList.add('nudge'); setTimeout(() => grid?.classList.remove('nudge'), 1400);
  });
  $('#prev').onclick = () => go(state.step - 1, true);
  $('#next').onclick = () => go(state.step + 1);
  document.querySelectorAll('[data-view]').forEach((b) => (b.onclick = () => viewer.setView(b.dataset.view)));
  $('#resetTop').onclick = (e) => A.reset(e.currentTarget);
  try { if (location.hash === '#equipe') localStorage.setItem('madu-equipe', '1'); else if (location.hash === '#cliente') localStorage.removeItem('madu-equipe'); } catch { /* sem storage */ }
  let equipe = false; try { equipe = localStorage.getItem('madu-equipe') === '1'; } catch { /* sem storage */ }
  $('#teamLink').hidden = !equipe; $('#teamLink').onclick = () => { location.href = 'orcamento.html'; };   // só a equipe vê este botão
  render(); $('#app').classList.remove('boot');
}
boot();
window.__madu = { state, get viewer() { return viewer; }, get mover() { return mover; } };
