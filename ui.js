/* ===== Icons (simple 24×24 stroke icons drawn for this app) ===== */
const ICONS = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
  plus: 'M12 5v14M5 12h14',
  pluscircle: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  chart: 'M4 4v16h16M8 15l3.5-4.5 3 3L20 7',
  flask: 'M9 3h6M10 3v6l-5.2 9.2A2 2 0 0 0 6.5 21h11a2 2 0 0 0 1.7-2.8L14 9V3M7.2 15h9.6',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  box: 'M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8.5 11h1M11.5 11h1M14.5 11h1M8.5 14.5h1M11.5 14.5h1M14.5 14.5h1M8.5 18h1M11.5 18h4"/>',
  sliders: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  droplet: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
  waves: 'M3 8c2.2 0 2.2-1.5 4.5-1.5S9.8 8 12 8s2.3-1.5 4.5-1.5S18.8 8 21 8M3 13c2.2 0 2.2-1.5 4.5-1.5S9.8 13 12 13s2.3-1.5 4.5-1.5S18.8 13 21 13M3 18c2.2 0 2.2-1.5 4.5-1.5S9.8 18 12 18s2.3-1.5 4.5-1.5S18.8 18 21 18',
  pipette: 'M14.5 4.5l5 5M17 7l-9.5 9.5L4 18l1.5-3.5L15 5M8 13l3 3M19 2.5l2.5 2.5',
  wrench: 'M15 3a5 5 0 0 0-4.7 6.7L3 17l4 4 7.3-7.3A5 5 0 0 0 21 9l-3.2 1.2-3-3L16 4z',
  note: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h5',
  check: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 12.5l2.5 2.5 4.5-5.5"/>',
  scale: 'M12 4v17M8 21h8M5 7h14M12 4l0 3M5 7l-3 6.5a3 3 0 0 0 6 0zM19 7l-3 6.5a3 3 0 0 0 6 0z',
  alert: 'M12 3.5 2.5 20h19zM12 10v4.5M12 17.5v.01',
  calendar: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  fish: 'M3 7.5 6 12l-3 4.5M6 12c2.8-4.6 8-5.6 11.2-3.6C19.3 9.6 21 12 21 12s-1.7 2.4-3.8 3.6C14 17.6 8.8 16.6 6 12zM16.5 11.2v.01',
  chevron: 'M6 9l6 6 6-6',
  x: 'M6 6l12 12M18 6 6 18',
  download: 'M12 3v12M7 10l5 5 5-5M4 20h16',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3.2 3.4 3.2 14.6 0 18M12 3c-3.2 3.4-3.2 14.6 0 18"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  cart: 'M3 4h2.5l2.3 11h10.4L20.5 7.5H6.5M9.5 20v.01M17.5 20v.01',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6v.01M4.5 12v.01M4.5 18v.01',
  leaf: 'M5 20c0-9.5 6-15 15-15 0 9.5-5.5 15-15 15zM5 20l8-8',
  bubbles: '<circle cx="8.5" cy="15.5" r="3.5"/><circle cx="15.5" cy="8.5" r="3"/><circle cx="17" cy="17" r="1.8"/><circle cx="8" cy="6.5" r="1.4"/>',
  tank: '<rect x="3" y="5" width="18" height="15" rx="1.5"/><path d="M3 9h18M7 15c1.5-1.2 3-1.2 4.5 0s3 1.2 4.5 0"/>',
  salt: 'M8 4h8l1 4H7zM7 8h10v11a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2zM10.5 6h.01M13.5 6h.01'
};
function ic(name, cls = 'ic') {
  const d = ICONS[name] || ICONS.info;
  const inner = d[0] === '<' ? d : `<path d="${d}"/>`;
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}

/* ===== Sections: data-ic adds an icon to the heading, data-acc turns the panel into a collapsible row ===== */
const OPEN_KEY = 'hydrolog_open';
const OPEN = new Set((() => { try { return JSON.parse(localStorage.getItem(OPEN_KEY) || '[]'); } catch (e) { return []; } })());
document.addEventListener('toggle', e => {
  const d = e.target; if (!(d instanceof HTMLDetailsElement) || !d.dataset.acc) return;
  if (d.open) OPEN.add(d.dataset.acc); else OPEN.delete(d.dataset.acc);
  try { localStorage.setItem(OPEN_KEY, JSON.stringify([...OPEN])); } catch (er) { }
}, true);
function decorate(html, acc) {
  return html.replace(/<section class="panel" data-(acc|ic)="([\w-]+)"><h2>([\s\S]*?)<\/h2>([\s\S]*?)<\/section>/g, (m, kind, id, title, body) => {
    if (kind === 'ic') return `<section class="panel"><h2 class="hic">${ic(id)}<span>${title}</span></h2>${body}</section>`;
    const [icon, desc] = (acc && acc[id]) || ['info', ''];
    return `<details class="panel acc" data-acc="${id}"${OPEN.has(id) ? ' open' : ''}><summary><span class="acc-ic">${ic(icon)}</span><span class="acc-t"><b>${title}</b>${desc ? `<small>${desc}</small>` : ''}</span>${ic('chevron', 'ic chev')}</summary><div class="acc-body">${body}</div></details>`;
  });
}

/* ===== Bottom sheet (menus) ===== */
function openSheet(title, html) {
  $('#sheetBody').innerHTML = `<div class="sheet-head"><b>${title}</b><button class="btn ghost sm" data-act="sheet-close" aria-label="Close">${ic('x')}</button></div>${html}`;
  $('#sheet').hidden = false; document.body.classList.add('sheet-on');
  setTimeout(() => { const f = $('#sheetBody .sheet-item'); f && f.focus(); }, 30);
}
function closeSheet() { $('#sheet').hidden = true; document.body.classList.remove('sheet-on'); }
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });

/* ===== Tank avatars (colour illustrations): clownfish = reef, cichlid = freshwater, plant = planted freshwater ===== */
const AVATARS = {
  clown: `<defs><clipPath id="avClownBody"><path d="M12 24C14 14.5 25 11 33.5 13.5 39.5 15.3 44 19.5 44 24s-4.5 8.7-10.5 10.5C25 37 14 33.5 12 24z"/></clipPath></defs>
    <path d="M13 24 5.5 15.5c-1.6 5.6-1.6 11.4 0 17z" fill="#F57C1F" stroke="#1D1D1D" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M19 15.5c2.5-6 11-7.5 15-2" fill="#F57C1F" stroke="#1D1D1D" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M23 33c.5 4.5 4 6.5 7.5 3.2" fill="#F57C1F" stroke="#1D1D1D" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M12 24C14 14.5 25 11 33.5 13.5 39.5 15.3 44 19.5 44 24s-4.5 8.7-10.5 10.5C25 37 14 33.5 12 24z" fill="#F57C1F"/>
    <g clip-path="url(#avClownBody)" stroke="#1D1D1D" stroke-width="1.2" fill="#FFFFFF">
      <path d="M34.5 10c-3 5-3.4 22 0 28h4.2c-3.4-6-3-23 0-28z"/>
      <path d="M23.5 9c-3 6-3 24 0 30h4.6c-3-6-3-24 0-30z"/>
      <path d="M13.5 12c-2 4-2 20 0 24h3.6c-2-4-2-20 0-24z"/>
    </g>
    <path d="M12 24C14 14.5 25 11 33.5 13.5 39.5 15.3 44 19.5 44 24s-4.5 8.7-10.5 10.5C25 37 14 33.5 12 24z" fill="none" stroke="#1D1D1D" stroke-width="1.3"/>
    <circle cx="40" cy="21.5" r="2" fill="#1D1D1D"/><circle cx="40.6" cy="20.9" r=".6" fill="#fff"/>`,
  cichlid: `<defs><linearGradient id="avCichBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A63C4"/><stop offset=".6" stop-color="#4C9FE2"/><stop offset="1" stop-color="#A6DAF2"/></linearGradient>
      <clipPath id="avCichClip"><path d="M10 25c2-8 11-11.5 21-10.5 7 .7 12.5 5 13.5 9-.5 4-5.5 8.5-13.5 10.3C21 35.5 12 32 10 25z"/></clipPath></defs>
    <path d="M11 25C7 19 3.5 17.5 2.5 19c1 4 1 8 0 12 1 1.5 4.5 0 8.5-6z" fill="#3B82D8" stroke="#173A6B" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M36 15.5C30 9 20 8.5 13 13l-4.5-1.5L12 19c6-5.5 15-6.5 21-3.5z" fill="#2453A8" stroke="#E2683A" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M17 12.3l-1-3.3M22 10.6l-.6-3.4M27 10.4l.2-3.2M31.5 11.6l1-3" stroke="#E2683A" stroke-width="1" stroke-linecap="round"/>
    <path d="M27 34c-5 5.5-11 5.5-16 2.5l1.5-6c4.5 3 9.5 4 14.5 3.5z" fill="#2453A8" stroke="#E2683A" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M31 33.5l-2.5 6.5 5-5.5" fill="#2453A8" stroke="#E2683A" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M10 25c2-8 11-11.5 21-10.5 7 .7 12.5 5 13.5 9-.5 4-5.5 8.5-13.5 10.3C21 35.5 12 32 10 25z" fill="url(#avCichBody)"/>
    <g clip-path="url(#avCichClip)" fill="#123A75" opacity=".38"><rect x="14.5" y="10" width="2.6" height="28"/><rect x="20.5" y="10" width="2.6" height="28"/><rect x="26.5" y="10" width="2.6" height="28"/></g>
    <g fill="#E6F6FF" opacity=".85"><circle cx="18" cy="21" r=".7"/><circle cx="24" cy="19.5" r=".7"/><circle cx="23" cy="25" r=".6"/><circle cx="29" cy="22.5" r=".7"/><circle cx="17" cy="27" r=".6"/></g>
    <path d="M35 18.5c-1.5 3.5-1.5 8.5 0 12" fill="none" stroke="#173A6B" stroke-width="1" opacity=".55" stroke-linecap="round"/>
    <path d="M10 25c2-8 11-11.5 21-10.5 7 .7 12.5 5 13.5 9-.5 4-5.5 8.5-13.5 10.3C21 35.5 12 32 10 25z" fill="none" stroke="#173A6B" stroke-width="1.3"/>
    <circle cx="39.5" cy="21" r="2.3" fill="#E2683A"/><circle cx="39.7" cy="21" r="1.15" fill="#111"/>
    <path d="M44.4 23.6l-2.2.7" stroke="#173A6B" stroke-width="1.1" stroke-linecap="round"/>`,
  plant: `<ellipse cx="24" cy="42" rx="15" ry="3.2" fill="#B08A5A"/><ellipse cx="24" cy="41.2" rx="12" ry="2" fill="#C9A36F"/>
    <path d="M24 41C14.5 35 9.5 24 11.5 12.5 19.5 19 24.5 29 24 41z" fill="#3E9B4F" stroke="#1F5E2C" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M24 41c9.5-6 14.5-17 12.5-28.5C28.5 19 23.5 29 24 41z" fill="#4DAF5E" stroke="#1F5E2C" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M24 41C20 29 20.5 14 24 4c3.5 10 4 25 0 37z" fill="#6CC77A" stroke="#1F5E2C" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M24 39V9M23.6 40C18 32 15 23 13.5 16M24.4 40C30 32 33 23 34.5 16" stroke="#C7EFCB" stroke-width=".9" fill="none" stroke-linecap="round"/>
    <path d="M24 41c-6-1.5-11-5-13-9.5 5.5.5 10 4 13 9.5zM24 41c6-1.5 11-5 13-9.5-5.5.5-10 4-13 9.5z" fill="#2E7D3B" stroke="#1F5E2C" stroke-width="1" stroke-linejoin="round"/>
    <circle cx="30" cy="9" r="1.3" fill="none" stroke="#7FB8E0" stroke-width=".9"/><circle cx="32.5" cy="5.5" r=".9" fill="none" stroke="#7FB8E0" stroke-width=".9"/>`
};
const tankKind = t => !t ? 'clown' : t.type === 'reef' ? 'clown' : (t.planted === false ? 'cichlid' : 'plant');
function avatar(kind, cls = 'av') { return `<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true">${AVATARS[kind] || AVATARS.clown}</svg>`; }
