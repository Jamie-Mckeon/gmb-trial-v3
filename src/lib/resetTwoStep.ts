import type { Endpoint } from 'payload'
import { totpAccess } from 'payload-totp'
import { isAdmin } from '../access'
import type { User } from '../payload-types'

/**
 * Lets an admin clear another user's two-step login after a lost phone. The user is signed out
 * everywhere and has to set up a new phone at the next login.
 */
export const resetTwoStep: Endpoint = {
  path: '/:id/reset-two-step',
  method: 'post',
  handler: async (req) => {
    // Custom endpoints are not covered by the plugin, so check for a completed two-step login here.
    if ((await totpAccess(isAdmin)({ req })) !== true) {
      return Response.json({ message: 'You are not allowed to do this.' }, { status: 403 })
    }
    const id = Number(req.routeParams?.id)
    if (!Number.isInteger(id)) return Response.json({ message: 'Not found.' }, { status: 404 })
    // Otherwise a borrowed, unlocked computer could be used to swap the admin's own phone.
    if (id === req.user?.id) {
      return Response.json({ message: 'Ask another admin to reset yours.' }, { status: 400 })
    }

    const { payload } = req
    const where = { id: { equals: id } }
    const user = await payload.db.findOne<User>({ collection: 'users', where, req })
    if (!user) {
      return Response.json({ message: 'Not found.' }, { status: 404 })
    }
    await payload.db.updateOne({
      collection: 'users',
      id,
      // The whole user, as Payload's own login does: the D1 adapter cannot empty the session list
      // from a partial record.
      data: { ...user, totpSecret: null, sessions: [], loginAttempts: 0, lockUntil: null },
      req,
      returning: false,
    })
    await payload.db.deleteMany({
      collection: 'totp-attempts',
      where: { id: { equals: String(id) } },
      req,
    })
    payload.logger.info(`Two-step login reset for user ${id} by admin ${req.user?.id}`)
    return Response.json({ message: 'Two-step login reset.' })
  },
}
