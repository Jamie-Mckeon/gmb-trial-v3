import React from 'react'
import './styles.css'

export const metadata = {
  description: 'Technical trial with made-up content.',
  title: { default: 'Branch trial site', template: '%s | Branch trial site' },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body>
        <a className="skip" href="#main">
          Skip to main content
        </a>
        <header>
          <nav aria-label="Main">
            <a className="brand" href="/">
              Branch trial site
            </a>
            <a href="/">News</a>
            <a href="/search">Search</a>
          </nav>
        </header>
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <footer>Made-up content for a technical trial.</footer>
      </body>
    </html>
  )
}
