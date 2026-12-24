import { $, call, downloadCsv, h, openDesk, relative, showDemoBar, when } from './client.js';
import { isLate, stages } from './rules.js';

const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
let leads = [];
let shownStage = 'New';
showDemoBar();

async function load() {
  leads = (await call('list')).records;
  draw();
}

function matching() {
  const words = $('#search').value.trim().toLowerCase();
  if (!words) return leads;
  return leads.filter((l) => [l.name, l.place, l.ref, l.phone].join(' ').toLowerCase().includes(words));
}

function card(lead) {
  const late = isLate(lead);
  return h('li', {}, h('button', { class: 'lead ' + lead.rating, onclick: () => open(lead.ref) },
    h('strong', {}, lead.name), lead.place,
    h('span', { class: 'facts' }, h('span', {}, `${lead.estimate.kw} kW, ${inr(lead.estimate.cost)}`), h('span', {}, `${lead.rating} ${lead.score}`)),
    lead.stage === 'New' && h('span', { class: 'due' + (late ? ' late' : '') }, (late ? 'Call was due ' : 'Call ') + relative(lead.callBy))));
}

function draw() {
  const late = leads.filter((l) => isLate(l)).length;
  const fresh = leads.filter((l) => l.stage === 'New').length;
  const active = leads.filter((l) => !['Won', 'Lost'].includes(l.stage));
  $('#headline').textContent = late ? `${late} ${late === 1 ? 'call is' : 'calls are'} late` : fresh ? `${fresh} to call` : 'Every new lead has been called';
  $('#money').textContent = `${active.length} open ${active.length === 1 ? 'lead' : 'leads'} worth ${inr(active.reduce((s, l) => s + l.estimate.cost, 0))} at list price.`;
  const found = matching();
  $('#tabs').replaceChildren(...stages.map((s) => h('button', { 'aria-pressed': String(s === shownStage), onclick: () => { shownStage = s; draw(); } }, `${s} ${found.filter((l) => l.stage === s).length}`)));
  $('#board').replaceChildren(...stages.map((stage) => {
    const list = found.filter((l) => l.stage === stage).sort((a, b) => (stage === 'New' ? new Date(a.callBy) - new Date(b.callBy) : new Date(b.createdAt) - new Date(a.createdAt)));
    return h('section', { class: 'stage' + (stage === shownStage ? ' shown' : '') },
      h('h2', {}, h('span', {}, stage), h('span', {}, String(list.length))),
      list.length ? h('ul', {}, ...list.map(card)) : h('p', { class: 'none' }, $('#search').value ? 'No match here.' : 'Nothing here yet.'));
  }));
}

function open(ref) {
  const lead = leads.find((l) => l.ref === ref);
  const dialog = $('#lead');
  const pairs = (rows) => h('dl', { class: 'pairs' }, ...rows.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))));
  const error = h('p', { class: 'error', role: 'alert' });
  const stage = h('select', { id: 'd-stage' }, ...stages.map((s) => h('option', { value: s, selected: s === lead.stage }, s)));
  const note = h('textarea', { id: 'd-note', maxLength: 800 });
  const save = h('button', { class: 'button' }, 'Save');
  const form = h('form', { class: 'd-form', onsubmit: async (event) => {
    event.preventDefault();
    if (stage.value === lead.stage && !note.value.trim()) { error.textContent = 'Write a note or choose a new stage.'; return; }
    save.disabled = true;
    try {
      const { record } = await call('update', { ref, stage: stage.value, note: note.value });
      leads = leads.map((l) => (l.ref === ref ? record : l));
      draw();
      open(ref);
    } catch (e) { error.textContent = e.message; save.disabled = false; }
  } },
  h('h3', {}, 'Update'),
  h('div', { class: 'field' }, h('label', { htmlFor: 'd-stage' }, 'Stage'), stage),
  h('div', { class: 'field' }, h('label', { htmlFor: 'd-note' }, 'Note'), note), error, save);

  dialog.replaceChildren(
    h('div', { class: 'd-head' },
      h('div', {}, h('h2', { id: 'lead-name' }, lead.name), h('a', { href: 'tel:+91' + lead.phone }, 'Call +91 ' + lead.phone)),
      h('button', { onclick: () => dialog.close() }, 'Close')),
    h('div', { class: 'd-body' },
      h('div', {}, h('h3', {}, 'Enquiry'), pairs([
        ['Number', lead.ref], ['Area', lead.place], lead.email && ['Email', lead.email], ['Bill', inr(lead.bill) + ' a month'],
        ['System', `${lead.estimate.panels} panels, ${lead.estimate.kw} kW`], ['List price', inr(lead.estimate.cost)],
        ['Roof', lead.roof], ['Owner', lead.owner], ['Wants it', lead.timeline],
      ].filter(Boolean))),
      form,
      h('div', {}, h('h3', {}, `Score: ${lead.score} of 100 (${lead.rating})`), pairs(lead.points.map(([k, v]) => [k, String(v)]))),
      h('div', {}, h('h3', {}, 'History'), h('ul', { class: 'log' }, ...[...lead.history].reverse().map((x) => h('li', { class: x.note && 'noted' }, x.text, h('time', {}, when(x.at))))))));
  if (!dialog.open) dialog.showModal();
}

$('#lead').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
$('#search').addEventListener('input', draw);
$('#refresh').addEventListener('click', async () => {
  $('#desk-error').textContent = '';
  try { await load(); } catch (e) { $('#desk-error').textContent = e.message; }
});
$('#export').addEventListener('click', () => downloadCsv('leads.csv', [
  ['Number', 'Received', 'Name', 'Phone', 'Email', 'Area', 'Monthly bill', 'kW', 'List price', 'Score', 'Rating', 'Stage'],
  ...matching().map((l) => [l.ref, when(l.createdAt), l.name, l.phone, l.email, l.place, l.bill, l.estimate.kw, l.estimate.cost, l.score, l.rating, l.stage]),
]));
openDesk(load);
