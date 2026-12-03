// makefun-news-image-3dec — entry program for news-image-20261203.
//
// Copies the poster (entry.png, sitting next to this file) into the
// grader output directory, then sanity-checks the image against the
// competition gates and warns on stderr if anything is over the line.
// Standard library only; runs on Node 22+.

import { copyFileSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const MAX_BYTES = 1_048_576; // 1 MiB
const MAX_SIDE = 1024; // pixels, each dimension

const scriptDir = dirname(resolve(process.argv[1] ?? "main.ts"));
const sourcePng = join(scriptDir, "entry.png");
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const destPng = join(outDir, "entry.png");

function pngSize(buf: Buffer): { width: number; height: number } | null {
  // PNG signature (8 bytes) + IHDR: width/height are big-endian uint32
  // at offsets 16 and 20.
  if (buf.length < 24) return null;
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < sig.length; i++) {
    if (buf[i] !== sig[i]) return null;
  }
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function jpegSize(buf: Buffer): { width: number; height: number } | null {
  // Walk JPEG segments looking for a Start-Of-Frame marker (0xC0-0xCF,
  // except 0xC4, 0xC8, 0xCC) which carries height then width.
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let off = 2;
  while (off + 9 < buf.length) {
    if (buf[off] !== 0xff) return null;
    const marker = buf[off + 1];
    const segLen = buf.readUInt16BE(off + 2);
    const isSof =
      marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isSof) {
      return { height: buf.readUInt16BE(off + 5), width: buf.readUInt16BE(off + 7) };
    }
    off += 2 + segLen;
  }
  return null;
}

function checkGates(path: string): void {
  const { size } = statSync(path);
  if (size > MAX_BYTES) {
    console.error(`gate warning: entry.png is ${size} bytes, over the ${MAX_BYTES}-byte limit`);
  }
  const head = readFileSync(path);
  const dims = pngSize(head) ?? jpegSize(head);
  if (dims === null) {
    console.error("gate warning: entry.png is not a readable PNG or JPEG");
    return;
  }
  if (dims.width > MAX_SIDE || dims.height > MAX_SIDE) {
    console.error(
      `gate warning: entry.png is ${dims.width}x${dims.height}, over the ${MAX_SIDE}x${MAX_SIDE} limit`,
    );
  }
}

mkdirSync(outDir, { recursive: true });
copyFileSync(sourcePng, destPng);
checkGates(destPng);
console.log(`wrote ${destPng}`);
