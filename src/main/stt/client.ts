import {
  ENGINES,
  type Engine,
  type SttEvent,
  type SttRequest,
  type SttStatus,
  type SttWorkerEvent,
} from '../../shared/stt'

export interface SttWorkerLike {
  postMessage(message: SttRequest): void
  on(event: 'message', listener: (message: SttWorkerEvent) => void): unknown
  on(event: 'error', listener: (error: unknown) => void): unknown
  on(event: 'exit', listener: (code: number) => void): unknown
}

export interface SttClient {
  status(): SttStatus
  send(engine: Engine, request: SttRequest): void
}

/** Runs each engine on its own thread, so one never stalls the other. */
export function openSttClient(
  spawn: (engine: Engine) => SttWorkerLike,
  onEvent: (event: SttEvent) => void
): SttClient {
  const status: SttStatus = {
    live: { state: 'loading' },
    whisper: { state: 'loading' },
  }

  const start = (engine: Engine) => {
    const worker = spawn(engine)
    let cause: unknown
    worker.on('message', (event) => {
      if (event.type === 'ready') status[engine] = { state: 'ready' }
      onEvent({ ...event, engine })
    })
    worker.on('error', (error) => (cause = error))
    worker.on('exit', (code) => {
      const message =
        cause instanceof Error ? cause.message : `Stopped with code ${code}`
      status[engine] = { state: 'failed', message }
      onEvent({ type: 'error', engine, message })
    })
    return worker
  }
  const workers = Object.fromEntries(
    ENGINES.map((engine) => [engine, start(engine)])
  ) as Record<Engine, SttWorkerLike>

  return {
    status: () => status,
    send: (engine, request) => workers[engine].postMessage(request),
  }
}
