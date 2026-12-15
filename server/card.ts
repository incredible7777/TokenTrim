import { Resvg } from '@resvg/resvg-js'
import { resolve } from 'node:path'
import type { SavedReport } from '../src/contracts.ts'
import { money } from '../src/engine.ts'

export function socialCard({ report }: SavedReport) {
  const amount = money(report.annual).replace('<', '&lt;')
  const size = Math.min(120, Math.floor(1640 / amount.length))
  const waves = Array.from(
    { length: 34 },
    (_, i) =>
      '<path d="M-20 ' +
      (540 + i * 4) +
      ' Q300 ' +
      (360 + i * 10) +
      ' 640 ' +
      (560 + i * 2) +
      ' T1250 ' +
      (340 + i * 7) +
      '" opacity="' +
      (0.7 - i / 60) +
      '"/>',
  ).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    <rect width="1200" height="630" fill="#0d2523"/>
    <g fill="#63ecc2"><path d="M68 105 90 56h17L85 105zm24 0 22-49h17l-22 49zm24 0 15-33h17l-15 33z"/></g>
    <g font-family="Inter" font-weight="700" fill="white">
    <text x="162" y="98" font-size="44">TokenTrim</text>
    <text x="70" y="226" font-size="38" fill="#bcddd1">Potential annual savings</text>
    <text x="65" y="365" font-size="${size}" fill="#63ecc2">${amount}</text>
    <text x="72" y="448" font-size="30">LLM cost report  ·  ${report.results.length} workload${report.results.length === 1 ? '' : 's'}</text>
    </g><g stroke="#4debb7" fill="none">${waves}</g></svg>`
  return new Resvg(svg, {
    font: {
      fontFiles: [resolve('node_modules/@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf')],
      loadSystemFonts: false,
      defaultFontFamily: 'Inter',
    },
  })
    .render()
    .asPng()
}
