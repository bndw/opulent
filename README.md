# Live dictation demo

A desktop chat app that shows your words in the message box while you are still
talking. Press Send and the message is there, with no loading state.

It sits next to the usual approach, where you record first and wait for a
transcript, so you can feel the difference. Both run entirely on your machine.

## Run it

You need Node 22.12 or later, pnpm and a microphone.

```
pnpm install
pnpm dev
```

The first start downloads about 800 MB of speech models into `models/`. They
are too large for git. Unpacking them needs `tar` with bzip2 support.

So far this has only been run on Linux, with recorded speech as the microphone.

## Try it

Switch between the two modes at the top of the window:

- **Live** streams text into the box as you talk.
- **Today** shows a waveform while you talk, then transcribes after you press
  Send.

| To                              | Do this                             |
| ------------------------------- | ----------------------------------- |
| Start dictating                 | Click the mic, or press Ctrl+D (⌘D) |
| Send                            | Press Enter or click the arrow      |
| Stop and edit the text first    | Click the check mark                |
| Take over by typing (Live only) | Start typing                        |
| Throw the recording away        | Press Esc                           |

Each dictated message shows how long its text took to arrive after Send.

## Results

Every model transcribed the same 12 recordings, about 48 seconds each, with one
person talking.

| Model                       | Words wrong | First words | Wait after stop | Memory |
| --------------------------- | ----------- | ----------- | --------------- | ------ |
| **Nemotron 560 ms (Live)**  | 1.5%        | 1.3 s       | 0.13 s          | 1.1 GB |
| Zipformer + punctuation     | 1.9%        | 1.2 s       | 0.04 s          | 0.3 GB |
| Nemotron 160 ms             | 2.3%        | 1.0 s       | 0.36 s          | 1.1 GB |
| Kroko                       | 2.6%        | 1.5 s       | 0.01 s          | 0.3 GB |
| **Whisper base.en (Today)** | 3.3%        | After stop  | 3.6 s           | 0.9 GB |

Whisper's wait grows with the length of the recording. In Live, the message
lands when you press Send, and the short wait only delays its last words.

The recordings are clean audiobook speech (LibriSpeech dev-clean-2), run on an
AMD Ryzen AI 9 HX PRO 370 with two threads per model. Expect casual dictation
and slower machines to do worse.

## How it works

1. The window captures the microphone at 16 kHz and sends 100 ms chunks to the
   main process.
2. The main process passes them to the speech engine in use. Each engine has
   its own worker thread, so neither can freeze the app or the other engine.
3. Live sends back the text so far whenever it changes. Whisper waits for the
   end, then transcribes in pieces of up to 28 seconds, because it cannot take
   more than 30 at once.

Both engines run through
[sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) on the CPU.

| Path                       | What is there                               |
| -------------------------- | ------------------------------------------- |
| `renderer/src/chat/`       | Chat window, message box, results panel     |
| `renderer/src/stt/`        | Microphone capture                          |
| `renderer/public/`         | Audio worklet that cuts the 100 ms chunks   |
| `src/main/stt/`            | Speech workers and model settings           |
| `src/shared/stt.ts`        | Messages between the window and the engines |
| `scripts/fetch-models.mjs` | Model download                              |

To try another live model, change its folder and files in
`src/main/stt/models.ts` and `scripts/fetch-models.mjs`.

## Commands

| Command          | Does                                         |
| ---------------- | -------------------------------------------- |
| `pnpm dev`       | Runs the app, fetching the models if needed  |
| `pnpm models`    | Only fetches the models                      |
| `pnpm test`      | Runs the tests; speech tests need the models |
| `pnpm lint`      | Lints                                        |
| `pnpm typecheck` | Checks types                                 |
| `pnpm build`     | Builds the app                               |
| `pnpm run pack`  | Packages the last build into `release/`      |

A packaged app does not include the models. Copy `models/` into the app's data
folder, which is `~/.config/opulent/` on Linux and
`~/Library/Application Support/opulent/` on macOS.

## Credits

Built on [ethanmick/opulent](https://github.com/ethanmick/opulent), an
Electron, TypeScript and SQLite starter. Its database layer is still here but
the demo does not use it.

The live model is NVIDIA's
[Nemotron Speech Streaming](https://huggingface.co/nvidia/nemotron-speech-streaming-en-0.6b),
under the NVIDIA Open Model License. Read that license before shipping the model
in a product.

## License

MIT
