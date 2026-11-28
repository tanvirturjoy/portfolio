import '@fontsource/bricolage-grotesque/latin-600.css'
import '@fontsource/bricolage-grotesque/latin-700.css'
import '@fontsource/bricolage-grotesque/latin-800.css'
import '@fontsource/instrument-sans/latin-400.css'
import '@fontsource/instrument-sans/latin-500.css'
import '@fontsource/instrument-sans/latin-600.css'
import './room.css'
import c from './content.js'
import themes from './themes.js'
import { createDrum } from './drum.js'
import { demoPicture } from './demo.js'

// photos dropped into "my photos/<name>" appear by themselves, in file-name order
const files = import.meta.glob('/my photos/*/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP}', { eager: true, query: '?url', import: 'default' })
for (const p of c.passion.items) p.photos = [...p.photos, ...Object.keys(files).filter(k => k.split('/')[2] === p.id).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).map(k => files[k])]
// a photo's caption is its file name, unless that is just a camera or app number
const caption = (src, k) => { if (src.startsWith('data:')) return 'Demo photo'; const n = decodeURIComponent(src.split('/').pop()).replace(/\.\w+(\?.*)?$/, '').replace(/-[\w-]{8}$/, m => import.meta.env.PROD ? '' : m).replace(/[-_]+/g, ' ').trim(); return /^(img|dsc|pxl|fb|screenshot|whatsapp|received|photo|p?\d)/i.test(n) || /\d{5,}/.test(n) ? `Photo ${k + 1}` : n }
// until real photos arrive, fill the galleries with marked demo pictures
for (const [p, n] of [[c.passion.items[0], 12], [c.passion.items[1], 4]]) { p.demo = p.photos.length < (p.id === 'photography' ? 1 : n); if (p.demo) for (let i = p.photos.length; i < n; i++) p.photos.push(demoPicture(i + (p.id === 'photography' ? 0 : 20))) }
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
let themeName = Object.keys(themes)[0], scene

const stops = ['Door', 'Intro', 'Work', 'Passion', 'Contact'], last = stops.length - 1
const tag = d => d ? '<span class="tag">Demo</span>' : ''
const ext = 'target="_blank" rel="noreferrer"', socials = c.contact.links.filter(([, u]) => u)
const sec = (i, html, cls = '') => `<section id="s${i}"><div class="in ${cls}"><div class="copy">${html}</div></div></section>`
const cards = list => `<ul class="cards">${list.map(s => `<li><button data-go="${s.id}"><b>${s.name}</b><span>${s.line}</span></button></li>`).join('')}</ul>`

$('#app').innerHTML = `
<canvas id="gl" aria-hidden="true"></canvas><div class="lensfx"></div><div class="shade l"></div><div class="shade rr"></div>
<header><a class="logo" href="#">${c.name}</a><div class="tools"><button class="pill" id="quick">60-second view</button></div></header>
<main>
${sec(0, `<h2>${c.door.title}</h2><p>${c.door.text}</p>`)}
${sec(1, `<h1>${c.name}</h1><p class="role">${c.intro.role} at <a href="${c.intro.url}" ${ext}>${c.intro.company}</a></p><p>${c.intro.text}</p>`, 'r')}
${sec(2, `<h2>${c.work.title}</h2><p>${c.work.text}</p>${cards(c.work.skills)}`)}
${sec(3, `<h2>${c.passion.title}</h2><p>${c.passion.text}</p>${cards(c.passion.items)}`)}
${sec(4, `<h2>${c.contact.title}</h2><p>${c.contact.text}</p><a class="btn" href="mailto:${c.email}">${c.email}</a><div class="links">${socials.map(([n, u]) => `<a class="pill" href="${u}" ${ext}>${n}</a>`).join('')}</div>`)}
</main>
<nav class="bar" aria-label="Sections"><div class="track">${stops.map((s, i) => `<button data-s="${i}">${s}</button>`).join('')}<div class="head"></div></div></nav>
<aside id="sub" tabindex="-1" aria-live="polite"></aside>
<dialog id="player" aria-labelledby="pt"><div class="dh"><b id="pt"></b><button class="pill" data-x>Close</button></div><div class="media"></div></dialog>
<dialog id="brief" aria-label="60-second view"><div class="dh"><b>${c.name}</b><button class="pill" data-x>Close</button></div><div class="quick">
<p class="wide">${c.intro.role} at ${c.intro.company}. ${c.intro.text}</p>
<div><h3>Skills</h3><ul>${c.work.skills.map(s => `<li>${s.name}</li>`).join('')}</ul><p>${c.more}</p></div>
<div><h3>Contact</h3><p><a href="mailto:${c.email}">${c.email}</a>${socials.map(([n, u]) => `<br><a href="${u}" ${ext}>${n}</a>`).join('')}</p></div>
<div><h3>Watch</h3><p>${c.projects.map((p, i) => p.video ? `<button class="pill" data-p="${i}">${p.title}</button>` : '').join('')}</p></div>
<div><h3>Passion</h3><p>${c.passion.items.map(s => s.name).join(', ')}</p></div>
<div><h3>Also</h3><p>${c.also}</p><p>${c.languages}</p></div><div><h3>Education</h3><ul>${c.education.map(e => `<li>${e}</li>`).join('')}</ul></div></div></dialog>
<dialog id="light" aria-label="Photo"><img alt=""><div class="lb"><button class="pill" data-step="-1">← Previous</button><span></span><button class="pill" data-step="1">Next →</button><button class="pill" data-x>Close</button></div></dialog>
<div id="load"><span></span></div>`

$$('.in :is(h1,h2)').forEach(h => { h.innerHTML = h.textContent.split(' ').map((w, i) => `<span class="w"><span style="--i:${i}">${w}</span></span>`).join(' ') })

// ── theme
function applyTheme(n) {
  themeName = n; const t = themes[n]
  for (const k of ['bg', 'panel', 'ink', 'soft', 'warm', 'cool', 'on']) document.documentElement.style.setProperty('--' + k, t[k])
  $('meta[name=theme-color]').content = t.bg
  $$('[data-t]').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === n)); scene?.setTheme(t)
}
$$('[data-t]').forEach(b => { b.onclick = () => applyTheme(b.dataset.t) }); applyTheme(themeName)

// ── dialogs
const player = $('#player'), brief = $('#brief')
function openProject(i) {
  const p = c.projects[i], yt = p.video.match(/(?:youtu\.be\/|v=|shorts\/)([\w-]{11})/)
  brief.close(); $('#pt').textContent = p.title
  $('.media').innerHTML = !p.video ? '<p>This slot is waiting for a film.</p>'
    : yt ? `<iframe src="https://www.youtube-nocookie.com/embed/${yt[1]}?autoplay=1" allow="autoplay;fullscreen" title="${p.title}"></iframe>`
    : `<video src="${p.video}" poster="${p.poster || ''}" controls autoplay playsinline></video>`
  player.showModal()
}
player.addEventListener('close', () => { $('.media').innerHTML = '' })
$('#quick').onclick = () => brief.showModal()
$$('[data-x]').forEach(b => { b.onclick = () => b.closest('dialog').close() })
$$('dialog').forEach(d => d.addEventListener('click', e => e.target === d && d.close()))
document.addEventListener('click', e => { const p = e.target.closest('[data-p]'), g = e.target.closest('[data-go]'); if (p) openProject(+p.dataset.p); if (g) location.hash = '/' + g.dataset.go })

// ── photo viewer
const light = $('#light'); let shot = 0
function showPhoto(k) { const l = pages[sub].photos; shot = (k + l.length) % l.length; $('img', light).src = l[shot]; $('img', light).alt = `${pages[sub].name} ${shot + 1}`; $('.lb span', light).textContent = `${shot + 1} of ${l.length}`; if (!light.open) light.showModal() }
document.addEventListener('click', e => { const b = e.target.closest('[data-photo]'), s = e.target.closest('[data-step]'); if (b) showPhoto(+b.dataset.photo); if (s) showPhoto(shot + +s.dataset.step) })
light.addEventListener('keydown', e => { if (e.key === 'ArrowRight') showPhoto(shot + 1); if (e.key === 'ArrowLeft') showPhoto(shot - 1) })

// ── sub-pages: each has its own address, e.g. #/video-editing
const pages = Object.fromEntries([...c.work.skills.map(s => [s.id, { ...s, stop: 2, group: c.work.skills, label: 'Work' }]), ...c.passion.items.map(s => [s.id, { ...s, stop: 3, group: c.passion.items, label: 'Passion' }])])
let sub = '', opener, stopDrum
function pageHTML(p) {
  if (p.id === 'photography') return `<div class="drum" aria-label="Photo wall"></div><div class="under"><button class="pill" data-back>← Back to ${p.label}</button><h2>${p.title}${tag(p.demo)}</h2><p>${p.text}</p><p class="note">Drag or scroll to turn the wall. Select a photo to open it.</p><div class="next">${p.group.filter(s => s.id !== p.id).map(s => `<button class="pill" data-go="${s.id}">${s.name} →</button>`).join('')}</div></div>`
  const i = p.group.findIndex(s => s.id === p.id), rest = p.group.filter((s, k) => k !== i)
  return `<button class="pill" data-back>← Back to ${p.label}</button><h2>${p.title}${tag(p.demo)}</h2><p>${p.text}</p>
  ${p.points ? `<ul class="points">${p.points.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
  ${p.id === 'video-editing' ? `<h3>Selected films</h3><div class="films">${c.projects.map((f, k) => `<button data-p="${k}"><i style="background-image:url(${f.poster || demoPicture(k * 5 + 1, 960, 540)})"></i><span>${f.title}${tag(f.demo)}<small>${f.kind}</small></span></button>`).join('')}</div>
    <h3>${c.grade.title}</h3><div class="grade"><div class="frame flat"><img src="img/portrait.webp" alt=""></div><div class="frame done"><img src="img/portrait.webp" alt="Portrait in colour"></div><s></s><em style="left:10px">Black and white</em><em style="right:10px">Colour</em><input type="range" min="2" max="98" value="50" aria-label="Compare black and white with colour"></div><p class="note">${c.grade.note}</p>` : ''}
  ${p.slots ? `<h3>Results${tag(true)}</h3><dl>${p.slots.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl><p class="note">Verified results will be published here.</p>` : ''}
  ${p.photos && p.id !== 'photography' ? `<div class="photos">${p.photos.map((f, k) => `<button data-photo="${k}" aria-label="Open photo ${k + 1}"><img src="${f}" loading="lazy" alt="${p.name} ${k + 1}"></button>`).join('')}${Array.from({ length: Math.max(0, 4 - p.photos.length) }, () => '<div>Demo slot</div>').join('')}</div>` : ''}
  <div class="next">${rest.map(s => `<button class="pill" data-go="${s.id}">${s.name} →</button>`).join('')}</div>`
}
function route() {
  const p = pages[location.hash.slice(2)], was = sub; sub = p ? p.id : ''
  stopDrum?.(); stopDrum = null
  $('#sub').classList.toggle('wide', sub === 'photography')
  document.documentElement.classList.toggle('locked', !!p); scene?.open(sub)
  if (p) {
    if (!was) opener = document.activeElement
    $('#sub').innerHTML = pageHTML(p); $('#sub').scrollTop = 0; $('#sub').focus({ preventScroll: true })
    $('#sub [data-back]').onclick = () => { location.hash = '/' }
    if (sub === 'photography') stopDrum = createDrum($('#sub .drum'), p.photos.map((src, k) => ({ src, caption: caption(src, k) })), { reduce, open: showPhoto })
    const g = $('#sub .grade input'); if (g) g.oninput = () => g.parentNode.style.setProperty('--x', g.value + '%')
    if (Math.round(position()) !== p.stop) seek(p.stop)
  } else if (was) opener?.focus?.({ preventScroll: true })
}
addEventListener('hashchange', route)
addEventListener('keydown', e => { if (e.key === 'Escape' && sub && !document.querySelector('dialog[open]')) location.hash = '/' })

// ── scroll → position (0…4)
const inners = $$('.in')
let centers = []
function measure() {
  const max = document.documentElement.scrollHeight - innerHeight
  centers = $$('section').map((s, i) => i === 0 ? 0 : i === last ? max : s.offsetTop + (s.offsetHeight - innerHeight) / 2)
}
addEventListener('resize', measure); new ResizeObserver(measure).observe($('main')); measure()
function position() {
  const y = scrollY; let i = 0
  while (i < last - 1 && y > centers[i + 1]) i++
  return i + Math.min(1, Math.max(0, (y - centers[i]) / (centers[i + 1] - centers[i] || 1)))
}
function seek(v, smooth) {
  v = Math.max(0, Math.min(last, v)); const i = Math.min(last - 1, Math.floor(v))
  scrollTo({ top: centers[i] + (centers[i + 1] - centers[i]) * (v - i), behavior: smooth && !reduce ? 'smooth' : 'instant' })
}
$('.logo').onclick = e => { e.preventDefault(); if (sub) location.hash = '/'; seek(0, true) }
let dragging = false, dragged = false, x0 = 0
$$('.track button').forEach(b => b.addEventListener('click', () => { if (!dragged) seek(+b.dataset.s, true) }))
const track = $('.track'), scrub = e => { const r = track.getBoundingClientRect(); seek((e.clientX - r.left) / r.width * stops.length - .5) }
track.addEventListener('pointerdown', e => { dragging = true; dragged = false; x0 = e.clientX })
addEventListener('pointermove', e => { if (dragging && (dragged || Math.abs(e.clientX - x0) > 5)) { dragged = true; scrub(e) } })
addEventListener('pointerup', () => { dragging = false; setTimeout(() => { dragged = false }, 0) })
addEventListener('pointercancel', () => { dragging = false })

function ui(v) {
  const n = Math.round(v); $('.head').style.left = (v + .5) / stops.length * 100 + '%'
  $$('.track button').forEach((b, i) => { b.classList.toggle('on', i === n); i === n ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current') })
  inners.forEach((el, i) => { const d = Math.abs(v - i), show = d < (i === 0 ? .14 : .3); el.classList.toggle('off', !show); el.style.opacity = show ? 1 : 0; el.style.visibility = d < .5 ? 'visible' : 'hidden' })
  const on = Math.abs(v - n) < (n === 0 ? .14 : .32) && !sub
  $('.shade.l').classList.toggle('on', on && n !== 1); $('.shade.rr').classList.toggle('on', on && n === 1)
}

// ── 3D
let u = position(); ui(u)
try {
  const { createRoom } = await import('./room.js')
  scene = await createRoom({ canvas: $('#gl'), content: c, reduce, theme: themes[themeName] })
  if (import.meta.env.DEV) { window.roomStats = scene.stats; window.room = scene.dbg }
  let coveredFor = 0, prev = performance.now(), shown = -1, was = sub, active = prev
  for (const ev of ['pointermove', 'scroll', 'touchstart', 'keydown']) addEventListener(ev, () => { active = performance.now() }, { passive: true })
  const frame = now => {
    requestAnimationFrame(frame)
    if (now - prev < (document.hasFocus() || now - active < 3000 ? 13 : 60)) return // rest when the window is in the background
    const dt = Math.min(.12, Math.max(0, now - prev) / 1000); prev = now
    const t = position(); u = reduce ? t : u + (t - u) * (1 - Math.exp(-dt * 5))
    if (Math.abs(u - shown) > .0004 || was !== sub) { ui(u); shown = u; was = sub }
    coveredFor = sub === 'photography' ? coveredFor + dt : 0
    scene.render(u, now / 1000, dt, document.querySelector('dialog[open]') || coveredFor > 1.3) // the photo wall hides the room, so let it rest
  }
  addEventListener('resize', () => { shown = -1 }); requestAnimationFrame(frame)
  addEventListener('pointermove', e => { scene.pointer(e.clientX, e.clientY); document.body.style.cursor = !e.target.closest?.('a,button,input,dialog,.bar,#sub') && scene.pick() ? 'pointer' : '' })
  addEventListener('click', e => {
    if (e.target.closest('a,button,input,dialog,.bar,#sub')) return
    scene.pointer(e.clientX, e.clientY); const k = scene.pick()
    if (k === 'door') seek(1, true); else if (k === 'video-editing' && sub === k) openProject(0); else if (k) location.hash = '/' + k
  })
} catch (err) { console.error(err); document.body.classList.add('nogl'); addEventListener('scroll', () => ui(position())) }
route(); document.body.classList.add('ready')
