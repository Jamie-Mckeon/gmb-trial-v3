import { getCloudflareContext } from '@opennextjs/cloudflare'
import { getPayload } from 'payload'
import config from '@/payload.config'
import { photoWidths } from '@/photoWidths'

/**
 * Serves an uploaded photo at a fixed set of widths. next/image cannot do this on Workers:
 * the OpenNext image route only reads bundled assets, so uploads return 404.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const width = Number(new URL(request.url).searchParams.get('w'))
  const { id } = await params
  if (!photoWidths.includes(width) || !/^\d+$/.test(id)) {
    return new Response('Bad request', { status: 400 })
  }

  const payload = await getPayload({ config: await config })
  const media = await payload.findByID({
    collection: 'media',
    id: Number(id),
    disableErrors: true,
    overrideAccess: false,
  })
  if (!media?.filename || !media.mimeType?.startsWith('image/')) {
    return new Response('Not found', { status: 404 })
  }

  const { env } = await getCloudflareContext({ async: true })
  const original = await env.R2.get(media.filename)
  if (!original || !env.IMAGES) return new Response('Not found', { status: 404 })

  const resized = await env.IMAGES.input(original.body)
    .transform({ width, fit: 'scale-down' })
    .output({ format: 'image/webp', quality: 75 })
  const response = resized.response()
  return new Response(response.body, {
    headers: { 'Cache-Control': 'public, max-age=86400', 'Content-Type': 'image/webp' },
  })
}
