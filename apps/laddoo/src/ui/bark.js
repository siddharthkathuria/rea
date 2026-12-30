import { patterns } from "../core/bark.js";

const clips = import.meta.glob("../assets/barks/*.mp3", {
  eager: true,
  query: "?url",
  import: "default",
});

const bytes = async (url) => {
  if (!url.startsWith("data:")) return (await fetch(url)).arrayBuffer();
  const raw = atob(url.slice(url.indexOf(",") + 1));
  return Uint8Array.from(raw, (letter) => letter.charCodeAt(0)).buffer;
};

export class Bark {
  constructor(breed) {
    this.breed = breed;
    this.on = true;
    this.until = 0;
    this.played = 0;
    this.sounds = new Map();
  }

  load(breed) {
    if (!this.sounds.has(breed))
      this.sounds.set(
        breed,
        bytes(clips[`../assets/barks/${breed}.mp3`]).then((data) =>
          this.context.decodeAudioData(data),
        ),
      );
    return this.sounds.get(breed);
  }

  async play(kind = "reply") {
    if (!this.on || (kind !== "alert" && Date.now() < this.until)) return false;
    const pattern = patterns[kind];
    this.context ??= new AudioContext();
    this.until = Date.now() + (pattern.at(-1).at + 0.6) * 1000;
    try {
      const sound = await this.load(this.breed);
      if (this.context.state === "suspended")
        await Promise.race([
          this.context.resume(),
          new Promise((done) => setTimeout(done, 300)),
        ]);
      if (this.context.state !== "running" || !this.on) return false;
      this.gain?.disconnect();
      this.gain = this.context.createGain();
      this.gain.connect(this.context.destination);
      const start = this.context.currentTime + 0.02;
      for (const { at, pitch, volume } of pattern) {
        const source = this.context.createBufferSource();
        const gain = this.context.createGain();
        source.buffer = sound;
        source.playbackRate.value = pitch * (0.98 + Math.random() * 0.04);
        gain.gain.value = volume;
        source.connect(gain).connect(this.gain);
        source.start(start + at);
      }
      this.played += 1;
      return true;
    } catch {
      this.sounds.delete(this.breed);
      return false;
    }
  }

  mute(muted) {
    this.on = !muted;
    if (muted) this.gain?.disconnect();
  }
}
