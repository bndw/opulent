import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type {
  DB_CALL_CHANNEL,
  DB_CHANGED_CHANNEL,
  DbApi,
  TableName,
} from '../shared/contract'
import type {
  STT_EVENT_CHANNEL,
  STT_SEND_CHANNEL,
  STT_STATUS_CHANNEL,
  SttApi,
  SttEvent,
} from '../shared/stt'

// A sandboxed preload cannot require local modules, so the channel names are
// repeated here and checked against the contract by type.
const CALL: typeof DB_CALL_CHANNEL = 'db:call'
const CHANGED: typeof DB_CHANGED_CHANNEL = 'db:changed'

const STT_STATUS: typeof STT_STATUS_CHANNEL = 'stt:status'
const STT_SEND: typeof STT_SEND_CHANNEL = 'stt:send'
const STT_EVENT: typeof STT_EVENT_CHANNEL = 'stt:event'

const api: DbApi = {
  call: (name, input) => ipcRenderer.invoke(CALL, name, input),
  onChange: (listener) => {
    const handler = (_event: IpcRendererEvent, tables: TableName[]) =>
      listener(tables)
    ipcRenderer.on(CHANGED, handler)
    return () => ipcRenderer.removeListener(CHANGED, handler)
  },
}

const stt: SttApi = {
  status: () => ipcRenderer.invoke(STT_STATUS),
  send: (engine, request) => ipcRenderer.send(STT_SEND, engine, request),
  onEvent: (listener) => {
    const handler = (_event: IpcRendererEvent, event: SttEvent) =>
      listener(event)
    ipcRenderer.on(STT_EVENT, handler)
    return () => ipcRenderer.removeListener(STT_EVENT, handler)
  },
}

contextBridge.exposeInMainWorld('db', api)
contextBridge.exposeInMainWorld('stt', stt)
