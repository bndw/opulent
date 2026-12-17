import path from 'node:path'

const threads = { provider: 'cpu', debug: 0 }
const featConfig = { sampleRate: 16_000, featureDim: 80 }

export function liveConfig(modelsDir: string) {
  const dir = path.join(
    modelsDir,
    'sherpa-onnx-nemotron-speech-streaming-en-0.6b-560ms-int8-2026-04-25'
  )
  return {
    featConfig,
    modelConfig: {
      transducer: {
        encoder: path.join(dir, 'encoder.int8.onnx'),
        decoder: path.join(dir, 'decoder.int8.onnx'),
        joiner: path.join(dir, 'joiner.int8.onnx'),
      },
      tokens: path.join(dir, 'tokens.txt'),
      numThreads: 2,
      ...threads,
    },
    decodingMethod: 'greedy_search',
    enableEndpoint: false,
  }
}

export function whisperConfig(modelsDir: string) {
  const dir = path.join(modelsDir, 'sherpa-onnx-whisper-base.en')
  return {
    featConfig,
    modelConfig: {
      whisper: {
        encoder: path.join(dir, 'base.en-encoder.int8.onnx'),
        decoder: path.join(dir, 'base.en-decoder.int8.onnx'),
      },
      tokens: path.join(dir, 'base.en-tokens.txt'),
      numThreads: 2,
      ...threads,
    },
  }
}

/** sherpa-onnx exits the process on a missing file, so look first. */
export function modelFiles(config: {
  modelConfig: { tokens: string; [part: string]: unknown }
}): string[] {
  const { transducer, whisper, tokens } = config.modelConfig
  return [tokens, ...Object.values((transducer ?? whisper) as object)]
}
