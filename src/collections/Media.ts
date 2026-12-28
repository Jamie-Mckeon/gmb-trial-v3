import { APIError, type CollectionConfig } from 'payload'
import { isSideways, stripMetadata } from '../lib/stripMetadata'

export const Media: CollectionConfig = {
  slug: 'media',
  access: {
    read: () => true,
  },
  custom: {
    totp: {
      // Anyone may view files. Create, update and delete still need the two-step login.
      disableAccessWrapper: { read: true },
    },
  },
  hooks: {
    beforeOperation: [
      ({ operation, req }) => {
        if ((operation !== 'create' && operation !== 'update') || !req.file?.data) return
        try {
          const data = Buffer.from(stripMetadata(req.file.data))
          req.file = { ...req.file, data, size: data.length }
        } catch {
          throw new APIError('This photo looks damaged, so it was not saved.', 400, null, true)
        }
      },
    ],
    beforeChange: [
      ({ data, req }) => {
        // Store the size as people see it, so pages reserve the right space for the photo.
        if (!req.file?.data || !isSideways(req.file.data)) return data
        return { ...data, width: data.height, height: data.width }
      },
    ],
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      required: true,
    },
  ],
  upload: {
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
    // These are not supported on Workers yet due to lack of sharp
    crop: false,
    focalPoint: false,
  },
}
