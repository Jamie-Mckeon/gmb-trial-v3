import { getPayload } from 'payload'
import React from 'react'
import config from '@/payload.config'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const payload = await getPayload({ config: await config })
  const { docs } = await payload.find({ collection: 'news', overrideAccess: false, sort: '-createdAt' })
  return (
    <>
      <h1>Latest news</h1>
      {docs.length === 0 && <p>No news yet.</p>}
      <ul className="list">
        {docs.map((doc) => (
          <li key={doc.id}>
            <h2>
              <a href={`/news/${doc.slug}`}>{doc.title}</a>
            </h2>
            <p>{doc.summary}</p>
          </li>
        ))}
      </ul>
    </>
  )
}
