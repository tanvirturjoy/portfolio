// A curved wall of photos, seen from inside a slowly turning ring.
// Drag, scroll or use the arrow keys to turn it; hovering stops it.
export function createDrum(el, photos, { reduce, open }) {
  const MIN = 18, total = Math.max(MIN, photos.length ? photos.length * Math.ceil(MIN / photos.length) : MIN)
  const items = Array.from({ length: total }, (_, i) => photos.length ? { ...photos[i % photos.length], n: i % photos.length, copy: i >= photos.length } : null)
  el.innerHTML = `<div class="ring">${items.map((p, i) => p
    ? `<button class="shot" data-i="${i}" ${p.copy ? 'tabindex="-1" aria-hidden="true"' : ''} aria-label="Open ${p.caption}"><img src="${p.src}" alt="" draggable="false" decoding="async"><span>${p.caption}</span></button>`
    : `<div class="shot empty" data-i="${i}"><em>Demo slot</em></div>`).join('')}</div>`
  const ring = el.firstChild, cards = [...ring.children], step = 360 / total
  let R = 1, w = 1, angle = 0, vel = 0, hover = false, focus = null, down = false, moved = 0, lastX = 0, raf = 0, prev = performance.now(), live = true
  const size = () => {
    const h = el.clientHeight * .84; w = Math.min(h / 1.46, el.clientWidth * .62); R = total * (w + Math.max(10, w * .055)) / (Math.PI * 2)
    el.style.setProperty('--w', w + 'px'); el.style.perspective = R * 1.25 + 'px'
    cards.forEach((c, i) => { c.style.transform = `translate(-50%,-50%) rotateY(${-i * step}deg) translateZ(${-R}px)` })
  }
  const ro = new ResizeObserver(size); ro.observe(el); size()
  const norm = a => ((a + 180) % 360 + 360) % 360 - 180
  function frame(now) {
    if (!live) return
    raf = requestAnimationFrame(frame); const dt = Math.min(.05, (now - prev) / 1000); prev = now
    if (document.querySelector('dialog[open]')) return
    if (focus !== null) { angle += norm(focus * step - angle) * (reduce ? 1 : 1 - Math.exp(-dt * 6)); vel = 0 }
    else if (!down) { const cruise = reduce || hover ? 0 : 3.2; vel += (cruise - vel) * (1 - Math.exp(-dt * (hover ? 7 : 2.4))); angle += vel * dt }
    ring.style.transform = `translateZ(${R}px) rotateY(${angle}deg)`
    cards.forEach((c, i) => { const d = Math.abs(norm(angle - i * step)), hide = d > 74; c.style.visibility = hide ? 'hidden' : 'visible'; c.style.setProperty('--d', Math.max(0, 1 - d / 74).toFixed(3)) })
  }
  raf = requestAnimationFrame(frame)
  const deg = px => px / R * 57.3
  const on = (t, e, f, o) => { t.addEventListener(e, f, o); off.push(() => t.removeEventListener(e, f, o)) }, off = []
  on(el, 'pointerdown', e => { down = true; moved = 0; lastX = e.clientX; focus = null; vel = 0; el.classList.add('drag') })
  on(window, 'pointermove', e => { if (!down) return; const dx = e.clientX - lastX; lastX = e.clientX; moved += Math.abs(dx); angle += deg(dx); vel = vel * .6 + deg(dx) * 60 * .4 })
  const up = () => { down = false; el.classList.remove('drag') }
  on(window, 'pointerup', up); on(window, 'pointercancel', up)
  on(el, 'wheel', e => { e.preventDefault(); focus = null; vel -= deg(Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * 7 }, { passive: false })
  on(el, 'pointerover', e => { if (e.pointerType === 'mouse') hover = !!e.target.closest('.shot') }); on(el, 'pointerleave', () => { hover = false })
  on(el, 'focusin', e => { const c = e.target.closest('.shot'); if (c?.matches(':focus-visible')) focus = +c.dataset.i }); on(el, 'focusout', () => { focus = null })
  on(el, 'keydown', e => { const k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, c = e.target.closest('.shot'); if (k && c && photos.length) { e.preventDefault(); cards[(+c.dataset.i + k + photos.length) % photos.length].focus() } })
  on(el, 'click', e => { const c = e.target.closest('button.shot'); if (c && moved < 8) open(items[+c.dataset.i].n) })
  return () => { live = false; cancelAnimationFrame(raf); ro.disconnect(); off.forEach(f => f()) }
}
