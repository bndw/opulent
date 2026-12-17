import { systemPreferences, type Session } from 'electron'
import { isSamePage } from './app-page'

/** Lets the app page use the microphone, and nothing use anything else. */
export function allowMicrophone(session: Session, pageUrl: string): void {
  session.setPermissionRequestHandler(
    async (_contents, permission, callback, details) => {
      const audioOnly =
        permission === 'media' &&
        'mediaTypes' in details &&
        details.mediaTypes?.every((type) => type === 'audio') === true
      if (!audioOnly || !isSamePage(details.requestingUrl, pageUrl)) {
        callback(false)
        return
      }
      callback(
        process.platform !== 'darwin' ||
          (await systemPreferences.askForMediaAccess('microphone'))
      )
    }
  )
}
