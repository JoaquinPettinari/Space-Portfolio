import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import {
  CONTACT_LIMITS,
  validateContact,
  type ContactMessage,
} from '../../shared/contact'
import { profile } from '../data/portfolio'
import './ContactForm.css'
import {
  Mail,
  Send,
  ChevronsRight,
  TriangleAlert,
  CircleCheck,
  Radio,
  MailMinus,
} from 'lucide-react'

export type ContactOutcome = 'accepted' | 'skipped'

/** Shared by the physical communications terminal and the DOM portfolio. */
export function ContactForm({
  onComplete,
}: {
  onComplete?: (outcome: ContactOutcome) => void
}) {
  const id = useId()
  const request = useRef<AbortController | null>(null)
  const statusMessage = useRef<HTMLParagraphElement>(null)
  const [status, setStatus] = useState<
    'idle' | 'sending' | 'accepted' | 'skipped' | 'error'
  >('idle')
  const [error, setError] = useState('')
  const [invalidField, setInvalidField] = useState<keyof ContactMessage>()
  const [messageLength, setMessageLength] = useState(0)
  const StatusIcon =
    status === 'sending'
      ? Radio
      : status === 'skipped'
        ? MailMinus
        : CircleCheck
  const fieldFeedback = (field: keyof ContactMessage) => ({
    'aria-invalid': invalidField === field || undefined,
    'aria-describedby': invalidField === field ? `${id}-error` : undefined,
  })
  useEffect(
    () => () => {
      request.current?.abort()
      request.current = null
    },
    [],
  )

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (request.current || status === 'accepted') return
    const values = new FormData(event.currentTarget)
    const result = validateContact({
      name: values.get('name'),
      email: values.get('email'),
      message: values.get('message'),
      website: values.get('website'),
    })
    if (result.error !== undefined) {
      setInvalidField(result.field)
      const field =
        result.field && event.currentTarget.elements.namedItem(result.field)
      if (field instanceof HTMLElement) field.focus()
      setError(result.error)
      setStatus('error')
      return
    }
    // Preserve any stricter native constraints after the shared field checks.
    if (!event.currentTarget.reportValidity()) return
    const controller = new AbortController()
    request.current = controller
    // Move focus before disabling the submitting fieldset so it stays in the terminal.
    statusMessage.current?.focus()
    setStatus('sending')
    setError('')
    const timeout = window.setTimeout(() => controller.abort(), 15_000)
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...result.data, website: '' }),
        signal: controller.signal,
      })
      const body: unknown = await response.json()
      if (request.current !== controller) return
      if (
        response.ok &&
        typeof body === 'object' &&
        body !== null &&
        'accepted' in body &&
        body.accepted === true
      ) {
        setStatus('accepted')
        onComplete?.('accepted')
      } else {
        setError(
          response.status === 429
            ? 'Too many transmission attempts. Please wait before trying again.'
            : 'Transmission was not confirmed. Please try again later or use the email link.',
        )
        setStatus('error')
      }
    } catch {
      if (request.current !== controller) return
      setError(
        'Transmission was not confirmed. Check your connection before trying again.',
      )
      setStatus('error')
    } finally {
      window.clearTimeout(timeout)
      if (request.current === controller) request.current = null
    }
  }

  return (
    <form
      className="contact-form"
      noValidate
      onChange={(event) => {
        if (
          invalidField &&
          event.target instanceof HTMLElement &&
          event.target.getAttribute('name') === invalidField
        ) {
          setInvalidField(undefined)
          setStatus('idle')
          setError('')
        }
      }}
      onSubmit={(event) => void submit(event)}
      aria-label="Earth Communications"
      aria-describedby={`${id}-notice`}
    >
      <h2 className="contact-compose">
        <Mail size={22} aria-hidden="true" />
        Compose message
      </h2>
      <p className="contact-notice" id={`${id}-notice`}>
        This sends a real message to Joaquín Pettinari. Messages welcome in
        Spanish, English, Italian and Norwegian.
      </p>
      <fieldset disabled={status === 'sending' || status === 'accepted'}>
        <legend>Your transmission</legend>
        <div className="contact-field">
          <label htmlFor={`${id}-name`}>Name</label>
          <div className="contact-control">
            <input
              id={`${id}-name`}
              name="name"
              {...fieldFeedback('name')}
              autoComplete="name"
              required
              maxLength={CONTACT_LIMITS.name}
            />
          </div>
        </div>
        <div className="contact-field">
          <label htmlFor={`${id}-email`}>Email</label>
          <div className="contact-control">
            <input
              id={`${id}-email`}
              name="email"
              {...fieldFeedback('email')}
              type="email"
              autoComplete="email"
              required
              maxLength={CONTACT_LIMITS.email}
            />
          </div>
        </div>
        <div className="contact-field contact-message">
          <label htmlFor={`${id}-message`}>Message</label>
          <span className="contact-count" aria-hidden="true">
            {messageLength} / {CONTACT_LIMITS.message}
          </span>
          <div className="contact-control">
            <textarea
              onChange={(event) =>
                setMessageLength(event.currentTarget.value.length)
              }
              id={`${id}-message`}
              name="message"
              {...fieldFeedback('message')}
              required
              minLength={1}
              maxLength={CONTACT_LIMITS.message}
              rows={5}
            />
          </div>
        </div>
        <div className="contact-honeypot" aria-hidden="true">
          <label htmlFor={`${id}-website`}>Leave this field empty</label>
          <input
            id={`${id}-website`}
            name="website"
            tabIndex={-1}
            autoComplete="off"
          />
        </div>
      </fieldset>
      <div className="contact-actions">
        <button
          type="button"
          title="Skip without sending an email"
          disabled={
            status === 'sending' ||
            status === 'accepted' ||
            status === 'skipped'
          }
          onClick={() => {
            if (request.current) return
            statusMessage.current?.focus()
            setError('')
            setInvalidField(undefined)
            setStatus('skipped')
            onComplete?.('skipped')
          }}
        >
          <ChevronsRight size={19} aria-hidden="true" />
          Skip
        </button>
        <button
          className="contact-send"
          type="submit"
          disabled={status === 'sending' || status === 'accepted'}
        >
          <Send size={18} aria-hidden="true" />
          {status === 'sending' ? 'Transmitting…' : 'Send Transmission'}
        </button>
      </div>
      <p className="contact-alternative">
        Prefer your email app?{' '}
        <a href={`mailto:${profile.email}`}>{profile.email}</a>
      </p>
      {status === 'error' && (
        <p role="alert" id={`${id}-error`}>
          <TriangleAlert aria-hidden="true" size={17} />
          {error}
        </p>
      )}
      <p ref={statusMessage} tabIndex={-1} role="status" aria-live="polite">
        {status !== 'idle' && status !== 'error' && (
          <StatusIcon size={17} aria-hidden="true" />
        )}
        {status === 'sending' &&
          'Waiting for confirmation. Please keep this terminal open.'}
        {status === 'accepted' &&
          'Transmission accepted by the email provider. Thank you! Inbox delivery is not guaranteed.'}
        {status === 'skipped' &&
          'Fictional status report recorded. No message was sent by Skip. You can still contact Joaquín whenever you wish.'}
      </p>
    </form>
  )
}
