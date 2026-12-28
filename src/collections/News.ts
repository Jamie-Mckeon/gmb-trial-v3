import type { CollectionConfig } from 'payload'
import { publishedOrTwoStep } from '../access'

export const News: CollectionConfig = {
  slug: 'news',
  admin: { useAsTitle: 'title', defaultColumns: ['title', '_status', 'updatedAt'] },
  access: { read: publishedOrTwoStep },
  custom: { totp: { disableAccessWrapper: { read: true } } },
  versions: { drafts: true },
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'slug', type: 'text', required: true, unique: true, index: true },
    { name: 'summary', type: 'textarea', required: true },
    { name: 'photo', type: 'upload', relationTo: 'media' },
    { name: 'document', type: 'upload', relationTo: 'media' },
  ],
}
