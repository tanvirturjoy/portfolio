import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'

// The room is 7 m wide (x −3.5…3.5), 3.1 m high and 8 m deep (z −4…4). The door is in the z = 4 wall.
const clamp = x => Math.min(1, Math.max(0, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) }
const DARK = '#14121a'

// Camera: u = scroll position, p = where it stands, l = what it looks at,
// s = how far the subject sits from screen centre (right is +), f = field of view
const KEYS = [
  { u: 0, p: [0, 1.5, 7.6], l: [0, 1.28, 4], s: .19, stop: 1 },
  { u: .42, p: [0, 1.52, 5.1], l: [0, 1.5, 0], s: 0 },
  { u: .66, p: [.35, 1.56, 2.4], l: [-1, 1.5, -2.2], s: 0 },
  { u: 1, p: [-.05, 1.62, -1.25], l: [-3.45, 1.62, -1.25], s: -.2, stop: 1 },
  { u: 1.5, p: [.45, 1.55, .6], l: [0, 1.3, -4], s: 0 },
  { u: 2, p: [.95, 1.34, -1.55], l: [.95, 1.24, -3.6], s: .19, stop: 1 },
  { u: 2.5, p: [.2, 1.6, .3], l: [3.2, 1.4, -.6], s: 0 },
  { u: 3, p: [-.55, 1.52, 1.35], l: [3.43, 1.42, 1.35], s: .2, stop: 1 },
  { u: 3.5, p: [.2, 1.6, 1.1], l: [-1, 1.5, -4], s: 0 },
  { u: 4, p: [-1.9, 1.62, -.75], l: [-1.9, 1.62, -4], s: .2, stop: 1 },
]
const SUBS = {
  'video-editing': { p: [.95, 1.3, -1.62], l: [.95, 1.2, -3.6], s: -.225 },
  'meta-ads': { p: [1.62, 1.26, -2.12], l: [2.23, 1.1, -3.4], s: -.225 },
  'sales-marketing': { p: [.2, 1.62, -2.1], l: [3.45, 1.6, -2.1], s: -.225 },
  photography: { p: [.35, 1.65, 1.5], l: [-3.45, 1.72, 1.5], s: -.225 },
  modeling: { p: [1.45, 1.58, 1.35], l: [3.43, 1.58, 1.35], s: -.225 },
}

export async function createRoom({ canvas, content, reduce, theme }) {
  const small = innerWidth < 800
  const r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.12
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false
  const aniso = Math.min(16, r.capabilities.getMaxAnisotropy()), scene = new T.Scene(); scene.background = new T.Color(0x02060f)
  const cam = new T.PerspectiveCamera(44, 1, .05, 40)
  const load = async s => { const t = await new T.TextureLoader().loadAsync(s); t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; return t }
  const [cardT, portraitT, posterT] = await Promise.all([load(content.photocard), load('img/portrait.webp'), load(content.projects[0].poster)])
  await Promise.all(['800 40px "Bricolage Grotesque"', '700 40px "Bricolage Grotesque"', '500 40px "Instrument Sans"'].map(f => document.fonts.load(f)))

  // ── helpers
  const tex = (w, h, draw, data) => { const k = document.createElement('canvas'); k.width = w; k.height = h; draw(k.getContext('2d'), w, h); const t = new T.CanvasTexture(k); if (!data) t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; return t }
  const std = o => { const { roughness = .7, metalness = 0, ...k } = o; return roughness >= .6 && !metalness ? new T.MeshLambertMaterial(k) : new T.MeshStandardMaterial({ roughness, metalness, ...k }) }
  const lit = (c, i = 1) => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i) })
  const put = (g, m, x, y, z, p = scene, sh = true) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); if (sh) { o.castShadow = o.receiveShadow = true } p.add(o); return o }
  const bx = (w, h, d, m, x, y, z, p, rd = .012) => put(rd ? new RoundedBoxGeometry(w, h, d, 3, Math.min(rd, w / 2.1, h / 2.1, d / 2.1)) : new T.BoxGeometry(w, h, d), m, x, y, z, p)
  const cyl = (a, b, h, m, x, y, z, p, n = 28) => put(new T.CylinderGeometry(a, b, h, n), m, x, y, z, p)
  const group = (x, y, z, ry = 0) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); return g }
  const img = (w, h, t, x, y, z, p, k = 1) => put(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, color: new T.Color(k, k, k) }), x, y, z, p, false)

  // ── materials
  const woodT = (w1, w2, planks) => tex(1024, 1024, (x, w, h) => {
    for (let i = 0; i < planks; i++) {
      const y = i * h / planks, ph = h / planks; x.fillStyle = i % 3 ? w1 : w2; x.fillRect(0, y, w, ph)
      for (let k = 0; k < 70; k++) { x.strokeStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,220,180'},${Math.random() * .07})`; x.lineWidth = Math.random() * 3; const yy = y + Math.random() * ph; x.beginPath(); x.moveTo(0, yy); x.bezierCurveTo(w * .3, yy + Math.random() * 14 - 7, w * .6, yy + Math.random() * 14 - 7, w, yy); x.stroke() }
      x.fillStyle = '#0004'; x.fillRect(0, y, w, 3); x.fillRect((i * 397) % w, y, 3, ph)
    }
  })
  const floorT = woodT('#7d5f45', '#86674b', 9); floorT.wrapS = floorT.wrapT = T.RepeatWrapping; floorT.repeat.set(2, 3)
  const deskT = woodT('#8b6748', '#916d4d', 2), doorT = woodT('#cdbf9f', '#d5c8aa', 3)
  const bumpT = tex(512, 512, (x, w, h) => { const d = x.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { const v = 120 + Math.random() * 30; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255 } x.putImageData(d, 0, 0) }, true); bumpT.wrapS = bumpT.wrapT = T.RepeatWrapping; bumpT.repeat.set(4, 2)
  const wallM = std({ color: 0x1b2f52, roughness: .95, bumpMap: bumpT, bumpScale: .6 }), accentWall = std({ color: 0x142542, roughness: .95, bumpMap: bumpT, bumpScale: .6 })
  const floorM = std({ map: floorT, roughness: .42 }), black = std({ color: 0x15141a, roughness: .45, metalness: .3 }), metal = std({ color: 0xb4b9c4, roughness: .35, metalness: .15 }), desk = std({ map: deskT, roughness: .5 }), white = std({ color: 0xe9e6ee, roughness: .8 }), fabric = std({ color: 0xcabd9f, roughness: 1 })
  const A = lit(0xffffff), B = lit(0xffffff) // theme-coloured lights

  // ── shell
  const plane = (w, h, m, x, y, z, rx, ry) => { const o = put(new T.PlaneGeometry(w, h), m, x, y, z); o.rotation.set(rx, ry, 0); o.castShadow = false; return o }
  plane(7, 8, floorM, 0, 0, 0, -Math.PI / 2, 0); plane(7, 8, std({ color: 0x0f1c35 }), 0, 3.1, 0, Math.PI / 2, 0)
  plane(8, 3.1, wallM, -3.5, 1.55, 0, 0, Math.PI / 2); plane(8, 3.1, wallM, 3.5, 1.55, 0, 0, -Math.PI / 2)
  // back wall with a window opening (x −2.75…−1.05, y .95…2.35)
  bx(.75, 3.1, .12, accentWall, -3.125, 1.55, -4.06, scene, 0); bx(4.55, 3.1, .12, accentWall, 1.225, 1.55, -4.06, scene, 0); bx(1.7, .95, .12, accentWall, -1.9, .475, -4.06, scene, 0); bx(1.7, .75, .12, accentWall, -1.9, 2.725, -4.06, scene, 0)
  // door wall
  const DW = 1.06, DH = 2.16
  bx(3.5 - DW / 2, 3.1, .16, wallM, -(3.5 + DW / 2) / 2, 1.55, 4.08, scene, 0); bx(3.5 - DW / 2, 3.1, .16, wallM, (3.5 + DW / 2) / 2, 1.55, 4.08, scene, 0); bx(DW, 3.1 - DH, .16, wallM, 0, (3.1 + DH) / 2, 4.08, scene, 0)
  const trim = std({ color: 0xd8ccb3, roughness: .6 })
  bx(.09, DH + .09, .24, trim, -DW / 2 - .045, DH / 2 + .045, 4.08); bx(.09, DH + .09, .24, trim, DW / 2 + .045, DH / 2 + .045, 4.08); bx(DW + .18, .09, .24, trim, 0, DH + .045, 4.08)
  for (const x of [-3.48, 3.48]) bx(.03, .12, 8, trim, x, .06, 0, scene, 0)
  bx(7, .12, .03, trim, 0, .06, -3.985, scene, 0)
  // hallway
  const hall = std({ color: 0x1a2d50, roughness: .95, bumpMap: bumpT, bumpScale: .6 })
  plane(3.2, 5, std({ map: floorT, roughness: .5, color: 0xffffff }), 0, 0, 6.6, -Math.PI / 2, 0); plane(5, 3.1, hall, -1.6, 1.55, 6.6, 0, Math.PI / 2); plane(5, 3.1, hall, 1.6, 1.55, 6.6, 0, -Math.PI / 2); plane(3.2, 5, std({ color: 0x0c172d }), 0, 3.1, 6.6, Math.PI / 2, 0)
  bx(.16, .24, .06, black, -.86, 1.95, 4.2); bx(.1, .18, .07, A, -.86, 1.95, 4.22); bx(.16, .24, .06, black, .86, 1.95, 4.2); bx(.1, .18, .07, A, .86, 1.95, 4.22)
  bx(.95, .012, .55, std({ color: 0xcabd9f, roughness: 1 }), 0, .006, 4.75)

  // ── door, hinged on the left
  const door = group(-DW / 2, 0, 4.1), doorM = std({ map: doorT, roughness: .5 })
  const leaf = bx(DW - .015, DH - .015, .05, doorM, DW / 2, DH / 2, 0, door)
  for (const [y, h] of [[.55, .75], [1.55, .95]]) { bx(.8, h, .016, std({ map: doorT, roughness: .5, color: 0xb9b9b9 }), DW / 2, y, .03, door); bx(.7, h - .1, .016, std({ map: doorT, roughness: .5, color: 0x8f8f8f }), DW / 2, y, .036, door) }
  const brass = std({ color: 0xc9a25a, roughness: .35, metalness: .15 })
  const knob = put(new T.SphereGeometry(.036, 24, 24), brass, DW - .1, 1.02, .075, door); cyl(.03, .03, .05, brass, DW - .1, 1.02, .04, door).rotation.x = Math.PI / 2
  const plateT = tex(1024, 300, (x, w, h) => { x.fillStyle = '#0d1d3a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#c9a25a'; x.lineWidth = 8; x.strokeRect(18, 18, w - 36, h - 36); x.fillStyle = '#f5efe2'; x.textAlign = 'center'; x.font = '700 92px "Bricolage Grotesque"'; x.fillText(content.name, w / 2, 142); x.fillStyle = '#c9a25a'; x.font = '500 54px "Instrument Sans"'; x.fillText('Workspace', w / 2, 228) })
  bx(.6, .18, .014, brass, DW / 2, 1.66, .05, door); img(.58, .17, plateT, DW / 2, 1.66, .058, door, .95)

  // ── photocard on the left wall, under a picture light
  const pc = group(-3.46, 1.62, -1.25, Math.PI / 2)
  bx(1.86, 1.86, .05, black, 0, 0, 0, pc, .015); const photocard = img(1.74, 1.74, cardT, 0, 0, .028, pc, .92)
  bx(.7, .035, .06, brass, 0, 1.06, .16, pc); bx(.02, .02, .16, brass, 0, 1.04, .08, pc); bx(.62, .012, .035, lit(0xffe3b8, 2.2), 0, 1.04, .16, pc, 0)
  const spot = (c, i, x, y, z, tx, ty, tz, an, pen = .7, d = 7) => { const l = new T.SpotLight(c, i, d, an, pen, 1.6); l.position.set(x, y, z); l.target.position.set(tx, ty, tz); scene.add(l, l.target); return l }
  spot(0xffe2b8, 10, -2.75, 2.85, -1.25, -3.5, 1.5, -1.25, .85)

  // ── desk
  const D = group(1.05, 0, -3.5)
  bx(2.9, .05, .85, desk, 0, .75, 0, D); for (const x of [-1.35, 1.35]) { bx(.05, .73, .05, black, x, .365, -.36, D); bx(.05, .73, .05, black, x, .365, .36, D); bx(.05, .04, .72, black, x, .02, 0, D) }
  bx(.5, .5, .7, black, 1.02, .42, 0, D); for (const y of [.26, .42, .58]) bx(.46, .01, .01, metal, 1.02, y, .355, D, 0)
  bx(2.6, .02, .02, A, 0, .735, -.42, D, 0) // strip light behind the desk
  bx(1.35, .012, .4, std({ color: 0x1c1a22, roughness: 1 }), -.1, .781, .16, D)
  // main monitor
  const mon = new T.Group(); mon.position.set(-.1, 1.25, -.12); D.add(mon)
  bx(1.4, .82, .035, black, 0, 0, -.022, mon); bx(.07, .34, .05, metal, 0, -.46, -.06, mon); bx(.36, .015, .24, metal, 0, -.465, 0, mon)
  const editT = tex(1920, 1080, (x, w, h) => {
    x.fillStyle = '#121018'; x.fillRect(0, 0, w, h); x.fillStyle = '#1b1824'; x.fillRect(0, 0, w, 54); x.fillRect(0, 60, 420, 620); x.fillStyle = '#0b0a10'; x.fillRect(432, 60, 1488, 620); x.fillStyle = '#17141e'; x.fillRect(0, 692, w, 388)
    x.fillStyle = '#cfc8dd'; x.font = '500 26px "Instrument Sans"'; x.fillText('HaorGrix SaaS promo', 28, 37); x.fillText('00:00:21:04', 1690, 37)
    for (let i = 0; i < 6; i++) { x.fillStyle = '#2a2536'; x.beginPath(); x.roundRect(22 + i % 2 * 196, 86 + (i / 2 | 0) * 190, 180, 132, 8); x.fill() }
    x.fillStyle = '#3a3448'; for (let i = 0; i < 24; i++) x.fillRect(150 + i * 73, 706, 2, i % 4 ? 12 : 22)
    const col = ['#7b5cd6', '#c65bb0', '#4c8bd6', '#3fa98a']
    for (let k = 0; k < 4; k++) { const y = 742 + k * 80; x.fillStyle = '#211d2b'; x.fillRect(150, y, 1750, 68); x.fillStyle = '#8f88a0'; x.fillText(['V2', 'V1', 'A1', 'A2'][k], 60, y + 44); let px = 150; let s = k * 37 + 11
      while (px < 1860) { s = (s * 73 + 41) % 997; const lw = 90 + s % 260; if (k > 0 || s % 3) { x.fillStyle = col[k]; x.beginPath(); x.roundRect(px + 3, y + 4, Math.min(lw, 1895 - px) - 6, 60, 6); x.fill(); if (k > 1) { x.fillStyle = '#ffffff55'; for (let q = px + 10; q < px + lw - 12 && q < 1885; q += 5) { const a = 6 + Math.abs(Math.sin(q * .13) * Math.cos(q * .037)) * 42; x.fillRect(q, y + 34 - a / 2, 3, a) } } } px += lw } }
  })
  const monScreen = img(1.36, .765, editT, 0, 0, .0005, mon, .85); monScreen.position.z = .001
  const video = document.createElement('video'); Object.assign(video, { src: content.projects[0].loop, muted: true, loop: true, playsInline: true, preload: 'none' })
  const vT = new T.VideoTexture(video); vT.colorSpace = T.SRGBColorSpace; vT.anisotropy = aniso
  const vs = img(.733, .412, posterT, .153, .118, .004, mon, .62), playhead = put(new T.PlaneGeometry(.004, .255), A, 0, -.25, .005, mon, false)
  // second screen: Meta ads
  const ads = new T.Group(); ads.position.set(1.18, 1.13, .06); ads.rotation.y = -.42; D.add(ads); bx(.8, .52, .025, black, 0, 0, -.016, ads); bx(.05, .24, .04, metal, 0, -.3, -.04, ads); bx(.24, .012, .18, metal, 0, -.348, 0, ads)
  let adsM
  const drawAds = th => tex(1280, 800, (x, w, h) => {
    x.fillStyle = '#f4f5f8'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.fillRect(0, 0, w, 92); x.fillRect(0, 92, 190, h); x.fillStyle = '#1c1e26'; x.font = '700 40px "Bricolage Grotesque"'; x.fillText('Campaigns', 226, 60); x.fillStyle = th.p[0]; x.beginPath(); x.roundRect(1060, 22, 180, 50, 10); x.fill(); x.fillStyle = '#fff'; x.font = '500 26px "Instrument Sans"'; x.fillText('Demo data', 1094, 56)
    for (let i = 0; i < 6; i++) { x.fillStyle = i ? '#dfe2ea' : th.p[0]; x.beginPath(); x.roundRect(30, 130 + i * 70, 130, 26, 13); x.fill() }
    ;['Reach', 'Clicks', 'Results'].forEach((l, i) => { x.fillStyle = '#fff'; x.beginPath(); x.roundRect(226 + i * 344, 124, 320, 150, 16); x.fill(); x.fillStyle = '#6a6f7d'; x.font = '500 28px "Instrument Sans"'; x.fillText(l, 252, 172) ; x.clearRect(0, 0, 0, 0); x.fillStyle = '#fff'; if (i) { x.fillRect(250, 146, 120, 34); x.fillStyle = '#6a6f7d'; x.fillText(l, 252 + i * 344, 172) } x.fillStyle = '#1c1e26'; x.fillRect(252 + i * 344, 210, 60, 10) })
    x.fillStyle = '#6a6f7d'; x.fillText('Reach', 252, 172)
    x.fillStyle = '#fff'; x.beginPath(); x.roundRect(226, 300, 1008, 280, 16); x.fill(); x.strokeStyle = th.p[0]; x.lineWidth = 7; x.lineJoin = 'round'; x.beginPath(); for (let i = 0; i <= 40; i++) { const px = 260 + i * 23.4, py = 530 - i * 3.6 - Math.sin(i * .9) * 22 - Math.sin(i * .37) * 26; i ? x.lineTo(px, py) : x.moveTo(px, py) } x.stroke()
    for (let i = 0; i < 3; i++) { x.fillStyle = '#fff'; x.beginPath(); x.roundRect(226, 602 + i * 62, 1008, 52, 10); x.fill(); x.fillStyle = '#dfe2ea'; x.fillRect(256, 620 + i * 62, 260, 16); x.fillRect(640, 620 + i * 62, 120, 16); x.fillRect(900, 620 + i * 62, 120, 16) }
  })
  const adsScreen = img(.77, .481, posterT, 0, 0, .001, ads, .62); adsM = adsScreen.material
  // keyboard, mouse, lamp, mug, speakers, phone, notebook
  bx(.46, .02, .15, black, -.1, .8, .18, D); const keyI = new T.InstancedMesh(new RoundedBoxGeometry(.023, .012, .023, 2, .004), std({ color: 0x3a3745, roughness: .6 }), 64), M4 = new T.Matrix4(); for (let i = 0; i < 64; i++) keyI.setMatrixAt(i, M4.makeTranslation(-.1 - .205 + i % 16 * .0273, .815, .133 + (i / 16 | 0) * .031)); D.add(keyI)
  bx(.06, .03, .1, black, .28, .8, .18, D, .015); bx(.14, .26, .16, black, -1, .91, -.18, D); for (const [y, s] of [[.86, .05], [.97, .028]]) cyl(s, s, .01, metal, -1, y, -.096, D).rotation.x = Math.PI / 2
  cyl(.04, .035, .1, std({ color: 0xd8d2e2 }), -.78, .825, .2, D); const hd = put(new T.TorusGeometry(.028, .007, 10, 24), std({ color: 0xd8d2e2 }), -.735, .825, .2, D)
  bx(.2, .016, .27, std({ color: 0x403a52 }), -1.15, .785, .15, D).rotation.y = .25
  cyl(.075, .085, .02, black, -1.28, .785, -.25, D); const l1 = cyl(.01, .01, .42, metal, -1.24, .98, -.25, D); l1.rotation.z = -.2; const l2 = cyl(.01, .01, .34, metal, -1.06, 1.23, -.25, D); l2.rotation.z = -1.15; const shadeL = put(new T.ConeGeometry(.09, .12, 32, 1, true), std({ color: 0x1d1b22, side: T.DoubleSide, metalness: .4 }), -.9, 1.27, -.25, D); put(new T.SphereGeometry(.035, 16, 16), lit(0xffd9a0, 2.4), -.9, 1.235, -.25, D, false)
  // chair
  const ch = group(1.75, 0, -.75, -2.1); bx(.5, .09, .5, fabric, 0, .5, 0, ch, .04); const bk = bx(.48, .62, .08, fabric, 0, .88, .25, ch, .04); bk.rotation.x = .12; cyl(.03, .03, .34, metal, 0, .28, 0, ch); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, l = bx(.3, .035, .05, black, Math.cos(a) * .15, .08, Math.sin(a) * .15, ch); l.rotation.y = -a; put(new T.SphereGeometry(.032, 12, 12), black, Math.cos(a) * .29, .035, Math.sin(a) * .29, ch) } for (const x of [-.28, .28]) { bx(.05, .03, .28, black, x, .72, .02, ch); bx(.03, .2, .03, black, x, .62, .1, ch) }
  // shelves
  for (const [y, w, x] of [[2.05, 1.5, 1.6], [2.5, 1.1, 1.1]]) { bx(w, .035, .26, desk, x, y, -3.86); bx(w - .06, .012, .012, B, x, y - .025, -3.97, scene, 0); let px = x - w / 2 + .1, s = y * 91 | 0; while (px < x + w / 2 - .16) { s = (s * 37 + 17) % 251; const bw = .022 + s % 5 * .007, bh = .15 + s % 7 * .014; if (s % 4) bx(bw, bh, .15, std({ color: new T.Color().setHSL(s / 251, .25, .2 + s % 5 * .06) }), px, y + .018 + bh / 2, -3.87, scene, .004); px += bw + (s % 4 ? .004 : .06) } }
  // plant
  const pl = group(-.55, 0, -3.6); cyl(.16, .12, .3, std({ color: 0xcfc7bd }), 0, .15, 0, pl); const leafM = std({ color: 0x2f6b45, side: T.DoubleSide, roughness: .6 }), lg = new T.SphereGeometry(.5, 12, 8); lg.scale(.17, 1, .03); for (let i = 0; i < 17; i++) { const a = i * 2.4, lf = put(lg, leafM, Math.cos(a) * .13, .62 + i % 4 * .07, Math.sin(a) * .13, pl); lf.rotation.set(Math.sin(a) * .5, -a, -.35 - i % 3 * .17); lf.scale.setScalar(.6 + i % 5 * .11) }
  // rug
  const rugT = tex(512, 512, (x, w) => { const c = ['#cfc2a6', '#1b3159', '#d8ccb3', '#3d5f99']; for (let i = 12; i > 0; i--) { x.fillStyle = c[i % 4]; x.beginPath(); x.arc(256, 256, i * 21, 0, 7); x.fill() } })
  const rug = put(new T.CircleGeometry(1.35, 64), std({ map: rugT, roughness: 1 }), -.2, .008, -.3); rug.rotation.x = -Math.PI / 2; rug.castShadow = false

  // ── window: city at night
  const cityT = tex(1024, 900, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#061331'); g.addColorStop(.55, '#1d3d74'); g.addColorStop(1, '#d9b894'); x.fillStyle = g; x.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { const cx = (i % 5) * 230 + Math.random() * 130, cy = 90 + (i % 3) * 110 + Math.random() * 40, cr = 30 + Math.random() * 40, q = x.createRadialGradient(cx, cy, 0, cx, cy, cr); q.addColorStop(0, '#c9d8f244'); q.addColorStop(1, '#c9d8f200'); x.fillStyle = q; x.fillRect(cx - cr, cy - cr, cr * 2, cr * 2) }
    for (let L = 0; L < 3; L++) for (let i = 0; i < 12; i++) { const bw = 70 + Math.random() * 90, bh = 180 + Math.random() * (380 - L * 80), bx0 = i * 92 - 30 + L * 30, by = h - bh + L * 60; x.fillStyle = ['#2c4a80', '#1d3566', '#10234a'][L]; x.fillRect(bx0, by, bw, bh); for (let a = 8; a < bw - 12; a += 17) for (let b = 12; b < bh - 10; b += 22) if (Math.random() < .3) { x.fillStyle = Math.random() < .8 ? '#f3dcae' : '#a9c8f2'; x.globalAlpha = .35 + Math.random() * .6; x.fillRect(bx0 + a, by + b, 8, 11); x.globalAlpha = 1 } } })
  const city = img(5.2, 3.6, cityT, -1.9, 1.75, -5.6, scene, .9)
  for (const [w, h, x, y] of [[1.78, .05, -1.9, .95], [1.78, .05, -1.9, 2.35], [.05, 1.45, -2.75, 1.65], [.05, 1.45, -1.05, 1.65], [.03, 1.4, -1.9, 1.65]]) bx(w, h, .14, trim, x, y, -4.02)
  bx(1.9, .04, .26, desk, -1.9, .93, -3.9); cyl(.05, .04, .09, std({ color: 0xb8694f }), -2.45, .995, -3.86); for (let i = 0; i < 7; i++) { const f = put(lg, leafM, -2.45 + Math.cos(i) * .03, 1.12, -3.86 + Math.sin(i) * .03); f.scale.setScalar(.2); f.rotation.set(Math.sin(i * 2) * .4, i, Math.cos(i * 2) * .4) }
  const curtainM = std({ color: 0xcfc2a6, roughness: 1, side: T.DoubleSide }); for (const x of [-3, -.8]) { const g = new T.PlaneGeometry(.46, 2.5, 40, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 52) * .04); g.computeVertexNormals(); put(g, curtainM, x, 1.4, -3.86) } cyl(.015, .015, 2.75, metal, -1.9, 2.66, -3.86).rotation.z = Math.PI / 2

  // ── whiteboard on the right wall: sales and marketing
  const wbT = tex(1600, 1080, (x, w, h) => {
    x.fillStyle = '#f3f2f5'; x.fillRect(0, 0, w, h); x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#2a2735'; x.fillStyle = '#2a2735'; x.lineWidth = 6; x.font = '700 64px "Bricolage Grotesque"'; x.fillText('Attention to sale', 80, 110)
    const S = [['See', '#4c6fd6', 700], ['Trust', '#8d56c9', 540], ['Ask', '#c9569a', 390], ['Buy', '#3b9a72', 250]]; S.forEach(([t, c, bw], i) => { const y = 180 + i * 200, nx = S[i + 1]?.[2] ?? 190; x.fillStyle = c + '30'; x.strokeStyle = c; x.beginPath(); x.moveTo(480 - bw / 2, y); x.lineTo(480 + bw / 2, y); x.lineTo(480 + nx / 2, y + 175); x.lineTo(480 - nx / 2, y + 175); x.closePath(); x.fill(); x.stroke(); x.fillStyle = c; x.textAlign = 'center'; x.fillText(t, 480, y + 112); x.textAlign = 'left' })
    const N = [['Who is it for?', '#ffe58a'], ['What is the offer?', '#ffc2dc'], ['Why now?', '#bfe6ff'], ['Follow up', '#c9f2c4']]; N.forEach(([t, c], i) => { x.save(); x.translate(960 + i % 2 * 310, 190 + (i / 2 | 0) * 390); x.rotate((i % 2 ? 1 : -1) * .035); x.fillStyle = c; x.shadowColor = '#0004'; x.shadowBlur = 24; x.shadowOffsetY = 8; x.fillRect(0, 0, 270, 320); x.shadowColor = 'transparent'; x.fillStyle = '#2a2735'; x.font = '600 48px "Bricolage Grotesque"'; const ws = t.split(' '); ws.forEach((q, k) => x.fillText(q, 28, 80 + k * 62)); x.restore() })
  })
  const wb = group(3.46, 1.62, -2.1, -Math.PI / 2); bx(2.08, 1.42, .03, metal, 0, 0, 0, wb); const board = put(new T.PlaneGeometry(2, 1.35), std({ map: wbT, roughness: .35, emissive: 0xffffff, emissiveMap: wbT, emissiveIntensity: .3 }), 0, 0, .017, wb); bx(.8, .02, .08, metal, 0, -.72, .05, wb)

  // ── passion corner: a gallery wall on the right (modeling in the middle, photography either side), prints on the left wall
  const gal = group(3.43, 0, 1.35, -Math.PI / 2), frameWood = std({ color: 0x0d1424, roughness: .45, metalness: .1 }), mat = std({ color: 0xd9cfba, roughness: .9 })
  const framed = (w, h, x, y) => { bx(w + .14, h + .14, .05, frameWood, x, y, .025, gal, .01); bx(w + .04, h + .04, .052, mat, x, y, .028, gal, 0); const m = img(w - .16, h - .16, posterT, x, y, .056, gal, .97); bx(Math.min(.62, w * .62), .03, .05, brass, x, y + h / 2 + .19, .14, gal); bx(.02, .02, .12, brass, x, y + h / 2 + .17, .07, gal); bx(Math.min(.56, w * .56), .01, .03, lit(0xffe3b8, 2.2), x, y + h / 2 + .175, .14, gal, 0); return m }
  const model = framed(1.08, 1.4, 0, 1.6), sides = [framed(.72, .96, -1.12, 1.66), framed(.72, .96, 1.12, 1.66)]
  for (const x of [-.55, .55]) bx(.06, .4, .06, frameWood, x, .2, .55, gal); bx(1.5, .1, .42, mat, 0, .44, .55, gal, .04); bx(1.42, .03, .36, frameWood, 0, .38, .55, gal, 0)
  // fit any picture into a frame without stretching; cut-out photos get a soft backdrop
  const fitPic = (src, w, h, m) => { const im = new Image(); im.onload = () => { m.map = tex(Math.round(w * 900), Math.round(h * 900), (x, W, H) => { const g = x.createRadialGradient(W / 2, H * .35, 0, W / 2, H * .35, H * .8); g.addColorStop(0, '#e9dfca'); g.addColorStop(1, '#a8987a'); x.fillStyle = g; x.fillRect(0, 0, W, H); const k = Math.max(W / im.width, H / im.height); x.drawImage(im, (W - im.width * k) / 2, Math.min(0, (H - im.height * k) * .15), im.width * k, im.height * k) }); m.color.setScalar(.97); m.needsUpdate = true }; im.src = src }
  const modelPics = content.passion.items[1].photos
  // prints on a line
  const pw = group(-3.47, 1.62, 1.5, Math.PI / 2), printG = [], curveL = new T.CatmullRomCurve3([-1.35, -.45, .45, 1.35].map((x, i) => new T.Vector3(x, .62 - (i === 1 || i === 2 ? .06 : 0), .02))); put(new T.TubeGeometry(curveL, 40, .004, 6), metal, 0, 0, 0, pw)
  const prints = [0, 1, 2, 3].map(i => { const g = new T.Group(); g.position.set(-1.02 + i * .68, .58 - (i === 1 || i === 2 ? .04 : 0), .03); pw.add(g); bx(.54, .72, .008, white, 0, -.36, 0, g, .003); bx(.03, .06, .02, brass, 0, 0, .01, g); const m = img(.48, .6, posterT, 0, -.34, .006, g, .95); printG.push(g); return m.material })
  const photos = content.passion.items[0].photos
  const cover = t => { const a = t.image.width / t.image.height, b = .48 / .6; if (a > b) { t.repeat.x = b / a; t.offset.x = (1 - b / a) / 2 } else { t.repeat.y = a / b; t.offset.y = (1 - a / b) / 2 } return t }
  const spotS = spot(0xffe8c8, 8, 2.2, 2.95, 1.35, 3.45, 1.45, 1.35, .95)
  fitPic(modelPics[0], .92, 1.24, model.material); sides.forEach((m, i) => fitPic(photos[i] || modelPics[i + 1], .56, .8, m.material))

  // ── light
  scene.add(new T.HemisphereLight(0xd3def5, 0x6d6250, 1.45))
  const key = spot(0xffe6c4, 34, .5, 3.05, -.6, .6, 0, -2.3, 1.15, .9, 9); key.castShadow = true; key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); key.shadow.bias = -.0006; key.shadow.normalBias = .02; key.shadow.camera.near = .3; key.shadow.camera.far = 8; key.shadow.radius = 4
  const pt = (c, i, x, y, z, d) => { const l = new T.PointLight(c, i, d, 1.7); l.position.set(x, y, z); scene.add(l); return l }
  const strip = pt(0xffffff, 3.6, 1, 1, -3.8, 3.4), lampL = pt(0xffd2a0, 2.2, .15, 1.2, -3.6, 2.4), hallL = pt(0xffffff, 7, 0, 2.2, 5.3, 5), fill = pt(0xffeacb, 7, -.6, 2.6, 1.5, 7)
  // pendant
  cyl(.004, .004, .5, black, .5, 2.85, -.6); cyl(.18, .24, .1, black, .5, 2.58, -.6); cyl(.17, .17, .01, lit(0xffe2b8, 1.6), .5, 2.535, -.6)
  // dust in the light
  const dp = []; for (let i = 0; i < (small ? 120 : 260); i++) dp.push(Math.random() * 6 - 3, Math.random() * 2.8, Math.random() * 7 - 3.5); const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.Float32BufferAttribute(dp, 3)); const dust = new T.Points(dg, new T.PointsMaterial({ map: tex(64, 64, x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 64, 64) }), size: .014, color: 0xffe6cc, transparent: true, opacity: .4, depthWrite: false, blending: T.AdditiveBlending })); scene.add(dust)

  function setTheme(th) {
    A.color.set(th.p[0]).multiplyScalar(1.6); B.color.set(th.p[1]).multiplyScalar(1.2); strip.color.set(th.p[0]); hallL.color.set(th.p[1]).lerp(new T.Color(0xffe0c0), .55)
    if (adsM.map !== posterT) adsM.map.dispose(); adsM.map = drawAds(th)
    prints.forEach((m, i) => { if (photos[i]) { if (!m.userData.l) { m.userData.l = 1; load(photos[i]).then(t => { m.map = cover(t); m.needsUpdate = true }).catch(() => {}) } return } if (m.map !== posterT) m.map.dispose(); m.map = tex(384, 480, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, th.p[i % 3]); g.addColorStop(1, th.panel); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#ffffff22'; x.beginPath(); x.arc(w * (.3 + i * .13), h * .34, 70, 0, 7); x.fill(); x.fillStyle = '#00000040'; x.beginPath(); x.moveTo(0, h); x.lineTo(0, h * .72); x.lineTo(w * .4, h * .5); x.lineTo(w * .65, h * .68); x.lineTo(w, h * .55); x.lineTo(w, h); x.fill(); x.fillStyle = '#fff'; x.font = '500 34px "Instrument Sans"'; x.textAlign = 'center'; x.fillText('Demo slot', w / 2, h - 34) }) })
    prints.forEach(m => { m.needsUpdate = true }); adsM.needsUpdate = true
  }
  setTheme(theme)

  // ── join everything that never moves, so the room draws in far fewer steps
  scene.updateMatrixWorld(true)
  const keep = new Set([door, ...printG]), solo = new Set([photocard, monScreen, vs, playhead, adsScreen, board, model, city]), jobs = new Map()
  scene.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || solo.has(o) || o.material.transparent) return
    for (let p = o; p; p = p.parent) if (keep.has(p)) return
    const m = o.material, lam = m.isMeshLambertMaterial, plain = (m.isMeshStandardMaterial || lam) && !m.map && !m.bumpMap && !m.emissiveMap
    const id = (plain ? [lam, m.roughness, m.metalness, m.side].join() : m.uuid) + o.castShadow + o.receiveShadow
    if (!jobs.has(id)) jobs.set(id, { m, plain, list: [] }); jobs.get(id).list.push(o)
  })
  for (const { m, plain, list } of jobs.values()) {
    if (list.length < 2) continue
    const gs = list.map(o => {
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld); const n = g.attributes.position.count, q = new T.BufferGeometry()
      q.setAttribute('position', g.attributes.position); q.setAttribute('normal', g.attributes.normal); q.setAttribute('uv', g.attributes.uv || new T.BufferAttribute(new Float32Array(n * 2), 2))
      if (plain) { const a = new Float32Array(n * 3), k = o.material.color; for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); q.setAttribute('color', new T.BufferAttribute(a, 3)) } return q
    })
    const mat = plain ? m.isMeshLambertMaterial ? new T.MeshLambertMaterial({ side: m.side, vertexColors: true }) : new T.MeshStandardMaterial({ roughness: m.roughness, metalness: m.metalness, side: m.side, vertexColors: true }) : m
    const big = new T.Mesh(mergeGeometries(gs), mat); big.castShadow = list[0].castShadow; big.receiveShadow = list[0].receiveShadow; if (m.bumpMap || m === floorM) big.renderOrder = 1; scene.add(big); list.forEach(o => o.removeFromParent())
  }

  // ── post
  const comp = new EffectComposer(r, new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4 })); comp.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new T.Vector2(512, 288), .18, .45, 1.1); comp.addPass(bloom); comp.addPass(new OutputPass())

  // ── camera path: smooth through waypoints, at rest on each stop
  const val = k => [...k.p, ...k.l, k.s], V = KEYS.map(val)
  const tan = KEYS.map((k, i) => k.stop ? V[i].map(() => 0) : V[i].map((_, j) => (V[i + 1][j] - V[i - 1][j]) / (KEYS[i + 1].u - KEYS[i - 1].u)))
  function path(u) {
    let i = 0; while (i < KEYS.length - 2 && u > KEYS[i + 1].u) i++
    const h = KEYS[i + 1].u - KEYS[i].u, t = clamp((u - KEYS[i].u) / h), t2 = t * t, t3 = t2 * t
    return V[i].map((a, j) => (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * h * tan[i][j] + (3 * t2 - 2 * t3) * V[i + 1][j] + (t3 - t2) * h * tan[i + 1][j])
  }
  let glowRes = .4, step = 0, dpr = small ? Math.min(devicePixelRatio, 2) : Math.min(2, Math.max(1.5, devicePixelRatio)), tall = false, W = 1, H = 1
  function layout() { W = innerWidth; H = innerHeight; tall = W <= 800 || W <= H; r.setPixelRatio(dpr); r.setSize(W, H, false); comp.setPixelRatio(dpr); comp.setSize(W, H); bloom.setSize(W * glowRes, H * glowRes); cam.aspect = W / H; cam.fov = tall ? Math.min(78, 44 + 34 * smooth(1.1, .5, W / H)) : 44 * Math.min(1.35, Math.max(1, 1.6 / cam.aspect)); if (tall) cam.fov = W / H < .62 ? 78 : 60 }
  addEventListener('resize', layout); layout()

  const ray = new T.Raycaster(), mouse = new T.Vector2(9, 9), look = new T.Vector2(), P = new T.Vector3(), Lk = new T.Vector3()
  const targets = [[door.children, 'door', 0], [[vs, monScreen], 'video-editing', 2], [[adsScreen], 'meta-ads', 2], [[board], 'sales-marketing', -1], [[model], 'modeling', 3], [sides, 'photography', 3], [prints.map((_, i) => printG[i].children[2]), 'photography', -1]]
  let total = 0, cur = 0, start = 0, sub = '', from = null, blend = 0, live = null, frames = 0, since = 0, doorWas = -1
  const pick = () => { ray.setFromCamera(mouse, cam); for (const [o, id, at] of targets) if ((sub === id || (!sub && at >= 0 && Math.abs(cur - at) < .3)) && ray.intersectObjects(o, false).length) return id; return '' }
  r.shadowMap.needsUpdate = true
  return {
    pick, setTheme, dbg: { r, scene, comp, bloom, setDpr: d => { dpr = d; layout() } }, stats: () => ({ calls: total, dpr, samples: comp.renderTarget1.samples }),
    open(id) { if (id !== sub && live) { from = live.slice(); blend = 0 } sub = id },
    pointer(x, y) { mouse.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2) },
    render(u, t, dt, paused) {
      if (document.hidden || paused) { if (!video.paused) video.pause(); since = 0; return }
      cur = u; start ||= t; const tt = reduce ? 0 : t, el = t - start
      // where the camera should be: the scroll path, or the open sub-page, gliding between the two
      const goal = sub ? [...SUBS[sub].p, ...SUBS[sub].l, SUBS[sub].s] : path(u)
      blend = reduce ? 1 : Math.min(1, blend + dt / 1.4); const e = blend * blend * blend * (blend * (blend * 6 - 15) + 10)
      const v = from && blend < 1 ? goal.map((g, i) => from[i] + (g - from[i]) * e) : goal; live = v
      P.set(v[0], v[1], v[2]); Lk.set(v[3], v[4], v[5])
      if (!reduce) { const tr = 1 - Math.exp(-dt * 3); look.x += ((mouse.x > 1 ? 0 : mouse.x) - look.x) * tr; look.y += ((mouse.y > 1 ? 0 : mouse.y) - look.y) * tr; if (u < .02 && !sub) P.z += (1 - smooth(0, 2.6, el)) * 1.1 }
      cam.position.copy(P); cam.lookAt(Lk)
      if (!reduce && !tall) { cam.translateX(look.x * .06); cam.translateY(look.y * .035 + Math.sin(t * .6) * .006); cam.rotateY(-look.x * .02); cam.rotateX(look.y * .012) }
      cam.setViewOffset(W, H, tall ? 0 : -v[6] * W, tall ? (Math.abs(v[6]) > .01 ? .17 : 0) * Math.min(1, Math.abs(v[6]) / .17) * H : 0, W, H); cam.updateProjectionMatrix()
      // door swings open as you arrive
      const a = reduce ? (u > .2 ? 1 : 0) : smooth(.06, .4, u); if (a !== doorWas) { door.rotation.y = a * 1.75; doorWas = a; r.shadowMap.needsUpdate = true }
      const n = Math.abs(u - 2) < .75 || sub === 'video-editing'
      if (n && !reduce && video.paused) video.play().then(() => { vs.material.map = vT }).catch(() => {}); else if (!n && !video.paused) video.pause()
      playhead.position.x = -.57 + (tt * .035 % 1.2); playhead.visible = true
      printG.forEach((g, i) => { g.rotation.z = Math.sin(tt * .8 + i * 1.7) * .018 }); dust.position.set(Math.sin(tt * .1) * .2, Math.sin(tt * .13) * .12, 0)
      city.position.x = -1.9 + look.x * .1
      r.info.autoReset = false; r.info.reset(); comp.render(dt); total = r.info.render.calls
      if (!since) { since = t; frames = 0 } else { frames++; if (t - since > 1.5) { if (el > 3 && frames / (t - since) < 45) {
        if (dpr > 1) dpr = Math.max(1, dpr - .25)
        else if (step === 0) { step = 1; for (const q of [comp.renderTarget1, comp.renderTarget2]) { q.samples = 2; q.dispose() } }
        else if (step === 1) { step = 2; glowRes = .2 }
        else if (step === 2) { step = 3; dpr = .85 }
        layout() } since = t; frames = 0 } }
    },
  }
}
