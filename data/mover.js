// Modo "Mover módulos": a mesa com todos os kits, seleção, arraste com ímã e desfazer.
import { mesaFromKits, kitsFromMesa, snapMove, addSlots, clusters, idsInRect, miniMapSvg, GRID, EPS } from './mesa.js';
import { allKits, kitLabel, kitLine } from './kits.js';

export function initMover({ viewer, state, toast, applyKits, $ }) {
  let active = false, mods = [], sel = new Set(), orig = [], activeIdx = 0, history = [], lastDrop = null, handles = [], seq = 0, down = null, raf = 0, rafExtra = null;
  const dom = viewer.renderer.domElement;

  const labelsOf = (list) => kitsFromMesa(list).map((k, i) => {
    const ms = k.ids.map((id) => list.find((m) => m.id === id));
    return { text: kitLabel(i), x: Math.min(...ms.map((m) => m.x)), z: Math.min(...ms.map((m) => m.z)) - GRID.pz * 0.62 };
  });
  /** Botões "+": nos kits dos módulos selecionados (ou em todos, sem seleção); somem durante o arraste. */
  const handlesOf = () => {
    const out = new Map();
    for (const ids of clusters(mods)) if (!sel.size || ids.some((id) => sel.has(id))) for (const p of addSlots(mods, ids)) out.set(`${Math.round(p.x)}:${Math.round(p.z)}`, p);
    return [...out.values()];
  };
  const view = (extra = {}) => { handles = extra.dragging ? [] : handlesOf(); return { selected: sel, labels: labelsOf(extra.labelsFrom || mods), ghosts: [], handles, ...extra }; };
  const redraw = (extra) => { cancelAnimationFrame(raf); raf = 0; updateBar(); paintMini(mods); return viewer.setMesa(mods, view(extra)); };
  const schedule = (extra) => { rafExtra = extra; if (!raf) raf = requestAnimationFrame(() => { raf = 0; viewer.setMesa(mods, view(rafExtra)); }); };
  const setInert = (v) => { for (const q of ['.panel', '.top']) { const el = document.querySelector(q); if (el) el.inert = v; } };
  /** Miniatura e lista de kits para as posições `list` (já com o ímã aplicado durante o arraste). */
  const paintMini = (list) => { $('#minimap').innerHTML = miniMapSvg(list, sel) + `<ul>${kitsFromMesa(list).map((k, i) => `<li>${kitLine(k, i)}</li>`).join('')}</ul>`; };
  function updateBar() {
    $('#movecount').textContent = sel.size ? `${sel.size} ${sel.size === 1 ? 'módulo selecionado' : 'módulos selecionados'}` : 'Nenhum módulo selecionado';
    $('#movebar').querySelector('[data-act="moverundo"]').disabled = !history.length;
  }
  let box = null;   // retângulo de seleção na tela
  const drawBox = (e) => {
    if (!box) { box = document.createElement('div'); box.className = 'marquee'; document.body.append(box); }
    const x = Math.min(down.cx, e.clientX), y = Math.min(down.cy, e.clientY);
    Object.assign(box.style, { left: x + 'px', top: y + 'px', width: Math.abs(e.clientX - down.cx) + 'px', height: Math.abs(e.clientY - down.cy) + 'px' });
  };
  const clearBox = () => { box?.remove(); box = null; };
  const byId = (list, id) => list.find((m) => m.id === id);
  const apply = (list, ids, dx, dz) => { const s = new Set(ids); return list.map((m) => (s.has(m.id) ? { ...m, x: m.x + dx, z: m.z + dz } : m)); };

  /* ---------- ponteiro ---------- */
  function onDown(e) {
    if (!e.isPrimary) { cancelDrag(); return; }   // segundo dedo (pinça): não arrasta nem seleciona
    if (e.button !== 0) return;
    down = { handle: viewer.pickHandle(e), id: viewer.pickMod(e), cx: e.clientX, cy: e.clientY, ctrl: e.ctrlKey || e.metaKey, moved: false, g0: viewer.groundPoint(e), ids: null, snap: null, cancelled: false };
    try { dom.setPointerCapture(e.pointerId); } catch { /* sem captura */ }
  }
  function onMove(e) {
    if (!down) { dom.style.cursor = viewer.pickMod(e) ? 'grab' : 'default'; return; }
    if (down.cancelled) return;
    if (!down.moved) {
      if (Math.hypot(e.clientX - down.cx, e.clientY - down.cy) < 6) return;
      down.moved = true;
      if (down.id) {   // começou a arrastar um módulo: ele entra na seleção (ou a substitui, sem Ctrl)
        if (!sel.has(down.id)) { if (!down.ctrl) sel = new Set(); sel.add(down.id); }
        down.ids = [...sel]; down.base = mods.map((m) => ({ ...m })); dom.style.cursor = 'grabbing';
      } else if (down.handle == null) down.marquee = true;
    }
    if (down.marquee) { drawBox(e); return; }
    if (!down.ids) return;
    const g = viewer.groundPoint(e); if (!g || !down.g0) return;
    const dx = g.x - down.g0.x, dz = g.z - down.g0.z, s = snapMove(down.base, down.ids, dx, dz);
    down.snap = s;
    mods = apply(down.base, down.ids, dx, dz);                       // os módulos seguem o ponteiro
    const landed = s ? apply(down.base, down.ids, s.dx, s.dz) : down.base;   // onde o ímã vai encaixar
    paintMini(landed);
    schedule({ instant: true, dragging: true, ghosts: s && s.snapped ? down.ids.map((id) => { const m = byId(landed, id); return { x: m.x, z: m.z }; }) : [], labelsFrom: landed });
  }
  async function onUp(e) {
    if (!down) return; const d = down; down = null; dom.style.cursor = 'default';
    if (d.cancelled) return;
    if (d.marquee) {
      const g1 = viewer.groundPoint(e), ids = d.g0 && g1 ? idsInRect(mods, d.g0, g1) : [];
      clearBox(); sel = d.ctrl ? new Set([...sel, ...ids]) : new Set(ids); return redraw();
    }
    if (!d.moved && d.handle != null && handles[d.handle]) return addModule(handles[d.handle]);
    if (!d.moved) {   // clique: alterna o módulo na seleção; no fundo, limpa
      if (d.id) { sel.has(d.id) ? sel.delete(d.id) : sel.add(d.id); } else if (!d.ctrl) sel = new Set();
      return redraw();
    }
    if (!d.ids) return;
    const s = d.snap;
    if (!s) { mods = d.base; toast('Não deu para encaixar aqui: o kit passaria de 12 módulos ou ficaria desalinhado.', 'err'); return redraw(); }
    const next = apply(d.base, d.ids, s.dx, s.dz);
    if (Math.hypot(s.dx, s.dz) < EPS) { mods = d.base; return redraw(); }   // voltou ao mesmo lugar
    const before = kitsFromMesa(d.base).length, after = kitsFromMesa(next).length;
    history.push(d.base); mods = next; lastDrop = d.ids[0];
    await redraw();
    if (after !== before) toast(after > before ? 'Kit separado.' : 'Kits juntados.', '', { label: 'Desfazer', fn: undo });
  }
  async function addModule(p) {
    const before = kitsFromMesa(mods).length, id = `n${++seq}`;
    history.push(mods); mods = [...mods, { id, x: p.x, z: p.z, data: { frac: null, slots: Array(6).fill(null), colors: Array(6).fill(null), texts: Array(6).fill('') } }];
    sel = new Set([id]); lastDrop = id; await redraw();
    if (kitsFromMesa(mods).length < before) toast('Kits juntados.', '', { label: 'Desfazer', fn: undo });
  }
  function cancelDrag() {
    if (!down) return;
    if (down.marquee) { clearBox(); down.cancelled = true; return; }
    if (down.moved && down.ids) { mods = down.base; down.cancelled = true; redraw(); } else down = null;
  }
  const onKey = (e) => { if (e.key === 'Escape') cancelDrag(); };
  const onCancel = () => { cancelDrag(); down = null; };

  function undo() {
    if (!active || !history.length) return;
    mods = history.pop(); sel = new Set([...sel].filter((id) => byId(mods, id))); redraw();
  }

  async function enter() {
    if (active) return;
    orig = allKits(state); activeIdx = state.plan ? state.plan.idx : 0;
    mods = mesaFromKits(orig); sel = new Set(); history = []; lastDrop = null; down = null; seq = 0;
    active = true; setInert(true); $('#app').classList.add('moving'); $('#movebar').hidden = false; $('#minimap').hidden = false;
    dom.addEventListener('pointerdown', onDown); dom.addEventListener('pointermove', onMove); dom.addEventListener('pointerup', onUp);
    dom.addEventListener('pointercancel', onCancel); window.addEventListener('blur', onCancel); document.addEventListener('keydown', onKey);
    await viewer.enterMesa(mods); await redraw();
  }
  async function exit(applyIt) {
    if (!active) return;
    active = false; setInert(false); $('#app').classList.remove('moving'); $('#movebar').hidden = true; $('#minimap').hidden = true;
    dom.removeEventListener('pointerdown', onDown); dom.removeEventListener('pointermove', onMove); dom.removeEventListener('pointerup', onUp);
    dom.removeEventListener('pointercancel', onCancel); window.removeEventListener('blur', onCancel); document.removeEventListener('keydown', onKey);
    cancelAnimationFrame(raf); raf = 0; clearBox(); dom.style.cursor = ''; viewer.exitMesa();
    const ks = applyIt ? kitsFromMesa(mods) : null;
    const kits = ks ? ks.map(({ base, cells, modules }) => ({ base, cells, modules })) : orig;
    let idx = ks && lastDrop ? ks.findIndex((k) => k.ids.includes(lastDrop)) : -1;
    if (idx < 0) idx = Math.min(activeIdx, kits.length - 1);
    await applyKits(kits, idx);
  }
  return { enter, exit, undo, get active() { return active; }, mods: () => mods.map((m) => ({ ...m })), selected: () => [...sel], historyLength: () => history.length };
}
