// Draws the house. Every corner is a point in metres, turned into a flat drawing by at().
const NS = 'http://www.w3.org/2000/svg';
const SCALE = 27;
const at = (x, y, z = 0) => [400 + (x - y) * 0.866 * SCALE, 330 + (x + y) * 0.5 * SCALE - z * SCALE];
const W = 13; // left to right
const D = 10; // front to back
const H = 6.4;

function shape(tag, props, parent) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(props)) node.setAttribute(k, v);
  parent.append(node);
  return node;
}
const poly = (parent, points, fill, extra = {}) =>
  shape('polygon', { points: points.map((p) => at(...p).map((n) => n.toFixed(1)).join(',')).join(' '), fill, ...extra }, parent);

function wall(svg, a, b, z0, z1, fill) { poly(svg, [[...a, z0], [...b, z0], [...b, z1], [...a, z1]], fill); }

function windowOn(svg, side, from, width, z0, height) {
  const p = (u, z) => (side === 'front' ? [u, D, z] : [W, u, z]);
  const frame = (o, fill) => poly(svg, [p(from - o, z0 - o), p(from + width + o, z0 - o), p(from + width + o, z0 + height + o), p(from - o, z0 + height + o)], fill);
  frame(0.16, '#fff3e6');
  frame(0, '#24407f');
  const mid = from + width / 2;
  poly(svg, [p(mid - 0.05, z0), p(mid + 0.05, z0), p(mid + 0.05, z0 + height), p(mid - 0.05, z0 + height)], '#fff3e6');
  // Shade above the window
  const o = (u, z, out) => (side === 'front' ? [u, D + out, z] : [W + out, u, z]);
  poly(svg, [o(from - 0.3, z0 + height + 0.45, 0), o(from + width + 0.3, z0 + height + 0.45, 0), o(from + width + 0.3, z0 + height + 0.25, 0.6), o(from - 0.3, z0 + height + 0.25, 0.6)], '#fff3e6');
}

export function drawRoof(holder) {
  const svg = shape('svg', { viewBox: '0 0 800 692', 'aria-hidden': 'true' }, holder);
  shape('circle', { cx: 560, cy: 190, r: 175, fill: '#ffe08a' }, svg);

  // Ground and walls
  poly(svg, [[-1.5, -1.5], [W + 2.5, -1.5], [W + 2.5, D + 2.5], [-1.5, D + 2.5]], '#e9a90f');
  wall(svg, [0, D], [W, D], 0, H, '#e79a8c');
  wall(svg, [W, D], [W, 0], 0, H, '#c9705f');
  for (const z of [0.7, 3.8]) {
    for (const x of z < 1 ? [1.1, 9.4] : [1.1, 5.3, 9.4]) windowOn(svg, 'front', x, 2, z + 0.3, 1.5);
    for (const y of [1.4, 6]) windowOn(svg, 'side', y, 2.1, z + 0.3, 1.5);
  }
  poly(svg, [[5.4, D, 0], [7.3, D, 0], [7.3, D, 2.7], [5.4, D, 2.7]], '#fff3e6');
  poly(svg, [[5.6, D, 0], [7.1, D, 0], [7.1, D, 2.5], [5.6, D, 2.5]], '#16357a');
  wall(svg, [0, D], [W, D], 3.15, 3.35, '#fff3e6');
  wall(svg, [W, D], [W, 0], 3.15, 3.35, '#f3d3c4');

  // Roof with a low wall all round
  poly(svg, [[0, 0, H], [W, 0, H], [W, D, H], [0, D, H]], '#f6e3d2');
  const top = H + 0.7;
  wall(svg, [0, 0.3], [W, 0.3], H, top, '#d98474');
  wall(svg, [0.3, 0], [0.3, D], H, top, '#edada0');
  poly(svg, [[0, 0, top], [W, 0, top], [W, 0.3, top], [0, 0.3, top]], '#fff3e6');
  poly(svg, [[0, 0, top], [0.3, 0, top], [0.3, D, top], [0, D, top]], '#fff3e6');

  // Water tank
  const [tx, ty] = at(1.75, 1.75, H);
  shape('path', { d: `M${tx - 27} ${ty} v-48 h54 v48 a27 12 0 0 1 -54 0z`, fill: '#0f2148' }, svg);
  shape('ellipse', { cx: tx, cy: ty - 48, rx: 27, ry: 12, fill: '#2b4482' }, svg);
  shape('ellipse', { cx: tx, cy: ty - 53, rx: 10, ry: 4.5, fill: '#0f2148' }, svg);

  // Panels: four rows of five, back row first, tilted towards the front
  const panels = [];
  const wide = 1.75;
  const deep = 1.55;
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      const x = 3.35 + col * (wide + 0.1);
      const y = 1.05 + row * 2.1;
      const g = shape('g', { class: 'pv off' }, svg);
      const p = (u, v) => [x + u * wide, y + v * deep, H + 0.95 - v * 0.75];
      poly(g, [[x, y + 0.3, H], [x + wide, y + 0.3, H], [x + wide, y + deep + 0.25, H], [x, y + deep + 0.25, H]], '#d9bda8');
      poly(g, [p(0, 0), p(1, 0), p(1, 1), p(0, 1)], '', { class: 'glass' });
      const line = (a, b) => { const [x1, y1] = at(...a); const [x2, y2] = at(...b); shape('line', { x1, y1, x2, y2, class: 'cell' }, g); };
      for (const u of [1 / 3, 2 / 3]) line(p(u, 0), p(u, 1));
      for (const v of [0.25, 0.5, 0.75]) line(p(0, v), p(1, v));
      panels.push(g);
    }
  }

  // Front walls of the roof edge go last, so they sit in front of the panels
  poly(svg, [[0, D, H], [W, D, H], [W, D, top], [0, D, top]], '#e79a8c');
  poly(svg, [[W, D, H], [W, 0, H], [W, 0, top], [W, D, top]], '#c9705f');
  poly(svg, [[0, D - 0.3, top], [W, D - 0.3, top], [W, D, top], [0, D, top]], '#fff3e6');
  poly(svg, [[W - 0.3, 0, top], [W, 0, top], [W, D, top], [W - 0.3, D, top]], '#fff3e6');

  // Fill from the front row, where they are easiest to see
  const order = [...panels.slice(15), ...panels.slice(10, 15), ...panels.slice(5, 10), ...panels.slice(0, 5)];
  return (count) => {
    order.forEach((g, i) => g.classList.toggle('off', i >= count));
    holder.setAttribute('aria-label', `A house in Jaipur with ${count} solar panels on its flat roof`);
  };
}
