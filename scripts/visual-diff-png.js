#!/usr/bin/env node
/* global Buffer */
/**
 * Zero-dependency PNG structural/pixel diff validator for Maestro device screenshots.
 * Compares candidate screenshots against committed baselines in visual-baselines/approved/
 * and fails non-zero on dimension or raw IDAT pixel mismatch above tolerance.
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const APPROVED_DIR = path.join(process.cwd(), 'visual-baselines', 'approved');
const CANDIDATE_DIR = process.argv[2] || path.join(process.cwd(), 'visual-baselines', 'current');
const MAX_BYTE_DIFF_RATIO = 0.005; // 0.5% tolerance for subtle anti-aliasing

function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function getChannelCount(colorType) {
  switch (colorType) {
    case 0: return 1; // Grayscale
    case 2: return 3; // RGB
    case 3: return 1; // Indexed palette
    case 4: return 2; // Grayscale + Alpha
    case 6: return 4; // RGBA
    default: throw new Error(`Unsupported PNG colorType: ${colorType}`);
  }
}

function unfilterScanlines(inflated, width, height, bitDepth, colorType) {
  const channels = getChannelCount(colorType);
  const bpp = Math.max(1, Math.ceil((channels * bitDepth) / 8));
  const rowBytes = Math.ceil((width * channels * bitDepth) / 8);
  const expectedLen = (rowBytes + 1) * height;
  if (inflated.length !== expectedLen) {
    throw new Error(`Invalid inflated PNG length: expected ${expectedLen}, got ${inflated.length}`);
  }
  const raw = Buffer.alloc(rowBytes * height);
  for (let y = 0; y < height; y += 1) {
    const filter = inflated[y * (rowBytes + 1)];
    const srcStart = y * (rowBytes + 1) + 1;
    const dstStart = y * rowBytes;
    const prevStart = (y - 1) * rowBytes;
    for (let x = 0; x < rowBytes; x += 1) {
      const byte = inflated[srcStart + x];
      const left = x >= bpp ? raw[dstStart + x - bpp] : 0;
      const up = y > 0 ? raw[prevStart + x] : 0;
      const upLeft = y > 0 && x >= bpp ? raw[prevStart + x - bpp] : 0;
      let val = byte;
      if (filter === 1) val = (byte + left) & 0xff;
      else if (filter === 2) val = (byte + up) & 0xff;
      else if (filter === 3) val = (byte + Math.floor((left + up) / 2)) & 0xff;
      else if (filter === 4) val = (byte + paethPredictor(left, up, upLeft)) & 0xff;
      else if (filter !== 0) throw new Error(`Unsupported PNG filter type ${filter} on row ${y}`);
      raw[dstStart + x] = val;
    }
  }
  return raw;
}

function parsePng(buffer) {
  const signature = '89504e470d0a1a0a';
  if (buffer.length < 8 || buffer.subarray(0, 8).toString('hex') !== signature) {
    throw new Error('Invalid PNG signature');
  }
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let filterMethod = 0;
  let interlaceMethod = 0;
  let sawIhdr = false;
  let sawIend = false;
  const idatChunks = [];
  while (offset < buffer.length) {
    if (offset + 12 > buffer.length) {
      throw new Error('Truncated PNG chunk header');
    }
    const length = buffer.readUInt32BE(offset);
    if (offset + 12 + length > buffer.length) {
      throw new Error('Truncated PNG chunk payload');
    }
    const type = buffer.subarray(offset + 4, offset + 8).toString('ascii');
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      if (length < 13) throw new Error('Invalid IHDR chunk length');
      sawIhdr = true;
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      filterMethod = data[11];
      interlaceMethod = data[12];
      if (interlaceMethod !== 0) throw new Error(`Unsupported interlaced PNG (method ${interlaceMethod})`);
    } else if (type === 'IDAT') {
      idatChunks.push(data);
    } else if (type === 'IEND') {
      sawIend = true;
      break;
    }
    offset += 12 + length;
  }
  if (!sawIhdr || !sawIend || idatChunks.length === 0) {
    throw new Error('Malformed PNG: missing IHDR, IDAT, or IEND chunk');
  }
  const inflated = zlib.inflateSync(Buffer.concat(idatChunks));
  const raw = unfilterScanlines(inflated, width, height, bitDepth, colorType);
  return { width, height, bitDepth, colorType, filterMethod, data: raw };
}

function main() {
  const strict = process.env.STRICT_VISUAL_PNG === '1';
  if (!fs.existsSync(APPROVED_DIR)) {
    const msg = '[visual-diff-png] No visual-baselines/approved directory yet. PNG diff check skipped (set STRICT_VISUAL_PNG=1 to fail).';
    if (strict) {
      console.error(`❌ ${msg}`);
      process.exit(1);
    }
    console.warn(`⚠️ ${msg}`);
    process.exit(0);
  }
  const baselines = fs.readdirSync(APPROVED_DIR).filter((f) => f.endsWith('.png'));
  if (baselines.length === 0) {
    const msg = '[visual-diff-png] No PNG baselines present in visual-baselines/approved. PNG diff check skipped (set STRICT_VISUAL_PNG=1 to fail).';
    if (strict) {
      console.error(`❌ ${msg}`);
      process.exit(1);
    }
    console.warn(`⚠️ ${msg}`);
    process.exit(0);
  }

  let failures = 0;
  for (const file of baselines) {
    const baselinePath = path.join(APPROVED_DIR, file);
    const candidatePath = path.join(CANDIDATE_DIR, file);
    if (!fs.existsSync(candidatePath)) {
      console.error(`❌ Missing candidate screenshot: ${candidatePath}`);
      failures += 1;
      continue;
    }

    const base = parsePng(fs.readFileSync(baselinePath));
    const cand = parsePng(fs.readFileSync(candidatePath));
    if (
      base.width !== cand.width ||
      base.height !== cand.height ||
      base.bitDepth !== cand.bitDepth ||
      base.colorType !== cand.colorType
    ) {
      console.error(
        `❌ Format/dimension mismatch for ${file}: expected ${base.width}x${base.height} (${base.bitDepth}b/c${base.colorType}), got ${cand.width}x${cand.height} (${cand.bitDepth}b/c${cand.colorType})`
      );
      failures += 1;
      continue;
    }

    const len = Math.min(base.data.length, cand.data.length);
    let diffBytes = Math.abs(base.data.length - cand.data.length);
    for (let i = 0; i < len; i += 1) {
      if (Math.abs(base.data[i] - cand.data[i]) > 3) {
        diffBytes += 1;
      }
    }
    const ratio = diffBytes / Math.max(1, base.data.length);
    if (ratio > MAX_BYTE_DIFF_RATIO) {
      console.error(`❌ Visual pixel diff ${(ratio * 100).toFixed(2)}% in ${file} exceeds ${(MAX_BYTE_DIFF_RATIO * 100).toFixed(2)}%`);
      failures += 1;
    } else {
      console.log(`✅ ${file}: ${(ratio * 100).toFixed(3)}% pixel delta`);
    }
  }

  if (failures > 0) {
    process.exit(1);
  }
}

main();
