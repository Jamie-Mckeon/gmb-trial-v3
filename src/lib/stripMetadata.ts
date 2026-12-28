/**
 * Removes location and other embedded metadata from uploaded photos, without re-encoding them.
 * sharp does not run on Workers, so this edits the file structure directly. It throws on a
 * damaged file, so an upload is refused rather than stored with its metadata.
 */

const ascii = (b: Uint8Array, start: number, end: number) =>
  String.fromCharCode(...b.subarray(start, end))

const concat = (parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}

/** EXIF orientation (1 to 8) from a JPEG APP1 payload, or 1. Phones rely on it to show photos upright. */
function readOrientation(b: Uint8Array): number {
  const tiff = b.subarray(6)
  if (tiff.length < 14) return 1
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength)
  const little = tiff[0] === 0x49
  const ifd = view.getUint32(4, little)
  if (ifd + 2 > tiff.length) return 1
  const count = view.getUint16(ifd, little)
  for (let i = 0; i < count; i++) {
    const entry = ifd + 2 + i * 12
    if (entry + 12 > tiff.length) return 1
    if (view.getUint16(entry, little) === 0x0112) {
      const value = view.getUint16(entry + 8, little)
      return value >= 1 && value <= 8 ? value : 1
    }
  }
  return 1
}

/** An APP1 segment holding only the orientation tag. */
const orientationSegment = (value: number) =>
  new Uint8Array([
    0xff, 0xe1, 0x00, 0x22, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00,
    0x00, 0x08, 0x00, 0x01, 0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, value, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00,
  ])

function stripJpeg(b: Uint8Array): Uint8Array {
  const kept: Uint8Array[] = []
  let orientation = 1
  let at = 2
  while (true) {
    if (at + 2 > b.length || b[at] !== 0xff) throw new Error('Damaged JPEG')
    const marker = b[at + 1]
    if (marker === 0xff) {
      at++
      continue
    }
    if (marker === 0xd9) {
      // Anything after the end marker is dropped: phones hide extra images and video there.
      kept.push(b.subarray(at, at + 2))
      break
    }
    if (at + 4 > b.length) throw new Error('Damaged JPEG')
    const end = at + 2 + ((b[at + 2] << 8) | b[at + 3])
    if (end > b.length || end < at + 4) throw new Error('Damaged JPEG')

    const isApp = marker >= 0xe0 && marker <= 0xef
    const name = ascii(b, at + 4, Math.min(at + 16, end))
    // Keep only what affects how the picture looks: JFIF, colour profile and Adobe colour data.
    const wanted =
      (marker === 0xe0 && name.startsWith('JFIF\0')) ||
      (marker === 0xe2 && name.startsWith('ICC_PROFILE\0')) ||
      (marker === 0xee && name.startsWith('Adobe'))
    if (marker === 0xe1 && name.startsWith('Exif\0\0')) {
      orientation = readOrientation(b.subarray(at + 4, end))
    }
    if (isApp ? wanted : marker !== 0xfe) kept.push(b.subarray(at, end))
    at = end

    if (marker === 0xda) {
      // Compressed data runs until the next real marker (not a stuffed 00 or a restart marker).
      const start = at
      while (
        at + 1 < b.length &&
        !(b[at] === 0xff && b[at + 1] !== 0 && !(b[at + 1] >= 0xd0 && b[at + 1] <= 0xd7))
      ) {
        at++
      }
      kept.push(b.subarray(start, at))
    }
  }
  return concat([
    b.subarray(0, 2),
    ...(orientation === 1 ? [] : [orientationSegment(orientation)]),
    ...kept,
  ])
}

function stripPng(b: Uint8Array): Uint8Array {
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength)
  const kept = [b.subarray(0, 8)]
  const drop = ['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME']
  let at = 8
  while (true) {
    if (at + 12 > b.length) throw new Error('Damaged PNG')
    const end = at + 12 + view.getUint32(at)
    if (end > b.length) throw new Error('Damaged PNG')
    const type = ascii(b, at + 4, at + 8)
    if (!drop.includes(type)) kept.push(b.subarray(at, end))
    at = end
    if (type === 'IEND') return concat(kept)
  }
}

function stripWebp(b: Uint8Array): Uint8Array {
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength)
  const riffEnd = 8 + view.getUint32(4, true)
  if (riffEnd > b.length) throw new Error('Damaged WebP')
  const kept: Uint8Array[] = []
  let at = 12
  while (at + 8 <= riffEnd) {
    const size = view.getUint32(at + 4, true)
    const end = at + 8 + size + (size % 2)
    if (end > riffEnd) throw new Error('Damaged WebP')
    const type = ascii(b, at, at + 4)
    if (type !== 'EXIF' && type !== 'XMP ') {
      const chunk = b.slice(at, end)
      if (type === 'VP8X') chunk[8] &= ~0x0c // clear the "has EXIF" and "has XMP" flags
      kept.push(chunk)
    }
    at = end
  }
  const out = concat([b.slice(0, 12), ...kept])
  new DataView(out.buffer).setUint32(4, out.length - 8, true)
  return out
}

/** True if a phone stored this JPEG on its side, so its real width and height are swapped. */
export function isSideways(b: Uint8Array): boolean {
  // stripMetadata puts its own orientation segment first, with the value at byte 31.
  return b[2] === 0xff && b[3] === 0xe1 && b[5] === 0x22 && b[31] >= 5
}

/** Goes by the file's real contents, not the name or type the browser claims. */
export function stripMetadata(b: Uint8Array): Uint8Array {
  if (b[0] === 0xff && b[1] === 0xd8) return stripJpeg(b)
  if (b.length > 8 && b[0] === 0x89 && ascii(b, 1, 4) === 'PNG') return stripPng(b)
  if (b.length > 12 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP') return stripWebp(b)
  return b
}
