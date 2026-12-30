class Mic extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Float32Array(1600);
    this.at = 0;
  }

  process([input]) {
    const channel = input[0];
    if (!channel) return true;
    for (const value of channel) {
      this.buffer[this.at] = value;
      this.at += 1;
      if (this.at === this.buffer.length) {
        this.port.postMessage(this.buffer.slice());
        this.at = 0;
      }
    }
    return true;
  }
}

registerProcessor("mic", Mic);
