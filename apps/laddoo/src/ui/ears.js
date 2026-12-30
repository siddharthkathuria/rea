const rate = 16000;
const level = (chunk) =>
  Math.sqrt(
    chunk.reduce((sum, value) => sum + value * value, 0) / chunk.length,
  );

export class Phrases {
  constructor({ quiet = 0.9, limit = 14, onPhrase, onLevel }) {
    Object.assign(this, { quiet, limit, onPhrase, onLevel });
    this.noise = 0.006;
    this.reset();
  }

  reset() {
    this.chunks = [];
    this.before = [];
    this.silence = 0;
    this.spoken = 0;
    this.talking = false;
  }

  push(chunk) {
    const loud = level(chunk);
    const seconds = chunk.length / rate;
    this.onLevel?.(loud);
    const voice = loud > Math.max(0.011, this.noise * 2.6);
    if (!voice) this.noise = this.noise * 0.96 + loud * 0.04;
    if (!this.talking) {
      this.before.push(chunk);
      if (this.before.length * seconds > 0.4) this.before.shift();
      if (!voice) return;
      this.talking = true;
      this.chunks = this.before;
      this.before = [];
      this.spoken = seconds;
      this.silence = 0;
      return;
    }
    this.chunks.push(chunk);
    if (voice) {
      this.spoken += seconds;
      this.silence = 0;
    } else this.silence += seconds;
    if (
      this.silence >= this.quiet ||
      this.chunks.length * seconds >= this.limit
    )
      this.finish();
  }

  finish() {
    const { chunks, spoken } = this;
    this.reset();
    if (spoken < 0.2) return;
    const audio = new Float32Array(
      chunks.reduce((sum, chunk) => sum + chunk.length, 0),
    );
    let at = 0;
    for (const chunk of chunks) {
      audio.set(chunk, at);
      at += chunk.length;
    }
    this.onPhrase(audio);
  }
}

export class Ears {
  constructor({ onProgress, onLevel } = {}) {
    this.onProgress = onProgress;
    this.onLevel = onLevel;
    this.jobs = new Map();
    this.next = 0;
    this.deaf = () => false;
  }

  hear(audio) {
    if (!this.worker) {
      this.worker = new Worker(new URL("./voice-worker.js", import.meta.url), {
        type: "module",
      });
      this.worker.onmessage = ({ data }) => {
        if (data.progress !== undefined) {
          this.onProgress?.(data.progress);
          return;
        }
        const job = this.jobs.get(data.id);
        this.jobs.delete(data.id);
        if (data.error) job?.reject(new Error(data.error));
        else job?.resolve(data.text);
      };
    }
    const id = (this.next += 1);
    return new Promise((resolve, reject) => {
      this.jobs.set(id, { resolve, reject });
      this.worker.postMessage({ id, audio });
    });
  }

  async open(onPhrase) {
    this.close();
    const ticket = (this.ticket = Symbol("mic"));
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
      },
    });
    if (this.ticket !== ticket) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    const context = new AudioContext({ sampleRate: rate });
    const phrases = new Phrases({ onPhrase, onLevel: this.onLevel });
    this.mic = { stream, context };
    await context.audioWorklet.addModule(new URL("/mic.js", location.origin));
    if (this.ticket !== ticket) return;
    const node = new AudioWorkletNode(context, "mic");
    node.port.onmessage = ({ data }) => {
      if (this.ticket !== ticket) return;
      if (this.deaf()) phrases.reset();
      else phrases.push(data);
    };
    context.createMediaStreamSource(stream).connect(node);
  }

  close() {
    this.ticket = null;
    this.mic?.stream.getTracks().forEach((track) => track.stop());
    this.mic?.context.close();
    this.mic = null;
  }
}
