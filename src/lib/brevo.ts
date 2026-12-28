import type { EmailAdapter } from 'payload'

type Party = { address: string; name?: string } | string

const party = (value: Party) => {
  if (typeof value !== 'string') return { email: value.address, name: value.name || undefined }
  const match = /^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/.exec(value)
  return match ? { email: match[2], name: match[1] || undefined } : { email: value.trim() }
}

/** Sends email through Brevo's HTTPS API. The key is a Worker secret and is never logged. */
export const brevoAdapter =
  ({ apiKey, from, url }: { apiKey: string; from: string; url?: string }): EmailAdapter =>
  () => ({
    name: 'brevo',
    defaultFromAddress: from,
    defaultFromName: 'Branch trial site',
    sendEmail: async (message) => {
      const to = (Array.isArray(message.to) ? message.to : [message.to]).filter(Boolean) as Party[]
      const response = await fetch(url || 'https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { accept: 'application/json', 'api-key': apiKey, 'content-type': 'application/json' },
        body: JSON.stringify({
          sender: message.from
            ? party(message.from as Party)
            : { email: from, name: 'Branch trial site' },
          to: to.map(party),
          subject: message.subject,
          htmlContent: message.html ? String(message.html) : undefined,
          textContent: message.text ? String(message.text) : undefined,
        }),
      })
      if (!response.ok) throw new Error(`Brevo refused the email: HTTP ${response.status}`)
      return response.json()
    },
  })
