'use client'
import { Button, toast, useAuth, useConfig, useDocumentInfo } from '@payloadcms/ui'
import React, { useState } from 'react'

export function ResetTwoStep() {
  const { id } = useDocumentInfo()
  const { user } = useAuth()
  const { config } = useConfig()
  const [step, setStep] = useState<'idle' | 'confirm' | 'busy'>('idle')

  if (!id || user?.role !== 'admin' || user.id === id) return null

  const reset = async () => {
    setStep('busy')
    try {
      const response = await fetch(`${config.routes.api}/users/${id}/reset-two-step`, {
        method: 'POST',
        credentials: 'include',
      })
      const { message } = (await response.json()) as { message?: string }
      if (response.ok) toast.success(message)
      else toast.error(message || 'Could not reset two-step login. Try again.')
    } catch {
      toast.error('Could not reset two-step login. Try again.')
    }
    setStep('idle')
  }

  return (
    <div className="field-type">
      <h3>Lost phone</h3>
      <p>
        Check it is really them first, such as by phone. This signs them out, and they set up a new
        phone when they next log in.
      </p>
      {step === 'idle' ? (
        <Button buttonStyle="secondary" id="reset-two-step" onClick={() => setStep('confirm')}>
          Reset two-step login
        </Button>
      ) : (
        <>
          <Button disabled={step === 'busy'} id="confirm-reset-two-step" onClick={reset}>
            Yes, reset it
          </Button>{' '}
          <Button buttonStyle="secondary" onClick={() => setStep('idle')}>
            Cancel
          </Button>
        </>
      )}
    </div>
  )
}
