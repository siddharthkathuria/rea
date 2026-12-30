import * as THREE from "three";
import { pose, SIDE, turnFrame, TURNS } from "../core/turn.js";

const SIZE = 2.44;
const FLOOR = 598 / 640;
const urls = import.meta.glob("../assets/photo/*/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
const loader = new THREE.TextureLoader();
const cache = new Map();

function picture(id, name) {
  const key = `../assets/photo/${id}/${name}.webp`;
  if (!cache.has(key)) {
    const texture = loader.load(urls[key]);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    cache.set(key, texture);
  }
  return cache.get(key);
}

export class PhotoBody {
  constructor(root, id) {
    this.id = id;
    this.pop = 1;
    this.skin = new THREE.MeshBasicMaterial({
      transparent: true,
      alphaTest: 0.04,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const card = new THREE.PlaneGeometry(SIZE, SIZE);
    card.translate(0, SIZE * (FLOOR - 0.5), 0);
    this.card = new THREE.Mesh(card, this.skin);
    this.card.castShadow = true;
    this.body = new THREE.Group();
    this.body.add(this.card);
    root.add(this.body);
    this.frames = Array.from({ length: TURNS }, (_, index) =>
      picture(id, String(index).padStart(2, "0")),
    );
    this.poses = Object.fromEntries(
      ["sit", "sleep", "walk"].map((name) => [name, picture(id, name)]),
    );
    this.poses.side = this.frames[SIDE];
    this.show(this.frames[1], false);
  }

  show(texture, flip) {
    if (this.skin.map !== texture) {
      const first = !this.skin.map;
      this.skin.map = texture;
      if (first) this.skin.needsUpdate = true;
    }
    this.card.scale.x = flip ? -1 : 1;
  }

  update({ mood, gaze, yaw, time }, move, dt) {
    const { sit, sleep, walk } = mood;
    const angle =
      yaw + move.turn + gaze.x * 0.5 * (1 - walk) * (1 - sit) * (1 - sleep);
    const stride = time * 9;
    const held = pose({
      sit,
      sleep,
      walk,
      angle,
      stride,
      turning: move.turn !== 0,
    });
    const kind = held?.name === "side" ? "walk" : (held?.name ?? "stand");
    if (kind !== this.kind) {
      if (this.kind && kind !== "walk" && this.kind !== "walk") this.pop = 0;
      this.kind = kind;
    }
    if (held) this.show(this.poses[held.name], held.flip);
    else {
      this.frame = turnFrame(angle, this.frame);
      this.show(this.frames[this.frame], false);
    }
    this.pop = Math.min(1, this.pop + dt * 3.6);
    const settle = Math.sin(this.pop * Math.PI) * 0.09 * (1 - this.pop * 0.5);
    const breath = Math.sin(time * (sleep > 0.5 ? 1.5 : 2.6)) * 0.007;
    const chat = move.mouth > 0.2 ? move.mouth * 0.035 : 0;
    const squash = move.squash + settle - breath - chat;
    this.body.position.y =
      move.lift + Math.abs(Math.sin(stride)) * 0.045 * walk;
    this.body.rotation.z =
      -(move.roll * 0.7) - move.tilt * 0.2 * (Math.sin(angle) < 0 ? -1 : 1);
    this.body.scale.set(1 + squash * 0.5, 1 - squash, 1);
  }

  dispose() {
    this.card.geometry.dispose();
    this.skin.dispose();
  }
}
