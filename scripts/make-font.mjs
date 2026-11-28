// Extracts only the glyphs the 3D name needs. Re-run if the name changes:
// node scripts/make-font.mjs "TANVIRTURJOY"
import fs from 'fs'
import opentype from 'opentype.js'
const chars = [...new Set((process.argv[2] || 'TANVIRTURJOY') + ' ')]
const b = fs.readFileSync('node_modules/@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-800-normal.woff')
const f = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))
const k = 1000 / f.unitsPerEm, r = n => Math.round(n * k), glyphs = {}
for (const c of chars) {
  const g = f.charToGlyph(c); let o = ''
  for (const m of g.path.commands) {
    if (m.type === 'M' || m.type === 'L') o += `${m.type.toLowerCase()} ${r(m.x)} ${r(m.y)} `
    if (m.type === 'Q') o += `q ${r(m.x)} ${r(m.y)} ${r(m.x1)} ${r(m.y1)} `
    if (m.type === 'C') o += `b ${r(m.x)} ${r(m.y)} ${r(m.x1)} ${r(m.y1)} ${r(m.x2)} ${r(m.y2)} `
  }
  glyphs[c] = { ha: r(g.advanceWidth), o }
}
fs.writeFileSync('src/name-font.json', JSON.stringify({ glyphs, resolution: 1000, familyName: 'Bricolage', ascender: r(f.ascender), descender: r(f.descender), underlinePosition: 0, underlineThickness: 0, boundingBox: { yMin: 0, yMax: 1000, xMin: 0, xMax: 1000 } }))
console.log('ok', chars.join(''))
