// Downloads the speech models into models/, keeping only the files in use.
import { spawnSync } from 'node:child_process'
import { createWriteStream, existsSync, mkdirSync, mkdtempSync } from 'node:fs'
import { copyFile, rename, rm } from 'node:fs/promises'
import path from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

const RELEASES =
  'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models'
const MODELS = {
  'sherpa-onnx-nemotron-speech-streaming-en-0.6b-560ms-int8-2026-04-25': [
    'encoder.int8.onnx',
    'decoder.int8.onnx',
    'joiner.int8.onnx',
    'tokens.txt',
    'test_wavs/0.wav',
  ],
  'sherpa-onnx-whisper-base.en': [
    'base.en-encoder.int8.onnx',
    'base.en-decoder.int8.onnx',
    'base.en-tokens.txt',
    'test_wavs/0.wav',
  ],
}

const root = path.resolve(import.meta.dirname, '..', 'models')
mkdirSync(root, { recursive: true })

for (const [name, files] of Object.entries(MODELS)) {
  const target = path.join(root, name)
  if (existsSync(target)) {
    console.log(`${name}: already here`)
    continue
  }
  const work = mkdtempSync(path.join(root, '.download-'))
  try {
    console.log(`${name}: downloading`)
    const archive = path.join(work, 'model.tar.bz2')
    const response = await fetch(`${RELEASES}/${name}.tar.bz2`)
    if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`)
    await pipeline(Readable.fromWeb(response.body), createWriteStream(archive))
    const tar = spawnSync('tar', ['-xjf', 'model.tar.bz2'], {
      cwd: work,
      stdio: 'inherit',
    })
    if (tar.status !== 0) throw new Error(`${name}: could not unpack`)

    // Moved into place last, so an interrupted run leaves nothing half done.
    const keep = path.join(work, 'keep')
    for (const file of files) {
      mkdirSync(path.dirname(path.join(keep, file)), { recursive: true })
      await copyFile(path.join(work, name, file), path.join(keep, file))
    }
    await rename(keep, target)
    console.log(`${name}: ready`)
  } finally {
    await rm(work, { recursive: true, force: true })
  }
}
