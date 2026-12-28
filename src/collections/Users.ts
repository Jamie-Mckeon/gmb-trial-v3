import type { CollectionConfig } from 'payload'
import { isAdmin, isAdminField, isAdminOrSelf } from '../access'
import { resetTwoStep } from '../lib/resetTwoStep'

export const Users: CollectionConfig = {
  slug: 'users',
  admin: { useAsTitle: 'email' },
  auth: true,
  access: {
    create: isAdmin,
    delete: isAdmin,
    read: isAdminOrSelf,
    unlock: isAdmin,
    update: isAdminOrSelf,
  },
  endpoints: [resetTwoStep],
  fields: [
    {
      name: 'role',
      type: 'select',
      options: ['admin', 'editor'],
      defaultValue: 'editor',
      required: true,
      saveToJWT: true,
      access: { create: isAdminField, update: isAdminField },
      hooks: {
        beforeChange: [
          // The first account has to be an admin, or nobody could manage users.
          async ({ operation, req, value }) => {
            if (operation !== 'create') return value
            const { totalDocs } = await req.payload.count({ collection: 'users', req })
            return totalDocs === 0 ? 'admin' : value
          },
        ],
      },
    },
    {
      name: 'resetTwoStep',
      type: 'ui',
      admin: { components: { Field: '/components/ResetTwoStep#ResetTwoStep' }, disableListColumn: true },
    },
  ],
}
