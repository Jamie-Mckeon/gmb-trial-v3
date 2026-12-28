import { getPayload } from 'payload'
import React from 'react'
import config from '@/payload.config'

export const metadata = { title: 'Search' }

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>
}) {
  const { q } = await searchParams
  const query = (Array.isArray(q) ? q[0] : q)?.trim() ?? ''
  const payload = await getPayload({ config: await config })
  const results = query
    ? await payload.find({
        collection: 'search',
        overrideAccess: false,
        where: { or: [{ title: { like: query } }, { summary: { like: query } }] },
      })
    : null
  return (
    <>
      <h1>Search</h1>
      <form action="/search" role="search">
        <label htmlFor="q">Search news</label>
        <input defaultValue={query} id="q" name="q" type="search" />
        <button type="submit">Search</button>
      </form>
      {results && (
        <p role="status">
          {results.totalDocs} {results.totalDocs === 1 ? 'result' : 'results'} for “{query}”
        </p>
      )}
      <ul className="list">
        {results?.docs.map((doc) => (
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
