import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const outputDir = 'dist';
const COLORS = {
  background: [23, 24, 21, 255], // #171815
  copper: [199, 123, 77, 255],   // #c77b4d
  copperLight: [228, 167, 123, 255], // #e4a77b
  ivory: [243, 240, 233, 255]    // #f3f0e9
};

function inRoundedRect(px, py, x, y, width, height, radius) {
  if (px < x || py < y || px > x + width || py > y + height) return false;
  const cx = Math.max(x + radius, Math.min(x + width - radius, px));
  const cy = Math.max(y + radius, Math.min(y + height - radius, py));
  return (px - cx) ** 2 + (py - cy) ** 2 <= radius ** 2;
}

function inPolygon(px, py, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    const crosses = ((yi > py) !== (yj > py)) &&
      (px < ((xj - xi) * (py - yi)) / (yj - yi) + xi);
    if (crosses) inside = !inside;
  }
  return inside;
}

const T_MARK = [[22, 18], [42, 18], [42, 25], [34, 25], [34, 46], [28, 46], [28, 25], [22, 25]];

function sampleIcon(px, py, fullBleed) {
  let color = null;
  if (fullBleed || inRoundedRect(px, py, 0, 0, 64, 64, 14)) color = COLORS.background;
  if (inRoundedRect(px, py, 10, 12, 7, 40, 2)) color = COLORS.copper;
  if (inRoundedRect(px, py, 47, 12, 7, 40, 2)) color = COLORS.copper;
  if (inRoundedRect(px, py, 17, 27, 30, 10, 3)) color = COLORS.copperLight;
  if (inPolygon(px, py, T_MARK)) color = COLORS.ivory;
  return color || [0, 0, 0, 0];
}

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let value = n;
  for (let k = 0; k < 8; k++) value = (value & 1) ? (0xedb88320 ^ (value >>> 1)) : (value >>> 1);
  crcTable[n] = value >>> 0;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, checksum]);
}

function makePng(size, fullBleed = false) {
  const samples = 4;
  const rowLength = size * 4 + 1;
  const raw = Buffer.alloc(rowLength * size);
  for (let y = 0; y < size; y++) {
    const rowStart = y * rowLength;
    raw[rowStart] = 0; // PNG filter: None
    for (let x = 0; x < size; x++) {
      const totals = [0, 0, 0, 0];
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const px = ((x + (sx + 0.5) / samples) / size) * 64;
          const py = ((y + (sy + 0.5) / samples) / size) * 64;
          const color = sampleIcon(px, py, fullBleed);
          for (let channel = 0; channel < 4; channel++) totals[channel] += color[channel];
        }
      }
      const offset = rowStart + 1 + x * 4;
      for (let channel = 0; channel < 4; channel++) {
        raw[offset + channel] = Math.round(totals[channel] / (samples * samples));
      }
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;  // 8 bits per channel
  header[9] = 6;  // RGBA
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

await mkdir(outputDir, { recursive: true });
const assets = [
  ['favicon-48.png', 48, false],
  ['favicon-96.png', 96, false],
  ['apple-touch-icon.png', 180, true],
  ['icon-192.png', 192, true],
  ['icon-512.png', 512, true],
  ['icon-512-maskable.png', 512, true]
];

for (const [filename, size, fullBleed] of assets) {
  await writeFile(join(outputDir, filename), makePng(size, fullBleed));
}

console.log('[PWA] Generated ' + assets.length + ' TITAN QG icons from the existing favicon artwork.');
