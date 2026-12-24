// Business rules for the solar project. Change the settings to suit the installer.
// The n8n workflow holds a copy of the scoring rules, so change them there too.
export const storageKey = 'dhoop-leads';
export const publicActions = ['create'];
export const teamActions = ['list', 'update'];

export const settings = {
  company: 'Dhoop Rooftop',
  tariff: 8,             // rupees per unit of electricity
  unitsPerKw: 120,       // units one kW makes in a month
  panelWatts: 540,
  sqftPerKw: 100,        // free roof needed for one kW
  costPerKw: 60000,      // rupees, before any subsidy
  shareOfBill: 0.9,      // fixed charges stay, so never promise the whole bill
  maxKw: 10,
};

export const stages = ['New', 'Contacted', 'Site visit', 'Won', 'Lost'];
export const roofs = ['Flat concrete', 'Sloping sheet or tile', 'Not sure'];
export const owners = ['I own it', 'My family owns it', 'I rent'];
export const timelines = ['This month', 'In 1 to 3 months', 'Just finding out'];
export const areas = [200, 500, 1000];

export function estimate(bill, area) {
  const s = settings;
  const wanted = Math.min(bill / s.tariff / s.unitsPerKw, area / s.sqftPerKw, s.maxKw);
  const kw = Math.max(1, Math.floor(wanted * 2) / 2);
  const units = kw * s.unitsPerKw;
  const saving = Math.round(Math.min(units * s.tariff, bill * s.shareOfBill) / 50) * 50;
  const cost = kw * s.costPerKw;
  return { kw, units, saving, cost, panels: Math.ceil((kw * 1000) / s.panelWatts), sqft: kw * s.sqftPerKw, years: Math.round((cost / (saving * 12)) * 10) / 10 };
}

export function score(lead) {
  const points = [
    ['Electricity bill', lead.bill >= 8000 ? 35 : lead.bill >= 4000 ? 28 : lead.bill >= 2000 ? 18 : 8],
    ['Can decide on the roof', lead.owner === 'I own it' ? 30 : lead.owner === 'My family owns it' ? 20 : 0],
    ['When they want it', lead.timeline === 'This month' ? 25 : lead.timeline === 'In 1 to 3 months' ? 15 : 5],
    ['Roof type known', lead.roof === 'Not sure' ? 0 : 10],
  ];
  const total = points.reduce((sum, [, p]) => sum + p, 0);
  const rating = total >= 75 ? 'Hot' : total >= 50 ? 'Warm' : 'Cool';
  return { total, rating, points, callWithinHours: { Hot: 2, Warm: 24, Cool: 72 }[rating] };
}

const text = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const need = (ok, message) => { if (!ok) throw new Error(message); };

export function clean(action, input) {
  if (action === 'list') return {};
  if (action === 'update') {
    const out = { ref: text(input.ref, 20), stage: text(input.stage, 20), note: text(input.note, 800) };
    need(out.ref, 'The lead number is missing.');
    need(!out.stage || stages.includes(out.stage), 'That stage does not exist.');
    need(out.stage || out.note, 'Write a note or choose a stage.');
    return out;
  }
  const out = {
    name: text(input.name, 80), phone: String(input.phone ?? '').replace(/\D/g, '').slice(-10), email: text(input.email, 120).toLowerCase(),
    place: text(input.place, 100), bill: Number(input.bill), area: Number(input.area),
    roof: text(input.roof, 40), owner: text(input.owner, 40), timeline: text(input.timeline, 40),
  };
  need(!text(input.website, 50), 'We could not accept this form.');
  need(out.name.length > 1, 'Enter your name.');
  need(/^[6-9]\d{9}$/.test(out.phone), 'Enter a 10-digit mobile number.');
  need(!out.email || /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(out.email), 'Check the email address.');
  need(out.place.length > 1, 'Enter your area and city.');
  need(out.bill >= 500 && out.bill <= 100000, 'Enter a monthly bill between ₹500 and ₹1,00,000.');
  need(areas.includes(out.area), 'Choose how much roof is free.');
  need(roofs.includes(out.roof) && owners.includes(out.owner) && timelines.includes(out.timeline), 'Answer the questions about your roof.');
  need(input.consent === true, 'Tick the box so we may call you.');
  return out;
}

const newRef = (prefix) => prefix + '-' + Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');

export function createRecord(input, now) {
  const rating = score(input);
  const createdAt = now.toISOString();
  return {
    ref: newRef('DR'), ...input, estimate: estimate(input.bill, input.area),
    score: rating.total, rating: rating.rating, points: rating.points, stage: 'New', createdAt,
    callBy: new Date(now.getTime() + rating.callWithinHours * 3600000).toISOString(),
    history: [{ at: createdAt, text: 'Enquiry received from the website' }],
  };
}

export function applyAction(action, input, record, now) {
  if (!record) return { code: 404, save: false, record: null, reply: { error: 'That lead was not found.' } };
  const next = { ...record, history: [...record.history] };
  const at = now.toISOString();
  if (input.stage && input.stage !== record.stage) {
    next.stage = input.stage;
    next.history.push({ at, text: `Moved from ${record.stage} to ${input.stage}` });
  }
  if (input.note) next.history.push({ at, text: input.note, note: true });
  return { code: 200, save: true, record: next, reply: { record: next } };
}

export const publicView = ({ ref, name, estimate: e, callBy }) => ({ ref, name, estimate: e, callBy });
export const isLate = (lead, now = new Date()) => lead.stage === 'New' && new Date(lead.callBy) < now;

export function sampleRecords(now) {
  const people = [
    ['Meera Khandelwal', 'Vaishali Nagar, Jaipur', 9500, 1000, 0, 0, 0, 'New', 0.7],
    ['Imran Qureshi', 'Mansarovar, Jaipur', 6200, 500, 0, 0, 1, 'New', 30],
    ['Sunita Rathore', 'C-Scheme, Jaipur', 4400, 500, 1, 1, 1, 'Contacted', 52],
    ['Devendra Saini', 'Sanganer, Jaipur', 12500, 1000, 1, 0, 0, 'Site visit', 96],
    ['Farah Naqvi', 'Raja Park, Jaipur', 3100, 200, 0, 1, 2, 'New', 9],
    ['Lokesh Meena', 'Jagatpura, Jaipur', 7800, 500, 0, 0, 0, 'Contacted', 27],
    ['Anita Bhargava', 'Malviya Nagar, Jaipur', 5600, 500, 0, 0, 0, 'Won', 260],
    ['Prakash Joshi', 'Ajmer Road, Jaipur', 1900, 200, 2, 2, 2, 'Lost', 210],
  ];
  return people.map(([name, place, bill, area, roof, owner, timeline, stage, hoursAgo], i) => {
    const made = new Date(now.getTime() - hoursAgo * 3600000);
    const lead = createRecord({ name, phone: '00000000' + (10 + i), email: '', place, bill, area, roof: roofs[roof], owner: owners[owner], timeline: timelines[timeline] }, made);
    lead.stage = stage;
    if (stage !== 'New') lead.history.push({ at: new Date(made.getTime() + 5400000).toISOString(), text: `Moved from New to ${stage}` });
    return lead;
  });
}
