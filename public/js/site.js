import { $, call, h, showDemoBar, when } from './client.js';
import { estimate, owners, roofs, settings, timelines } from './rules.js';
import { drawRoof } from './roof.js';

const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
const setPanels = drawRoof($('#roof'));
showDemoBar();

for (const [id, options] of [['#roofkind', roofs], ['#owner', owners], ['#timeline', timelines]]) {
  $(id).append(h('option', { value: '' }, 'Choose'), ...options.map((o) => h('option', { value: o }, o)));
}

const picked = () => ({ bill: Number($('#bill').value), area: Number($('input[name=area]:checked').value) });
const years = (e) => `about ${e.years} years`;

function refresh() {
  const { bill, area } = picked();
  const e = estimate(bill, area);
  $('#bill').style.setProperty('--fill', ((bill - 1000) / 19000) * 100 + '%');
  $('#bill').setAttribute('aria-valuetext', inr(bill) + ' a month');
  $('#bill-out').textContent = inr(bill);
  $('#answer').textContent = `${e.panels} panels, a ${e.kw} kW system.`;
  $('#saving').textContent = 'about ' + inr(e.saving);
  $('#cost').textContent = 'about ' + inr(e.cost);
  $('#years').textContent = years(e);
  setPanels(e.panels);
  $('#slip').replaceChildren(...[
    ['Monthly bill', inr(bill)], ['Panels', `${e.panels} (${e.kw} kW)`], ['Roof used', `about ${e.sqft} sq ft`],
    ['Saved each month', 'about ' + inr(e.saving)], ['Price before subsidy', 'about ' + inr(e.cost)],
  ].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))));
}
$('#bill').addEventListener('input', refresh);
document.querySelectorAll('input[name=area]').forEach((r) => r.addEventListener('change', refresh));
refresh();

$('#assumptions').append(...[
  ['Price of electricity', `₹${settings.tariff} a unit`], ['What 1 kW of panels makes', `${settings.unitsPerKw} units a month`],
  ['Size of one panel', `${settings.panelWatts} watts`], ['Roof needed for 1 kW', `${settings.sqftPerKw} sq ft`],
  ['Price of 1 kW, fitted', inr(settings.costPerKw)],
].map(([k, v]) => h('tr', {}, h('th', { scope: 'row' }, k), h('td', {}, v))));

const checks = [
  ['name', (v) => v.trim().length > 1, 'Enter your name.'],
  ['phone', (v) => /^[6-9]\d{9}$/.test(v.replace(/\D/g, '').slice(-10)), 'Enter a 10-digit mobile number.'],
  ['place', (v) => v.trim().length > 1, 'Enter your area and city.'],
  ['roofkind', Boolean, 'Choose your roof type.'],
  ['owner', Boolean, 'Choose who owns the roof.'],
  ['timeline', Boolean, 'Choose when you want it.'],
];

$('#form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;
  const error = $('#error');
  error.textContent = '';
  let first;
  for (const [id, ok, message] of checks) {
    const field = document.getElementById(id);
    const bad = !ok(field.value);
    field.setAttribute('aria-invalid', bad);
    if (bad && !first) { first = field; error.textContent = message; }
  }
  if (!first && !form.consent.checked) { first = form.consent; error.textContent = 'Tick the box so we may call you.'; }
  if (first) return first.focus();

  const button = form.querySelector('button');
  button.disabled = true;
  button.textContent = 'Booking…';
  try {
    const { record } = await call('create', { ...Object.fromEntries(new FormData(form)), consent: true, ...picked() });
    form.hidden = true;
    $('#done').hidden = false;
    $('#done').replaceChildren(
      h('h3', {}, 'Your visit request is in'),
      h('p', {}, `Thank you, ${record.name}. We will call you by ${when(record.callBy)} to fix a day.`),
      h('p', {}, 'Your number is ', h('strong', {}, record.ref), '. Mention it if you call us.'),
      h('p', {}, `We noted ${record.estimate.panels} panels (${record.estimate.kw} kW), saving about ${inr(record.estimate.saving)} a month.`),
    );
    $('#done').focus();
  } catch (e) {
    error.textContent = e.message;
  }
  button.disabled = false;
  button.textContent = 'Book a roof visit';
});
