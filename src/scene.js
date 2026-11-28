import * as T from 'three'
import { Font } from 'three/examples/jsm/loaders/FontLoader.js'
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import fontData from './name-font.json'

// ── theme: change these three to recolour the whole 3D world
const BG = 0x070b16, KEY = 0x3f6bff, GOLD = 0xf0c069
const GAP = 46, FLOOR = -5.4, TAU = Math.PI * 2
const clamp = x => Math.min(1, Math.max(0, x))
const ease = x => 1 - Math.pow(1 - clamp(x), 4)
const back = x => { x = clamp(x) - 1; return 1 + 2.1 * x * x * x + 1.1 * x * x }
const pos = u => new T.Vector3(Math.sin(u * .95) * 7, Math.sin(u * .7) * .5, -u * GAP)
const pose = (u, o) => { o.position.copy(pos(u)); o.rotation.set(0, -Math.cos(u * .95) * .1, 0) }

function rounded(w, h, r) {
  const s = new T.Shape(), x = -w / 2, y = -h / 2
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0)
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2)
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI)
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s
}
// front face sits at z = 0
const slab = (w, h, r, d, b = .05) => new T.ExtrudeGeometry(rounded(w - b * 2, h - b * 2, r), { depth: d, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 5, curveSegments: 16 }).translate(0, 0, -d - b)
function face(w, h, r) {
  const g = new T.ShapeGeometry(rounded(w, h, r), 16), p = g.attributes.position, uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5)
  return g
}

export async function createScene({ canvas, content, reduce }) {
  const small = innerWidth < 800
  const r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05
  const aniso = Math.min(16, r.capabilities.getMaxAnisotropy())
  const scene = new T.Scene(), bg = new T.Color(BG).multiplyScalar(1.7)
  scene.background = bg; scene.fog = new T.Fog(bg, 18, 60)
  const cam = new T.PerspectiveCamera(45, 1, .1, 140); scene.add(cam)

  // ── studio softboxes, used for reflections
  const studio = new T.Scene()
  const box = (c, i, w, h, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m) }
  studio.add(new T.Mesh(new T.SphereGeometry(40, 32, 16), new T.MeshBasicMaterial({ color: 0x0a1020, side: T.BackSide })))
  box(0xffffff, 7, 14, 4, 0, 14, 3); box(KEY, 11, 3, 16, -14, 2, 2); box(GOLD, 9, 3, 16, 14, 2, 2)
  box(0xdfe8ff, 1, 30, 20, 0, 2, 18); box(0xffffff, 1.6, 1, 12, -7, 5, 14); box(KEY, 6, 18, 2, 0, -8, 10); box(0xffffff, 4, 10, 1, 4, 6, -14)
  scene.environment = new T.PMREMGenerator(r).fromScene(studio, .015).texture; scene.environmentIntensity = .9

  const tl = new T.TextureLoader()
  const load = async s => { const t = await tl.loadAsync(s); t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; return t }
  const [portraitT, stripT, posterT] = await Promise.all([load('img/portrait.webp'), load('media/strip.webp'), load(content.projects[0].poster)])
  await Promise.all(['800 40px "Bricolage Grotesque"', '700 40px "Bricolage Grotesque"', '500 40px "Instrument Sans"'].map(f => document.fonts.load(f)))

  const phys = o => new T.MeshStandardMaterial({ metalness: 1, roughness: .22, ...o })
  const steel = phys({ color: 0x3a4460, side: T.DoubleSide }), dark = phys({ color: 0x141a2a, roughness: .38, side: T.DoubleSide }), gold = phys({ color: 0xd9a94f, roughness: .2 })
  const glow = (c, i = 1) => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i) })
  const add = (p, g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o }

  const card = (w, h, draw) => { const k = document.createElement('canvas'); k.width = w; k.height = h; draw(k.getContext('2d'), w, h); const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; return t }
  const glowT = card(256, 256, x => {
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128)
    for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, `rgba(255,255,255,${Math.pow(1 - i / 12, 2.4)})`)
    x.fillStyle = g; x.fillRect(0, 0, 256, 256)
  })
  const halo = (p, c, s, x, y, z, o = .4) => { const m = new T.Sprite(new T.SpriteMaterial({ map: glowT, color: c, opacity: o, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })); m.scale.setScalar(s); m.position.set(x, y, z); p.add(m); return m }
  const beam = (p, c, x, z, rot, o) => {
    const m = add(p, new T.PlaneGeometry(9, 26), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { c: { value: new T.Color(c) }, o: { value: o }, t: { value: 0 } },
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform vec3 c;uniform float o,t;varying vec2 v;void main(){float d=1.-v.y;float w=.04+d*.46;float x=abs(v.x-.5)/w;float a=pow(max(0.,1.-x),1.6)*pow(clamp(v.y,0.,1.),1.7)*(.85+.15*sin(v.x*14.+t*.7)*sin(v.x*31.-t));gl_FragColor=vec4(c,a*o*smoothstep(0.,.06,1.-v.y));}' }), x, 4, z)
    m.rotation.z = rot; return m
  }

  // ── stations, each placed exactly in front of the camera at its stop
  const st = Array.from({ length: 8 }, (_, i) => { const g = new T.Group(); pose(i, g); const inner = new T.Group(); g.add(inner); scene.add(g); return { g, inner } })
  const I = i => st[i].inner, beams = []

  // 0 ─ name + portrait with edge light
  const font = new Font(fontData), SIZE = 2.35
  const letterM = phys({ color: 0xe9eefb, roughness: .24, envMapIntensity: .85, emissive: 0x3a4878, emissiveIntensity: .3 }), sideM = phys({ color: 0x93a6d8, roughness: .2, envMapIntensity: 1.3 })
  const words = content.heroName.map(w => {
    const g = new T.Group(); let x = 0; g.userData.ls = []
    for (const ch of w) {
      const geo = new TextGeometry(ch, { font, size: SIZE, depth: .6, curveSegments: 14, bevelEnabled: true, bevelSize: .035, bevelThickness: .07, bevelSegments: 6 })
      g.userData.ls.push(add(g, geo, [letterM, sideM], x)); x += fontData.glyphs[ch].ha / 1000 * SIZE + .05
    }
    g.userData.w = x; I(0).add(g); return g
  })
  const pAspect = portraitT.image.width / portraitT.image.height
  const portrait = add(I(0), new T.PlaneGeometry(8.4 * pAspect, 8.4), new T.ShaderMaterial({ transparent: true, uniforms: { map: { value: portraitT }, l: { value: new T.Color(KEY) }, rr: { value: new T.Color(GOLD) }, a: { value: 0 } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D map;uniform vec3 l,rr;uniform float a;varying vec2 v;
    float al(vec2 p){return texture2D(map,clamp(p,.001,.999)).a*step(0.,p.x)*step(p.x,1.);}
    void main(){vec4 t=texture2D(map,v);if(t.a<.02)discard;
      float L=0.,R=0.;for(int i=1;i<=6;i++){float k=float(i)*.0028;L+=1.-al(v+vec2(-k,k*.45));R+=1.-al(v+vec2(k,k*.45));}
      L/=6.;R/=6.;vec3 c=t.rgb*1.08;c+=l*pow(L,1.4)*1.5*t.a+rr*pow(R,1.4)*1.15*t.a;
      c+=l*.035*smoothstep(.55,0.,v.x)+rr*.03*smoothstep(.45,1.,v.x);
      gl_FragColor=vec4(c,t.a*a*smoothstep(0.,.12,v.y));}` }), 3.6, -1.3, -12)
  portrait.renderOrder = 2
  halo(I(0), KEY, 17, 1.2, .6, -17, .5); halo(I(0), GOLD, 14, 7, .8, -17, .3)
  beams.push(beam(I(0), KEY, -1, -18, .32, .5), beam(I(0), GOLD, 8, -18, -.28, .32), beam(I(0), 0xbfd0ff, 3.6, -19, 0, .22))

  // 1 ─ lens
  const lens = new T.Group(); I(1).add(lens); lens.position.set(4.3, .2, -12)
  for (const [rad, d, z, m] of [[2.45, 1.3, -1.5, dark], [2.72, .8, -.5, dark], [2.5, .18, 0, gold], [2.62, .34, .3, steel], [2.8, .6, .85, dark]]) {
    const b = .06, geo = new T.LatheGeometry([[rad - .4, -d / 2], [rad - b, -d / 2], [rad, -d / 2 + b], [rad, d / 2 - b], [rad - b, d / 2], [rad - .22, d / 2], [rad - .4, d / 2 - .2], [rad - .4, -d / 2]].map(p => new T.Vector2(...p)), 128)
    add(lens, geo, m, 0, 0, z).rotation.x = Math.PI / 2
  }
  const knurl = new T.InstancedMesh(new T.BoxGeometry(.075, .13, .62), steel, 90), M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), ONE = new T.Vector3(1, 1, 1)
  for (let i = 0; i < 90; i++) { const a = i / 90 * TAU; M.compose(V.set(Math.cos(a) * 2.74, Math.sin(a) * 2.74, -.5), Q.setFromAxisAngle(new T.Vector3(0, 0, 1), a + Math.PI / 2), ONE); knurl.setMatrixAt(i, M) } lens.add(knurl)
  const ringT = card(2048, 64, (x, w) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, 64); x.fillStyle = '#f0c069'; x.font = '500 40px "Instrument Sans"'; for (let k = 0; k < 4; k++) x.fillText(`${content.name.toUpperCase()}     1:1.4     `, k * 512 + 20, 46, 480) })
  ringT.wrapS = T.RepeatWrapping; ringT.repeat.x = -1
  const ring = add(lens, new T.CylinderGeometry(2.41, 2.2, .18, 128, 1, true), new T.MeshBasicMaterial({ map: ringT, side: T.BackSide }), 0, 0, 1.02); ring.rotation.x = Math.PI / 2
  add(lens, new T.TorusGeometry(2.62, .018, 12, 160), glow(GOLD, 1.5), 0, 0, 1.16)
  halo(lens, KEY, 9, 0, 0, -3, .5); add(lens, new T.CircleGeometry(2.1, 64), new T.MeshBasicMaterial({ map: card(512, 512, x => { const g = x.createRadialGradient(256, 256, 0, 256, 256, 256); g.addColorStop(0, '#e8f0ff'); g.addColorStop(.35, '#5c82ff'); g.addColorStop(1, '#0a1235'); x.fillStyle = g; x.fillRect(0, 0, 512, 512) }) }), 0, 0, -1.6)
  const irisU = { open: { value: 0 } }
  add(lens, new T.CircleGeometry(2.3, 96), new T.ShaderMaterial({ uniforms: irisU,
    vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p;uniform float open;
    void main(){float R=mix(.14,1.6,open),w=.69813,tw=open*.9;float best=-9.;float sh=0.;
    for(int i=0;i<9;i++){float a=float(i)*w+tw;vec2 n=vec2(cos(a),sin(a));float s=dot(p,n)-R;if(s>best){best=s;sh=dot(p,vec2(-n.y,n.x));}}
    if(best<0.)discard;float g=smoothstep(-.8,.8,sh);
    vec3 c=mix(vec3(.012,.018,.04),vec3(.07,.085,.14),g);c+=vec3(.12,.2,.55)*pow(g,6.)*.5;c+=vec3(.7,.5,.2)*smoothstep(.035,0.,best);
    gl_FragColor=vec4(c,1.);}` }), 0, 0, -.45)
  const glassM = o => new T.MeshPhysicalMaterial({ color: 0x9db4ff, transparent: true, opacity: .2, roughness: .02, metalness: 0, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.8, iridescenceThicknessMinimum: 200, iridescenceThicknessMaximum: 600, envMapIntensity: 1.6, depthWrite: false, ...o })
  add(lens, new T.SphereGeometry(4.2, 64, 24, 0, TAU, 0, .57), glassM({}), 0, 0, -3).rotation.x = Math.PI / 2
  add(lens, new T.SphereGeometry(3, 64, 24, 0, TAU, 0, .7), glassM({ opacity: .12 }), 0, 0, -2.6).rotation.x = Math.PI / 2

  // 2 ─ screens
  const video = document.createElement('video'); Object.assign(video, { src: content.projects[0].loop, muted: true, loop: true, playsInline: true, preload: 'none' })
  const vT = new T.VideoTexture(video); vT.colorSpace = T.SRGBColorSpace; vT.anisotropy = aniso
  const hues = [['#1d3cae', '#0a1230'], ['#8a6427', '#1a1420'], ['#2c5f9e', '#0b1428']]
  const slot = (label, hue) => card(1600, 900, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, hue[0]); g.addColorStop(1, hue[1]); x.fillStyle = g; x.fillRect(0, 0, w, h)
    x.fillStyle = '#ffffff12'; x.beginPath(); x.arc(w * .78, h * .3, 420, 0, 7); x.fill(); x.beginPath(); x.arc(w * .78, h * .3, 270, 0, 7); x.fill()
    x.fillStyle = '#fff'; x.font = '700 136px "Bricolage Grotesque"'; x.fillText(label, 90, h - 190); x.font = '500 72px "Instrument Sans"'; x.fillStyle = '#ffffffc0'; x.fillText('Demo slot', 92, h - 85)
  })
  const at = [[3.7, 1.35, -13, 6.8], [2, -2.45, -11.8, 3.5], [5.95, -2.45, -11.8, 3.5]]
  const screens = content.projects.slice(0, 3).map((p, i) => {
    const [x, y, z, w] = at[i], g = new T.Group(); g.position.set(x, y, z); I(2).add(g)
    add(g, slab(w + .18, w * .5625 + .18, .14, .16), steel)
    const m = add(g, face(w, w * .5625, .1), new T.MeshBasicMaterial({ map: i === 0 ? posterT : slot(p.title, hues[i]), color: i ? 0xdddddd : 0xa8a8a8 }), 0, 0, .012)
    m.userData.i = i; g.userData = { x, y }; halo(g, i % 2 ? GOLD : KEY, w * 2, 0, 0, -2.5, .3); return m
  })

  // 3 ─ grading wheels behind the slider
  const wheels = [[8.4, 3.2], [1.6, 4.3]].map(([x, y], i) => {
    const g = new T.Group(); g.position.set(x, y, -17 - i); I(3).add(g)
    const geo = new T.TorusGeometry(2.5, .09, 24, 160), cols = [], cc = new T.Color(), a = geo.attributes.position
    for (let k = 0; k < a.count; k++) { cc.setHSL((Math.atan2(a.getY(k), a.getX(k)) / TAU + 1) % 1, .7, .5); cols.push(cc.r, cc.g, cc.b) }
    geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3)); add(g, geo, new T.MeshBasicMaterial({ vertexColors: true }))
    add(g, new T.TorusGeometry(2.8, .04, 16, 160), steel); add(g, new T.SphereGeometry(.16, 32, 32), glow(0xffffff, 1)); return g
  })
  halo(I(3), KEY, 16, 6, 0, -20, .3)

  // 4 ─ phones
  const phones = content.social.slots.slice(0, 3).map((s, i) => {
    const g = new T.Group(); I(4).add(g); g.userData = { x: 1.4 + i * 2.85, y: [-.3, .45, -.3][i], z: -11.8 + (i === 1 ? .9 : 0), ry: [.4, 0, -.4][i] - .12 }
    add(g, slab(2.4, 4.9, .34, .16, .05), i === 1 ? gold : steel)
    const t = card(768, 1620, (x, w, h) => {
      const gr = x.createLinearGradient(0, 0, w * .6, h); gr.addColorStop(0, hues[i][0]); gr.addColorStop(1, '#070b16'); x.fillStyle = gr; x.fillRect(0, 0, w, h)
      x.fillStyle = '#000'; x.beginPath(); x.roundRect(w / 2 - 110, 34, 220, 56, 28); x.fill()
      x.fillStyle = '#ffffff30'; x.beginPath(); x.arc(128, 230, 68, 0, 7); x.fill(); x.beginPath(); x.roundRect(230, 180, 330, 34, 17); x.roundRect(230, 240, 220, 28, 14); x.fill()
      for (let k = 0; k < 9; k++) { x.fillStyle = `rgba(255,255,255,${.06 + (k * 5 % 4) * .035})`; x.beginPath(); x.roundRect(36 + k % 3 * 236, 620 + (k / 3 | 0) * 306, 222, 290, 18); x.fill() }
      x.fillStyle = '#fff'; x.font = '700 88px "Bricolage Grotesque"'; x.fillText(s, 48, 440); x.fillStyle = '#ffffffc0'; x.font = '500 52px "Instrument Sans"'; x.fillText('Demo slot', 50, 520)
    })
    add(g, face(2.24, 4.74, .3), new T.MeshBasicMaterial({ map: t }), 0, 0, .012)
    add(g, face(2.24, 4.74, .3), new T.MeshPhysicalMaterial({ color: 0, transparent: true, opacity: .12, roughness: .05, clearcoat: 1, depthWrite: false }), 0, 0, .02)
    halo(g, i % 2 ? GOLD : KEY, 9, 0, 0, -2.6, .32); return g
  })

  // 5 ─ rising glass columns (decorative, not data)
  const gradT = card(16, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#7f9bff'); g.addColorStop(.45, '#1c3390'); g.addColorStop(1, '#050918'); x.fillStyle = g; x.fillRect(0, 0, w, h) })
  const colM = new T.MeshStandardMaterial({ color: 0x0a1230, emissive: 0xffffff, emissiveMap: gradT, emissiveIntensity: .7, metalness: .2, roughness: .12 })
  const bars = Array.from({ length: 6 }, (_, i) => {
    const h = 1.4 + i * .85, m = add(I(5), new T.BoxGeometry(.8, h, .8), colM, 1.1 + i * 1.22, 0, -13)
    const cap = add(I(5), slab(.86, .86, .06, .05, .02).rotateX(-Math.PI / 2), i > 3 ? gold : steel, m.position.x, 0, -13); m.userData = { h, cap }; return m
  })
  add(I(5), slab(8.6, 2.4, .3, .1, .04).rotateX(-Math.PI / 2), dark, 4.15, -3.4, -13); halo(I(5), KEY, 15, 4.5, 0, -18, .35); halo(I(5), GOLD, 9, 7.5, 2.5, -17, .3)

  // 6 ─ two signs
  const signs = content.work.jobs.slice(0, 2).map((j, i) => {
    const g = new T.Group(); I(6).add(g); g.userData = { x: 4.3 + (i ? .9 : -.7), y: i ? -1.9 : 1.7, ry: i ? -.28 : -.12 }; g.position.set(g.userData.x, g.userData.y, -12 - i)
    add(g, slab(5.6, 2.6, .22, .28, .06), i ? gold : steel)
    const t = card(1536, 704, (x, w, h) => { const gr = x.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#0d1428'); gr.addColorStop(1, '#070b16'); x.fillStyle = gr; x.fillRect(0, 0, w, h); x.fillStyle = i ? '#f5cd7d' : '#9db6ff'; x.font = '800 290px "Bricolage Grotesque"'; x.textAlign = 'center'; x.fillText(j.name, w / 2, 450, 1330) })
    add(g, face(5.36, 2.36, .16), new T.MeshBasicMaterial({ map: t }), 0, 0, .012); halo(g, i ? GOLD : KEY, 9, 0, 0, -3.4, .38); return g
  })

  // 7 ─ clapperboard
  const clap = new T.Group(); I(7).add(clap); clap.position.set(0, 2.05, -16.5)
  add(clap, slab(5.7, 3.4, .16, .24), steel, 0, -.35, .12)
  const slate = card(1600, 932, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#111a33'); g.addColorStop(1, '#080c18'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.strokeStyle = '#ffffff3a'; x.lineWidth = 5; x.beginPath(); x.moveTo(60, 585); x.lineTo(w - 60, 585); x.moveTo(800, 585); x.lineTo(800, h - 60); x.stroke(); x.fillStyle = '#f3f6ff'; x.font = '800 196px "Bricolage Grotesque"'; x.fillText('Next project', 90, 375); x.fillStyle = '#f0c069'; x.font = '500 80px "Instrument Sans"'; x.fillText('Roll 01', 95, 775); x.fillText('Take 01', 870, 775) })
  add(clap, face(5.5, 3.2, .12), new T.MeshBasicMaterial({ map: slate }), 0, -.35, .135)
  const stripe = card(2048, 208, (x, w, h) => { x.fillStyle = '#0a1020'; x.fillRect(0, 0, w, h); x.fillStyle = '#f0c069'; for (let k = -1; k < 8; k++) { x.beginPath(); x.moveTo(k * 300, h); x.lineTo(k * 300 + 150, h); x.lineTo(k * 300 + 280, 0); x.lineTo(k * 300 + 130, 0); x.fill() } })
  const sm = phys({ map: stripe, metalness: .3, emissive: 0xffffff, emissiveMap: stripe, emissiveIntensity: .25 })
  add(clap, new T.BoxGeometry(5.7, .56, .3), sm, 0, 1.66, 0)
  const arm = new T.Group(); arm.position.set(-2.8, 2, 0); clap.add(arm); add(arm, new T.BoxGeometry(5.7, .56, .3), sm, 2.85, .28, 0)
  halo(I(7), KEY, 17, -3, 1, -19, .45); halo(I(7), GOLD, 15, 4, 1, -19, .35); beams.push(beam(I(7), KEY, -5, -20, .25, .35), beam(I(7), GOLD, 5, -20, -.25, .25))

  // ── film strip: real frames from the first project
  const pts = []
  for (let k = 0; k <= 96; k++) { const u = -.35 + k / 96 * 7.2, p = pos(u); p.x += 7.9 + Math.cos(u * TAU) * 1.1; p.y += 3.9 + Math.sin(u * TAU) * 1.2; pts.push(p) }
  const curve = new T.CatmullRomCurve3(pts), N = 1600, W = 1.15, fp = [], fuv = [], fi = [], len = curve.getLength(), up = new T.Vector3()
  for (let k = 0; k <= N; k++) {
    const t = k / N, p = curve.getPointAt(t), tan = curve.getTangentAt(t); up.set(Math.sin(t * 38) * .8, 1, 0).normalize()
    const s = up.clone().addScaledVector(tan, -up.dot(tan)).normalize()
    for (const e of [-1, 1]) { const q = p.clone().addScaledVector(s, e * W / 2); fp.push(q.x, q.y, q.z); fuv.push(t * len / (W * 1.35), e * .5 + .5) }
    if (k < N) { const a = k * 2; fi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
  }
  const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(fp, 3)); fg.setAttribute('uv', new T.Float32BufferAttribute(fuv, 2)); fg.setIndex(fi)
  const filmU = { map: { value: stripT }, time: { value: 0 } }
  const film = new T.Mesh(fg, new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, uniforms: filmU,
    vertexShader: 'varying vec2 v;varying float d;void main(){v=uv;vec4 m=modelViewMatrix*vec4(position,1.);d=-m.z;gl_Position=projectionMatrix*m;}',
    fragmentShader: `uniform sampler2D map;uniform float time;varying vec2 v;varying float d;
    void main(){float dir=gl_FrontFacing?1.:-1.;float x=dir*(v.x+time*.12);float h=fract(x*6.);float e=min(v.y,1.-v.y);float fw=fwidth(v.y)*1.5;
    float hole=smoothstep(.035,.035+fw,e)*smoothstep(.105+fw,.105,e)*smoothstep(.28,.34,h)*smoothstep(.72,.66,h);
    vec3 c=vec3(.012,.016,.03);float f=fract(x);
    if(e>.15&&f>.04&&f<.96){vec2 q=vec2((mod(floor(x),8.)+(f-.04)/.92)/8.,(v.y-.15)/.7);
      vec2 G=vec2(x/8.,v.y/.7);vec3 t=textureGrad(map,q,dFdx(G)*.6,dFdy(G)*.6).rgb;float l=dot(t,vec3(.3,.6,.1));c=mix(vec3(.01,.02,.08),vec3(.2,.27,.5),smoothstep(0.,1.,l))*.75+t*.05;}
    c+=vec3(.9,.65,.25)*smoothstep(.02,0.,e)*.35;
    gl_FragColor=vec4(c,(1.-hole)*(1.-smoothstep(13.,34.,d))*smoothstep(1.5,5.,d));}` })); film.frustumCulled = false; scene.add(film)

  // ── polished floor
  let floor
  if (!small) {
    floor = new Reflector(new T.PlaneGeometry(120, 90), { textureWidth: 896, textureHeight: 504, clipBias: .003, multisample: 0, color: 0x7f7f7f,
      shader: { name: 'floor', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, bg: { value: bg.clone() } },
        vertexShader: 'uniform mat4 textureMatrix;varying vec4 q;varying vec3 w;void main(){q=textureMatrix*vec4(position,1.);vec4 m=modelViewMatrix*vec4(position,1.);w=m.xyz;gl_Position=projectionMatrix*m;}',
        fragmentShader: `uniform sampler2D tDiffuse;uniform vec3 bg;varying vec4 q;varying vec3 w;
        void main(){vec2 p=q.xy/q.w;vec3 s=vec3(0.);float z=-w.z;float t=0.;
        for(int i=-1;i<=1;i++)for(int j=-2;j<=2;j++){float k=exp(-float(i*i+j*j)*.28);s+=min(texture2D(tDiffuse,p+vec2(float(i)*.0035,float(j)*.0052)).rgb,vec3(2.))*k;t+=k;}
        s=max(s/t-bg,0.);float fr=pow(1.-clamp(5./length(w),0.,1.),1.2);
        gl_FragColor=vec4(bg+s*(.16+.4*fr)*(1.-smoothstep(20.,44.,z)),1.);}` } })
    floor.rotation.x = -Math.PI / 2; scene.add(floor)
    const draw = floor.onBeforeRender; let odd = 0
    floor.onBeforeRender = (...a) => { if (odd++ % 2 === 0) { const v = dust.map(d => d.visible); dust.forEach(d => { d.visible = false }); draw.apply(floor, a); dust.forEach((d, i) => { d.visible = v[i] }) } } // refresh every second frame
  }
  const runway = new T.InstancedMesh(new T.BoxGeometry(.035, .015, 3.4), glow(KEY, .75), 160)
  for (let i = 0; i < 160; i++) { const p = pos((i >> 1) / 80 * 7.9 - .2); M.makeTranslation(p.x + (i & 1 ? 6.5 : -6.5), FLOOR + .03, p.z - 4); runway.setMatrixAt(i, M) }
  runway.frustumCulled = false; scene.add(runway)
  const dustOf = (n, size, o, c) => { const dp = []; for (let i = 0; i < n; i++) { const p = pos(Math.random() * 8 - .2); dp.push(p.x + (Math.random() - .5) * 30, FLOOR + .4 + Math.random() * 12, p.z) } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(dp, 3)); const m = new T.Points(g, new T.PointsMaterial({ map: glowT, size, color: c, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending })); m.frustumCulled = false; scene.add(m); return m }
  const dust = [dustOf(small ? 500 : 1500, .09, .6, 0xc5d3ff), dustOf(small ? 60 : 160, .42, .13, GOLD)]

  // ── post
  const comp = new EffectComposer(r, new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4 }))
  comp.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new T.Vector2(512, 288), .24, .6, 1); comp.addPass(bloom); comp.addPass(new OutputPass())
  const finish = new ShaderPass({ uniforms: { tDiffuse: { value: null }, t: { value: 0 }, k: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse;uniform float t,k;varying vec2 v;float h(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}
    void main(){vec2 d=v-.5;vec2 o=d*dot(d,d)*(.004+k*.03);vec3 c=vec3(texture2D(tDiffuse,v+o).r,texture2D(tDiffuse,v).g,texture2D(tDiffuse,v-o).b);
    c*=1.-dot(d,d)*.5;c+=(h(gl_FragCoord.xy+fract(t)*61.)-.5)*.018;gl_FragColor=vec4(c,1.);}` }); comp.addPass(finish)

  // ── layout: render above screen density on ordinary displays for crisp edges
  let dpr = small ? Math.min(devicePixelRatio, 2) : Math.min(2, Math.max(1.5, devicePixelRatio)), tall = false
  function layout() {
    const w = innerWidth, h = innerHeight, a = w / h; tall = w <= 800 || a <= 1
    r.setPixelRatio(dpr); r.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); bloom.setSize(w * .5, h * .5); cam.aspect = a; cam.updateProjectionMatrix()
    const half = Math.tan(Math.PI / 8) * 15 * a, longest = Math.max(...words.map(q => q.userData.w)), LH = SIZE * .88
    const k = tall ? Math.min(.95, half * 1.78 / longest) : Math.min(.95, half * .94 / longest)
    words.forEach((g, i) => { g.scale.setScalar(k); g.position.set(tall ? -half * .89 : -half * .89, (tall ? 3.3 : 2.45) - i * LH * k, -15) })
    const top = tall ? Math.min(1, half * 1.5 / 5.2) : Math.min(1, a / 1.5)
    portrait.scale.setScalar(tall ? top * .92 : top); portrait.position.set(tall ? .55 : Math.min(3.9, half * .34), tall ? (3.3 - 2 * LH * k) * .8 + .05 - 4.2 * top * .92 : -4.95 + 4.2 * top - .45, -12)
    const mid = [0, 4.3, 3.8, 0, 4.25, 4.1, 4.4, 0], wid = [0, 5.8, 8, 10, 8.4, 9, 7, 6]
    for (let i = 1; i < 8; i++) {
      if (tall) { const q = Math.min(.8, half * 1.35 / wid[i]); I(i).scale.set(q, q, 1); I(i).position.set(-mid[i] * q, [0, 2.7, 2.3, 0, 2.2, 3, 2.5, 1.6][i], 0) }
      else { const q = Math.min(1, a / 1.6); I(i).scale.set(q, q, 1); I(i).position.set(0, i === 7 ? .2 : 0, 0) }
    }
  }
  addEventListener('resize', layout); layout()

  const ray = new T.Raycaster(), pt = new T.Vector2(9, 9), look = new T.Vector2()
  let cur = 0, start = 0, clapT = 0, frames = 0, since = 0, prevU = 0, vel = 0
  const pick = () => { if (Math.abs(cur - 2) > .35) return -1; ray.setFromCamera(pt, cam); const h = ray.intersectObjects(screens)[0]; return h ? h.object.userData.i : -1 }
  const enter = (u, i, d = 0) => reduce ? 1 : clamp((1 - Math.abs(u - i) * 1.55 - d) / .5)
  return {
    pick,
    pointer(x, y) { pt.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2) },
    render(u, t, dt, paused) {
      if (document.hidden || paused) { if (!video.paused) video.pause(); since = 0; return }
      cur = u; start ||= t; const tt = reduce ? 0 : t, el = t - start
      vel += (Math.abs(u - prevU) / Math.max(dt, .004) - vel) * Math.min(1, dt * 6); prevU = u
      const n = Math.floor(u), f = u - n, s = f * f * f * (f * (f * 6 - 15) + 10), k = Math.sin(f * Math.PI) ** 2
      pose(n + (f + s) / 2, cam)
      if (!reduce) {
        const tr = 1 - Math.exp(-dt * 3); look.x += ((pt.x > 1 ? 0 : pt.x) - look.x) * tr; look.y += ((pt.y > 1 ? 0 : pt.y) - look.y) * tr
        if (!tall) { cam.position.x += look.x * .5; cam.position.y += look.y * .25; cam.rotation.y += look.x * -.02; cam.rotation.x += look.y * .012 }
        cam.position.y += Math.sin(t * .5) * .06; cam.rotation.z += Math.sin(t * .31) * .003
        // opening move: glide past the letters, then settle
        const q = 1 - ease(el / 3.4); cam.position.x -= q * 5; cam.position.z -= q * 5.5; cam.position.y += q * 1; cam.rotation.y -= q * .42; cam.rotation.z += q * .07
        if (n % 3 === 0) cam.rotation.z += k * .12
        if (n % 3 === 1) cam.rotation.y += Math.sin(f * TAU) * .14
        const fov = 45 + k * (n % 3 === 2 ? 18 : 7); if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix() }
      }
      st.forEach(({ g }, i) => { g.visible = u > i - .72 && u < i + .75 })
      let li = 0
      for (const g of words) for (const m of g.userData.ls) { const q = reduce ? 1 : ease((el - .3 - li++ * .07) / 1.5); m.position.z = (1 - q) * 6; m.position.y = (1 - q) * -1.2; m.rotation.y = (1 - q) * 1.5; m.visible = q > .01 }
      portrait.material.uniforms.a.value = reduce ? 1 : clamp((el - .9) / 1.2)
      beams.forEach((b, i) => { b.material.uniforms.t.value = tt + i * 9 })
      // lens racks open
      const le = enter(u, 1); irisU.open.value = ease(le) * (.84 + Math.sin(tt * .9) * .12); lens.rotation.set(Math.sin(tt * .5) * .05 - (1 - ease(le)) * .4, -.5 + Math.sin(tt * .35) * .12 - (1 - ease(le)) * 1.4, (1 - ease(le)) * 1.2); knurl.rotation.z = (1 - ease(le)) * 2 + tt * .06
      // screens swing in
      const hit = pick()
      screens.forEach((m, i) => { const g = m.parent, d = g.userData, q = back(enter(u, 2, i * .1)); g.position.y = d.y + Math.sin(tt * .7 + i * 2) * .06; g.position.x = d.x + (1 - q) * (3 + i); g.rotation.y = -.18 - (1 - q) * 1.2; d.h = (d.h || 0) + ((hit === i ? 1 : 0) - (d.h || 0)) * Math.min(1, dt * 8); g.scale.setScalar(1 + d.h * .04) })
      const near = Math.abs(u - 2) < .6 && !reduce
      if (near && video.paused) video.play().then(() => { screens[0].material.map = vT }).catch(() => {}); else if (!near && !video.paused) video.pause()
      wheels.forEach((g, i) => { g.rotation.z = tt * (.1 + i * .05); g.children[2].position.set(Math.cos(tt * .4 + i) * .8, Math.sin(tt * .5 + i) * .8, 0) })
      // phones fan out from one stack
      phones.forEach((g, i) => { const d = g.userData, q = back(enter(u, 4, i === 1 ? 0 : .15)); g.position.set(T.MathUtils.lerp(4.25, d.x, q), d.y + Math.sin(tt * .8 + i * 1.4) * .1, d.z - (1 - q) * .6 * i); g.rotation.set(Math.sin(tt * .6 + i) * .02, d.ry * q + Math.sin(tt * .5 + i) * .04, (1 - q) * (i - 1) * .2) })
      bars.forEach((m, i) => { const q = Math.max(.02, back(enter(u, 5, i * .08))), h = m.userData.h * q; m.scale.y = q; m.position.y = -3.35 + h / 2; m.userData.cap.position.y = -3.35 + h + .07 })
      signs.forEach((g, i) => { const d = g.userData, q = back(enter(u, 6, i * .18)); g.position.y = d.y + Math.sin(tt * .6 + i * 2) * .08; g.rotation.y = d.ry + (1 - q) * (i ? -2 : 2); g.position.x = d.x + (1 - q) * 3 })
      clapT = u > 6.9 ? clapT + dt : 0
      arm.rotation.z = reduce ? .1 : clapT < .35 ? .5 : Math.max(0, .5 - ((clapT - .35) / .12) ** 2 * .5)
      const jolt = clapT > .47 ? Math.exp(-(clapT - .47) * 7) * Math.sin(clapT * 45) * .03 : 0; clap.rotation.set(-.05 + jolt, -.3 + Math.sin(tt * .5) * .07, .04 + jolt)
      filmU.time.value = tt; dust.forEach((d, i) => { d.position.y = Math.sin(tt * (.15 + i * .08)) * .4; d.position.x = Math.cos(tt * .11 + i) * .4 })
      if (floor) { floor.position.set(cam.position.x, FLOOR, cam.position.z - 30); floor.updateMatrixWorld() }
      finish.uniforms.t.value = reduce ? 0 : t; finish.uniforms.k.value = reduce ? 0 : Math.min(1, vel * .5)
      comp.render(dt)
      // step down only while a whole window is slow; never below native resolution
      if (!since) { since = t; frames = 0 } else { frames++; if (t - since > 1.5) { const fps = frames / (t - since); if (el > 3 && fps < 40) { if (dpr > 1) { dpr = Math.max(1, dpr - .25); layout() } else if (floor?.visible) floor.visible = false } since = t; frames = 0 } }
    },
  }
}
