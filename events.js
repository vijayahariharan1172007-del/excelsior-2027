/*
 * EXCELSIOR'27 EVENT PORTAL
 *
 * EDIT EVENT OVERLAYS HERE.
 * Each key matches the data-event value in events.html.
 * You can change title, subtitle, description, details, accent, and registration link
 * without touching the HTML.
 */
const EVENT_OVERLAYS = {
  'SYMPOSIUM 1': {accent:'#d94dff',eyebrow:'ACADEMIC COMPETITION 01',title:'THE CELESTIAL COUNCIL',subtitle:'The Ripple Effect — how one disease disrupts other systems.',description:'An integrated medical symposium covering General Medicine, Paediatrics and Pathology. Open to II Year, III Year, Final Year Part 1 and Final Year Part 2 MBBS students. Inter-batch teams are permitted.',details:[['FORMAT','Team symposium'],['TEAM SIZE','3–5 members'],['FEE','₹100 per abstract'],['ABSTRACT','PDF • Maximum 500 words'],['PRESENTATION','15 min + 5 min Q&A'],['SUBJECTS','Medicine • Paediatrics • Pathology']],points:['One abstract per team','Times New Roman • 14 pt • 1.5 spacing','Do not include participant names or contact details'],ctaText:'REGISTER FOR EVENT',ctaLink:'registration.html'},
  'SYMPOSIUM 2': {accent:'#36aaff',eyebrow:'ACADEMIC COMPETITION 02',title:'THE INCURSION CONCLAVE',subtitle:'From Anatomy to Intervention.',description:'An integrated symposium covering General Surgery and Obstetrics & Gynaecology. Open to II Year, III Year, Final Year Part 1 and Final Year Part 2 MBBS students. Inter-batch teams are permitted.',details:[['FORMAT','Team symposium'],['TEAM SIZE','3–5 members'],['FEE','₹100 per abstract'],['ABSTRACT','PDF • Maximum 500 words'],['PRESENTATION','15 min + 5 min Q&A'],['SUBJECTS','General Surgery • OBG']],points:['One abstract per team','Times New Roman • 14 pt • 1.5 spacing','Do not include participant names or contact details'],ctaText:'REGISTER FOR EVENT',ctaLink:'registration.html'},
  'JUNIOR QUIZ': {accent:'#ffd83d',eyebrow:'ACADEMIC COMPETITION 03',title:'DR. STRANGE’S MINDSCAPE',subtitle:'The Domino Effect — one event setting off a chain reaction.',description:'An academic team challenge open to 2nd Year through Final Year MBBS students. Inter-batch teams are permitted, with a maximum of one senior member from the 2022/2023 batch per team. Team members cannot be replaced after registration.',details:[['FORMAT','Team challenge'],['TEAM SIZE','Exactly 3 members'],['PRELIMS','19 Jan 2027 • Online at VMCH'],['PRELIMS FEE','₹100 per team'],['FINALS','5 Feb 2027 • Lecture Hall 1, VMCH'],['FINALS FEE','₹300 per qualified team']],points:['Top 6 teams qualify for finals','Results announced 20 Jan 2027','Finals fee applies only to qualified teams'],ctaText:'REGISTER FOR EVENT',ctaLink:'registration.html'},
  'SENIOR QUIZ': {accent:'#64ff48',eyebrow:'ONLINE COMPETITION 01',title:'THE MYSTERIO EFFECT',subtitle:'E-poster creation competition.',description:'Showcase scientific creativity through original, informative and scientifically accurate e-posters on Otorhinolaryngology (ENT) or Ophthalmology. Individual participation only. First Year MBBS students are not eligible.',details:[['FORMAT','Individual'],['FEE','FREE'],['SUBJECTS','ENT • Ophthalmology'],['ELIGIBILITY','2nd Year • Final Year Part 1/2'],['ORIENTATION','Portrait'],['FILE','PDF suggested • A4 suggested']],points:['Original and scientifically accurate work only','File name should include participant name and subject','Keep text, diagrams and illustrations readable'],ctaText:'REGISTER FOR EVENT',ctaLink:'registration.html'},
  'MEME & SLOGAN': {accent:'#ff3e3e',eyebrow:'ONLINE COMPETITION 02',title:'THE QUIP WARS',subtitle:'Slogan writing competition.',description:'Communicate important public-health messages through short, memorable and meaningful slogans on Community Medicine. Individual participation only. First Year MBBS students are not eligible.',details:[['FORMAT','Individual'],['FEE','FREE'],['SUBJECT','Community Medicine'],['ELIGIBILITY','2nd Year • Final Year Part 1/2'],['WORD LIMIT','15–20 words per slogan'],['ENTRIES','Maximum 2 slogans']],points:['English or Tamil','Original and relevant slogans only','Offensive or discriminatory language is prohibited'],ctaText:'REGISTER FOR EVENT',ctaLink:'registration.html'},
  'POSTER': {accent:'#ff9f25',eyebrow:'ONLINE COMPETITION 03',title:'LOKI’D & LOADED',subtitle:'Meme creation competition.',description:'Promote public-health awareness through humour, creativity and relatable medical memes on Community Medicine. Individual participation only. First Year MBBS students are not eligible.',details:[['FORMAT','Individual'],['FEE','FREE'],['SUBJECT','Community Medicine'],['ELIGIBILITY','2nd Year • Final Year Part 1/2'],['ENTRIES','Maximum 2 per participant'],['CONTENT','Original • Responsible • Relevant']],points:['Credit copyrighted material appropriately','No bullying, harassment or discriminatory content','Medical misinformation is not permitted'],ctaText:'REGISTER FOR EVENT',ctaLink:'registration.html'},
  'SURPRISE GAMES': {accent:'#8dff9a',eyebrow:'ACADEMIC GAMES // FREE ENTRY',title:'SURPRISE GAMES',subtitle:'A series of fun activities exclusively for First Year MBBS students.',description:'Enter the EXCELSIOR’27 games arena at Velammal Medical College. Registration is completely free and eligibility is checked against the year saved in your Master Registration.',details:[['FORMAT','Individual game registration'],['FEE','FREE'],['ELIGIBILITY','First Year MBBS only'],['DATE','28 January 2027'],['VENUE','Velammal Medical College']],points:['Register using your existing Master ID','Only participants recorded as First Year MBBS are eligible','Second Year, Third Year, Final Year and Intern registrations are not accepted','Follow the instructions announced by the game coordinators at the venue'],ctaText:'REGISTER FOR GAMES',ctaLink:'registration.html'}
};

const LIVE_EVENT_KEYS = {
  'SYMPOSIUM 1':'symposium-1',
  'SYMPOSIUM 2':'symposium-2',
  'JUNIOR QUIZ':'junior-quiz',
  'SENIOR QUIZ':'senior-quiz',
  'MEME & SLOGAN':'meme',
  'POSTER':'poster-slogan',
  'SURPRISE GAMES':'surprise-games'
};
const LIVE_EVENT_ASSETS = {
  'SYMPOSIUM 1':'symposium_1',
  'SYMPOSIUM 2':'symposium_2',
  'JUNIOR QUIZ':'junior_quiz',
  'SENIOR QUIZ':'senior_quiz',
  'MEME & SLOGAN':'quip_wars',
  'POSTER':'lokid_loaded',
  'SURPRISE GAMES':'surprise_games'
};
async function loadLiveEventContent() {
  try {
    const [registrationResponse, contentResponse] = await Promise.all([
      fetch('/api/public-registration-state', {method:'POST', headers:{'Content-Type':'application/json'}, cache:'no-store'}),
      fetch('/api/public-content', {method:'POST', headers:{'Content-Type':'application/json'}, cache:'no-store'})
    ]);
    const registrationState = registrationResponse.ok ? await registrationResponse.json() : {};
    const contentState = contentResponse.ok ? await contentResponse.json() : {};
    const portals = new Map((registrationState.events || []).map(item => [item.key, item]));
    let assets = {};
    const assetRow = (contentState.pages || []).find(item => item.key === 'visual-assets' && item.enabled !== false);
    try { assets = JSON.parse(assetRow?.content || '{}'); } catch {}
    document.querySelectorAll('.event-section[data-event]').forEach(section => {
      const cardKey = section.dataset.event;
      const portal = portals.get(LIVE_EVENT_KEYS[cardKey]);
      if (registrationState.ok === true) section.hidden = !portal;
      if (portal) {
        section.hidden = portal.enabled === false;
        const data = EVENT_OVERLAYS[cardKey];
        const cardRow = (contentState.pages || []).find(item => item.key === 'event-card:' + LIVE_EVENT_KEYS[cardKey] && item.enabled !== false);
        let customCard = {}; try { customCard = JSON.parse(cardRow?.content || '{}'); } catch {}
        if (data) {
          if (!Object.prototype.hasOwnProperty.call(customCard, 'title') && portal.title != null && portal.title !== '') data.title = String(portal.title);
          if (!Object.prototype.hasOwnProperty.call(customCard, 'subtitle') && portal.subtitle != null) data.subtitle = String(portal.subtitle);
          if (!Object.prototype.hasOwnProperty.call(customCard, 'description') && portal.description != null) data.description = String(portal.description);
          const fee = Number(portal.fee || 0);
          const feeText = fee > 0 ? '₹' + fee.toLocaleString('en-IN') + (portal.team ? ' per team' : ' per participant') : 'FREE';
          if (!Array.isArray(customCard.details)) data.details = (data.details || []).map(([label, value]) =>
            ['FEE', 'REGISTRATION FEE', 'PRELIMS FEE'].includes(String(label).toUpperCase())
              ? [label, feeText]
              : [label, value]
          );
          if (cardKey === 'JUNIOR QUIZ') {
            const finalFee = String(portal.note || '').match(/Finals:\s*₹\s*([\d,]+)/i);
            if (finalFee) data.details = data.details.map(([label, value]) =>
              label === 'FINALS FEE' ? [label, '₹' + finalFee[1] + ' per qualified team'] : [label, value]
            );
          }
          if (!Array.isArray(customCard.points) && portal.note != null) data.points = String(portal.note).split(/(?<=[.!?])\s+/).filter(Boolean).slice(0, 5);
          Object.assign(data, customCard); data.registrationOpen = portal.registrationOpen !== false;
        }
        const title = section.querySelector('h2');
        const stoneName = section.querySelector('.stone-name');
        const description = section.querySelector('.event-description');
        if (portal.title) {
          if (title) title.textContent = portal.title;
          if (stoneName) stoneName.textContent = portal.title;
        }
        if (portal.description != null && description) description.textContent = String(portal.description);
      }
      const assetKey = LIVE_EVENT_ASSETS[cardKey];
      const image = section.querySelector('.stone-visual img');
      const cardRow = (contentState.pages || []).find(item => item.key === 'event-card:' + LIVE_EVENT_KEYS[cardKey] && item.enabled !== false);
      let cardImage = ''; try { cardImage = JSON.parse(cardRow?.content || '{}').image || ''; } catch {}
      if (cardImage && image) image.src = cardImage;
      else if (assetKey && assets[assetKey] && image) image.src = assets[assetKey];
    });
  } catch (error) {
    // Keep the built-in event content available if the live content endpoint is unavailable.
  }
}
loadLiveEventContent();

const sections = [...document.querySelectorAll('.event-section')];
const observer = new IntersectionObserver(entries => entries.forEach(entry => {
  if (entry.isIntersecting) {
    sections.forEach(s => s.classList.remove('active'));
    entry.target.classList.add('active');
  }
}), { threshold: .45 });
sections.forEach(section => observer.observe(section));

/* Event detail overlay */
const overlay = document.createElement('div');
overlay.className = 'event-detail-overlay';
overlay.id = 'eventDetailOverlay';
overlay.setAttribute('aria-hidden', 'true');
overlay.innerHTML = `
  <div class="event-detail-shell" role="dialog" aria-modal="true" aria-labelledby="eventDetailTitle">
    <button class="event-detail-close" id="eventDetailClose" type="button" aria-label="Close event details">×</button>
    <div class="event-detail-orbit"><span></span><i></i></div>
    <div class="event-detail-body">
      <p class="event-detail-eyebrow" id="eventDetailEyebrow"></p>
      <h2 id="eventDetailTitle"></h2>
      <p class="event-detail-subtitle" id="eventDetailSubtitle"></p>
      <div class="event-detail-rule"></div>
      <p class="event-detail-description" id="eventDetailDescription"></p>
      <div class="event-detail-grid" id="eventDetailGrid"></div>
      <div class="event-detail-points" id="eventDetailPoints"></div>
      <div class="event-detail-actions">
        <a class="event-detail-cta" id="eventDetailCta" href="registration.html">REGISTER FOR EVENT <span>›</span></a>
        <button class="event-detail-back" id="eventDetailBack" type="button">CLOSE</button>
      </div>
    </div>
  </div>`;
document.body.appendChild(overlay);

const overlayClose = document.getElementById('eventDetailClose');
const overlayBack = document.getElementById('eventDetailBack');
const overlayShell = overlay.querySelector('.event-detail-shell');
const detailEyebrow = document.getElementById('eventDetailEyebrow');
const detailTitle = document.getElementById('eventDetailTitle');
const detailSubtitle = document.getElementById('eventDetailSubtitle');
const detailDescription = document.getElementById('eventDetailDescription');
const detailGrid = document.getElementById('eventDetailGrid');
const detailPoints = document.getElementById('eventDetailPoints');
const detailCta = document.getElementById('eventDetailCta');

function openEventDetails(section) {
  const key = section.dataset.event;
  const data = EVENT_OVERLAYS[key];
  if (!data) return;

  section.classList.add('details-open');
  overlay.style.setProperty('--detail-accent', data.accent || section.dataset.color || '#ffffff');
  detailEyebrow.textContent = data.eyebrow || key;
  detailTitle.textContent = data.title || section.querySelector('h2')?.textContent || key;
  detailSubtitle.textContent = data.subtitle || section.querySelector('.event-description')?.textContent || '';
  detailDescription.textContent = data.description || '';
  detailGrid.innerHTML = (data.details || []).map(([label, value]) => `
    <div class="detail-stat"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`).join('');
  detailPoints.innerHTML = (data.points || []).map(point => `<span><i>✓</i>${escapeHtml(point)}</span>`).join('');
  detailCta.textContent = data.registrationOpen === false ? 'REGISTRATION CLOSED' : (data.ctaText || 'REGISTER FOR EVENT');
  detailCta.setAttribute('aria-disabled', data.registrationOpen === false ? 'true' : 'false');
  detailCta.style.pointerEvents = data.registrationOpen === false ? 'none' : '';
  detailCta.style.opacity = data.registrationOpen === false ? '.55' : '';
  detailCta.href = data.registrationOpen === false ? 'javascript:void(0)' : (data.ctaLink || 'registration.html');
  const arrow = document.createElement('span');
  arrow.textContent = '›';
  detailCta.appendChild(arrow);
  detailCta.href = data.ctaLink || 'registration.html';

  overlay.classList.add('open');
  overlay.setAttribute('aria-hidden', 'false');
  document.body.classList.add('overlay-lock');
  requestAnimationFrame(() => overlayShell.classList.add('visible'));
  overlayClose.focus();
}

function closeEventDetails() {
  overlayShell.classList.remove('visible');
  overlay.classList.remove('open');
  overlay.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('overlay-lock');
  sections.forEach(section => section.classList.remove('details-open'));
}

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' }[char]));
}

document.querySelectorAll('.event-button').forEach(button => button.addEventListener('click', () => {
  openEventDetails(button.closest('.event-section'));
}));
overlayClose.addEventListener('click', closeEventDetails);
overlayBack.addEventListener('click', closeEventDetails);
overlay.addEventListener('click', event => { if (event.target === overlay) closeEventDetails(); });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    closeEventDetails();
    closeJarvis();
  }
});

/* J.A.R.V.I.S. navigation — intentionally kept independent from the event overlay. */
const jarvis = document.getElementById('jarvisBtn');
const panel = document.getElementById('jarvisPanel');
const close = document.getElementById('jarvisClose');
function openJarvis() { panel.classList.add('open'); panel.setAttribute('aria-hidden', 'false'); }
function closeJarvis() { panel.classList.remove('open'); panel.setAttribute('aria-hidden', 'true'); }
jarvis.addEventListener('click', openJarvis);
close.addEventListener('click', closeJarvis);
panel.addEventListener('click', e => { if (e.target === panel) closeJarvis(); });
const routes = { 'HOME':'site.html', 'EVENTS':'events.html', 'BROCHURE':'brochure.html', 'REGISTRATIONS':'registration.html', 'PROFILE':'profile.html', 'CONTACTS':'contact.html' };
document.querySelectorAll('.jarvis-links button').forEach(btn => btn.addEventListener('click', () => {
  const target = btn.dataset.target;
  if (target === 'EVENTS') { closeJarvis(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  if (routes[target]) { closeJarvis(); location.href = routes[target]; }
}));
document.querySelectorAll('a.page-link').forEach(a => a.addEventListener('click', e => {
  const href = a.getAttribute('href');
  if (href && href !== '#') { e.preventDefault(); location.href = href; }
}));
