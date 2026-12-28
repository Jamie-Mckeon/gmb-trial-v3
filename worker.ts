// The site itself, plus a monthly copy of uploaded files. OpenNext generates the import at build time.
// @ts-ignore
import handler from './.open-next/worker.js'
import { backupFiles } from './src/lib/backupFiles'

// @ts-ignore
export { BucketCachePurge, DOQueueHandler, DOShardedTagCache } from './.open-next/worker.js'

export default {
  fetch: handler.fetch,
  async scheduled(_controller, env) {
    const result = await backupFiles(env.R2, env.R2_BACKUPS)
    console.log(JSON.stringify({ level: 'info', msg: 'Files backup complete', ...result }))
  },
} satisfies ExportedHandler<CloudflareEnv>
