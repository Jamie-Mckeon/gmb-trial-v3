import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// payload-totp reads x-pathname from the request headers. Without it, its setup
// redirect loops. This stays middleware.ts because OpenNext runs it on Workers.
export function middleware(request: NextRequest) {
  const headers = new Headers(request.headers)
  headers.set('x-pathname', request.nextUrl.pathname)

  // Set on the request, not the response: OpenNext only forwards request overrides to the app.
  return NextResponse.next({ request: { headers } })
}
