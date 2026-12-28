import type { GlobalConfig } from 'payload'
import { isAdmin } from './access'

export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  access: { read: isAdmin, update: isAdmin },
  fields: [{ name: 'siteName', type: 'text', defaultValue: 'Branch trial site' }],
}
