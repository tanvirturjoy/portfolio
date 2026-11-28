import * as T from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'

// brightness of each form: dense ones need less
const LEVEL = [.8, .34, .75, .36, .38, .34, .24, .2]
const TAU = Math.PI * 2, rnd = (a = 1, b = 0) => b + Math.random() * (a - b)
const clamp = x => Math.min(1, Math.max(0, x)), ease = x => 1 - Math.pow(1 - clamp(x), 4)
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) }
const back = x => { x = clamp(x) - 1; return 1 + 2.1 * x * x * x + 1.1 * x * x }

function rounded(w, h, r) {
  const s = new T.Shape(), x = -w / 2, y = -h / 2
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0)
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2)
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI)
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s
}
const slab = (w, h, r, d, b = .05) => new T.ExtrudeGeometry(rounded(w - b * 2, h - b * 2, r), { depth: d, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 5, curveSegments: 16 }).translate(0, 0, -d - b)
function face(w, h, r) {
  const g = new T.ShapeGeometry(rounded(w, h, r), 16), p = g.attributes.position, uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5)
  return g
}

// ── the form the particles take at each stop: returns one random point of it
function textForm(lines, width, depth) {
  const k = document.createElement('canvas'); k.width = 1024; k.height = 1024; const x = k.getContext('2d', { willReadFrequently: true })
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.font = '800 100px "Bricolage Grotesque"'
  const size = Math.min(700, 100 * 940 / Math.max(...lines.map(l => x.measureText(l).width))); x.font = `800 ${size}px "Bricolage Grotesque"`
  lines.forEach((l, i) => x.fillText(l, 512, 512 + (i - (lines.length - 1) / 2) * size * 1.25))
  const d = x.getImageData(0, 0, 1024, 1024).data, on = []
  for (let i = 3, n = 0; i < d.length; i += 4, n++) if (d[i] > 128) on.push(n)
  return () => { const n = on[Math.random() * on.length | 0]; return [((n % 1024 + Math.random()) / 1024 - .5) * width, -((n / 1024) / 1024 - .5) * width, rnd(depth, -depth)] }
}
function forms(content) {
  const globePts = Array.from({ length: 26 }, () => new T.Vector3().randomDirection())
  return [
    () => { const r = 2.6 + Math.pow(Math.random(), 1.7) * 4.2, arm = (Math.random() * 3 | 0) / 3 * TAU, a = arm + r * .75 + rnd(.55, -.55) * Math.random(); return [Math.cos(a) * r, Math.sin(a) * r * .92, rnd(.5, -.5) - 1.2 - (r - 2.6) * .35] },
    () => {
      const q = Math.random()
      if (q < .42) { const x = rnd(3.4, -3.4), y = 1.65 * Math.cos(x / 3.4 * Math.PI / 2) ** 1.2 * (Math.random() < .5 ? 1 : -1); return [x, y + rnd(.08, -.08), rnd(.15, -.15) - x * x * .04] }
      if (q < .87) { const a = Math.random() * TAU, r = .6 + Math.pow(Math.random(), .8) * .85, s = Math.sin(a * 24) * .04; return [Math.cos(a + s) * r, Math.sin(a + s) * r, .5 - r * .25 + rnd(.06, -.06)] }
      const a = Math.random() * TAU, r = rnd(1.5, 1.44); return [Math.cos(a) * r, Math.sin(a) * r, .15]
    },
    () => { const x = rnd(11, -11), z = rnd(3, -11); return [x - 3.6, -3.9 + Math.sin(x * .55 + z * .3) * .7 + Math.cos(z * .6) * .45, z] },
    () => { const a = Math.random() * TAU, b = Math.random() * TAU, r = 4.3 + Math.cos(b) * .4; return [Math.cos(a) * r * 1.15, Math.sin(a) * r * .86, Math.sin(b) * .4 - 2] },
    () => {
      if (Math.random() < .62) { const v = new T.Vector3().randomDirection().multiplyScalar(2.55); v.y = Math.round(v.y * 7) / 7; return [v.x, v.y, v.z] }
      const a = globePts[Math.random() * 26 | 0], b = globePts[(globePts.indexOf(a) * 7 + 5) % 26], t = Math.random(), v = a.clone().lerp(b, t).normalize().multiplyScalar(2.55 + Math.sin(t * Math.PI) * .75); return [v.x, v.y, v.z]
    },
    () => {
      if (Math.random() < .22) { const t = Math.random(), head = t > .86; const v = t / .86, x = -3.4 + v * 6.6, y = -1 + Math.pow(v, 1.8) * 4; if (!head) return [x, y, .8 + rnd(.06, -.06)]; const g = Math.random() * .95, up = Math.random() < .5; return [3.2 - g * (up ? 1 : .12), 3 - g * (up ? .2 : 1), .8 + rnd(.06, -.06)] }
      const i = Math.random() * 6 | 0, h = .7 + i * .62, f = Math.random() * 3 | 0, s = Math.random() < .5 ? .4 : -.4, c = -3 + i * 1.18
      return f === 0 ? [c + s, -2.7 + Math.random() * h, rnd(.4, -.4)] : f === 1 ? [c + rnd(.4, -.4), -2.7 + Math.random() * h, s] : [c + rnd(.4, -.4), -2.7 + (s > 0 ? h : h * Math.random()), rnd(.4, -.4)]
    },
    textForm(content.work.jobs.map(j => j.name), 6.4, .22),
    textForm(['@'], 6.6, .4),
  ]
}

const noise = `vec3 h3(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return -1.+2.*fract(sin(p)*43758.5453);}
float ns(vec3 p){vec3 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);return mix(mix(mix(dot(h3(i),f),dot(h3(i+vec3(1,0,0)),f-vec3(1,0,0)),u.x),mix(dot(h3(i+vec3(0,1,0)),f-vec3(0,1,0)),dot(h3(i+vec3(1,1,0)),f-vec3(1,1,0)),u.x),u.y),mix(mix(dot(h3(i+vec3(0,0,1)),f-vec3(0,0,1)),dot(h3(i+vec3(1,0,1)),f-vec3(1,0,1)),u.x),mix(dot(h3(i+vec3(0,1,1)),f-vec3(0,1,1)),dot(h3(i+vec3(1,1,1)),f-vec3(1,1,1)),u.x),u.y),u.z);}`

export async function createScene({ canvas, content, reduce, theme }) {
  const small = innerWidth < 800, N = small ? 14000 : 30000
  const r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  r.toneMapping = T.ACESFilmicToneMapping
  const scene = new T.Scene(), bg = scene.background = new T.Color(), cam = new T.PerspectiveCamera(40, 1, .1, 80), aniso = Math.min(16, r.capabilities.getMaxAnisotropy())
  const load = async s => { const t = await new T.TextureLoader().loadAsync(s); t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; return t }
  const [portraitT, posterT] = await Promise.all([load('img/portrait.webp'), load(content.projects[0].poster)])
  await Promise.all(['800 40px "Bricolage Grotesque"', '700 40px "Bricolage Grotesque"', '500 40px "Instrument Sans"'].map(f => document.fonts.load(f)))

  // reflections for the metal frames
  const studio = new T.Scene(), box = (i, w, h, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(i, i, i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m) }
  box(6, 14, 4, 0, 14, 3); box(5, 3, 16, -14, 2, 2); box(4, 3, 16, 14, 2, 2); box(.8, 24, 14, 0, 2, 18)
  scene.environment = new T.PMREMGenerator(r).fromScene(studio, .02).texture

  // ── particles
  const fs = forms(content), data = fs.map(f => { const a = new Float32Array(N * 3); for (let i = 0; i < N; i++) a.set(f(), i * 3); return a })
  const geo = new T.BufferGeometry(), A = new T.BufferAttribute(data[0].slice(), 3), B = new T.BufferAttribute(data[1].slice(), 3), seed = new Float32Array(N * 4)
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random()
  geo.setAttribute('position', A); geo.setAttribute('b', B); geo.setAttribute('seed', new T.BufferAttribute(seed, 4))
  const U = { t: { value: 0 }, m: { value: 0 }, intro: { value: 0 }, px: { value: 1 }, oa: { value: new T.Vector4() }, ob: { value: new T.Vector4() }, ra: { value: 0 }, rb: { value: 0 }, mouse: { value: new T.Vector3(99, 99, 0) }, c0: { value: new T.Color() }, c1: { value: new T.Color() }, c2: { value: new T.Color() }, dim: { value: 1 } }
  const pts = new T.Points(geo, new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `attribute vec3 b;attribute vec4 seed;uniform float t,m,intro,px,ra,rb;uniform vec4 oa,ob;uniform vec3 mouse,c0,c1,c2;varying vec3 c;varying float al;${noise}
    vec3 ry(vec3 p,float a){float s=sin(a),k=cos(a);return vec3(p.x*k+p.z*s,p.y,-p.x*s+p.z*k);}
    vec3 rz(vec3 p,float a){float s=sin(a),k=cos(a);return vec3(p.x*k-p.y*s,p.x*s+p.y*k,p.z);}
    vec3 spin(vec3 p,float r){return r>.9&&r<1.1?rz(p,t*.09):r>1.9?ry(p,t*.3):ry(p,sin(t*.45)*.22);}
    void main(){
      float q=clamp(m*1.7-seed.x*.7,0.,1.);q=q*q*q*(q*(q*6.-15.)+10.);
      vec3 p0=spin(position,ra)*oa.w+oa.xyz,p1=spin(b,rb)*ob.w+ob.xyz;vec3 p=mix(p0,p1,q);
      float k=sin(q*3.14159);vec3 mid=mix(oa.xyz,ob.xyz,q);
      vec3 d=p-mid;float an=k*(1.6+seed.y*1.6);d=ry(d,an);d*=1.+k*(.25+seed.z*.75);p=mid+d;
      p+=vec3(ns(p*.45+t*.15),ns(p*.45+7.3+t*.15),ns(p*.45+13.1))*k*2.6;
      p+=vec3(ns(p*.9+t*.2),ns(p*.9+4.+t*.2),ns(p*.9+9.+t*.2))*.09;
      float e=1.-intro;p+=normalize(p+vec3(.01))*e*e*(6.+seed.y*16.);p.xy=rz(p,e*1.5).xy;
      vec2 md=p.xy-mouse.xy;float ml=length(md);p.xy+=md/max(ml,.01)*exp(-ml*ml*1.1)*.75;
      vec4 v=modelViewMatrix*vec4(p,1.);float big=step(.985,seed.w);
      gl_PointSize=px*(.035+.035*seed.z+big*.07)*(1.+k*.5)/max(-v.z,1.);
      c=mix(c0,c1,smoothstep(0.,.75,seed.y));c=mix(c,c2,smoothstep(.8,1.,seed.y)+big*.6+k*.2);
      al=(.4+.6*seed.z)*(.72+.28*sin(t*2.+seed.x*40.))*smoothstep(.5,4.,-v.z)*(1.-smoothstep(16.,27.,-v.z))*min(1.,intro*2.);
      gl_Position=projectionMatrix*v;}`,
    fragmentShader: 'varying vec3 c;varying float al;uniform float dim;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.08,d);gl_FragColor=vec4(c*1.25,a*al*dim);}' }))
  pts.frustumCulled = false; scene.add(pts)
  let pair = 0
  const setPair = n => { if (n === pair) return; pair = n; A.array.set(data[n]); B.array.set(data[n + 1]); A.needsUpdate = B.needsUpdate = true }

  // ── soft coloured light behind everything
  const gk = document.createElement('canvas'); gk.width = gk.height = 256; const gx = gk.getContext('2d'), gg = gx.createRadialGradient(128, 128, 0, 128, 128, 128)
  for (let i = 0; i <= 12; i++) gg.addColorStop(i / 12, `rgba(255,255,255,${Math.pow(1 - i / 12, 2.4)})`)
  gx.fillStyle = gg; gx.fillRect(0, 0, 256, 256)
  const glowT = new T.CanvasTexture(gk), auras = [[13, 3.4, .4, -6, .34], [9, 6, -1.5, -5, .22]].map(([s, x, y, z, o]) => { const m = new T.Sprite(new T.SpriteMaterial({ map: glowT, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false })); m.scale.setScalar(s); m.position.set(x, y, z); m.userData = { x, y, o }; m.renderOrder = -1; scene.add(m); return m })

  // ── portrait: edge light, and it burns away into particles when you scroll
  const pu = { map: { value: portraitT }, l: U.c0, rr: U.c1, a: { value: 0 }, cut: { value: 0 } }, pA = portraitT.image.width / portraitT.image.height
  const portrait = new T.Mesh(new T.PlaneGeometry(8.2 * pA, 8.2), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: pu,
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D map;uniform vec3 l,rr;uniform float a,cut;varying vec2 v;${noise}
    float al(vec2 p){return texture2D(map,clamp(p,.001,.999)).a*step(0.,p.x)*step(p.x,1.);}
    void main(){vec4 x=texture2D(map,v);if(x.a<.02)discard;float n=ns(vec3(v*vec2(7.,10.),1.))*.5+ns(vec3(v*26.,4.))*.25+.5+(1.-v.y)*.0;n=n*.6+v.y*.4;
      float g=n-(1.-cut*1.25)-.0;float keep=1.-smoothstep(-.02,.0,g);if(keep<.01)discard;
      float L=0.,R=0.;for(int i=1;i<=6;i++){float k=float(i)*.0028;L+=1.-al(v+vec2(-k,k*.45));R+=1.-al(v+vec2(k,k*.45));}
      L/=6.;R/=6.;vec3 c=x.rgb*1.08+l*pow(L,1.4)*1.4*x.a+rr*pow(R,1.4)*1.1*x.a+l*.03*smoothstep(.55,0.,v.x);
      c+=rr*2.2*smoothstep(-.1,0.,g)*step(.001,cut);gl_FragColor=vec4(c,x.a*a*keep*smoothstep(0.,.13,v.y));}` }))
  portrait.renderOrder = 2; scene.add(portrait)

  // ── film screens
  const card = (w, h, draw) => { const k = document.createElement('canvas'); k.width = w; k.height = h; draw(k.getContext('2d'), w, h); const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; return t }
  const video = document.createElement('video'); Object.assign(video, { src: content.projects[0].loop, muted: true, loop: true, playsInline: true, preload: 'none' })
  const vT = new T.VideoTexture(video); vT.colorSpace = T.SRGBColorSpace; vT.anisotropy = aniso
  const frameM = new T.MeshStandardMaterial({ metalness: 1, roughness: .22, color: 0x888888 }), rig = new T.Group(); scene.add(rig)
  const screens = content.projects.slice(0, 3).map((p, i) => {
    const [x, y, z, w] = [[0, 1.15, 0, 6], [-1.6, -2.2, .8, 2.9], [1.6, -2.2, .8, 2.9]][i], g = new T.Group(); rig.add(g); g.userData = { x, y, z }
    const f = new T.Mesh(slab(w + .16, w * .5625 + .16, .13, .14), frameM); g.add(f)
    const m = new T.Mesh(face(w, w * .5625, .09), new T.MeshBasicMaterial({ map: posterT, color: i ? 0xffffff : 0xa8a8a8 })); m.position.z = .012; g.add(m); m.userData.i = i; return m
  })

  // ── post
  const comp = new EffectComposer(r, new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4 })); comp.addPass(new RenderPass(scene, cam))
  const bloom = new UnrealBloomPass(new T.Vector2(512, 288), .2, .5, .7); comp.addPass(bloom); comp.addPass(new OutputPass())
  const fin = new ShaderPass({ uniforms: { tDiffuse: { value: null }, t: { value: 0 }, k: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse;uniform float t,k;varying vec2 v;float h(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}
    void main(){vec2 d=v-.5;vec2 o=d*dot(d,d)*(.003+k*.03);vec3 c=vec3(texture2D(tDiffuse,v+o).r,texture2D(tDiffuse,v).g,texture2D(tDiffuse,v-o).b);c*=1.-dot(d,d)*.4;c+=(h(gl_FragCoord.xy+fract(t)*61.)-.5)*.016;gl_FragColor=vec4(c,1.);}` }); comp.addPass(fin)

  function setTheme(th) {
    bg.set(th.bg).multiplyScalar(1.5); U.c0.value.set(th.p[0]); U.c1.value.set(th.p[1]); U.c2.value.set(th.p[2])
    auras[0].material.color.set(th.p[0]); auras[1].material.color.set(th.p[1]); frameM.color.set(th.p[1]).lerp(new T.Color(0x777777), .55)
    content.projects.slice(1, 3).forEach((p, i) => { const m = screens[i + 1].material; if (m.map !== posterT) m.map.dispose(); m.map = card(1600, 900, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, w, h), c = new T.Color(th.p[i]), d = '#' + c.clone().lerp(new T.Color(th.bg), .45).getHexString(); g.addColorStop(0, d); g.addColorStop(1, th.panel); x.fillStyle = g; x.fillRect(0, 0, w, h)
      x.fillStyle = '#ffffff14'; x.beginPath(); x.arc(w * .78, h * .3, 420, 0, 7); x.fill(); x.beginPath(); x.arc(w * .78, h * .3, 270, 0, 7); x.fill()
      x.fillStyle = '#fff'; x.font = '700 136px "Bricolage Grotesque"'; x.fillText(p.title, 90, h - 190); x.font = '500 76px "Instrument Sans"'; x.fillText('Demo slot', 92, h - 82) }) })
  }
  setTheme(theme)

  // ── layout. o = where each form sits: x, y, z, scale
  let dpr = small ? Math.min(devicePixelRatio, 2) : Math.min(2, Math.max(1.5, devicePixelRatio)), tall = false, o = []
  function layout() {
    const w = innerWidth, h = innerHeight, a = w / h; tall = w <= 800 || a <= 1
    r.setPixelRatio(dpr); r.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); bloom.setSize(w * .5, h * .5); cam.aspect = a; cam.updateProjectionMatrix()
    const half = Math.tan(Math.PI / 9) * 14 * a, k = Math.min(1, half / 8.6), x = half * .42
    U.px.value = h * dpr / (2 * Math.tan(Math.PI / 9))
    o = tall
      ? [[0, -.4, 0, .62], [0, 2.4, 0, half / 4.6], [3.6, 1.4, 0, 1], [0, -1, 0, half / 5.2], [0, 2.2, 0, Math.min(.85, half / 3.6)], [0, 2.3, 0, Math.min(.75, half / 4.2)], [0, 2.6, 0, half * 1.7 / 6.4], [0, 2, 0, Math.min(.85, half * 1.5 / 5)]]
      : [[x, .2, 0, k], [x, .3, 0, k], [x, 0, 0, 1], [x, .4, 0, k], [x, .2, 0, k * 1.1], [x, .1, 0, k], [x, .3, 0, k * 1.02], [0, 1.25, 0, .74]]
    const s = tall ? Math.min(.8, half * 1.5 / 5.4) : Math.min(1, a / 1.55); portrait.scale.setScalar(s); portrait.position.set(tall ? 0 : x, tall ? 1.25 - 4.1 * s : -5.1 + 4.1 * s - .5, 0)
    rig.scale.setScalar(tall ? half * 1.75 / 6.4 : k); rig.position.set(tall ? 0 : x, tall ? 2.35 : .35, 0)
    auras.forEach((m, i) => { m.position.x = tall ? (i ? 1.5 : 0) : x + i * 2 })
  }
  addEventListener('resize', layout); layout()

  const kind = i => i === 0 ? 1 : i === 4 ? 2 : 0 // how each form turns
  const ray = new T.Raycaster(), pt = new T.Vector2(9, 9), look = new T.Vector2(), target = new T.Vector3()
  let cur = 0, start = 0, frames = 0, since = 0, prevU = 0, vel = 0
  const pick = () => { if (Math.abs(cur - 2) > .35) return -1; ray.setFromCamera(pt, cam); const h = ray.intersectObjects(screens)[0]; return h ? h.object.userData.i : -1 }
  return {
    pick, setTheme,
    pointer(x, y) { pt.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2) },
    render(u, t, dt, paused) {
      if (document.hidden || paused) { if (!video.paused) video.pause(); since = 0; return }
      cur = u; start ||= t; const tt = reduce ? 0 : t, el = t - start, n = Math.min(6, Math.floor(u)), f = u - n
      vel += (Math.abs(u - prevU) / Math.max(dt, .004) - vel) * Math.min(1, dt * 6); prevU = u
      setPair(n); const m = reduce ? (f < .5 ? 0 : 1) : clamp((f - .12) / .76)
      U.m.value = m; U.t.value = tt; U.intro.value = reduce ? 1 : ease((el - .2) / 3)
      U.dim.value = T.MathUtils.lerp(LEVEL[n], LEVEL[n + 1], smooth(0, 1, m)) * (1 + Math.sin(m * Math.PI) * .25) * (tall ? .62 : 1); U.oa.value.set(...o[n]); U.ob.value.set(...o[n + 1]); U.ra.value = kind(n); U.rb.value = kind(n + 1)
      const tr = 1 - Math.exp(-dt * 3); look.x += ((pt.x > 1 ? 0 : pt.x) - look.x) * tr; look.y += ((pt.y > 1 ? 0 : pt.y) - look.y) * tr
      const k = Math.sin(f * Math.PI) ** 2, q = reduce ? 0 : 1 - ease(el / 3.2), on = reduce || tall ? 0 : 1
      cam.position.set(look.x * .7 * on + Math.sin(tt * .25) * .2, look.y * .4 * on + q * 1.5, 14 - (reduce ? 0 : k * 2.2) + q * 9); cam.rotation.set(0, 0, 0); cam.lookAt(0, 0, 0); cam.rotation.z += (reduce ? 0 : (n % 2 ? -1 : 1) * Math.sin(f * TAU) * .05) + q * .35
      if (!reduce && !tall && pt.x <= 1) { target.set(pt.x, pt.y, .5).unproject(cam).sub(cam.position); target.multiplyScalar(-cam.position.z / target.z).add(cam.position); U.mouse.value.lerp(target, 1 - Math.exp(-dt * 9)) }
      pu.a.value = reduce ? 1 : smooth(.8, 2, el); pu.cut.value = reduce ? (u > .4 ? 1 : 0) : smooth(.08, .55, u); portrait.visible = u < .6
      auras.forEach((s, i) => { s.material.opacity = s.userData.o * (u < 6.5 || tall ? 1 : .8) * (.9 + .1 * Math.sin(tt * .6 + i * 2)) * (u > 1.5 && u < 3.5 ? .65 : 1); const cx = o[0][0] + i * 2; s.position.x = T.MathUtils.lerp(tall ? i * 1.5 : cx, tall ? 0 : i ? 1.5 : 0, smooth(6.2, 6.9, u)); s.position.y = s.userData.y + Math.sin(tt * .3 + i) * .3 })
      const near = Math.abs(u - 2), hit = pick(); rig.visible = near < .62
      screens.forEach((s, i) => {
        const g = s.parent, d = g.userData, e = reduce ? 1 : back((1 - near * 1.7 - i * .1) / .5), side = u < 2 ? 1 : -1
        g.position.set(d.x + (1 - e) * side * (2 + i), d.y + Math.sin(tt * .7 + i * 2) * .06 - (1 - e) * side * 2.5, d.z - (1 - e) * 5); g.rotation.set((1 - e) * side * .9, -.12 + look.x * .1 * on + (1 - e) * side * 1.4, (1 - e) * .25)
        d.h = (d.h || 0) + ((hit === i ? 1 : 0) - (d.h || 0)) * Math.min(1, dt * 8); g.scale.setScalar(Math.max(.001, clamp(e * 1.2)) * (1 + d.h * .05))
      })
      if (near < .6 && !reduce && video.paused) video.play().then(() => { screens[0].material.map = vT }).catch(() => {}); else if (near >= .6 && !video.paused) video.pause()
      fin.uniforms.t.value = tt; fin.uniforms.k.value = reduce ? 0 : Math.min(1, vel * .5)
      comp.render(dt)
      // step resolution down only while a whole window is slow; never below native
      if (!since) { since = t; frames = 0 } else { frames++; if (t - since > 1.5) { if (el > 4 && frames / (t - since) < 40 && dpr > 1) { dpr = Math.max(1, dpr - .25); layout() } since = t; frames = 0 } }
    },
  }
}
