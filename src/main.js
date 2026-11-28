import '@fontsource/bricolage-grotesque/latin-600.css'
import '@fontsource/bricolage-grotesque/latin-700.css'
import '@fontsource/bricolage-grotesque/latin-800.css'
import '@fontsource/instrument-sans/latin-400.css'
import '@fontsource/instrument-sans/latin-500.css'
import '@fontsource/instrument-sans/latin-600.css'
import './style.css'
import c from './content.js'
import themes from './themes.js'

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
const tag = d => d ? '<span class="tag">Demo</span>' : ''
const saved = (() => { try { return localStorage.theme } catch { return '' } })()
const asked = new URLSearchParams(location.search).get('theme') || saved
let themeName = themes[asked] ? asked : Object.keys(themes)[0], world
function applyTheme(n) {
  themeName = n; const t = themes[n], s = document.documentElement.style
  for (const k of ['bg', 'panel', 'ink', 'soft', 'warm', 'cool', 'on']) s.setProperty('--' + k, t[k])
  document.querySelector('meta[name=theme-color]').content = t.bg
  document.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === n))
  world?.setTheme(t); try { localStorage.theme = n } catch {}
}
const letters = w => [...w].map((ch, i) => `<span style="--i:${i}">${ch}</span>`).join('')
const stops = ['Intro', 'About', 'Films', 'Grade', 'Social', 'Sales', 'Work', 'Contact']
const sec = (i, html, cls = '') => `<section id="s${i}"><div class="in ${cls}">${html}</div></section>`
const copy = h => `<div class="copy">${h}</div>`
const ext = 'target="_blank" rel="noreferrer"'
const socials = c.contact.links.filter(([, url]) => url)
const rows = a => `<dl>${a.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`

$('#app').innerHTML = `
<canvas id="gl" aria-hidden="true"></canvas>
<header><a class="logo" href="#s0">${c.name}</a><div class="tools"><div class="themes" role="group" aria-label="Colour theme">${Object.entries(themes).map(([n, t]) => `<button data-t="${n}" title="${n}" aria-label="${n} theme" style="--a:${t.p[0]};--b:${t.p[1]}"></button>`).join('')}</div><button class="pill" id="snd" aria-pressed="false">Sound off</button><button class="pill" id="quick">60-second view</button></div></header>
<main>
${sec(0, `<h1 class="vr">${c.name}</h1><div class="big" aria-hidden="true">${c.heroName.map((w, i) => `<div style="--w:${i}">${letters(w)}</div>`).join('')}</div><div class="lead"><p class="role">${c.roles}</p><p>${c.intro}</p></div>`)}
${sec(1, copy(`<h2>${c.about.title}</h2><p>${c.about.text}</p>${rows(c.about.facts)}`))}
${sec(2, copy(`<h2>Selected films.</h2><p>Select a title or a screen to watch.</p><ul class="list">${c.projects.map((p, i) => `<li><button data-p="${i}"><b>${p.title}${tag(p.demo)}</b><span>${p.kind}</span></button></li>`).join('')}</ul>`))}
${sec(3, `<div class="gradewrap"><div class="copy"><h2>${c.grade.title}</h2><p>${c.grade.text}</p><p class="note">${c.grade.note}</p></div>
<div class="grade"><div class="frame flat"><img src="img/portrait.webp" alt=""></div><div class="frame done"><img src="img/portrait.webp" alt="Portrait shown with a colour grade"></div><i></i><em style="left:12px">Flat</em><em style="right:12px">Graded</em><input type="range" min="2" max="98" value="50" aria-label="Compare flat and graded image"></div></div>`)}
${sec(4, copy(`<h2>${c.social.title}${tag(c.social.demo)}</h2><p>${c.social.text}</p>${rows(c.social.slots.map(s => [s, 'Demo slot']))}`))}
${sec(5, copy(`<h2>${c.sales.title}${tag(c.sales.demo)}</h2><p>${c.sales.text}</p>${rows(c.sales.slots)}`))}
${sec(6, copy(`<h2>${c.work.title}</h2><ul class="list jobs">${c.work.jobs.map(j => `<li><a href="${j.url}" ${ext}><b>${j.name}</b>${j.role}<br><span>${j.what}</span></a></li>`).join('')}</ul><p class="edu">${c.work.education.join('<br>')}</p>`))}
${sec(7, copy(`<h2>${c.contact.title}</h2><p>${c.contact.text}</p><a class="btn" href="mailto:${c.email}">${c.email}</a><div class="links">${socials.map(([n, u]) => `<a class="pill" href="${u}" ${ext}>${n}</a>`).join('')}</div>`))}
</main>
<nav class="bar" aria-label="Timeline"><span class="tc" aria-hidden="true">00:00:00</span><div class="track">${stops.map((s, i) => `<button data-s="${i}" aria-label="${s}">${s}</button>`).join('')}<div class="head"></div></div></nav>
<dialog id="player" aria-labelledby="pt"><div class="dh"><b id="pt"></b><button class="pill" data-x>Close</button></div><div class="media"></div></dialog>
<dialog id="brief" aria-label="60-second view"><div class="dh"><b>${c.name}</b><button class="pill" data-x>Close</button></div><div class="quick">
<p class="wide">${c.roles}. ${c.intro}</p>
<div><h3>Watch</h3><p>${c.projects.map((p, i) => p.video ? `<button class="pill" data-p="${i}">${p.title}</button>` : '').join(' ')}</p></div>
<div><h3>Contact</h3><p><a href="mailto:${c.email}">${c.email}</a>${socials.map(([n, u]) => `<br><a href="${u}" ${ext}>${n}</a>`).join('')}</p></div>
<div><h3>Work</h3><ul>${c.work.jobs.map(j => `<li>${j.name}: ${j.role}</li>`).join('')}</ul></div>
<div><h3>Education</h3><ul>${c.work.education.map(e => `<li>${e}</li>`).join('')}</ul></div>
<div class="wide"><h3>Skills and languages</h3><p>Video editing, social media, sales, marketing. ${c.about.facts[1][1]}. ${c.about.facts[0][1]}.</p></div></div></dialog>
<div id="load"><span></span></div>`

// headings arrive word by word
$$('.in h2').forEach(h => { let i = 0; [...h.childNodes].forEach(n => { if (n.nodeType === 3) { const f = document.createElement('span'); f.innerHTML = n.textContent.split(' ').filter(Boolean).map(w => `<span class="w"><span style="--i:${i++}">${w}</span></span>`).join(' '); n.replaceWith(f) } }) })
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
$$('[data-x]').forEach(b => b.onclick = () => b.closest('dialog').close())
$$('dialog').forEach(d => d.addEventListener('click', e => e.target === d && d.close()))
$$('[data-p]').forEach(b => b.addEventListener('click', () => openProject(+b.dataset.p)))
$('.grade input').oninput = e => $('.grade').style.setProperty('--x', e.target.value + '%')

// ── scroll → position on the timeline (0…7)
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
const last = stops.length - 1, inners = $$('.in')
let centers = []
function measure() {
  const max = document.documentElement.scrollHeight - innerHeight
  centers = $$('section').map((s, i) => i === 0 ? 0 : i === last ? max : (innerWidth <= 800 || innerWidth <= innerHeight) ? s.offsetTop + Math.max(0, inners[i].offsetHeight - innerHeight) : s.offsetTop + s.offsetHeight / 2 - innerHeight / 2)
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
$('.logo').onclick = e => { e.preventDefault(); seek(0, true) }
let dragging = false, dragged = false, x0 = 0
$$('.track button').forEach(b => b.addEventListener('click', () => { if (!dragged) seek(+b.dataset.s, true) }))
const track = $('.track'), scrub = e => { const r = track.getBoundingClientRect(); seek((e.clientX - r.left) / r.width * 8 - .5) }
track.addEventListener('pointerdown', e => { dragging = true; dragged = false; x0 = e.clientX })
addEventListener('pointermove', e => { if (dragging && (dragged || Math.abs(e.clientX - x0) > 5)) { dragged = true; scrub(e) } })
addEventListener('pointerup', () => { dragging = false; setTimeout(() => { dragged = false }, 0) })
addEventListener('pointercancel', () => { dragging = false })

function ui(v) {
  const n = Math.round(v), p = x => String(x).padStart(2, '0'), f = Math.round(v / last * 60 * 24)
  $('.head').style.left = (v + .5) / 8 * 100 + '%'
  $$('.track button').forEach((b, i) => { b.classList.toggle('on', i === n); i === n ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current') })
  $('.tc').textContent = `${p(Math.floor(f / 1440))}:${p(Math.floor(f / 24) % 60)}:${p(f % 24)}`
  inners.forEach((el, i) => {
    el.classList.toggle('off', i !== n)
    if ((innerWidth <= 800 || innerWidth <= innerHeight)) { el.style.cssText = ''; return }
    const o = Math.max(0, Math.min(1, (.46 - Math.abs(v - i)) * 6))
    el.style.opacity = o
    el.style.setProperty('visibility', o ? 'visible' : 'hidden')
  })
}

// ── sound: room tone, off by default
let ac, gain
$('#snd').onclick = e => {
  if (!ac) {
    ac = new AudioContext(); gain = ac.createGain(); gain.gain.value = 0; gain.connect(ac.destination)
    for (const [f, v] of [[55, .5], [82.4, .3], [110, .18], [164.8, .07]]) {
      const o = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain()
      o.frequency.value = f; g.gain.value = v; l.frequency.value = .05 + f / 2000; lg.gain.value = v * .5
      l.connect(lg).connect(g.gain); o.connect(g).connect(gain); o.start(); l.start()
    }
  }
  const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'
  e.currentTarget.setAttribute('aria-pressed', on); e.currentTarget.textContent = on ? 'Sound on' : 'Sound off'
  ac.resume(); gain.gain.setTargetAtTime(on ? .12 : 0, ac.currentTime, .4)
}

// ── 3D
let u = position(); ui(u)
try {
  const { createScene } = await import('./world.js')
  const scene = await createScene({ canvas: $('#gl'), content: c, reduce, theme: themes[themeName] })
  world = scene
  let prev = performance.now(), shown = -1, active = prev
  for (const ev of ['pointermove', 'scroll', 'touchstart', 'keydown']) addEventListener(ev, () => { active = performance.now() }, { passive: true })
  const frame = now => {
    requestAnimationFrame(frame)
    // cap near 60 fps; slow right down when the window is in the background
    if (now - prev < (document.hasFocus() || now - active < 3000 ? 13 : 60)) return
    const dt = Math.min(.12, Math.max(0, now - prev) / 1000); prev = now
    const t = position(); u = reduce ? t : u + (t - u) * (1 - Math.exp(-dt * 6))
    if (Math.abs(u - shown) > .0004) { ui(u); shown = u }
    scene.render(u, now / 1000, dt, document.querySelector('dialog[open]'))
  }
  addEventListener('resize', () => { shown = -1 })
  requestAnimationFrame(frame)
  addEventListener('pointermove', e => {
    scene.pointer(e.clientX, e.clientY)
    document.body.style.cursor = !e.target.closest?.('a,button,input,dialog,.bar') && scene.pick() >= 0 ? 'pointer' : ''
  })
  addEventListener('click', e => {
    if (e.target.closest('a,button,input,dialog,.bar,.grade')) return
    scene.pointer(e.clientX, e.clientY); const i = scene.pick(); if (i >= 0) openProject(i)
  })
} catch (err) {
  console.error(err); document.body.classList.add('nogl')
  addEventListener('scroll', () => ui(position()))
}
document.body.classList.add('ready')
