import type { IpcMain } from 'electron'
import {
  isEngine,
  STT_SEND_CHANNEL,
  STT_STATUS_CHANNEL,
  type SttRequest,
} from '../../shared/stt'
import type { IsAppPage } from '../app-page'
import type { SttClient } from './client'

// Five seconds; the renderer sends a tenth of one.
const MAX_CHUNK_BYTES = 5 * 16_000 * Float32Array.BYTES_PER_ELEMENT

function isRequest(value: unknown): value is SttRequest {
  if (typeof value !== 'object' || value === null) return false
  const { type, id, samples } = value as Record<string, unknown>
  if (typeof id !== 'string') return false
  if (type === 'stop' || type === 'cancel') return true
  return (
    type === 'audio' &&
    samples instanceof ArrayBuffer &&
    samples.byteLength % Float32Array.BYTES_PER_ELEMENT === 0 &&
    samples.byteLength <= MAX_CHUNK_BYTES
  )
}

export function registerSttIpc(
  ipcMain: Pick<IpcMain, 'handle' | 'on'>,
  client: SttClient,
  isAppPage: IsAppPage
): void {
  ipcMain.handle(STT_STATUS_CHANNEL, (event) => {
    if (!isAppPage(event)) throw new Error('Caller may not use speech')
    return client.status()
  })
  ipcMain.on(STT_SEND_CHANNEL, (event, engine: unknown, request: unknown) => {
    if (isAppPage(event) && isEngine(engine) && isRequest(request)) {
      client.send(engine, request)
    }
  })
}
