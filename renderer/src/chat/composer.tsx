import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import type { Engine } from '../../../src/shared/stt'
import { startRecording, type Recording } from '../stt/recording'
import { useEngineStatus } from '../stt/use-engine-status'
import { CheckIcon, CloseIcon, MicIcon, SendIcon } from './icons'
import { join } from './join'
import { Waveform } from './waveform'
import { Words } from './words'

export interface Outgoing {
  /** What is known when Send is pressed. */
  text: string
  /** The whole text, when the last words are still on their way. */
  settled?: Promise<{ text: string; waitMs: number }>
}

type Phase = 'idle' | 'starting' | 'listening' | 'finishing'

const isMac = navigator.userAgent.includes('Mac')

function explain(error: unknown): string {
  if (error instanceof DOMException && error.name === 'NotAllowedError') {
    return 'Microphone access is off. Turn it on in your system settings.'
  }
  if (error instanceof DOMException && error.name === 'NotFoundError') {
    return 'No microphone found.'
  }
  return error instanceof Error ? error.message : String(error)
}

export function Composer({
  engine,
  onSend,
  onBusy,
}: {
  engine: Engine
  onSend: (message: Outgoing) => void
  onBusy: (busy: boolean) => void
}) {
  const status = useEngineStatus(engine)
  const [phase, setPhase] = useState<Phase>('idle')
  const [draft, setDraft] = useState('')
  const [heard, setHeard] = useState('')
  const [problem, setProblem] = useState<string>()
  const recording = useRef<Recording>(undefined)
  const typedMeanwhile = useRef('')
  const box = useRef<HTMLFormElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const liveText = useRef<HTMLDivElement>(null)

  const live = engine === 'live'
  const level = useCallback(() => recording.current?.level() ?? 0, [])
  const active = phase === 'listening' || phase === 'finishing'
  const text = join(draft, heard)

  useEffect(() => onBusy(phase !== 'idle'), [phase, onBusy])
  useEffect(() => () => recording.current?.cancel(), [])
  // Coming to the window puts the cursor in the box, so typing just works.
  useEffect(() => {
    // A frame later, because the first focus of a window goes to its first
    // control only after this event.
    const focus = () => requestAnimationFrame(() => input.current?.focus())
    window.addEventListener('focus', focus)
    return () => window.removeEventListener('focus', focus)
  }, [])
  useEffect(() => {
    if (phase === 'idle') input.current?.focus()
    // The text box is gone while listening; without this, keys go nowhere.
    if (phase === 'listening') box.current?.focus()
  }, [phase])
  useEffect(() => {
    const element = liveText.current
    if (heard) element?.scrollTo({ top: element.scrollHeight })
  }, [heard])

  // The glow follows the voice outside React, at the display's frame rate.
  useEffect(() => {
    if (phase !== 'listening' || !live) return
    const element = box.current!
    let smooth = 0
    let frame = 0
    const follow = () => {
      const now = level()
      smooth += (now - smooth) * (now > smooth ? 0.35 : 0.08)
      element.style.setProperty('--level', smooth.toFixed(3))
      frame = requestAnimationFrame(follow)
    }
    frame = requestAnimationFrame(follow)
    return () => {
      cancelAnimationFrame(frame)
      element.style.setProperty('--level', '0')
    }
  }, [phase, live, level])

  const reset = () => {
    recording.current = undefined
    typedMeanwhile.current = ''
    setHeard('')
    setPhase('idle')
  }

  const start = async () => {
    if (phase !== 'idle' || status.state !== 'ready') return
    setProblem(undefined)
    setPhase('starting')
    try {
      let mine: Recording | undefined
      mine = await startRecording(engine, (next) => {
        // Text can still arrive after Send has cleared the box.
        if (!mine || recording.current === mine) setHeard(next)
      })
      recording.current = mine
      setPhase('listening')
    } catch (error) {
      setProblem(explain(error))
      reset()
    }
  }

  const cancel = () => {
    recording.current?.cancel()
    reset()
  }

  /** Stops listening and leaves the words in the box to edit. */
  const settle = async () => {
    const current = recording.current
    if (phase !== 'listening' || !current) return
    setPhase('finishing')
    try {
      const transcript = await current.finish()
      setDraft(join(join(draft, transcript.text), typedMeanwhile.current))
    } catch (error) {
      setProblem(explain(error))
      setDraft(join(text, typedMeanwhile.current))
    }
    reset()
  }

  const send = async () => {
    setProblem(undefined)
    const current = recording.current
    if (phase === 'idle') {
      if (!draft.trim()) return
      onSend({ text: draft.trim() })
      setDraft('')
      return
    }
    if (phase !== 'listening' || !current) return

    if (live) {
      // The message lands now; its last words catch up inside the bubble.
      const before = draft
      onSend({
        text: text.trim(),
        settled: current.finish().then(
          (done) => ({ ...done, text: join(before, done.text).trim() }),
          () => ({ text: text.trim(), waitMs: 0 })
        ),
      })
      setDraft('')
      reset()
      return
    }

    setPhase('finishing')
    try {
      const done = await current.finish()
      const whole = join(draft, done.text).trim()
      if (whole) {
        onSend({
          text: whole,
          settled: Promise.resolve({ text: whole, waitMs: done.waitMs }),
        })
      }
      setDraft('')
    } catch (error) {
      setProblem(explain(error))
    }
    reset()
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return
    const command = isMac ? event.metaKey : event.ctrlKey
    if (command && event.key === 'd') {
      event.preventDefault()
      void (phase === 'idle' ? start() : settle())
    } else if (event.key === 'Escape' && phase !== 'idle') {
      event.preventDefault()
      cancel()
    } else if (event.key === 'Enter' && !event.shiftKey) {
      // On a focused button, Enter presses that button.
      if (event.target instanceof HTMLButtonElement) return
      event.preventDefault()
      void send()
    } else if (
      live &&
      active &&
      event.key.length === 1 &&
      !command &&
      !event.altKey &&
      !(event.target instanceof HTMLButtonElement)
    ) {
      // Starting to type takes over from the voice without losing a letter.
      event.preventDefault()
      typedMeanwhile.current += event.key
      void settle()
    }
  }

  const failed = status.state === 'failed' ? status.message : undefined
  const overlay = !live && active
  const canSend =
    phase === 'listening' || (phase === 'idle' && draft.trim() !== '')

  return (
    <div className="composer-area">
      {(problem ?? failed) && (
        <p className="problem" role="alert">
          {problem ?? failed}
        </p>
      )}
      {/* Keys are handled here so they work whatever has focus inside. */}
      <form
        ref={box}
        className="composer"
        data-engine={engine}
        data-phase={phase}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        onSubmit={(event) => {
          event.preventDefault()
          void send()
        }}
      >
        <div className="field">
          {live && active ? (
            <div
              ref={liveText}
              className="live-text"
              onPointerDown={() => void settle()}
            >
              {draft && <span>{join(draft, ' ')}</span>}
              <Words text={heard} />
              <span className="voice-caret" />
              {!text && <span className="hint">Go ahead, I’m listening</span>}
            </div>
          ) : (
            <textarea
              ref={input}
              rows={1}
              aria-label="Message"
              placeholder="Message"
              value={draft}
              readOnly={phase !== 'idle'}
              style={{ visibility: overlay ? 'hidden' : 'visible' }}
              onChange={(event) => setDraft(event.target.value)}
            />
          )}
          {overlay &&
            (phase === 'listening' ? (
              <Waveform level={level} />
            ) : (
              <p className="transcribing" role="status">
                Transcribing
              </p>
            ))}
        </div>
        {active && (
          <button
            type="button"
            className="quiet"
            aria-label="Discard recording"
            title="Discard (Esc)"
            onClick={cancel}
          >
            <CloseIcon />
          </button>
        )}
        <button
          type="button"
          className={phase === 'listening' ? 'mic on' : 'mic'}
          aria-label={phase === 'listening' ? 'Stop and edit' : 'Dictate'}
          title={
            phase === 'listening'
              ? 'Stop and edit'
              : `Dictate (${isMac ? '⌘' : 'Ctrl+'}D)`
          }
          disabled={
            status.state !== 'ready' ||
            phase === 'starting' ||
            phase === 'finishing'
          }
          onClick={() => void (phase === 'idle' ? start() : settle())}
        >
          {phase === 'listening' ? <CheckIcon /> : <MicIcon />}
        </button>
        <button
          type="submit"
          className="send"
          aria-label="Send"
          disabled={!canSend}
        >
          {phase === 'finishing' && !live ? (
            <span className="spinner" />
          ) : (
            <SendIcon />
          )}
        </button>
      </form>
    </div>
  )
}
