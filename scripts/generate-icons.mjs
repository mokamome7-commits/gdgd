import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, pixels) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0;
    pixels.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, {level: 9})),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function pointInPoly(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0];
    const yi = pts[i][1];
    const xj = pts[j][0];
    const yj = pts[j][1];
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function renderIcon(size, maskable = false) {
  const buf = Buffer.alloc(size * size * 4);
  const scale = maskable ? 0.68 : 0.86;
  const cx = size * 0.5;
  const cy = size * (maskable ? 0.48 : 0.47);
  const unit = (size * scale) / 300;

  const jetOuter = [
    [0, -132], [18, -64], [32, -12], [134, 56], [130, 82], [32, 54],
    [26, 98], [66, 126], [62, 142], [0, 124], [-62, 142], [-66, 126],
    [-26, 98], [-32, 54], [-130, 82], [-134, 56], [-32, -12], [-18, -64],
  ];
  const jetInner = [
    [0, -122], [15, -58], [26, -10], [124, 54], [120, 72], [26, 46],
    [21, 90], [58, 118], [54, 132], [0, 114], [-54, 132], [-58, 118],
    [-21, 90], [-26, 46], [-120, 72], [-124, 54], [-26, -10], [-15, -58],
  ];
  const flameOuter = [[-16, 112], [-6, 174], [0, 152], [6, 174], [16, 112]];
  const flameInner = [[-8, 114], [0, 150], [8, 114]];
  const wingStripeL = [[-52, 18], [-110, 56], [-96, 62], [-44, 28]];
  const wingStripeR = [[52, 18], [110, 56], [96, 62], [44, 28]];

  for (let y = 0; y < size; y++) {
    const ny = y / (size - 1);
    // Warm scorched dusk gradient
    let br = 22 + ny * 92 * Math.pow(ny, 1.3);
    let bg = 26 + ny * 26 * Math.pow(ny, 1.15);
    let bb = 30 - ny * 8;
    // Horizon glow band near lower third
    const glow = Math.exp(-Math.pow((ny - 0.86) / 0.22, 2));
    br = Math.min(255, br + glow * 58);
    bg = Math.min(255, bg + glow * 22);

    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      let r = br;
      let g = bg;
      let b = bb;
      let a = 255;

      // Subtle dashed highway stripe
      const lx = (x - cx) / unit;
      const ly = (y - cy) / unit;

      if (Math.abs(lx) < 7 && ((y + Math.floor(size * 0.08)) % Math.floor(size * 0.16) < size * 0.08)) {
        r = r * 0.65 + 217 * 0.35;
        g = g * 0.65 + 160 * 0.35;
        b = b * 0.65 + 74 * 0.35;
      }

      // Horde wave silhouette at bottom
      const waveY =
        size * 0.82 -
        Math.sin(x * 0.045) * size * 0.025 -
        Math.cos(x * 0.11 + 1.2) * size * 0.014;
      if (y > waveY) {
        r = 26;
        g = 18;
        b = 15;
      }

      // Exhaust glow
      const distFlame = Math.hypot(lx, ly - 134);
      if (distFlame < 52) {
        const fg = Math.pow(1 - distFlame / 52, 2) * 0.65;
        r = Math.min(255, r + fg * 235);
        g = Math.min(255, g + fg * 135);
        b = Math.min(255, b + fg * 35);
      }

      // Fighter jet layers
      if (pointInPoly(lx, ly, flameOuter)) {
        r = 242; g = 152; b = 42;
      }
      if (pointInPoly(lx, ly, flameInner)) {
        r = 255; g = 240; b = 188;
      }
      if (pointInPoly(lx, ly, jetOuter)) {
        r = 16; g = 18; b = 20;
      }
      if (pointInPoly(lx, ly, jetInner)) {
        const shade = lx < 0 ? 1.08 : 0.86;
        r = Math.min(255, 108 * shade);
        g = Math.min(255, 128 * shade);
        b = Math.min(255, 96 * shade);
      }
      if (pointInPoly(lx, ly, wingStripeL) || pointInPoly(lx, ly, wingStripeR)) {
        r = 217; g = 132; b = 42;
      }
      // Canopy
      const canopyD = (lx / 11) ** 2 + ((ly + 38) / 28) ** 2;
      if (canopyD <= 1) {
        r = 232; g = 154; b = 44;
        if ((lx + 3) ** 2 / 25 + ((ly + 45) / 14) ** 2 <= 1) {
          r = 255; g = 224; b = 148;
        }
      }

      buf[idx] = Math.max(0, Math.min(255, Math.round(r)));
      buf[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      buf[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      buf[idx + 3] = a;
    }
  }
  return encodePNG(size, size, buf);
}

const outDir = path.resolve('public');
fs.mkdirSync(outDir, {recursive: true});
fs.writeFileSync(path.join(outDir, 'pwa-192x192.png'), renderIcon(192, false));
fs.writeFileSync(path.join(outDir, 'pwa-512x512.png'), renderIcon(512, false));
fs.writeFileSync(path.join(outDir, 'pwa-maskable-512x512.png'), renderIcon(512, true));
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), renderIcon(180, false));
console.log('Generated PWA PNG icons in public/');
