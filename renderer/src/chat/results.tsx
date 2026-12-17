import { useRef } from 'react'
import { CloseIcon } from './icons'

interface Result {
  model: string
  inDemo?: string
  wordsWrong: string
  firstWords: string
  wait: string
  memory: string
}

// Measured 2026-12-16 with sherpa-onnx 2.0.4, int8 models, 2 CPU threads, on
// an AMD Ryzen AI 9 HX PRO 370. Speech: LibriSpeech dev-clean-2.
const RESULTS: Result[] = [
  {
    model: 'Nemotron 560 ms',
    inDemo: 'Live',
    wordsWrong: '1.5%',
    firstWords: '1.3 s',
    wait: '0.13 s',
    memory: '1.1 GB',
  },
  {
    model: 'Zipformer + punctuation',
    wordsWrong: '1.9%',
    firstWords: '1.2 s',
    wait: '0.04 s',
    memory: '0.3 GB',
  },
  {
    model: 'Nemotron 160 ms',
    wordsWrong: '2.3%',
    firstWords: '1.0 s',
    wait: '0.36 s',
    memory: '1.1 GB',
  },
  {
    model: 'Kroko',
    wordsWrong: '2.6%',
    firstWords: '1.5 s',
    wait: '0.01 s',
    memory: '0.3 GB',
  },
  {
    model: 'Whisper base.en',
    inDemo: 'Today',
    wordsWrong: '3.3%',
    firstWords: 'After stop',
    wait: '3.6 s',
    memory: '0.9 GB',
  },
]

export function Results() {
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button
        type="button"
        className="results-button"
        onClick={() => dialog.current?.showModal()}
      >
        Results
      </button>
      <dialog
        ref={dialog}
        className="results"
        aria-labelledby="results-title"
        onClick={(event) => {
          // The backdrop belongs to the dialog element itself.
          if (event.target === dialog.current) dialog.current.close()
        }}
      >
        <div className="results-body">
          <form method="dialog">
            <h1 id="results-title">
              Live got fewer words wrong than Whisper, with almost no wait
            </h1>
            <button aria-label="Close">
              <CloseIcon />
            </button>
          </form>
          <p>
            Every model heard the same 12 recordings, about 48 seconds each,
            with one person talking.
          </p>
          <div className="results-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Model</th>
                  <th scope="col">Words wrong</th>
                  <th scope="col">First words</th>
                  <th scope="col">Wait after stop</th>
                  <th scope="col">Memory</th>
                </tr>
              </thead>
              <tbody>
                {RESULTS.map((result) => (
                  <tr key={result.model} data-in-demo={Boolean(result.inDemo)}>
                    <th scope="row">
                      {result.model}
                      {result.inDemo && <small>{result.inDemo}</small>}
                    </th>
                    <td>{result.wordsWrong}</td>
                    <td>{result.firstWords}</td>
                    <td>{result.wait}</td>
                    <td>{result.memory}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul>
            <li>
              Whisper’s wait grows with the recording: 0.4 s for 7 seconds of
              speech, 13.7 s for 3 minutes.
            </li>
            <li>
              In Live the message lands when you press Send. The short wait only
              delays its last words.
            </li>
            <li>
              Parakeet was too slow to score. Its 240 ms version could not keep
              up with speech.
            </li>
            <li>
              The speech was clean audiobook reading on a fast laptop. Expect
              casual dictation and slower machines to do worse.
            </li>
          </ul>
        </div>
      </dialog>
    </>
  )
}
