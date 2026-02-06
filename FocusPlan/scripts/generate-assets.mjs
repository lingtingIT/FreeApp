import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const projectRoot = path.resolve(process.cwd());
const assetsDir = path.join(projectRoot, 'assets');

function clamp01(v) {
  if (v < 0) return 0;
  if (v > 1) return 1;
  return v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpColor(c1, c2, t) {
  return [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t)),
    Math.round(lerp(c1[3], c2[3], t)),
  ];
}

function blendOver(dst, di, src) {
  const sa = src[3] / 255;
  const inv = 1 - sa;
  dst[di] = Math.round(dst[di] * inv + src[0] * sa);
  dst[di + 1] = Math.round(dst[di + 1] * inv + src[1] * sa);
  dst[di + 2] = Math.round(dst[di + 2] * inv + src[2] * sa);
  dst[di + 3] = 255;
}

function createImage(width, height, transparent = false) {
  const pixels = new Uint8Array(width * height * 4);
  if (transparent) {
    return pixels;
  }
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = 255;
    pixels[i + 1] = 255;
    pixels[i + 2] = 255;
    pixels[i + 3] = 255;
  }
  return pixels;
}

function fillGradient(pixels, w, h, tl, tr, bl, br) {
  for (let y = 0; y < h; y++) {
    const ty = h <= 1 ? 0 : y / (h - 1);
    const left = lerpColor(tl, bl, ty);
    const right = lerpColor(tr, br, ty);
    for (let x = 0; x < w; x++) {
      const tx = w <= 1 ? 0 : x / (w - 1);
      const c = lerpColor(left, right, tx);
      const i = (y * w + x) * 4;
      pixels[i] = c[0];
      pixels[i + 1] = c[1];
      pixels[i + 2] = c[2];
      pixels[i + 3] = 255;
    }
  }
}

function drawCircle(pixels, w, h, cx, cy, r, color, softness = 1.5) {
  const minX = Math.max(0, Math.floor(cx - r - softness));
  const maxX = Math.min(w - 1, Math.ceil(cx + r + softness));
  const minY = Math.max(0, Math.floor(cy - r - softness));
  const maxY = Math.min(h - 1, Math.ceil(cy + r + softness));

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.sqrt(dx * dx + dy * dy);
      const t = clamp01((r - d) / softness);
      if (t <= 0) continue;
      const src = [color[0], color[1], color[2], Math.round(color[3] * t)];
      const di = (y * w + x) * 4;
      blendOver(pixels, di, src);
    }
  }
}

function drawRoundedRect(pixels, w, h, x, y, rw, rh, rr, color) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.ceil(x + rw);
  const y1 = Math.ceil(y + rh);
  const r = rr;

  for (let yy = y0; yy < y1; yy++) {
    if (yy < 0 || yy >= h) continue;
    for (let xx = x0; xx < x1; xx++) {
      if (xx < 0 || xx >= w) continue;

      const px = xx + 0.5;
      const py = yy + 0.5;

      const innerLeft = x + r;
      const innerRight = x + rw - r;
      const innerTop = y + r;
      const innerBottom = y + rh - r;

      let inside = false;
      if (px >= innerLeft && px <= innerRight && py >= y && py <= y + rh) inside = true;
      if (py >= innerTop && py <= innerBottom && px >= x && px <= x + rw) inside = true;

      if (!inside) {
        const corners = [
          [innerLeft, innerTop],
          [innerRight, innerTop],
          [innerLeft, innerBottom],
          [innerRight, innerBottom],
        ];
        for (const [cx, cy] of corners) {
          const dx = px - cx;
          const dy = py - cy;
          if (dx * dx + dy * dy <= r * r) {
            inside = true;
            break;
          }
        }
      }

      if (!inside) continue;
      const di = (yy * w + xx) * 4;
      blendOver(pixels, di, color);
    }
  }
}

function drawThickLine(pixels, w, h, x1, y1, x2, y2, thickness, color) {
  const steps = Math.max(2, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 1.5));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = lerp(x1, x2, t);
    const cy = lerp(y1, y2, t);
    drawCircle(pixels, w, h, cx, cy, thickness / 2, color, 1.2);
  }
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & (-(c & 1)));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  const crcVal = crc32(Buffer.concat([typeBuf, data]));
  crcBuf.writeUInt32BE(crcVal, 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePngRGBA(width, height, pixels) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const bytesPerRow = width * 4;
  const raw = Buffer.alloc((bytesPerRow + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (bytesPerRow + 1)] = 0;
    const rowStart = y * (bytesPerRow + 1) + 1;
    const srcStart = y * bytesPerRow;
    for (let i = 0; i < bytesPerRow; i++) {
      raw[rowStart + i] = pixels[srcStart + i];
    }
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function buildAppIcon(size, transparent = false) {
  const w = size;
  const h = size;
  const pixels = createImage(w, h, transparent);

  if (!transparent) {
    const tl = [199, 249, 242, 255];
    const tr = [255, 214, 232, 255];
    const bl = [221, 235, 255, 255];
    const br = [255, 245, 204, 255];
    fillGradient(pixels, w, h, tl, tr, bl, br);

    drawCircle(pixels, w, h, w * 0.18, h * 0.22, w * 0.22, [181, 234, 215, 120]);
    drawCircle(pixels, w, h, w * 0.80, h * 0.28, w * 0.16, [199, 206, 234, 110]);
    drawCircle(pixels, w, h, w * 0.76, h * 0.78, w * 0.26, [255, 183, 178, 110]);
  }

  const cardSize = w * 0.58;
  const cardX = (w - cardSize) / 2;
  const cardY = (h - cardSize) / 2;
  const r = w * 0.10;

  drawRoundedRect(pixels, w, h, cardX + w * 0.012, cardY + h * 0.012, cardSize, cardSize, r, [0, 0, 0, 25]);
  drawRoundedRect(pixels, w, h, cardX, cardY, cardSize, cardSize, r, [255, 255, 255, 245]);
  drawRoundedRect(pixels, w, h, cardX, cardY, cardSize, cardSize, r, [78, 205, 196, 55]);
  drawRoundedRect(pixels, w, h, cardX + w * 0.012, cardY + h * 0.012, cardSize - w * 0.024, cardSize - h * 0.024, r * 0.92, [255, 255, 255, 255]);

  const p1 = [cardX + cardSize * 0.28, cardY + cardSize * 0.55];
  const p2 = [cardX + cardSize * 0.44, cardY + cardSize * 0.70];
  const p3 = [cardX + cardSize * 0.74, cardY + cardSize * 0.38];
  const checkColor = [78, 205, 196, 255];
  drawThickLine(pixels, w, h, p1[0], p1[1], p2[0], p2[1], w * 0.075, checkColor);
  drawThickLine(pixels, w, h, p2[0], p2[1], p3[0], p3[1], w * 0.075, checkColor);

  drawCircle(pixels, w, h, cardX + cardSize * 0.20, cardY + cardSize * 0.25, w * 0.035, [255, 107, 107, 180]);
  drawCircle(pixels, w, h, cardX + cardSize * 0.82, cardY + cardSize * 0.24, w * 0.030, [255, 234, 167, 200]);
  drawCircle(pixels, w, h, cardX + cardSize * 0.82, cardY + cardSize * 0.82, w * 0.040, [199, 206, 234, 180]);

  return pixels;
}

function writePng(filePath, width, height, pixels) {
  const out = encodePngRGBA(width, height, pixels);
  fs.writeFileSync(filePath, out);
}

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function main() {
  ensureDir(assetsDir);

  const icon = buildAppIcon(1024, false);
  writePng(path.join(assetsDir, 'icon.png'), 1024, 1024, icon);

  const adaptive = buildAppIcon(1024, true);
  writePng(path.join(assetsDir, 'adaptive-icon.png'), 1024, 1024, adaptive);

  const splash = buildAppIcon(1024, false);
  writePng(path.join(assetsDir, 'splash-icon.png'), 1024, 1024, splash);

  const favicon = buildAppIcon(48, false);
  writePng(path.join(assetsDir, 'favicon.png'), 48, 48, favicon);

  process.stdout.write('Generated assets: icon.png, adaptive-icon.png, splash-icon.png, favicon.png\n');
}

main();

