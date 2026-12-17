import { useSyncExternalStore } from 'react'
import { Accounts } from './accounts'
import { Chat } from './chat/chat'

const onHashChange = (listener: () => void) => {
  window.addEventListener('hashchange', listener)
  return () => window.removeEventListener('hashchange', listener)
}

/** The dictation demo, with the starter's accounts page kept at #accounts. */
export function App() {
  const hash = useSyncExternalStore(onHashChange, () => location.hash)
  return hash === '#accounts' ? <Accounts /> : <Chat />
}
