// Assistente "Montar pela minha lista": o cliente informa medicamentos, tipo de ampola e quantidades;
// o planner calcula Open Sets, módulos e sets; o resultado pode ser visto em 3D e enviado à MAD.U.
import { COLORS, ASSISTANT, BASE_DIMS } from './config.js';
import { fmt } from './compat.js';
import { holeTypes, kindOf, planOrder } from './planner.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEY = 'madu-assist-draft/1';
const uid = () => Math.random().toString(36).slice(2, 9);
const blank = () => ({ id: uid(), name: '', strength: '', maker: '', kind: '', size: '', qty: 10, kit: '', color: 'branco' });
const typeOf = (l) => (l.kind === 'round' ? l.size : l.kind === 'square' ? '22×22 mm' : l.kind === 'blister' ? 'Blister' : '');
let cat, loadPlan, dlg, lines = [blank()], cust = { name: '', org: '', phone: '', email: '', notes: '', ok: false }, view = 'list', errors = {}, result = null;

const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ lines, cust: { ...cust, ok: false } })); } catch { /* sem storage: segue sem rascunho */ } };
const restoreDraft = () => { try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d?.lines?.length) { lines = d.lines; cust = { ...cust, ...d.cust, ok: false }; } } catch { /* rascunho inválido */ } };
const compute = () => planOrder(lines.map((l) => ({ ...l, type: typeOf(l) })), cat);
const grouped = (pieces) => { const m = new Map(); pieces.forEach((p) => m.set(p.id, (m.get(p.id) || 0) + 1)); return [...m].map(([id, n]) => `${n} × Open Set ${cat[id].frac} · ${cat[id].model}`).join(' + '); };

export function initAssistant(o) {
  cat = o.catalog; loadPlan = o.loadPlan; dlg = document.getElementById('assist'); restoreDraft();
  o.button?.addEventListener('click', open);
  dlg.addEventListener('click', onClick); dlg.addEventListener('input', onInput); dlg.addEventListener('change', onChange);
}
function open() { view = 'list'; render(); if (!dlg.open) dlg.showModal(); }

/* ---------------- lista ---------------- */
function rowHtml(l, i) {
  const er = errors[l.id] || {}, rounds = holeTypes(cat).filter((t) => kindOf(t) === 'round');
  const seg = [['round', 'Redonda'], ['square', 'Quadrada'], ['blister', 'Blister'], ['unknown', 'Não sei']]
    .map(([k, t]) => `<button type="button" class="sg ${l.kind === k ? 'on' : ''}" data-a="kind" data-v="${k}" aria-pressed="${l.kind === k}">${t}</button>`).join('');
  const sub = l.kind === 'round'
    ? `<div class="f"><span>Diâmetro externo da ampola</span><div class="chips2" role="group" aria-label="Diâmetro">${rounds.map((t) => `<button type="button" class="ch ${l.size === t ? 'on' : ''}" data-a="size" data-v="${t}">${parseInt(t)}<small>mm</small></button>`).join('')}</div>${er.size ? '<em class="err">Escolha o diâmetro.</em>' : '<em class="help">Meça o corpo da ampola. Na dúvida, volte e escolha "Não sei".</em>'}</div>`
    : l.kind === 'square' ? '<p class="help">Furo quadrado de 22 × 22 mm.</p>' : l.kind === 'blister' ? '<p class="help">Cartela blister.</p>'
    : l.kind === 'unknown' ? '<p class="help">Sem problema: a MAD.U confirma o tipo com você. Este item fica fora do cálculo por enquanto.</p>' : '';
  return `<li class="row" data-id="${l.id}">
    <div class="r-top"><span class="r-n">${i + 1}</span>
      <label class="f f-name"><span>Medicamento</span><input data-f="name" value="${esc(l.name)}" placeholder="Ex.: Fentanila" autocomplete="off" ${er.name ? 'aria-invalid="true"' : ''}>${er.name ? '<em class="err">Informe o nome.</em>' : ''}</label>
      <label class="f f-str"><span>Concentração e volume</span><input data-f="strength" value="${esc(l.strength)}" placeholder="Ex.: 0,05 mg/ml · 10 ml" autocomplete="off"></label>
      <button type="button" class="x" data-a="del" aria-label="Remover medicamento ${i + 1}">✕</button></div>
    <div class="r-mid"><div class="f"><span>Tipo de ampola</span><div class="seg" role="group" aria-label="Tipo de ampola">${seg}</div>${er.kind ? '<em class="err">Escolha o tipo (ou "Não sei").</em>' : ''}</div>${sub}
      <div class="f f-qty"><span>Quantas ampolas guardar?</span><div class="step"><button type="button" data-a="dec" aria-label="Diminuir">−</button><input data-f="qty" type="number" inputmode="numeric" min="1" value="${esc(l.qty)}" ${er.qty ? 'aria-invalid="true"' : ''}><button type="button" data-a="inc" aria-label="Aumentar">+</button></div>${er.qty ? '<em class="err">Mínimo 1.</em>' : ''}</div></div>
    <details class="more"><summary>Mais detalhes (opcional)</summary><div class="r-more">
      <label class="f"><span>Fabricante</span><input data-f="maker" value="${esc(l.maker)}" autocomplete="off"></label>
      <label class="f"><span>Kit ou setor (agrupa em um set)</span><input data-f="kit" value="${esc(l.kit)}" placeholder="Ex.: Kit Infarto" autocomplete="off"></label>
      <div class="f"><span>Cor do Open Set</span><div class="chips2">${COLORS.filter((c) => !c.stripe).map((c) => `<button type="button" class="dotc ${l.color === c.id ? 'on' : ''}" data-a="color" data-v="${c.id}" style="background:${c.hex}" aria-label="${c.name}" title="${c.name}"></button>`).join('')}</div></div></div></details>
    <p class="r-res" data-res></p></li>`;
}
function listHtml() {
  return `<form class="as" novalidate onsubmit="return false"><header class="as-h"><div><h2 id="as-title">Monte seu MAD.U SET pela sua lista</h2><p>Conte o que você guarda. A gente calcula quantos módulos e sets você precisa e mostra em 3D.</p></div><button type="button" class="x big" data-a="close" aria-label="Fechar">✕</button></header>
    <div class="as-scroll"><div class="as-tools"><button type="button" class="ghost sm" data-a="csv-tpl">Baixar planilha modelo</button><label class="ghost sm filebtn">Importar planilha (.csv)<input type="file" accept=".csv,text/csv" data-a="csv-file" hidden></label></div>
      <ol class="rows">${lines.map(rowHtml).join('')}</ol>
      <button type="button" class="add" data-a="add">+ Adicionar medicamento</button></div>
    <footer class="as-f"><div class="as-live" aria-live="polite" id="as-live"></div><button type="button" class="pri" data-a="calc">Calcular meu set</button></footer></form>`;
}
function updateLive() {
  if (view !== 'list') return;
  const r = compute(); dlg.querySelectorAll('.row').forEach((row) => {
    const x = r.perLine.get(row.dataset.id), el = row.querySelector('[data-res]');
    el.textContent = !x || x.status === 'incomplete' ? '' : x.status === 'ok' ? `→ ${grouped(x.pieces)} (guarda até ${x.capacity})` : x.status === 'pending' ? '→ aguardando confirmação do tipo de ampola' : '→ ainda não há Open Set para esse formato';
  });
  const t = r.totals, el = dlg.querySelector('#as-live');
  if (el) el.innerHTML = t.pieces ? `<b>${t.sets} ${t.sets === 1 ? 'set' : 'sets'}</b> · ${t.modules} módulos · ${t.pieces} Open Sets · ${t.ampoules} ampolas` : 'Preencha ao menos um medicamento para ver o cálculo.';
}

/* ---------------- resultado ---------------- */
function resultHtml() {
  const r = result, t = r.totals;
  const kits = r.kits.map((k, ki) => `<li class="kit"><div><b>${esc(k.name)}</b><span>${k.pieces} Open Sets · ${k.moduleCount} ${k.moduleCount === 1 ? 'módulo' : 'módulos'}</span></div>
    <div class="sets">${k.sets.map((s, si) => `<button type="button" class="setb" data-a="view3d" data-k="${ki}" data-s="${si}"><b>Set de ${s.base} módulos</b><small>${BASE_DIMS[s.base].catalog}</small><span>Ver em 3D</span></button>`).join('')}</div></li>`).join('');
  const rows = lines.map((l) => { const x = r.perLine.get(l.id); if (!x || x.status === 'incomplete') return '';
    return `<tr><td><b>${esc(l.name)}</b><small>${esc(l.strength)}</small></td><td>${esc(l.qty)}</td><td>${x.status === 'ok' ? esc(grouped(x.pieces)) : `<em>${x.status === 'pending' ? 'tipo a confirmar' : 'sem Open Set para esse formato'}</em>`}</td></tr>`; }).join('');
  const notes = [...r.pending.map((p) => `${esc(p.line.name)}: ${p.why}.`), ...r.warnings.map(esc)];
  return `<form class="as" novalidate onsubmit="return false"><header class="as-h"><div><h2 id="as-title">Seu MAD.U SET sob medida</h2><p>Esta é a nossa proposta com base na sua lista. A MAD.U confirma tudo com você antes de produzir.</p></div><button type="button" class="x big" data-a="close" aria-label="Fechar">✕</button></header>
    <div class="as-scroll"><div class="kpis"><div><b>${t.sets}</b><span>${t.sets === 1 ? 'set' : 'sets'}</span></div><div><b>${t.modules}</b><span>módulos</span></div><div><b>${t.pieces}</b><span>Open Sets</span></div><div><b>${t.ampoules}</b><span>ampolas</span></div></div>
      <ul class="kits">${kits}</ul>
      <div class="tw"><table><thead><tr><th>Medicamento</th><th>Ampolas</th><th>Open Sets</th></tr></thead><tbody>${rows}</tbody></table></div>
      ${notes.length ? `<div class="note warn"><span><b>Pontos a confirmar</b><br>${notes.join('<br>')}</span></div>` : ''}
      <h3>Seus dados para o orçamento</h3>
      <div class="cust"><label class="f"><span>Nome *</span><input data-c="name" value="${esc(cust.name)}" autocomplete="name"></label><label class="f"><span>Instituição / empresa</span><input data-c="org" value="${esc(cust.org)}" autocomplete="organization"></label>
        <label class="f"><span>WhatsApp</span><input data-c="phone" type="tel" value="${esc(cust.phone)}" autocomplete="tel"></label><label class="f"><span>E-mail</span><input data-c="email" type="email" value="${esc(cust.email)}" autocomplete="email"></label>
        <label class="f wide"><span>Observações</span><input data-c="notes" value="${esc(cust.notes)}"></label></div>
      <label class="chk"><input type="checkbox" data-c="ok" ${cust.ok ? 'checked' : ''}> Autorizo a MAD.U a entrar em contato sobre este pedido.</label>
      <p id="as-msg" class="msg" role="status" aria-live="polite"></p></div>
    <footer class="as-f"><button type="button" class="ghost" data-a="back">Voltar e ajustar</button><div class="as-fr"><button type="button" class="ghost" data-a="download">Baixar pedido</button><button type="button" class="ghost" data-a="copy">Copiar resumo</button><button type="button" class="pri" data-a="send">Enviar para a MAD.U</button></div></footer></form>`;
}

/* ---------------- ações ---------------- */
function render() {
  const sc = dlg.querySelector('.as-scroll')?.scrollTop || 0;
  dlg.innerHTML = view === 'list' ? listHtml() : resultHtml();
  const el = dlg.querySelector('.as-scroll'); if (el) el.scrollTop = sc; updateLive();
}
const lineOf = (el) => lines.find((l) => l.id === el.closest('[data-id]')?.dataset.id);
function validate() {
  errors = {}; let first = null;
  lines.forEach((l) => { const e = {}; const touched = l.name.trim() || l.kind;
    if (!touched && lines.length > 1) return;
    if (!l.name.trim()) e.name = 1; if (!l.kind) e.kind = 1; if (l.kind === 'round' && !l.size) e.size = 1; if (!(+l.qty >= 1)) e.qty = 1;
    if (Object.keys(e).length) { errors[l.id] = e; first = first || l.id; } });
  return !first ? true : first;
}
function msg(t, kind = '') { const m = dlg.querySelector('#as-msg'); if (m) { m.textContent = t; m.className = 'msg ' + kind; } }
function buildOrder() {
  const r = result || compute();
  return { schema: 'madu-set-order/1', createdAt: new Date().toISOString(), customer: { name: cust.name, org: cust.org, phone: cust.phone, email: cust.email, notes: cust.notes },
    items: lines.filter((l) => l.name.trim()).map((l) => ({ name: l.name, strength: l.strength, maker: l.maker, kit: l.kit || null, ampouleType: l.kind, holeType: typeOf(l) || null, quantity: +l.qty, color: l.color })),
    plan: r.kits.map((k) => ({ kit: k.name, sets: k.sets.map((s) => ({ baseModules: s.base, modules: s.modules.map((m, i) => ({ index: i + 1, items: m.slots.map((id, si) => id && { openSet: id, model: cat[id].model, fraction: cat[id].frac, color: m.colors[si], engraving: m.texts[si] }).filter(Boolean) })) })) })),
    pending: r.pending.map((p) => ({ name: p.line.name, why: p.why })), warnings: r.warnings, totals: r.totals };
}
function summaryText() {
  const r = result || compute(), t = r.totals;
  return [`Pedido MAD.U SET — ${cust.name || 'cliente'}${cust.org ? ' (' + cust.org + ')' : ''}`, `${t.sets} set(s) · ${t.modules} módulos · ${t.pieces} Open Sets · ${t.ampoules} ampolas`, '',
    ...lines.filter((l) => l.name.trim()).map((l) => { const x = r.perLine.get(l.id); return `- ${l.name} ${l.strength || ''} | ${l.qty} amp | ${typeOf(l) || 'tipo a confirmar'}${x?.status === 'ok' ? ' → ' + grouped(x.pieces) : ''}`; }),
    '', ...r.kits.map((k) => `${k.name}: ${k.sets.map((s) => s.base + ' módulos').join(' + ')}`), cust.phone ? `WhatsApp: ${cust.phone}` : '', cust.email ? `E-mail: ${cust.email}` : ''].filter((x) => x !== '').join('\n');
}
function download(obj) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' })); a.download = 'pedido-madu-set.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
async function send() {
  const need = []; if (!cust.name.trim()) need.push('seu nome'); if (!cust.phone.trim() && !cust.email.trim()) need.push('WhatsApp ou e-mail'); if (!cust.ok) need.push('a autorização de contato');
  if (need.length) { msg(`Falta ${need.join(', ')}.`, 'err'); return; }
  const payload = buildOrder();
  if (ASSISTANT.endpoint) {
    try { const r = await fetch(ASSISTANT.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }); if (!r.ok) throw new Error(r.status); msg('Pedido enviado! A MAD.U vai entrar em contato.', 'ok'); }
    catch { download(payload); msg('Não consegui enviar agora. Baixei o arquivo do pedido: mande para a MAD.U por WhatsApp ou e-mail.', 'err'); }
    return;
  }
  if (ASSISTANT.whatsapp) { window.open(`https://wa.me/${ASSISTANT.whatsapp}?text=${encodeURIComponent(summaryText())}`, '_blank', 'noopener'); msg('Abrimos o WhatsApp com o resumo do pedido.', 'ok'); return; }
  download(payload); msg('O envio automático ainda não está conectado. Baixei o arquivo do pedido: envie para a MAD.U.', '');
}
/* CSV: Medicamento;Concentração e volume;Fabricante;Tipo;Diâmetro (mm);Quantidade;Kit */
const CSV_HEAD = 'Medicamento;Concentração e volume;Fabricante;Tipo (redonda/quadrada/blister/não sei);Diâmetro em mm (se redonda);Quantidade de ampolas;Kit ou setor';
function csvTemplate() { const t = `${CSV_HEAD}\nDipirona;500 mg/ml · 2 ml;;Redonda;15;10;Kit 1\n`; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + t], { type: 'text/csv;charset=utf-8' })); a.download = 'madu-set-modelo.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
function parseCsv(txt) {
  const rows = txt.replace(/^\uFEFF/, '').split(/\r?\n/).filter((r) => r.trim()); if (!rows.length) return [];
  const d = (rows[0].match(/;/g) || []).length >= (rows[0].match(/,/g) || []).length ? ';' : ',';
  const split = (r) => r.split(new RegExp(`${d}(?=(?:[^"]*"[^"]*")*[^"]*$)`)).map((c) => c.trim().replace(/^"|"$/g, '').replace(/""/g, '"'));
  const rounds = holeTypes(cat).filter((t) => kindOf(t) === 'round');
  return rows.filter((r, i) => !(i === 0 && /medicamento/i.test(r))).map((r) => {
    const [name = '', strength = '', maker = '', tipo = '', diam = '', qty = '', kit = ''] = split(r), n = parseInt(diam), kind = /red/i.test(tipo) ? 'round' : /quad/i.test(tipo) ? 'square' : /blis/i.test(tipo) ? 'blister' : 'unknown';
    const size = kind === 'round' && rounds.includes(`${n} mm`) ? `${n} mm` : '';
    return { ...blank(), name, strength, maker, kind: kind === 'round' && !size ? 'unknown' : kind, size, qty: parseInt(qty) || 1, kit };
  }).filter((l) => l.name);
}
async function onClick(e) {
  const b = e.target.closest('[data-a]'); if (!b || b.tagName === 'INPUT' && b.type === 'file') return; const a = b.dataset.a, l = lineOf(b);
  if (a === 'close') dlg.close();
  else if (a === 'add') { lines.push(blank()); save(); render(); dlg.querySelector('.row:last-child input')?.focus(); dlg.querySelector('.as-scroll').scrollTop = 1e6; }
  else if (a === 'del' && l) { lines = lines.filter((x) => x !== l); if (!lines.length) lines = [blank()]; save(); render(); }
  else if (a === 'kind' && l) { l.kind = b.dataset.v; if (l.kind !== 'round') l.size = ''; delete errors[l.id]; save(); render(); }
  else if (a === 'size' && l) { l.size = b.dataset.v; save(); render(); }
  else if (a === 'color' && l) { l.color = b.dataset.v; save(); render(); }
  else if ((a === 'inc' || a === 'dec') && l) { l.qty = Math.max(1, (+l.qty || 0) + (a === 'inc' ? 1 : -1)); b.closest('.step').querySelector('input').value = l.qty; save(); updateLive(); }
  else if (a === 'csv-tpl') csvTemplate();
  else if (a === 'calc') { const v = validate(); if (v !== true) { render(); dlg.querySelector(`[data-id="${v}"]`)?.scrollIntoView({ block: 'center' }); return; }
    result = compute(); if (!result.totals.pieces) { errors = {}; render(); dlg.querySelector('#as-live').innerHTML = '<span class="err">Nenhum item pôde ser calculado ainda. Escolha o tipo de ampola dos medicamentos.</span>'; return; } view = 'result'; render(); dlg.querySelector('.as-scroll').scrollTop = 0; }
  else if (a === 'back') { view = 'list'; render(); }
  else if (a === 'view3d') { const set = result.kits[+b.dataset.k].sets[+b.dataset.s]; dlg.close(); await loadPlan(set); }
  else if (a === 'send') send();
  else if (a === 'download') download(buildOrder());
  else if (a === 'copy') { try { await navigator.clipboard.writeText(summaryText()); msg('Resumo copiado.', 'ok'); } catch { msg('Não foi possível copiar automaticamente.', 'err'); } }
}
function onInput(e) {
  const t = e.target;
  if (t.dataset.f) { const l = lineOf(t); if (!l) return; l[t.dataset.f] = t.value; if (errors[l.id]) { delete errors[l.id][t.dataset.f]; t.removeAttribute('aria-invalid'); } save(); updateLive(); }
  else if (t.dataset.c && t.type !== 'checkbox') { cust[t.dataset.c] = t.value; save(); }
}
async function onChange(e) {
  const t = e.target;
  if (t.dataset.a === 'csv-file' && t.files[0]) { try { const got = parseCsv(await t.files[0].text()); if (got.length) { lines = got; errors = {}; save(); render(); } } catch { /* arquivo ilegível */ } }
  else if (t.dataset.c === 'ok') cust.ok = t.checked;
}
