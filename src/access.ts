import type { Access, FieldAccess } from 'payload'
import { totpAccess } from 'payload-totp'

type WithRole = { role?: 'admin' | 'editor' | null } | null | undefined

export const isAdmin: Access = ({ req }) => (req.user as WithRole)?.role === 'admin'
export const isAdminField: FieldAccess = ({ req }) => (req.user as WithRole)?.role === 'admin'

export const isAdminOrSelf: Access = ({ req }) => {
  if (!req.user) return false
  if ((req.user as WithRole)?.role === 'admin') return true
  return { id: { equals: req.user.id } }
}

/** Visitors see published entries. Drafts need a completed two-step login. */
export const publishedOrTwoStep: Access = async (args) => {
  const editor = await totpAccess(({ req }) => Boolean(req.user))(args)
  return editor === true ? true : { _status: { equals: 'published' } }
}
