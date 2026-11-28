// Drawn stand-in pictures for empty slots. Each is marked "Demo" and disappears once real files are added.
const P = [
  ['#ff9a5a', '#7a2f6b', '#1c1030'], ['#8fd3ff', '#3f5fa8', '#101a38'], ['#ffd79a', '#c2586b', '#2a1030'], ['#b7f0d0', '#2d7f7a', '#0b2430'],
  ['#e7b3ff', '#6a46c4', '#160c38'], ['#ffc4b0', '#b5495f', '#250b22'], ['#cfe0f2', '#6b7f99', '#1a2330'], ['#ffe9a8', '#d98a3d', '#33170f'],
]
const cache = new Map()
export function demoPicture(i, w = 600, h = 876) {
  const key = `${i}-${w}-${h}`; if (cache.has(key)) return cache.get(key)
  let s = i * 7919 + 13; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  const k = document.createElement('canvas'); k.width = w; k.height = h; const x = k.getContext('2d'), [a, b, c] = P[i % P.length], kind = i % 4
  for (let q = 0; q < 5; q++) r()
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, kind === 1 ? c : b); g.addColorStop(.62, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, w, h)
  const glow = (cx, cy, rad, col, o) => { const m = x.createRadialGradient(cx, cy, 0, cx, cy, rad); m.addColorStop(0, col); m.addColorStop(1, col + '00'); x.globalAlpha = o; x.fillStyle = m; x.fillRect(0, 0, w, h); x.globalAlpha = 1 }
  if (kind === 0) { // hills at dusk
    const cx = w * (.25 + r() * .5), cy = h * .46; glow(cx, cy, w * .8, '#fff3d6', .8); x.fillStyle = '#fff6e0'; x.beginPath(); x.arc(cx, cy, w * .08, 0, 7); x.fill()
    for (let l = 0; l < 5; l++) { x.globalAlpha = .45 + l * .13; x.fillStyle = l < 2 ? b : c; x.beginPath(); x.moveTo(0, h); const y = h * (.5 + l * .1), f = r() * 6; for (let p = 0; p <= w; p += 4) x.lineTo(p, y + Math.sin(p / w * (4 + l) + f) * h * .035 + Math.sin(p / w * (11 + l * 3) + f) * h * .014); x.lineTo(w, h); x.fill() } x.globalAlpha = 1
  } else if (kind === 1) { // city lights
    for (let l = 0; l < 3; l++) for (let q = -1; q < 8; q++) { const bw = w * (.1 + r() * .09), bh = h * (.2 + r() * .32 - l * .06), bx = q * w / 7 + r() * 20, by = h * .86 - bh; x.fillStyle = [b, c, '#07060f'][l]; x.globalAlpha = .75; x.fillRect(bx, by, bw, h - by); x.globalAlpha = 1; for (let m = 6; m < bw - 8; m += 14) for (let n = 10; n < bh; n += 19) if (r() < .34) { x.fillStyle = r() < .7 ? '#ffdf9e' : a; x.fillRect(bx + m, by + n, 6, 9) } }
    for (let q = 0; q < 22; q++) glow(r() * w, h * (.72 + r() * .28), 14 + r() * 40, r() < .5 ? '#ffd28a' : '#ff8fb5', .55)
  } else if (kind === 2) { // water and a lone boat
    const hz = h * .55; glow(w * .5, hz, w * .9, '#fff0d0', .75); x.fillStyle = c; x.globalAlpha = .55; x.fillRect(0, hz, w, h - hz); x.globalAlpha = 1
    for (let q = 0; q < 130; q++) { const y = hz + Math.pow(r(), 1.6) * (h - hz), L = 12 + (y - hz) * .32 * r(); x.fillStyle = r() < .6 ? '#fff0d0' : b; x.globalAlpha = .12 + r() * .3; x.fillRect(w * .5 + (r() - .5) * (w * .3 + (y - hz) * 1.1) - L / 2, y, L, 2.4) } x.globalAlpha = 1
    const bx = w * (.36 + r() * .3), by = hz + h * .1; x.fillStyle = '#120a18'; x.beginPath(); x.moveTo(bx - 74, by - 8); x.quadraticCurveTo(bx, by + 30, bx + 74, by - 12); x.quadraticCurveTo(bx, by + 8, bx - 74, by - 8); x.fill(); x.fillRect(bx - 4, by - 48, 8, 46); x.beginPath(); x.arc(bx, by - 54, 8, 0, 7); x.fill(); x.lineWidth = 3; x.strokeStyle = '#120a18'; x.beginPath(); x.moveTo(bx + 2, by - 30); x.lineTo(bx + 48, by + 30); x.stroke()
  } else { // leaves in soft light
    for (let q = 0; q < 16; q++) glow(r() * w, r() * h, 40 + r() * 110, q % 2 ? a : '#ffffff', .25)
    for (let q = 0; q < 9; q++) { x.save(); x.translate(w * (.1 + r() * .8), h * (.45 + r() * .6)); x.rotate(-1.57 + (r() - .5) * 1.6); const L = h * (.3 + r() * .25), W = L * .2; const m = x.createLinearGradient(0, -W, 0, W); m.addColorStop(0, b); m.addColorStop(.5, c); m.addColorStop(1, a); x.fillStyle = m; x.globalAlpha = .9; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(L * .45, -W, L, 0); x.quadraticCurveTo(L * .45, W, 0, 0); x.fill(); x.strokeStyle = '#ffffff44'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, 0); x.lineTo(L, 0); x.stroke(); x.restore() } x.globalAlpha = 1
  }
  const v = x.createRadialGradient(w / 2, h / 2, h * .3, w / 2, h / 2, h * .75); v.addColorStop(0, '#0000'); v.addColorStop(1, '#0009'); x.fillStyle = v; x.fillRect(0, 0, w, h)
  const fs = Math.round(Math.min(w, h) * .048); x.font = `500 ${fs}px "Instrument Sans", sans-serif`; const t = 'Demo', tw = x.measureText(t).width; x.fillStyle = '#000a'; x.beginPath(); x.roundRect(fs, fs, tw + fs * 1.3, fs * 1.75, fs * .4); x.fill(); x.fillStyle = '#fff'; x.fillText(t, fs * 1.65, fs * 2.2)
  const url = k.toDataURL('image/jpeg', .86); cache.set(key, url); return url
}
