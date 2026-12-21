/**
 * PROJECT ECLIPSE — Sprite Sheet PNG Generator
 * Renders all 25 eight-directional animations of THE NAMELESS to real transparent
 * RGBA PNG sprite sheets under public/assets/characters/nameless/<key>.png
 *
 * Layout per sheet:
 *   Columns = animation frames (0 .. frames - 1)
 *   Rows    = 8 directions (S, SW, W, NW, N, NE, E, SE)
 *   Cell    = 96 × 96 px (no margin or padding between frames)
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  ALL_ANIMATION_STATES,
  ANIMATION_DEFS,
  DIRECTION_LIST,
  DIRECTION_META,
  FRAME_SIZE,
} from '../src/game/data/namelessCharacterData.ts';
import { renderNamelessFrame } from '../src/game/PixelCharacterRenderer.ts';

// --- Minimal lossless RGBA PNG encoder (zero external deps) ---
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width: number, height: number, rgba: Uint8ClampedArray): Buffer {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter type None
    raw.set(rgba.subarray(y * stride, (y + 1) * stride), rowStart + 1);
  }
  const compressed = zlib.deflateSync(raw, { level: 9 });

  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

const outDir = path.resolve(process.cwd(), 'public/assets/characters/nameless');
fs.mkdirSync(outDir, { recursive: true });

interface ManifestEntry {
  key: string;
  state: string;
  file: string;
  frameWidth: number;
  frameHeight: number;
  frames: number;
  directions: number;
  sheetWidth: number;
  sheetHeight: number;
  fps: number;
  loop: boolean;
  bytes: number;
  edgeClipCount: number;
}

const manifest: ManifestEntry[] = [];
const t0 = Date.now();
let totalFramesRendered = 0;
let totalBytes = 0;

for (const state of ALL_ANIMATION_STATES) {
  const def = ANIMATION_DEFS[state];
  const cols = def.frames;
  const rows = DIRECTION_LIST.length; // 8
  const sheetW = cols * FRAME_SIZE;
  const sheetH = rows * FRAME_SIZE;
  const sheetRgba = new Uint8ClampedArray(sheetW * sheetH * 4);
  let edgeClipCount = 0;

  for (let r = 0; r < rows; r++) {
    const dir = DIRECTION_LIST[r];
    for (let c = 0; c < cols; c++) {
      const frameRgba = renderNamelessFrame(state, dir, c);
      totalFramesRendered++;

      // Verify zero border clipping across all 4 edges (outermost 1px border)
      let clipped = false;
      for (let x = 0; x < FRAME_SIZE; x++) {
        if (frameRgba[x * 4 + 3] > 20 || frameRgba[((FRAME_SIZE - 1) * FRAME_SIZE + x) * 4 + 3] > 20) {
          clipped = true;
          break;
        }
      }
      if (!clipped) {
        for (let y = 0; y < FRAME_SIZE; y++) {
          if (frameRgba[(y * FRAME_SIZE) * 4 + 3] > 20 || frameRgba[(y * FRAME_SIZE + (FRAME_SIZE - 1)) * 4 + 3] > 20) {
            clipped = true;
            break;
          }
        }
      }
      if (clipped) edgeClipCount++;

      // Blit cell into sheet
      for (let y = 0; y < FRAME_SIZE; y++) {
        const srcOff = y * FRAME_SIZE * 4;
        const dstOff = ((r * FRAME_SIZE + y) * sheetW + c * FRAME_SIZE) * 4;
        sheetRgba.set(frameRgba.subarray(srcOff, srcOff + FRAME_SIZE * 4), dstOff);
      }
    }
  }

  const pngBuf = encodePNG(sheetW, sheetH, sheetRgba);
  const filePath = path.join(outDir, `${def.key}.png`);
  fs.writeFileSync(filePath, pngBuf);
  totalBytes += pngBuf.length;

  manifest.push({
    key: def.key,
    state: def.state,
    file: `/assets/characters/nameless/${def.key}.png`,
    frameWidth: FRAME_SIZE,
    frameHeight: FRAME_SIZE,
    frames: cols,
    directions: rows,
    sheetWidth: sheetW,
    sheetHeight: sheetH,
    fps: def.fps,
    loop: def.loop,
    bytes: pngBuf.length,
    edgeClipCount,
  });

  console.log(
    `[PNG] ${def.key.padEnd(16)} ${cols}x${rows} (${sheetW}x${sheetH})  ${(pngBuf.length / 1024).toFixed(1).padStart(5)} KB  edgeClips=${edgeClipCount}`
  );
}

const manifestPath = path.join(outDir, 'manifest.json');
fs.writeFileSync(
  manifestPath,
  JSON.stringify(
    {
      character: 'THE NAMELESS',
      project: 'PROJECT ECLIPSE',
      frameSize: FRAME_SIZE,
      directions: DIRECTION_LIST.map((d) => DIRECTION_META[d].code),
      totalSheets: manifest.length,
      totalFrames: totalFramesRendered,
      totalBytes,
      sheets: manifest,
    },
    null,
    2
  )
);

console.log(
  `\nGenerated ${manifest.length} sprite sheets (${totalFramesRendered} frames, ${(totalBytes / 1024).toFixed(1)} KB total) in ${Date.now() - t0}ms`
);
