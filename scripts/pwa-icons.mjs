import sharp from 'sharp'
import { readFile } from 'node:fs/promises'
const svg = await readFile('public/favicon.svg', 'utf8')
for (const size of [180, 192, 512]) {
  const name = size === 180 ? 'apple-touch-icon' : `pwa-${size}x${size}`
  await sharp(Buffer.from(svg))
    .resize(size)
    .flatten({ background: '#e5ece6' })
    .png()
    .toFile('public/' + name + '.png')
}
await sharp(Buffer.from(svg))
  .resize(384)
  .extend({ top: 64, left: 64, right: 64, bottom: 64, background: '#e5ece6' })
  .flatten({ background: '#e5ece6' })
  .png()
  .toFile('public/pwa-maskable-512x512.png')
