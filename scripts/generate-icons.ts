// Rendert public/icons/icon-source.svg (selbst gestaltet, keine Vereinslogos) in die
// PNG-Grössen, die vite-plugin-pwa im Manifest referenziert.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const iconsDir = path.join(__dirname, '..', 'public', 'icons');
const svg = readFileSync(path.join(iconsDir, 'icon-source.svg'));

async function main() {
  await sharp(svg).resize(192, 192).png().toFile(path.join(iconsDir, 'icon-192.png'));
  await sharp(svg).resize(512, 512).png().toFile(path.join(iconsDir, 'icon-512.png'));
  await sharp(svg).resize(512, 512).png().toFile(path.join(iconsDir, 'icon-maskable-512.png'));
  console.log('Icons erzeugt: icon-192.png, icon-512.png, icon-maskable-512.png');
}

main();
