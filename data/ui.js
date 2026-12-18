import { dimsLabel } from './juntar.js';
import { allKits, kitLine, kitLabel } from './kits.js';
import { MODULE, COLORS, BASES, BASE_DIMS, ENGRAVING, FRACTIONS, PROVISIONAL_BASES } from './config.js';
import { canPlace, fmt, fitsInFree, fracSummary } from './compat.js';
import { findTarget, nextBase } from './expand.js';
import { engraveArea, layoutText, engraveCapacity } from './engrave.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const colorOf = (id) => COLORS.find((c) => c.id === id) || COLORS[0];
export const swatchStyle = (c) => c.stripe
  ? `background:repeating-linear-gradient(135deg,${c.hex} 0 4px,${c.stripe} 4px 7px)` : `background:${c.hex}`;
const ico = {
  plus: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  lock: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3.5" y="7" width="9" height="6.5" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 7V5.2a2.5 2.5 0 015 0V7" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
  check: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

let custom = false; export const setCustom = (v) => { custom = v; };   // formato livre (L): módulos só numerados
export function moduleLabel(i, n) { return custom || n <= 4 ? `Módulo ${i + 1}` : `${i < n / 2 ? 'Traseira' : 'Frontal'} ${(i % (n / 2)) + 1}`; }

/* ---------------- 1. Bases ---------------- */
function baseGrid(n) {
  const rows = n > 4 ? 2 : 1, cols = n / rows; const w = 14, h = rows === 2 ? 18 : 30;
  let r = ''; for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) r += `<rect x="${x * (w + 1.5)}" y="${y * (h + 1.5)}" width="${w}" height="${h}" rx="2.4"/>`;
  return `<svg class="mini" viewBox="0 0 ${cols * (w + 1.5)} ${rows * (h + 1.5)}" aria-hidden="true">${r}</svg>`;
}
export function stepBase(s, a) {
  return `<h2>Escolha a base inicial</h2><p class="lead">Cada módulo mede 72,4 × 192,9 mm. As divisórias entre módulos são fixas. Se faltar espaço para as suas peças, a base cresce sozinha para o próximo tamanho existente (${BASES.join(', ')} módulos).</p>
  <div class="grid bases">${BASES.map((n) => {
    const on = s.initialBase === n, d = BASE_DIMS[n];
    return `<button class="card base ${on ? 'on' : ''}" data-act="base" data-n="${n}" aria-pressed="${on}">
      ${baseGrid(n)}<b>${n} módulos</b><span>${d.catalog}</span>${PROVISIONAL_BASES.includes(n) ? `<em>${ico.lock} montagem provisória</em>` : ''}</button>`; }).join('')}</div>`;
}

/* ---------------- 2. Open Sets ---------------- */
function pieceSvg(p) {
  const w = p.w, d = p.d;
  return `<svg class="psvg" viewBox="${-w / 2} ${-d / 2} ${w} ${d}" aria-hidden="true"><path fill-rule="evenodd" fill="var(--plate)" d="M${-w / 2} ${-d / 2}H${w / 2}V${d / 2}H${-w / 2}Z ${p.holePaths.join(' ')}"/></svg>`;
}
function depthBar(m, cat) {
  const total = MODULE.innerD; let used = 0;
  const segs = m.slots.map((id, i) => { if (!id) return ''; const p = cat[id]; used += p.d;
    const c = colorOf(m.colors[i]); return `<i style="flex:${p.d};${swatchStyle(c)}" title="${esc(p.model)} ${p.frac}: ${fmt(p.d)} mm"></i>`; }).join('');
  const fit = fitsInFree(m, cat), freeMm = Math.max(0, total - used);
  const fitTxt = !used ? '' : fit.length ? `Ainda cabe no espaço livre: ${fit.map((x) => `até ${x.n} × ${x.frac}`).join(' · ')}` : freeMm > 0.05 ? `A sobra de ${fmt(freeMm, 1)} mm é pequena demais para qualquer Open Set.` : 'Módulo completo.';
  return `<div class="depth" role="img" aria-label="Ocupação do módulo"><div class="bar">${segs}<i class="free" style="flex:${Math.max(0, total - used)}"></i></div>
    <small>${fmt(used, 1)} de ${fmt(total, 1)} mm de profundidade útil · livre ${fmt(freeMm, 1)} mm</small>${fitTxt ? `<small class="fit">${fitTxt}</small>` : ''}</div>`;
}
export function stepOpen(s, a, cat) {
  const mi = s.selection?.mod ?? 0, m = s.modules[mi], n = s.modules.length;
  const repl = s.selection?.slot ?? null;
  const chips = s.modules.map((mm, i) => `<button class="chip ${i === mi ? 'on' : ''}" data-act="selmod" data-i="${i}">${moduleLabel(i, n)}<small>${fracSummary(mm, cat) || 'vazio'}</small></button>`).join('');
  const groups = Object.keys(FRACTIONS).map((f) => {
    const items = Object.values(cat).filter((p) => p.frac === f); if (!items.length) return '';
    return `<h3>${f} do módulo <small>${fmt(items[0].d)} × ${fmt(items[0].w)} mm · ${FRACTIONS[f].slots} por módulo</small></h3><div class="grid pieces">${items.map((p) => {
      const r = canPlace(m, p, cat, repl);
      const tgt = findTarget(s.modules, p, cat, mi), nb = custom ? null : nextBase(n);
      const canAdd = repl !== null ? r.ok : (tgt >= 0 || nb !== null);
      const hint = repl !== null ? '' : r.ok ? '' : tgt >= 0 ? `Não cabe aqui; vai para o ${moduleLabel(tgt, n).toLowerCase()}` : nb ? `Sem espaço: amplia a base para ${nb} módulos` : 'Capacidade máxima da base atingida';
      return `<article class="card piece ${canAdd ? '' : 'no'}">${pieceSvg(p)}
        <b>${esc(p.model)}</b><span>${esc(p.desc)}</span><small>${fmt(p.w)} × ${fmt(p.d)} × ${fmt(p.h)} mm</small>
        ${repl === null && r.ok && m.slots.some(Boolean) ? `<small class="left">Sobram ${fmt(r.detail.free, 1)} mm neste módulo</small>` : ''}
        ${canAdd ? `${hint ? `<p class="hint2">${ico.plus}<span>${esc(hint)}</span></p>` : ''}<div class="acts"><button data-act="add" data-id="${p.id}" class="pri">${ico.plus}${repl !== null ? 'Trocar peça' : 'Adicionar'}</button>
          ${r.ok ? `<button data-act="fill" data-id="${p.id}">Preencher módulo</button>` : ''}<button data-act="all" data-id="${p.id}">Todos os módulos</button></div>`
        : `<p class="why">${ico.lock}<span>${esc(hint || r.detail?.short || r.reason)}</span></p>`}
      </article>`; }).join('')}</div>`; }).join('');
  const blocked = Object.values(cat).filter((p) => !canPlace(m, p, cat, repl).ok);
  const freeNow = Math.max(0, MODULE.innerD - m.slots.reduce((t, id, i) => t + (id && i !== repl ? cat[id].d : 0), 0));
  const whyBox = blocked.length ? `<div class="note why-box">${ico.lock}<span><b>Espaço livre neste módulo: ${fmt(freeNow, 1)} mm</b><br>${blocked.length} Open Set(s) precisam de mais profundidade e não cabem aqui.<br><i>Ao adicionar, o sistema procura outro módulo com espaço ou amplia a base.</i></span></div>` : '';
  const missing = '';
  return `<h2>Escolha os Open Sets</h2><p class="lead">Adicione as peças. O sistema calcula o encaixe com as medidas reais e, se não houver espaço, amplia a base sozinho para o próximo tamanho.</p>
  <div class="chips" role="tablist">${chips}</div>${depthBar(m, cat)}${whyBox}
  ${repl !== null ? `<div class="sel"><span>Peça selecionada: <b>${esc(cat[m.slots[repl]].model)} ${cat[m.slots[repl]].frac}</b></span><button class="danger" data-act="remove">Excluir peça</button></div>` : ''}
  <div class="rowbtns"><button data-act="clearmod" ${m.slots.some(Boolean) ? '' : 'disabled'}>Esvaziar módulo</button><button data-act="delmod" ${n > 1 ? '' : 'disabled'}>Excluir módulo da base</button></div>${groups}${missing}`;
}

/* ---------------- 3. Cores ---------------- */
export function stepColors(s, a, cat) {
  const placed = [];
  s.modules.forEach((m, mi) => m.slots.forEach((id, si) => { if (id) placed.push({ mi, si, id, c: m.colors[si] }); }));
  if (!placed.length) return `<h2>Personalize as cores</h2><p class="lead">Adicione ao menos um Open Set na etapa anterior.</p><button class="pri" data-act="goto" data-step="2">Voltar aos Open Sets</button>`;
  const sel = s.selection && s.selection.slot !== null ? s.selection : null;
  const cur = sel ? s.modules[sel.mod].colors[sel.slot] : s.activeColor;
  const sw = COLORS.map((c) => `<button class="sw ${c.id === cur ? 'on' : ''}" data-act="color" data-c="${c.id}" aria-label="${c.name}" title="${c.name}" style="${swatchStyle(c)}"><span>${c.name}</span></button>`).join('');
  const list = placed.map((p) => { const on = sel && sel.mod === p.mi && sel.slot === p.si; const c = colorOf(p.c);
    return `<button class="pl ${on ? 'on' : ''}" data-act="selpiece" data-mi="${p.mi}" data-si="${p.si}"><i style="${swatchStyle(c)}"></i><span>${esc(cat[p.id].model)} ${cat[p.id].frac}</span><small>${moduleLabel(p.mi, s.modules.length)}</small></button>`; }).join('');
  return `<h2>Personalize as cores</h2><p class="lead">${sel ? `Peça selecionada: <b>${esc(cat[s.modules[sel.mod].slots[sel.slot]].model)}</b>. ` : 'Selecione uma peça no 3D ou na lista. '}Cada Open Set tem a sua própria cor.</p>
  <div class="sws">${sw}</div>
  <div class="rowbtns"><button data-act="colorscope" data-scope="module" ${sel ? '' : 'disabled'}>Aplicar ao módulo todo</button><button data-act="colorscope" data-scope="all">Aplicar a todas as peças</button></div>
  <h3>Peças do set</h3><div class="plist">${list}</div>
  <p class="foot">As listras são uma aproximação visual; o padrão exato está pendente de confirmação.</p>`;
}

/* ---------------- 4. Gravação ---------------- */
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
}

/* ---------------- 5. Resumo ---------------- */
export function stepSummary(s, a, cat, img) {
  const kits = allKits(s), n = s.modules.length, rows = []; let total = 0, engraved = 0;
  kits.forEach((k, ki) => k.modules.forEach((m, mi) => m.slots.forEach((id, si) => { if (!id) return; const p = cat[id]; total++; if ((m.texts?.[si] || '').trim()) engraved++;
    const where = kits.length > 1 ? `${kitLabel(ki)} · Módulo ${mi + 1}` : moduleLabel(mi, n);
    rows.push(`<tr><td>${where}</td><td><b>${esc(p.model)}</b> ${p.frac}<small>${esc(p.desc)}</small></td><td>${fmt(p.w)} × ${fmt(p.d)} × ${fmt(p.h)}</td><td><i class="dot" style="${swatchStyle(colorOf(m.colors[si]))}"></i>${colorOf(m.colors[si]).name}</td><td>${esc(m.texts?.[si] || '—')}</td></tr>`); })));
  const kitsHtml = kits.length > 1 ? `<div class="kitlist"><b>Kits do pedido</b><ul>${kits.map((k, i) => `<li>${esc(kitLine(k, i))}</li>`).join('')}</ul>${kits.some((k) => k.base === 1) ? '<small>Módulos soltos viram kits de 1 módulo.</small>' : ''}</div>` : '';
  const bs = { catalog: dimsLabel(s.base, s.cells) };
  return `<h2>Resumo da configuração</h2>
  ${img ? `<img class="snap" src="${img}" alt="Visualização final do seu MAD.U SET">` : ''}
  <dl class="kv"><div><dt>Base</dt><dd>${s.base} módulos · ${bs.catalog}${s.initialBase !== s.base ? `<small>escolhida: ${s.initialBase} · ampliada para ${s.base}</small>` : ''}</dd></div><div><dt>Open Sets</dt><dd>${total} ${total === 1 ? 'peça' : 'peças'}</dd></div><div><dt>Gravações</dt><dd>${engraved} ${engraved === 1 ? 'peça' : 'peças'}</dd></div></dl>
  ${kitsHtml}
  ${total ? `<div class="tw"><table><thead><tr><th>Módulo</th><th>Open Set</th><th>Medidas (mm)</th><th>Cor</th><th>Gravação</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>` : '<p class="lead">Nenhum Open Set adicionado ainda.</p>'}
  <div class="rowbtns stack"><button class="pri big wa" data-act="whats" ${total ? '' : 'disabled'}>Pedir orçamento no WhatsApp</button><button class="pri big cart" data-act="cart" ${total ? '' : 'disabled'}>Adicionar ao carrinho</button><button data-act="copy">Copiar configuração (JSON)</button><a class="btn" data-act="dl" download="madu-set.png" ${img ? `href="${img}"` : ''}>Baixar imagem</a><button class="ghost" data-act="reset">Reiniciar montagem</button></div>`;
}
