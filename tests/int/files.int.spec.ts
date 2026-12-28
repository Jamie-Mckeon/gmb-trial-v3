import { describe, expect, it } from 'vitest'
import { backupFiles } from '../../src/lib/backupFiles'
import { isSideways, stripMetadata } from '../../src/lib/stripMetadata'

const jpeg = (...segments: number[][]) => new Uint8Array([0xff, 0xd8, ...segments.flat()])
const segment = (marker: number, body: string) => [
  0xff, marker, (body.length + 2) >> 8, (body.length + 2) & 255, ...Buffer.from(body, 'latin1'),
]
const scan = [...segment(0xda, 'x'), 1, 2, 0xff, 0, 3, 0xff, 0xd0, 4, 0xff, 0xd9]

/** A small in-memory stand-in for an R2 bucket that returns two objects per page. */
const bucket = (files: Record<string, string>, breakPuts = false) => {
  const store = new Map<string, string>(Object.entries(files))
  return {
    store,
    list: async ({ prefix = '', cursor }: R2ListOptions) => {
      const keys = [...store.keys()].filter((k) => k.startsWith(prefix)).sort()
      const from = Number(cursor || 0)
      return {
        objects: keys.slice(from, from + 2).map((key) => ({ key, size: store.get(key)!.length })),
        truncated: from + 2 < keys.length,
        cursor: String(from + 2),
      }
    },
    get: async (key: string) => ({ body: store.get(key) }),
    put: async (key: string, body: string): Promise<void> => {
      if (!breakPuts) store.set(key, body)
    },
    delete: async (keys: string[]) => keys.forEach((k) => store.delete(k)),
  }
}
const run = (a: unknown, b: unknown, date: string) =>
  backupFiles(a as R2Bucket, b as R2Bucket, new Date(date))

describe('stripMetadata', () => {
  it('drops location, comments and anything after the end of a JPEG', () => {
    const input = jpeg(segment(0xe1, 'Exif\0\0SECRET'), segment(0xfe, 'SECRET'), scan, [...Buffer.from('SECRET')])
    expect(Buffer.from(stripMetadata(input))).toEqual(Buffer.from(jpeg(scan)))
  })
  it('keeps the colour profile', () => {
    const icc = segment(0xe2, 'ICC_PROFILE\0abc')
    expect(stripMetadata(jpeg(icc, scan)).length).toBe(jpeg(icc, scan).length)
  })
  it('keeps the orientation of a sideways photo and nothing else', () => {
    const tiff = 'II*\0\x08\0\0\0\x01\0\x12\x01\x03\0\x01\0\0\0\x06\0\0\0\0\0\0\0SECRET'
    const out = stripMetadata(jpeg(segment(0xe1, 'Exif\0\0' + tiff), scan))
    expect(isSideways(out)).toBe(true)
    expect(Buffer.from(out).includes('SECRET')).toBe(false)
    expect(isSideways(stripMetadata(jpeg(scan)))).toBe(false)
  })
  it('refuses a cut-off JPEG', () => {
    expect(() => stripMetadata(jpeg(segment(0xda, 'x'), [1, 2]))).toThrow()
  })
  it('leaves other files alone', () => {
    const pdf = new Uint8Array(Buffer.from('%PDF-1.7 test'))
    expect(stripMetadata(pdf)).toBe(pdf)
  })
})

describe('backupFiles', () => {
  it('copies every file and keeps the newest three copies', async () => {
    const files = bucket({ a: '1', b: '22', 'c/d': '333' })
    const backups = bucket({ 'unrelated.txt': 'x' })
    for (const month of ['01', '02', '03', '04']) await run(files, backups, `2027-${month}-01T03:00:00Z`)
    const folders = new Set([...backups.store.keys()].map((k) => k.split('/')[0]))
    expect([...folders].sort()).toEqual(['2027-02-01', '2027-03-01', '2027-04-01', 'unrelated.txt'])
    expect(backups.store.get('2027-04-01/c/d')).toBe('333')
  })
  it('fails loudly and deletes nothing when a copy is incomplete', async () => {
    const old = { '2027-01-01/a': '1', '2027-02-01/a': '1', '2027-03-01/a': '1' }
    const backups = bucket(old, true)
    await expect(run(bucket({ a: '1' }), backups, '2027-04-01T03:00:00Z')).rejects.toThrow('incomplete')
    expect(backups.store.size).toBe(3)
  })
})
