import fs from 'node:fs'
import { parentPort, workerData } from 'node:worker_threads'
import { OfflineRecognizer, OnlineRecognizer } from 'sherpa-onnx-node'
import {
  SAMPLE_RATE,
  type Engine,
  type SttRequest,
  type SttWorkerEvent,
} from '../../shared/stt'
import { liveConfig, modelFiles, whisperConfig } from './models'
import { concat, splitForWhisper } from './split'

const port = parentPort
if (!port) throw new Error('stt worker must be started as a worker thread')

export interface SttWorkerInit {
  engine: Engine
  modelsDir: string
}

/** Turns the audio of one recording into text. */
interface Session {
  audio(samples: Float32Array): void
  /** Returns the whole text. */
  finish(): string
}

const { engine, modelsDir } = workerData as SttWorkerInit
const send = (event: SttWorkerEvent) => port.postMessage(event)

function requireFiles(config: Parameters<typeof modelFiles>[0]) {
  const missing = modelFiles(config).find((file) => !fs.existsSync(file))
  if (missing) {
    throw new Error(`Missing speech model ${missing}. Run: pnpm models`)
  }
}

function liveSessions(): (id: string) => Session {
  const config = liveConfig(modelsDir)
  requireFiles(config)
  const recognizer = new OnlineRecognizer(config)
  // The model needs audio after the last word before it commits to it.
  const tail = new Float32Array(0.8 * SAMPLE_RATE)

  return (id) => {
    const stream = recognizer.createStream()
    let text = ''
    const accept = (samples: Float32Array) =>
      stream.acceptWaveform({ samples, sampleRate: SAMPLE_RATE })
    const decode = () => {
      while (recognizer.isReady(stream)) recognizer.decode(stream)
      return recognizer.getResult(stream).text.trim()
    }
    return {
      audio(samples) {
        accept(samples)
        const next = decode()
        if (next !== text) send({ type: 'text', id, text: (text = next) })
      },
      finish() {
        accept(tail)
        stream.inputFinished()
        return decode()
      },
    }
  }
}

function whisperSessions(): (id: string) => Session {
  const config = whisperConfig(modelsDir)
  requireFiles(config)
  const recognizer = new OfflineRecognizer(config)

  return () => {
    const chunks: Float32Array[] = []
    return {
      audio: (samples) => void chunks.push(samples),
      finish: () =>
        splitForWhisper(concat(chunks))
          .map((samples) => {
            const stream = recognizer.createStream()
            stream.acceptWaveform({ samples, sampleRate: SAMPLE_RATE })
            recognizer.decode(stream)
            return recognizer.getResult(stream).text.trim()
          })
          .filter(Boolean)
          .join(' '),
    }
  }
}

const open = engine === 'live' ? liveSessions() : whisperSessions()
let current: { id: string; session: Session } | undefined

function handle(request: SttRequest) {
  const { id } = request
  if (request.type === 'cancel') {
    if (current?.id === id) current = undefined
    return
  }
  // A new id replaces a recording whose window reloaded before stopping it.
  if (current?.id !== id) current = { id, session: open(id) }
  if (request.type === 'audio') {
    current.session.audio(new Float32Array(request.samples))
    return
  }
  const started = performance.now()
  const text = current.session.finish()
  current = undefined
  const decodeMs = Math.round(performance.now() - started)
  send({ type: 'done', id, text, decodeMs })
}

port.on('message', (request: SttRequest) => {
  try {
    handle(request)
  } catch (error) {
    current = undefined
    send({ type: 'error', id: request.id, message: String(error) })
  }
})

send({ type: 'ready' })
