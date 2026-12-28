/** Complete monthly copies kept. Older ones are deleted, so removed photos do not linger for ever. */
const KEEP = 3

const listAll = async (bucket: R2Bucket, options: R2ListOptions = {}) => {
  const objects: R2Object[] = []
  let cursor: string | undefined
  do {
    const page = await bucket.list({ ...options, cursor })
    objects.push(...page.objects)
    cursor = page.truncated ? page.cursor : undefined
  } while (cursor)
  return objects
}

/** Copies every photo and document into a dated folder of the backup bucket, then checks it. */
export async function backupFiles(files: R2Bucket, backups: R2Bucket, now = new Date()) {
  const folder = now.toISOString().slice(0, 10)
  const objects = await listAll(files)

  for (const { key } of objects) {
    const object = await files.get(key)
    if (!object) continue // deleted since the list was read
    await backups.put(`${folder}/${key}`, object.body, { httpMetadata: object.httpMetadata })
  }

  const copied = new Map((await listAll(backups, { prefix: `${folder}/` })).map((o) => [o.key, o.size]))
  const missing = objects.filter((o) => copied.get(`${folder}/${o.key}`) !== o.size).map((o) => o.key)
  if (missing.length) throw new Error(`Backup ${folder} is incomplete: ${missing.length} files missing`)

  // Only tidy up once this copy is known to be complete.
  const everything = await listAll(backups)
  const folders = [...new Set(everything.map((o) => o.key.split('/')[0]))]
    .filter((name) => /^\d{4}-\d{2}-\d{2}$/.test(name))
    .sort()
  const old = new Set(folders.slice(0, -KEEP))
  const expired = everything.filter((o) => old.has(o.key.split('/')[0])).map((o) => o.key)
  for (let i = 0; i < expired.length; i += 1000) await backups.delete(expired.slice(i, i + 1000))

  return { folder, files: objects.length, bytes: objects.reduce((n, o) => n + o.size, 0), removed: expired.length }
}
