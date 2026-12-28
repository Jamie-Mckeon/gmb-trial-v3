import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React, { cache } from 'react'
import config from '@/payload.config'
import { photoWidths } from '@/photoWidths'

const getNews = cache(async (slug: string) => {
  const payload = await getPayload({ config: await config })
  const { docs } = await payload.find({
    collection: 'news',
    limit: 1,
    overrideAccess: false,
    where: { slug: { equals: slug } },
  })
  return docs[0]
})

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  return { title: (await getNews((await params).slug))?.title ?? 'Not found' }
}

export default async function NewsPage({ params }: Props) {
  const doc = await getNews((await params).slug)
  if (!doc) notFound()
  const photo = typeof doc.photo === 'object' ? doc.photo : null
  const file = typeof doc.document === 'object' ? doc.document : null
  return (
    <article>
      <h1>{doc.title}</h1>
      {photo?.url && (
        <img
          alt={photo.alt}
          fetchPriority="high"
          height={photo.height || 900}
          sizes="(max-width: 48rem) 100vw, 46rem"
          src={`/photo/${photo.id}?w=1280`}
          srcSet={photoWidths.map((w) => `/photo/${photo.id}?w=${w} ${w}w`).join(', ')}
          width={photo.width || 1200}
        />
      )}
      <p>{doc.summary}</p>
      {file?.url && (
        <p>
          <a href={file.url}>{file.alt} (PDF)</a>
        </p>
      )}
    </article>
  )
}
