import { useEffect, useRef, useState } from 'react'
import type { Engine } from '../../../src/shared/stt'
import { warmUp } from '../stt/recording'
import { Composer, type Outgoing } from './composer'
import { Results } from './results'
import { Words } from './words'

interface Message {
  id: string
  text: string
  engine: Engine
  settling: boolean
  /** From Send until the whole text was here; only for dictated messages. */
  waitMs?: number
}

const MODES: { engine: Engine; label: string }[] = [
  { engine: 'live', label: 'Live' },
  { engine: 'whisper', label: 'Today' },
]

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`

function caption({ engine, settling, waitMs }: Message): string | undefined {
  if (settling || waitMs === undefined) return undefined
  return engine === 'live'
    ? `No wait, last words ${seconds(waitMs)} later`
    : `Waited ${seconds(waitMs)}`
}

function Bubble({ message }: { message: Message }) {
  const note = caption(message)
  return (
    <li className="message">
      <p className="bubble">
        {message.text ? (
          <Words text={message.text} settled />
        ) : (
          <span className="pending" role="status" aria-label="Finishing" />
        )}
      </p>
      <small data-shown={note !== undefined}>{note ?? ' '}</small>
    </li>
  )
}

export function Chat() {
  const [engine, setEngine] = useState<Engine>('live')
  const [busy, setBusy] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const end = useRef<HTMLDivElement>(null)

  useEffect(warmUp, [])
  useEffect(() => {
    if (messages.length > 0) end.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const add = async ({ text, settled }: Outgoing) => {
    const id = crypto.randomUUID()
    const settling = settled !== undefined
    setMessages((all) => [...all, { id, text, engine, settling }])
    if (!settled) return
    const final = await settled
    setMessages((all) =>
      all.flatMap((message) => {
        if (message.id !== id) return [message]
        // Sent without a word spoken: there is no message after all.
        return final.text ? [{ ...message, ...final, settling: false }] : []
      })
    )
  }

  return (
    <div className="chat">
      {/* First in the document, so a new window puts the cursor in the box. */}
      <Composer
        key={engine}
        engine={engine}
        onSend={(message) => void add(message)}
        onBusy={setBusy}
      />
      <header>
        <fieldset className="modes" disabled={busy}>
          <legend>Dictation</legend>
          {MODES.map((mode) => (
            <label key={mode.engine}>
              <input
                type="radio"
                name="engine"
                checked={engine === mode.engine}
                onChange={() => setEngine(mode.engine)}
              />
              {mode.label}
            </label>
          ))}
        </fieldset>
        <Results />
      </header>
      <ol className="messages">
        {messages.length === 0 && (
          <li className="empty">Press the mic and say something.</li>
        )}
        {messages.map((message) => (
          <Bubble key={message.id} message={message} />
        ))}
        <div ref={end} />
      </ol>
    </div>
  )
}
