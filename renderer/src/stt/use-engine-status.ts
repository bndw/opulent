import { useEffect, useState } from 'react'
import type { Engine, EngineStatus } from '../../../src/shared/stt'

export function useEngineStatus(engine: Engine): EngineStatus {
  const [status, setStatus] = useState<EngineStatus>({ state: 'loading' })
  useEffect(() => {
    let current = true
    const refresh = async () => {
      const all = await window.stt.status()
      if (current) setStatus(all[engine])
    }
    void refresh()
    const unsubscribe = window.stt.onEvent((event) => {
      const changed =
        event.type === 'ready' ||
        (event.type === 'error' && event.id === undefined)
      if (changed) void refresh()
    })
    return () => {
      current = false
      unsubscribe()
    }
  }, [engine])
  return status
}
