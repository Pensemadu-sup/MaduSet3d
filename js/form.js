// Assistente "Montar pela minha lista": o cliente informa medicamentos e quantidades; o planner calcula Open Sets,
// módulos e sets; o resultado abre em 3D e vai para a MAD.U como planilha + mensagem de WhatsApp.
import { allKits, kitLabel, kitLine } from './kits.js';
import { COLORS, ASSISTANT, BASE_DIMS, DIVIDIR } from './config.js';
import { holeTypes, kindOf, planOrder, splitBases } from './planner.js';
import { loadCores, classOf, recommendedColor } from './cores.js';
import { dimsLabel } from './juntar.js';
import { loadAmpolas, loadMedicamentos, hasAmpolas, allNames, allVolumes, medConc, lookupAmpola, loadReferencia, estimateDiameter } from './ampolas.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEY = 'madu-assist-draft/2';
const uid = () => Math.random().toString(36).slice(2, 9);
const blank = () => ({ id: uid(), name: '', ml: '', strength: '', maker: '', kind: '', size: '', qty: 10, kit: '', color: 'branco', manual: false });
let cat, loadPlan, dlg, lines = [blank()], cust = { name: '', org: '', notes: '' }, view = 'list', errors = {}, result = null, splitSize = DIVIDIR.padrao;

/* Tamanho da ampola: pela tabela da MAD.U (medicamento + ml) quando existe; senão, o que o cliente escolher. */
function auto(l) {
  if (!hasAmpolas() || l.manual) return null;
  const a = lookupAmpola(l.name, l.ml); if (!a) return null;
  const hole = a.kind === 'round' ? holeTypes(cat).filter((t) => kindOf(t) === 'round').find((t) => parseInt(t) >= Math.ceil(a.diameter - 1e-6)) || '' : '';
  return { kind: a.kind, size: hole, estimated: a.estimated };
}
/* Sugestão pelo volume (padrão ISO) para quem escolheu "Redonda": some quando já há diâmetro escolhido. */
function sug(l, rounds) {
  const e = estimateDiameter(l.ml); if (!e || l.size) return '';
  const hole = rounds.find((t) => parseInt(t) >= Math.ceil(e.diameter - 1e-6)); if (!hole) return '';
  return `<p class="help">Ampola de ${e.ml} ml costuma ter cerca de ${String(e.diameter).replace('.', ',')} mm (estimativa, a MAD.U confirma). <button type="button" class="lnk" data-a="size" data-v="${hole}">Usar ${parseInt(hole)} mm</button></p>`;
}
const typeOf = (l) => { const a = auto(l), k = a ? a.kind : l.kind, s = a ? a.size : l.size; return k === 'round' ? s : k === 'square' ? '22×22 mm' : k === 'blister' ? 'Blister' : ''; };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ lines, cust })); } catch { /* sem storage */ } };
const restoreDraft = () => { try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d?.lines?.length) { lines = d.lines; cust = { ...cust, ...d.cust }; } } catch { /* rascunho inválido */ } };
const compute = () => planOrder(lines.map((l) => ({ ...l, type: typeOf(l) })), cat, splitSize);
const grouped = (pieces) => { const m = new Map(); pieces.forEach((p) => m.set(p.id, (m.get(p.id) || 0) + 1)); return [...m].map(([id, n]) => `${n} × Open Set ${cat[id].frac} · ${cat[id].model}`).join(' + '); };

export async function initAssistant(o) {
  cat = o.catalog; loadPlan = o.loadPlan; dlg = document.getElementById('assist'); restoreDraft();
  o.button?.addEventListener('click', open);
  dlg.addEventListener('click', onClick); dlg.addEventListener('input', onInput); dlg.addEventListener('change', onChange);
  await Promise.all([loadAmpolas(), loadMedicamentos(), loadReferencia(), loadCores()]);
}
function open() { view = 'list'; render(); if (!dlg.open) dlg.showModal(); }

/* ---------------- lista ---------------- */
function midHtml(l) {
  const er = errors[l.id] || {}, a = auto(l), rounds = holeTypes(cat).filter((t) => kindOf(t) === 'round');
  const qty = `<div class="f f-qty"><span>Quantas ampolas guardar?</span><div class="step"><button type="button" data-a="dec" aria-label="Diminuir">−</button><input data-f="qty" type="number" inputmode="numeric" min="1" value="${esc(l.qty)}" ${er.qty ? 'aria-invalid="true"' : ''}><button type="button" data-a="inc" aria-label="Aumentar">+</button></div>${er.qty ? '<em class="err">Mínimo 1.</em>' : ''}</div>`;
  if (a) return `<div class="f">${a.estimated ? '<p class="auto"><b>Tamanho estimado</b> pelo padrão das ampolas. A MAD.U confirma com você antes de produzir.</p>' : '<p class="auto"><b>✓ Tamanho identificado</b> na tabela da MAD.U. Você não precisa medir nada.</p>'}<button type="button" class="lnk" data-a="manual">Escolher o tipo manualmente</button></div>${qty}`;
  const seg = [['round', 'Redonda'], ['square', 'Quadrada'], ['blister', 'Blister'], ['unknown', 'Não sei']].map(([k, t]) => `<button type="button" class="sg ${l.kind === k ? 'on' : ''}" data-a="kind" data-v="${k}" aria-pressed="${l.kind === k}">${t}</button>`).join('');
  const miss = hasAmpolas() && l.name.trim() && !l.manual ? '<p class="help">Não achamos esse medicamento e volume na nossa tabela. Escolha o tipo abaixo ou "Não sei" e a MAD.U confirma.</p>' : '';
  const sub = l.kind === 'round'
    ? `<div class="f"><span>Diâmetro externo da ampola</span>${sug(l, rounds)}<div class="chips2" role="group" aria-label="Diâmetro">${rounds.map((t) => `<button type="button" class="ch ${l.size === t ? 'on' : ''}" data-a="size" data-v="${t}">${parseInt(t)}<small>mm</small></button>`).join('')}</div>${er.size ? '<em class="err">Escolha o diâmetro.</em>' : '<em class="help">Meça o corpo da ampola. Na dúvida, escolha "Não sei".</em>'}</div>`
    : l.kind === 'square' ? '<p class="help">Furo quadrado de 22 × 22 mm.</p>' : l.kind === 'blister' ? '<p class="help">Cartela blister.</p>'
    : l.kind === 'unknown' ? '<p class="help">Sem problema: a MAD.U confirma o tipo com você. Este item fica fora do cálculo por enquanto.</p>' : '';
  return `<div class="f"><span>Tipo de ampola</span>${miss}<div class="seg" role="group" aria-label="Tipo de ampola">${seg}</div>${er.kind ? '<em class="err">Escolha o tipo (ou "Não sei").</em>' : ''}</div>${sub}${qty}`;
}
/* Dica da cor pelo padrão ISO 26825 para o medicamento da linha (só aparece quando o medicamento é reconhecido). */
function corHint(l) {
  const c = classOf(l.name); if (!c) return '';
  const rec = COLORS.find((x) => x.id === c.cor);
  return `<em class="help">Padrão ISO 26825 (${esc(c.nome)}): ${esc(c.padrao)}.${rec ? ` <button type="button" class="lnk" data-a="color" data-v="${rec.id}">Usar ${esc(rec.name)}</button>` : ' Não há essa cor na paleta atual.'}</em>`;
}
function rowHtml(l, i) {
  const er = errors[l.id] || {}, vols = allVolumes(l.name);
  return `<li class="row" data-id="${l.id}">
    <div class="r-top"><span class="r-n">${i + 1}</span>
      <label class="f f-name"><span>Medicamento</span><input data-f="name" value="${esc(l.name)}" placeholder="Ex.: Fentanila" autocomplete="off" list="dl-names" ${er.name ? 'aria-invalid="true"' : ''}>${er.name ? '<em class="err">Informe o nome.</em>' : ''}</label>
      <label class="f f-ml"><span>Volume (ml)</span><input data-f="ml" value="${esc(l.ml)}" inputmode="decimal" placeholder="Ex.: 2" autocomplete="off" list="dl-ml-${l.id}"><datalist id="dl-ml-${l.id}">${vols.map((v) => `<option value="${v}">`).join('')}</datalist></label>
      <label class="f f-str"><span>Concentração</span><input data-f="strength" value="${esc(l.strength)}" placeholder="Ex.: 0,05 mg/ml" autocomplete="off"></label>
      <button type="button" class="x" data-a="del" aria-label="Remover medicamento ${i + 1}">✕</button></div>
    <div class="r-mid">${midHtml(l)}</div>
    <details class="more"><summary>Mais detalhes (opcional)</summary><div class="r-more">
      <label class="f"><span>Fabricante</span><input data-f="maker" value="${esc(l.maker)}" autocomplete="off"></label>
      <label class="f"><span>Kit ou setor (agrupa em um set)</span><input data-f="kit" value="${esc(l.kit)}" placeholder="Ex.: Kit Infarto" autocomplete="off"></label>
      <div class="f"><span>Cor do Open Set</span><div class="chips2">${COLORS.filter((c) => !c.stripe || c.id === recommendedColor(l.name) || c.id === l.color).map((c) => `<button type="button" class="dotc ${l.color === c.id ? 'on' : ''}" data-a="color" data-v="${c.id}" style="background:${c.stripe ? `repeating-linear-gradient(135deg,${c.hex} 0 4px,${c.stripe} 4px 7px)` : c.hex}" aria-label="${c.name}" title="${c.name}"></button>`).join('')}</div>${corHint(l)}</div></div></details>
    <p class="r-res" data-res></p></li>`;
}
function listHtml() {
  return `<form class="as" novalidate onsubmit="return false"><header class="as-h"><div><h2 id="as-title">Monte seu MAD.U SET pela sua lista</h2><p>Conte o que você guarda. A gente calcula quantos módulos e sets você precisa e mostra em 3D.</p></div><button type="button" class="x big" data-a="close" aria-label="Fechar">✕</button></header>
    <div class="as-scroll"><datalist id="dl-names">${allNames().map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
      <div class="as-tools"><button type="button" class="ghost sm" data-a="recolor">Aplicar cores recomendadas</button><button type="button" class="ghost sm" data-a="csv-tpl">Baixar planilha modelo</button><label class="ghost sm filebtn">Importar planilha (.csv)<input type="file" accept=".csv,text/csv" data-a="csv-file" hidden></label></div>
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
/* Se algum kit é grande (8 módulos ou mais), o cliente pode dividir em sets menores (4 ou 2 módulos). */
function splitHtml(r) {
  if (Math.max(0, ...r.kits.map((k) => Math.max(0, ...splitBases(k.moduleCount)))) < DIVIDIR.aPartirDe) return '';
  const opt = (v, t) => `<button type="button" class="sg ${splitSize === v ? 'on' : ''}" data-a="split" data-v="${v}" aria-pressed="${splitSize === v}">${t}</button>`;
  return `<div class="f"><span>Como dividir os módulos?</span><div class="seg" role="group" aria-label="Divisão em sets">${opt(0, 'Um set só')}${DIVIDIR.tamanhos.map((n) => opt(n, `Sets de ${n} módulos`)).join('')}</div><em class="help">Sets menores são mais leves e fáceis de levar. O total de módulos é o mesmo.</em></div>`;
}
function resultHtml() {
  const r = result, t = r.totals;
  const kits = r.kits.map((k, ki) => `<li class="kit"><div><b>${esc(k.name)}</b><span>${k.pieces} Open Sets · ${k.moduleCount} ${k.moduleCount === 1 ? 'módulo' : 'módulos'}</span></div>
    <div class="sets">${k.sets.map((s, si) => `<button type="button" class="setb" data-a="view3d" data-k="${ki}" data-s="${si}"><b>Set de ${s.base} módulos</b><small>${BASE_DIMS[s.base].catalog}</small><span>Ver em 3D</span></button>`).join('')}</div></li>`).join('');
  const rows = lines.map((l) => { const x = r.perLine.get(l.id); if (!x || x.status === 'incomplete') return '';
    return `<tr><td><b>${esc(l.name)}</b><small>${esc([l.ml && l.ml + ' ml', l.strength].filter(Boolean).join(' · '))}</small></td><td>${esc(l.qty)}</td><td>${x.status === 'ok' ? esc(grouped(x.pieces)) : `<em>${x.status === 'pending' ? 'tipo a confirmar' : 'sem Open Set para esse formato'}</em>`}</td></tr>`; }).join('');
  const notes = [...r.pending.map((p) => `${esc(p.line.name)}: ${p.why}.`), ...r.warnings.map(esc)];
  return `<form class="as" novalidate onsubmit="return false"><header class="as-h"><div><h2 id="as-title">Seu MAD.U SET sob medida</h2><p>Esta é a nossa proposta com base na sua lista. A MAD.U confirma tudo com você antes de produzir.</p></div><button type="button" class="x big" data-a="close" aria-label="Fechar">✕</button></header>
    <div class="as-scroll"><div class="kpis"><div><b>${t.sets}</b><span>${t.sets === 1 ? 'set' : 'sets'}</span></div><div><b>${t.modules}</b><span>módulos</span></div><div><b>${t.pieces}</b><span>Open Sets</span></div><div><b>${t.ampoules}</b><span>ampolas</span></div></div>
      ${splitHtml(r)}
      <ul class="kits">${kits}</ul>
      <div class="tw"><table><thead><tr><th>Medicamento</th><th>Ampolas</th><th>Open Sets</th></tr></thead><tbody>${rows}</tbody></table></div>
      ${notes.length ? `<div class="note warn"><span><b>Pontos a confirmar</b><br>${notes.join('<br>')}</span></div>` : ''}
      <h3>Identificação do pedido <small>(opcional)</small></h3>
      <div class="cust"><label class="f"><span>Seu nome</span><input data-c="name" value="${esc(cust.name)}" autocomplete="name"></label><label class="f"><span>Instituição / empresa</span><input data-c="org" value="${esc(cust.org)}" autocomplete="organization"></label>
        <label class="f wide"><span>Observações</span><input data-c="notes" value="${esc(cust.notes)}"></label></div>
      <p class="help">Ao enviar, geramos uma planilha com o seu pedido e abrimos o WhatsApp com a mensagem pronta. No computador, é só anexar a planilha na conversa.</p>
      <p id="as-msg" class="msg" role="status" aria-live="polite"></p></div>
    <footer class="as-f"><button type="button" class="ghost" data-a="back">Voltar e ajustar</button><div class="as-fr"><button type="button" class="ghost" data-a="download">Baixar planilha</button><button type="button" class="pri" data-a="send">Enviar pelo WhatsApp</button></div></footer></form>`;
}

/* ---------------- planilha + WhatsApp ---------------- */
const XLSX_URL = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
let xlsxP;
const loadXlsx = () => (xlsxP ||= Promise.race([new Promise((res, rej) => {
  if (window.XLSX) return res(window.XLSX);
  const s = document.createElement('script'); s.src = XLSX_URL; s.onload = () => res(window.XLSX); s.onerror = () => { xlsxP = null; rej(new Error('xlsx')); }; document.head.append(s);
}), new Promise((_, rej) => setTimeout(() => { if (!window.XLSX) xlsxP = null; rej(new Error('timeout')); }, 8000))]));
function sheets() {
  const r = result || compute(), t = r.totals;
  const resumo = [['Pedido MAD.U SET'], ['Data', new Date().toLocaleString('pt-BR')], ['Nome', cust.name], ['Instituição', cust.org], ['Observações', cust.notes], [],
    ['Sets', t.sets], ['Módulos', t.modules], ['Open Sets', t.pieces], ['Ampolas', t.ampoules], [],
    ...r.kits.flatMap((k) => k.sets.map((s) => [`${k.name}`, `Set de ${s.base} módulos (${BASE_DIMS[s.base].catalog})`])),
    ...(r.pending.length || r.warnings.length ? [[], ['Pontos a confirmar'], ...r.pending.map((p) => [p.line.name, p.why]), ...r.warnings.map((w) => [w])] : [])];
  const pedido = [['Medicamento', 'Volume (ml)', 'Concentração', 'Fabricante', 'Kit/setor', 'Tipo de ampola', 'Furo', 'Quantidade', 'Cor', 'Open Sets sugeridos']];
  lines.filter((l) => l.name.trim()).forEach((l) => { const x = r.perLine.get(l.id), ty = typeOf(l), a = auto(l);
    pedido.push([l.name, l.ml, l.strength, l.maker, l.kit, (a ? a.kind : l.kind) === 'round' ? 'Redonda' : (a ? a.kind : l.kind) === 'square' ? 'Quadrada' : (a ? a.kind : l.kind) === 'blister' ? 'Blister' : 'A confirmar', ty || '', +l.qty, COLORS.find((c) => c.id === l.color)?.name || '', x?.status === 'ok' ? grouped(x.pieces) : 'a confirmar']); });
  const mont = [['Kit', 'Set', 'Módulo', 'Open Set', 'Fração', 'Cor', 'Gravação']];
  r.kits.forEach((k) => k.sets.forEach((s, si) => s.modules.forEach((m, mi) => m.slots.forEach((id, i) => { if (id) mont.push([k.name, `Set ${si + 1} (${s.base} módulos)`, mi + 1, cat[id].model, cat[id].frac, COLORS.find((c) => c.id === m.colors[i])?.name || '', m.texts[i]]); }))));
  return { resumo, pedido, mont };
}
const orderDefs = () => { const { resumo, pedido, mont } = sheets(); return [['Resumo', resumo, [22, 40]], ['Pedido', pedido, [28, 11, 18, 18, 16, 15, 10, 11, 12, 48]], ['Montagem', mont, [18, 24, 9, 16, 8, 12, 36]]]; };
/** defs: [[nome da aba, linhas, larguras das colunas], ...] -> arquivo .xlsx (ou .csv se a biblioteca não carregar). */
async function makeFile(defs = orderDefs()) {
  try {
    const X = await loadXlsx(), wb = X.utils.book_new();
    defs.forEach(([n, rows, w]) => { const ws = X.utils.aoa_to_sheet(rows); ws['!cols'] = w.map((x) => ({ wch: x })); X.utils.book_append_sheet(wb, ws, n); });
    return new File([X.write(wb, { bookType: 'xlsx', type: 'array' })], 'pedido-madu-set.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  } catch { // sem acesso à biblioteca: CSV abre no Excel
    const csv = (rows) => rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
    return new File(['\uFEFF' + defs.map((d) => csv(d[1])).join('\n\n')], 'pedido-madu-set.csv', { type: 'text/csv;charset=utf-8' });
  }
}
function saveFile(f) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
function msg(t, kind = '', html = false) { const m = dlg.querySelector('#as-msg'); if (m) { m[html ? 'innerHTML' : 'textContent'] = t; m.className = 'msg ' + kind; } }
const waUrl = () => `https://wa.me/${ASSISTANT.whatsapp || ''}?text=${encodeURIComponent(ASSISTANT.message)}`;
async function sendWhats(defs = orderDefs(), notify = msg, extra = []) {
  const mobile = !!navigator.canShare && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const tab = mobile ? null : window.open('about:blank', '_blank');   // abre já, dentro do clique, para o navegador não bloquear
  notify('Gerando a planilha…');
  const file = await makeFile(defs), files = [file, ...extra], names = files.map((f) => `"${f.name}"`).join(' e ');
  if (mobile && navigator.canShare({ files })) {
    try { await navigator.share({ files, text: ASSISTANT.message }); notify('Escolha o WhatsApp para enviar.', 'ok'); return; } catch (e) { if (e.name === 'AbortError') { notify(''); return; } }
  }
  files.forEach((f, i) => setTimeout(() => saveFile(f), i * 500));
  if (tab) { tab.opener = null; tab.location.href = waUrl(); notify(`Baixamos ${names}. No WhatsApp, anexe ${files.length > 1 ? 'os arquivos' : 'o arquivo'} (clipe) e envie.`, 'ok'); }
  else notify(`Baixamos ${names}. <a href="${waUrl()}" target="_blank" rel="noopener">Abrir o WhatsApp</a> e anexar.`, 'ok', true);
}

/** Pedido de orçamento a partir da montagem feita no configurador 3D (etapa Resumo). */
export function sendConfig(state, notify, extra = []) {
  const kits = allKits(state), rows = [['Kit', 'Módulo', 'Open Set', 'Fração', 'Medidas (mm)', 'Cor', 'Gravação']]; let total = 0;
  kits.forEach((k, ki) => k.modules.forEach((m, mi) => m.slots.forEach((id, si) => { if (!id) return; total++; const p = cat[id];
    rows.push([kitLabel(ki), mi + 1, p.model, p.frac, `${p.w} × ${p.d} × ${p.h}`, COLORS.find((c) => c.id === m.colors[si])?.name || '', m.texts?.[si] || '']); })));
  const resumo = [['Montagem MAD.U SET (configurador 3D)'], ['Data', new Date().toLocaleString('pt-BR')], ['Kits', kits.length], ...(kits.length === 1 ? [['Base inicial escolhida', `${state.initialBase} módulos`]] : []),
    ...kits.map((k, i) => [kitLabel(i), kitLine(k, i).split(' · ').slice(1).join(' · ')]), ['Open Sets', total]];
  return sendWhats([['Resumo', resumo, [24, 40]], ['Montagem', rows, [8, 9, 16, 8, 22, 14, 36]]], notify, extra);
}

/* ---------------- CSV de entrada ---------------- */
const CSV_HEAD = 'Medicamento;Volume em ml;Concentração;Fabricante;Tipo (redonda/quadrada/blister/não sei);Diâmetro em mm (se redonda e souber);Quantidade de ampolas;Kit ou setor';
function csvTemplate() { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + CSV_HEAD + '\nDipirona;2;500 mg/ml;;;;10;Kit 1\n'], { type: 'text/csv;charset=utf-8' })); a.download = 'madu-set-modelo.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
function parseCsv(txt) {
  const rows = txt.replace(/^\uFEFF/, '').split(/\r?\n/).filter((r) => r.trim()); if (!rows.length) return [];
  const d = (rows[0].match(/;/g) || []).length >= (rows[0].match(/,/g) || []).length ? ';' : ',';
  const split = (r) => r.split(new RegExp(`${d}(?=(?:[^"]*"[^"]*")*[^"]*$)`)).map((c) => c.trim().replace(/^"|"$/g, '').replace(/""/g, '"'));
  const rounds = holeTypes(cat).filter((t) => kindOf(t) === 'round');
  return rows.filter((r, i) => !(i === 0 && /medicamento/i.test(r))).map((r) => {
    const [name = '', ml = '', strength = '', maker = '', tipo = '', diam = '', qty = '', kit = ''] = split(r), n = parseInt(diam);
    const kind = /red/i.test(tipo) ? 'round' : /quad/i.test(tipo) ? 'square' : /blis/i.test(tipo) ? 'blister' : '', size = kind === 'round' && rounds.includes(`${n} mm`) ? `${n} mm` : '';
    return { ...blank(), name, ml, strength, maker, kind: kind === 'round' && !size ? 'unknown' : kind, size, qty: parseInt(qty) || 1, kit };
  }).filter((l) => l.name);
}

/* ---------------- eventos ---------------- */
const lineOf = (el) => lines.find((l) => l.id === el.closest('[data-id]')?.dataset.id);
function validate() {
  errors = {}; let first = null;
  lines.forEach((l) => { const e = {}, a = auto(l); if (!l.name.trim() && !l.kind && lines.length > 1) return;
    if (!l.name.trim()) e.name = 1; if (!a && !l.kind) e.kind = 1; if (!a && l.kind === 'round' && !l.size) e.size = 1; if (!(+l.qty >= 1)) e.qty = 1;
    if (Object.keys(e).length) { errors[l.id] = e; first = first || l.id; } });
  return !first ? true : first;
}
async function onClick(e) {
  const b = e.target.closest('[data-a]'); if (!b || (b.tagName === 'INPUT' && b.type === 'file')) return; const a = b.dataset.a, l = lineOf(b);
  if (a === 'close') dlg.close();
  else if (a === 'add') { lines.push(blank()); save(); render(); dlg.querySelector('.row:last-child input')?.focus(); dlg.querySelector('.as-scroll').scrollTop = 1e6; }
  else if (a === 'del' && l) { lines = lines.filter((x) => x !== l); if (!lines.length) lines = [blank()]; save(); render(); }
  else if (a === 'kind' && l) { l.kind = b.dataset.v; if (l.kind !== 'round') l.size = ''; delete errors[l.id]; save(); render(); }
  else if (a === 'manual' && l) { l.manual = true; save(); render(); }
  else if (a === 'size' && l) { l.size = b.dataset.v; save(); render(); }
  else if (a === 'color' && l) { l.color = b.dataset.v; save(); render(); }
  else if ((a === 'inc' || a === 'dec') && l) { l.qty = Math.max(1, (+l.qty || 0) + (a === 'inc' ? 1 : -1)); b.closest('.step').querySelector('input').value = l.qty; save(); updateLive(); }
  else if (a === 'recolor') { let ok = 0, sem = 0; lines.filter((x) => x.name.trim()).forEach((x) => { const c = recommendedColor(x.name); if (c) { x.color = c; ok++; } else sem++; }); save(); render();
    const live = dlg.querySelector('#as-live'); if (live) live.innerHTML = `<span>${ok} ${ok === 1 ? 'medicamento ficou' : 'medicamentos ficaram'} na cor do padrão ISO 26825.${sem ? ` ${sem} sem cor no padrão: mantivemos a que estava.` : ''} Confira e ajuste se quiser.</span>`; }
  else if (a === 'split') { splitSize = +b.dataset.v; result = compute(); render(); }
  else if (a === 'csv-tpl') csvTemplate();
  else if (a === 'calc') { const v = validate(); if (v !== true) { render(); dlg.querySelector(`[data-id="${v}"]`)?.scrollIntoView({ block: 'center' }); return; }
    result = compute(); if (!result.totals.pieces) { errors = {}; render(); dlg.querySelector('#as-live').innerHTML = '<span class="err">Nenhum item pôde ser calculado ainda. Informe o tipo de ampola dos medicamentos.</span>'; return; }
    view = 'result'; render(); dlg.querySelector('.as-scroll').scrollTop = 0; loadXlsx().catch(() => {}); }
  else if (a === 'back') { view = 'list'; render(); }
  else if (a === 'view3d') { const set = result.kits[+b.dataset.k].sets[+b.dataset.s]; dlg.close(); await loadPlan(set, { sets: result.kits[+b.dataset.k].sets.map((x) => ({ base: x.base, modules: x.modules })), idx: +b.dataset.s }); }
  else if (a === 'send') sendWhats();
  else if (a === 'download') { msg('Gerando a planilha…'); const f = await makeFile(); saveFile(f); msg(`Planilha "${f.name}" baixada.`, 'ok'); }
}
function onInput(e) {
  const t = e.target;
  if (t.dataset.f) {
    const l = lineOf(t); if (!l) return; l[t.dataset.f] = t.value;
    if (errors[l.id]) { delete errors[l.id][t.dataset.f]; t.removeAttribute('aria-invalid'); }
    if (t.dataset.f === 'name' || t.dataset.f === 'ml') {   // pode mudar a identificação automática: atualiza só a parte do tipo
      const row = t.closest('.row'), mid = row.querySelector('.r-mid'); mid.innerHTML = midHtml(l);
      if (!l.strength.trim()) { const c = medConc(l.name, l.ml); if (c) { l.strength = c; row.querySelector('[data-f="strength"]').value = c; } }
      if (t.dataset.f === 'name') row.querySelector(`#dl-ml-${l.id}`).innerHTML = allVolumes(l.name).map((v) => `<option value="${v}">`).join('');
    }
    save(); updateLive();
  } else if (t.dataset.c) { cust[t.dataset.c] = t.value; save(); }
}
async function onChange(e) {
  const t = e.target;
  if (t.dataset.a === 'csv-file' && t.files[0]) { try { const got = parseCsv(await t.files[0].text()); if (got.length) { lines = got; errors = {}; save(); render(); } } catch { /* arquivo ilegível */ } }
}
function render() {
  const sc = dlg.querySelector('.as-scroll')?.scrollTop || 0;
  dlg.innerHTML = view === 'list' ? listHtml() : resultHtml();
  const el = dlg.querySelector('.as-scroll'); if (el) el.scrollTop = sc; updateLive();
}
