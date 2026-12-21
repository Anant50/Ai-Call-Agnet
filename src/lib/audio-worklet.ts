export const AUDIO_WORKLET_PROCESSOR_NAME = "voxdeskk-pcm16-worklet";

/**
 * Generates an AudioWorkletProcessor script URL modeled on realtime PCM16 + RMS volume streaming
 * (1600-sample frames, continuous Int16Array chunks + smoothed volume telemetry).
 */
export function createPcm16WorkletBlobUrl(chunkSize = 1600): string {
  const source = `
class VoxdeskkPcm16Worklet extends AudioWorkletProcessor {
  constructor() {
    super();
    this.N = ${chunkSize};
    this.buffer = new Int16Array(this.N);
    this.writeIndex = 0;
    this.volWindow = new Float32Array(2);
    this.volIdx = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0] || input[0].length === 0) {
      return true;
    }
    const channel = input[0];
    let sqSum = 0;
    for (let i = 0; i < channel.length; i++) {
      const sample = channel[i];
      sqSum += sample * sample;
      const clamped = Math.max(-1, Math.min(1, sample * 1.4));
      this.buffer[this.writeIndex++] = clamped < 0 ? clamped * 32768 : clamped * 32767;
      if (this.writeIndex >= this.N) {
        const rms = Math.sqrt(sqSum / (i + 1));
        this.volWindow[this.volIdx] = rms;
        this.volIdx = (this.volIdx + 1) % this.volWindow.length;
        let avg = 0;
        for (let k = 0; k < this.volWindow.length; k++) avg += this.volWindow[k];
        avg /= this.volWindow.length;
        const copy = this.buffer.slice();
        this.port.postMessage(
          { event: "chunk", data: { pcm16: copy.buffer, volume: rms, avgVolume: avg } },
          [copy.buffer]
        );
        this.writeIndex = 0;
      }
    }
    return true;
  }
}
registerProcessor("${AUDIO_WORKLET_PROCESSOR_NAME}", VoxdeskkPcm16Worklet);
`;
  const blob = new Blob([source], { type: "application/javascript" });
  return URL.createObjectURL(blob);
}

/**
 * Encodes captured PCM16 frames directly into a standard RIFF WAV Blob (<1ms, zero container lag).
 */
export function encodePcm16ToWavBlob(chunks: Int16Array[], sampleRate: number): Blob {
  let totalSamples = 0;
  for (const c of chunks) totalSamples += c.length;
  const dataByteLength = totalSamples * 2;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataByteLength, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM linear
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  for (const chunk of chunks) {
    for (let i = 0; i < chunk.length; i++) {
      view.setInt16(offset, chunk[i], true);
      offset += 2;
    }
  }

  return new Blob([buffer], { type: "audio/wav" });
}
