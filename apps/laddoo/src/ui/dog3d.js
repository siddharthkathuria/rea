import * as THREE from "three";
import { dogById } from "../core/dogs.js";
import { PhotoBody } from "./photodog.js";

const ease = (t) => t * t * (3 - 2 * t);
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const damp = (from, to, rate, dt) =>
  from + (to - from) * (1 - Math.exp(-rate * dt));

const fur = (color, extra = {}) =>
  new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.78,
    sheen: 0.7,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(color).lerp(new THREE.Color("#ffffff"), 0.55),
    ...extra,
  });
const ball = new THREE.SphereGeometry(1, 40, 28);

function blob(material, scale, position, rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(ball, material);
  mesh.scale.set(...scale);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.castShadow = true;
  return mesh;
}

function pivot(position, ...children) {
  const group = new THREE.Group();
  group.position.set(...position);
  group.add(...children);
  return group;
}

function earShape(width, height, tip) {
  const shape = new THREE.Shape();
  shape.moveTo(-width, 0);
  shape.bezierCurveTo(
    -width * 1.05,
    height * 0.5,
    -tip,
    height * 0.95,
    0,
    height,
  );
  shape.bezierCurveTo(tip, height * 0.95, width * 1.05, height * 0.5, width, 0);
  shape.quadraticCurveTo(0, -height * 0.16, -width, 0);
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelSize: 0.045,
    bevelThickness: 0.045,
    bevelSegments: 6,
    curveSegments: 24,
  });
}

const earStyles = {
  half: {
    size: [0.19, 0.42, 0.06],
    at: [0.33, 0.4, -0.02],
    turn: [0.1, 0.25, -0.62],
    fold: 1.9,
  },
  tall: {
    size: [0.21, 0.56, 0.09],
    at: [0.3, 0.42, -0.04],
    turn: [-0.08, 0.2, -0.36],
  },
  point: {
    size: [0.17, 0.34, 0.03],
    at: [0.3, 0.46, 0],
    turn: [-0.05, 0.2, -0.4],
  },
  fold: {
    size: [0.17, 0.32, 0.05],
    at: [0.4, 0.4, 0.06],
    turn: [1.9, 0.5, -0.7],
  },
  drop: {
    size: [0.21, 0.56, 0.14],
    at: [0.47, 0.32, 0.02],
    turn: [0.35, 0.35, -2.75],
  },
};

function buildEar(dog, side, material, inner) {
  const style = earStyles[dog.ear];
  const [width, height, tip] = style.size;
  const holder = new THREE.Group();
  if (style.fold) {
    const base = new THREE.Mesh(
      earShape(width, height * 0.62, width * 0.8),
      material,
    );
    const flap = new THREE.Mesh(
      earShape(width * 0.86, height * 0.55, tip),
      material,
    );
    flap.position.set(0, height * 0.5, 0.05);
    flap.rotation.x = style.fold;
    holder.add(base, flap);
  } else {
    holder.add(new THREE.Mesh(earShape(width, height, tip), material));
    if (dog.ear === "tall" || dog.ear === "point") {
      const lining = new THREE.Mesh(
        earShape(width * 0.55, height * 0.68, tip * 0.6),
        inner,
      );
      lining.position.set(0, height * 0.08, 0.06);
      holder.add(lining);
    }
  }
  holder.traverse((part) => {
    part.castShadow = true;
  });
  holder.rotation.set(
    style.turn[0],
    style.turn[1] * side,
    style.turn[2] * side,
  );
  return pivot([style.at[0] * side, style.at[1], style.at[2]], holder);
}

function buildTail(dog, material, tip) {
  const root = new THREE.Group();
  if (dog.tail === "nub") {
    root.add(blob(material, [0.13, 0.13, 0.17], [0, 0.02, -0.06]));
    return { root, joints: [root] };
  }
  const plan = {
    curl: { count: 16, step: 0.052, bend: 0.27, thick: 0.092 },
    straight: { count: 16, step: 0.056, bend: -0.035, thick: 0.085 },
    plume: { count: 8, step: 0.11, bend: 0.4, thick: 0.2 },
  }[dog.tail];
  const joints = [];
  let parent = root;
  for (let index = 0; index < plan.count; index += 1) {
    const joint = new THREE.Group();
    joint.position.y = index ? plan.step : 0;
    joint.rotation.x = index
      ? plan.bend
      : dog.tail === "straight"
        ? -0.95
        : -0.5;
    const size =
      plan.thick *
      (dog.tail === "plume" ? 1 - Math.abs(index - 4) * 0.1 : 1 - index * 0.03);
    joint.add(
      blob(
        index > plan.count * 0.72 ? tip : material,
        [size, Math.max(size, plan.step * 0.95), size],
        [0, plan.step / 2, 0],
      ),
    );
    parent.add(joint);
    parent = joint;
    joints.push(joint);
  }
  return { root, joints };
}

function buildHead(dog, skins) {
  const { coat, belly, patch, dark, eye, shine, pink } = skins;
  const head = new THREE.Group();
  const reach = dog.muzzle;
  head.add(blob(coat, [0.6, 0.55, 0.54], [0, 0.12, 0]));
  head.add(
    blob(
      dog.mask ? patch : belly,
      [0.32, 0.24, 0.2 + 0.16 * reach],
      [0, -0.09, 0.34 + 0.1 * reach],
    ),
  );
  for (const side of [1, -1]) {
    head.add(
      blob(
        dog.mask ? patch : dog.blaze || dog.fluff ? belly : coat,
        [0.3, 0.27, 0.28],
        [0.24 * side, -0.08, 0.2],
      ),
    );
    head.add(
      blob(
        dog.mask ? patch : belly,
        [0.17, 0.14, 0.16],
        [0.11 * side, -0.1, 0.44 + 0.2 * reach],
      ),
    );
  }
  if (dog.blaze)
    head.add(blob(belly, [0.11, 0.42, 0.3], [0, 0.23, 0.27], [-0.35, 0, 0]));
  if (dog.fluff) {
    for (let index = 0; index < 14; index += 1) {
      const angle = (index / 14) * Math.PI * 2;
      head.add(
        blob(
          belly,
          [0.2, 0.24, 0.17],
          [Math.cos(angle) * 0.5, Math.sin(angle) * 0.44 - 0.02, -0.12],
          [0, 0, angle - Math.PI / 2],
        ),
      );
    }
  }
  head.add(blob(dark, [0.105, 0.078, 0.07], [0, 0.02, 0.55 + 0.26 * reach]));
  head.add(
    blob(shine, [0.03, 0.014, 0.012], [-0.025, 0.066, 0.6 + 0.26 * reach]),
  );

  const jaw = pivot(
    [0, -0.18, 0.28 + 0.1 * reach],
    blob(
      dog.mask ? patch : belly,
      [0.17, 0.07, 0.2 + 0.06 * reach],
      [0, -0.01, 0.1],
    ),
    blob(pink, [0.085, 0.022, 0.17], [0, 0.045, 0.17 + 0.04 * reach]),
  );
  head.add(jaw);

  const lids = [];
  for (const side of [1, -1]) {
    if (dog.ear === "half" && side === 1 && !dog.blaze)
      head.add(blob(patch, [0.17, 0.2, 0.12], [0.25, 0.18, 0.42]));
    const socket = pivot(
      [0.235 * side, 0.15, 0.475],
      blob(eye, [0.088, 0.108, 0.06], [0, 0, 0]),
      blob(shine, [0.03, 0.034, 0.014], [0.026, 0.042, 0.052]),
      blob(shine, [0.014, 0.016, 0.01], [-0.03, -0.034, 0.05]),
    );
    socket.rotation.y = 0.4 * side;
    lids.push(socket);
    const brow = blob(
      dog.mask ? patch : belly,
      [0.055, 0.026, 0.02],
      [0.2 * side, 0.335, 0.455],
      [-0.4, 0.3 * side, 0.2 * -side],
    );
    head.add(socket, brow);
  }
  const ears = [
    buildEar(
      dog,
      1,
      dog.mask ? patch : dog.blaze || dog.fluff ? coat : patch,
      pink,
    ),
    buildEar(
      dog,
      -1,
      dog.mask ? patch : dog.blaze || dog.fluff ? coat : patch,
      pink,
    ),
  ];
  head.add(...ears);
  return { head, jaw, lids, ears };
}

export class Dog {
  constructor(id) {
    this.root = new THREE.Group();
    this.time = Math.random() * 10;
    this.gaze = { x: 0, y: 0, tx: 0, ty: 0 };
    this.yaw = 0.5;
    this.targetYaw = 0.5;
    this.action = null;
    this.mood = { wag: 1, sit: 0, sleep: 0, walk: 0, mouth: 0 };
    this.want = { sit: 0, sleep: 0, walk: 0 };
    this.nextBlink = 2;
    this.setBreed(id);
  }

  setBreed(id) {
    const dog = dogById(id);
    this.dog = dog;
    this.parts?.body.traverse((node) => {
      if (node.geometry && node.geometry !== ball) node.geometry.dispose();
      node.material?.dispose?.();
    });
    this.photo?.dispose();
    this.photo = null;
    this.parts = null;
    this.root.clear();
    if (dog.photo) {
      this.photo = new PhotoBody(this.root, id);
      return;
    }
    const skins = {
      coat: fur(dog.coat),
      belly: fur(dog.belly),
      patch: fur(dog.patch),
      dark: new THREE.MeshPhysicalMaterial({
        color: "#1b1517",
        roughness: 0.32,
        clearcoat: 0.7,
      }),
      eye: new THREE.MeshPhysicalMaterial({
        color: "#20130f",
        roughness: 0.12,
        clearcoat: 1,
      }),
      shine: new THREE.MeshBasicMaterial({ color: "#ffffff" }),
      pink: new THREE.MeshStandardMaterial({
        color: "#ee8d92",
        roughness: 0.6,
      }),
      collar: new THREE.MeshStandardMaterial({
        color: dog.collar,
        roughness: 0.5,
      }),
      gold: new THREE.MeshStandardMaterial({
        color: "#f3c33c",
        roughness: 0.25,
        metalness: 0.6,
      }),
    };
    const legHeight = 0.5 * dog.leg;
    const half = 0.46 * dog.length;
    const wide = 0.36 * dog.girth;
    const body = new THREE.Group();
    const torso = pivot(
      [0, legHeight + 0.26, 0],
      blob(skins.coat, [wide, 0.36 * dog.girth, half + 0.16], [0, 0, 0]),
      blob(
        skins.coat,
        [wide * 1.02, 0.4 * dog.girth, 0.38],
        [0, 0.05, half * 0.62],
      ),
      blob(
        skins.coat,
        [wide * 1.02, 0.37 * dog.girth, 0.36],
        [0, 0.01, -half * 0.62],
      ),
      blob(
        skins.belly,
        [wide * 0.76, 0.36 * dog.girth, 0.3],
        [0, -0.01, half * 0.62 + 0.13],
      ),
    );
    if (dog.ear === "half")
      torso.add(
        blob(
          skins.patch,
          [wide * 0.8, 0.22, 0.3],
          [0.05, 0.19 * dog.girth, -0.12],
        ),
      );
    if (dog.fluff)
      for (let index = 0; index < 9; index += 1)
        torso.add(
          blob(
            skins.belly,
            [0.17, 0.22, 0.16],
            [
              Math.sin(index * 2.4) * 0.24,
              0.02 - (index % 3) * 0.13,
              half * 0.62 + 0.24,
            ],
          ),
        );

    const legs = [];
    for (const [side, end] of [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ]) {
      const paw =
        dog.blaze || dog.ear === "half" || dog.fluff
          ? skins.belly
          : dog.mask
            ? skins.coat
            : skins.patch;
      const leg = pivot(
        [side * wide * 0.62, legHeight + 0.12, end * half * 0.72],
        blob(
          skins.coat,
          [0.135, legHeight * 0.62 + 0.12, 0.15],
          [0, -legHeight * 0.42, 0],
        ),
        blob(paw, [0.15, 0.1, 0.19], [0, -legHeight - 0.03, 0.05]),
      );
      leg.userData = { side, end };
      legs.push(leg);
    }

    const tail = buildTail(
      dog,
      skins.coat,
      dog.ear === "half" ? skins.belly : skins.coat,
    );
    tail.root.position.set(0, legHeight + 0.44, -half - 0.06);

    const { head, jaw, lids, ears } = buildHead(dog, skins);
    const neckHeight = legHeight + 0.86;
    const neck = pivot(
      [0, neckHeight - 0.24, half * 0.74],
      blob(skins.coat, [0.3, 0.32, 0.29], [0, -0.03, -0.03]),
    );
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.31, 0.052, 14, 48),
      skins.collar,
    );
    collar.rotation.x = Math.PI / 2 + 0.22;
    collar.position.set(0, -0.04, 0.01);
    const tag = new THREE.Mesh(
      new THREE.CylinderGeometry(0.082, 0.082, 0.028, 28),
      skins.gold,
    );
    tag.rotation.x = Math.PI / 2 - 0.2;
    tag.position.set(0, -0.2, 0.34);
    if (!dog.fluff) neck.add(collar);
    neck.add(tag);
    head.position.set(0, 0.36, 0.12);
    neck.add(head);

    body.add(torso, ...legs, tail.root, neck);
    this.root.add(body);
    this.parts = { body, torso, legs, tail, neck, head, jaw, lids, ears };
    this.base = {
      neck: neck.position.clone(),
      torso: torso.position.y,
      tail: tail.root.position.clone(),
      legHeight,
      half,
      tailBend: tail.joints.map((joint) => joint.rotation.x),
    };
  }

  look(x, y) {
    this.gaze.tx = clamp(x, -1, 1);
    this.gaze.ty = clamp(y, -1, 1);
  }

  face(angle) {
    this.targetYaw = angle;
  }

  walk(on) {
    this.want.walk = on ? 1 : 0;
    if (on) {
      this.want.sit = 0;
      this.want.sleep = 0;
    }
  }

  play(name) {
    if (name === "sleep") {
      this.want.sleep = 1;
      this.want.sit = 0;
      this.action = null;
      return;
    }
    this.want.sleep = 0;
    if (name === "sit") {
      this.want.sit = 1;
      this.action = null;
      return;
    }
    this.want.sit = 0;
    const length = {
      jump: 0.8,
      spin: 1.1,
      dance: 2.2,
      bark: 0.8,
      talk: 1.6,
      tilt: 1.4,
    }[name];
    if (length) this.action = { name, at: 0, length };
  }

  update(dt) {
    const { mood, want, gaze, base } = this;
    this.time += dt;
    const t = this.time;
    for (const key of ["sit", "sleep", "walk"])
      mood[key] = damp(mood[key], want[key], 7, dt);
    gaze.x = damp(gaze.x, gaze.tx, 8, dt);
    gaze.y = damp(gaze.y, gaze.ty, 8, dt);
    this.yaw = damp(this.yaw, this.targetYaw, 7, dt);

    let lift = 0;
    let turn = 0;
    let roll = 0;
    let mouth = 0.12 + 0.05 * Math.sin(t * 5);
    let wag = 1;
    let squash = 0;
    let tilt = 0;
    if (this.action) {
      const act = this.action;
      act.at += dt;
      const p = clamp(act.at / act.length, 0, 1);
      const arc = Math.sin(p * Math.PI);
      if (act.name === "jump") {
        const hop = clamp((p - 0.18) / 0.64, 0, 1);
        lift = Math.sin(hop * Math.PI) * 0.62;
        squash =
          p < 0.18
            ? Math.sin((p / 0.18) * Math.PI) * 0.12
            : p > 0.82
              ? Math.sin(((p - 0.82) / 0.18) * Math.PI) * 0.1
              : 0;
        mouth = 0.5;
        wag = 2;
      }
      if (act.name === "spin") {
        turn = ease(p) * Math.PI * 2;
        lift = Math.abs(Math.sin(p * Math.PI * 3)) * 0.12;
        wag = 2;
      }
      if (act.name === "dance") {
        lift = Math.abs(Math.sin(act.at * 9)) * 0.13;
        roll = Math.sin(act.at * 9) * 0.13 * arc;
        turn = Math.sin(act.at * 4.5) * 0.35 * arc;
        wag = 2.4;
        mouth = 0.45;
      }
      if (act.name === "bark") {
        const beat = Math.max(0, Math.sin(act.at * 16));
        mouth = beat * 0.75;
        lift = beat * 0.05;
      }
      if (act.name === "talk")
        mouth = 0.14 + Math.abs(Math.sin(act.at * 13)) * 0.3 * arc;
      if (act.name === "tilt") {
        tilt = 0.42 * Math.min(1, arc * 1.6);
        wag = 0.3;
        mouth = 0;
      }
      if (p >= 1) this.action = null;
    }

    if (this.photo) {
      this.photo.update(this, { lift, turn, roll, mouth, squash, tilt }, dt);
      return;
    }
    const { body, torso, legs, tail, neck, head, jaw, lids, ears } = this.parts;
    const { sit, sleep, walk } = mood;
    const down = sleep * base.legHeight * 0.86;
    const breath = Math.sin(t * (sleep > 0.5 ? 1.5 : 2.6)) * 0.014;
    const stride = t * 11;
    body.position.y = lift - down + Math.abs(Math.sin(stride)) * 0.05 * walk;
    body.rotation.y = this.yaw + turn;
    body.rotation.z = roll;
    body.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);

    torso.rotation.x = -0.62 * sit * (1 - sleep);
    torso.position.y = base.torso - 0.1 * sit * base.legHeight * 2;
    torso.scale.y = 1 + breath;
    neck.position.set(
      0,
      base.neck.y +
        (0.16 * sit - 0.06 * sleep) +
        breath +
        Math.sin(stride * 2) * 0.02 * walk,
      base.neck.z - 0.1 * sit,
    );

    for (const leg of legs) {
      const { side, end } = leg.userData;
      const swing =
        Math.sin(stride + (side * end > 0 ? 0 : Math.PI)) * 0.62 * walk;
      const rest = end > 0 ? 0 : -1.15 * sit * (1 - sleep);
      leg.rotation.x = swing + rest + (end > 0 ? -1.42 : -1.3) * sleep;
      leg.position.y =
        base.legHeight +
        0.12 -
        (end < 0 ? 0.3 * sit * base.legHeight * 2 * (1 - sleep) : 0);
      leg.position.z =
        end * base.half * 0.72 + (end < 0 ? 0.12 * sit : -0.06 * sit);
      leg.position.y += down * 0.16;
    }

    tail.root.position.set(
      0,
      base.tail.y -
        0.34 * sit * (1 - sleep) * Math.max(0.5, base.legHeight * 2),
      base.tail.z + 0.05 * sit,
    );
    const beat = Math.sin(t * (6 + 5 * wag)) * (1 - sleep * 0.92);
    tail.joints.forEach((joint, index) => {
      joint.rotation.z = beat * (index ? 0.04 : 0.42) * Math.min(1.5, wag);
    });
    if (this.dog.tail === "nub") tail.root.rotation.y = beat * 0.7;

    head.rotation.set(
      -gaze.y * 0.34 * (1 - sleep) + 0.36 * sleep + 0.05 * Math.sin(t * 1.3),
      gaze.x * 0.62 * (1 - sleep) - this.yaw * 0.62 * (1 - sleep) * (1 - walk),
      tilt + Math.sin(t * 0.9) * 0.03,
    );
    jaw.rotation.x = mouth * (1 - sleep);
    this.nextBlink -= dt;
    if (this.nextBlink < -0.13) this.nextBlink = 1.6 + Math.random() * 3.4;
    const open = Math.min(this.nextBlink < 0 ? 0.08 : 1, 1 - sleep * 0.93);
    for (const lid of lids) lid.scale.y = damp(lid.scale.y, open, 38, dt);
    ears.forEach((ear, index) => {
      ear.rotation.x =
        -lift * 0.7 +
        Math.sin(t * 2.1 + index) * 0.025 -
        Math.sin(stride * 2) * 0.12 * walk;
    });
  }
}

export function tennisBall(radius = 0.17) {
  const group = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({
    color: "#d3ea2b",
    roughness: 0.95,
  });
  const seam = new THREE.MeshStandardMaterial({
    color: "#fdfff0",
    roughness: 0.8,
  });
  const points = Array.from({ length: 120 }, (_, index) => {
    const a = (index / 120) * Math.PI * 2;
    return new THREE.Vector3(
      Math.cos(a) + 0.36 * Math.cos(3 * a),
      Math.sin(a) - 0.36 * Math.sin(3 * a),
      1.1 * Math.sin(2 * a),
    )
      .normalize()
      .multiplyScalar(radius);
  });
  group.add(
    blob(skin, [radius, radius, radius], [0, 0, 0]),
    new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(points, true),
        160,
        radius * 0.07,
        8,
        true,
      ),
      seam,
    ),
  );
  return group;
}

export class DogStage {
  constructor(
    canvas,
    { breed = "laddoo", view = 1.35, height = 1.02, ground = true, tick } = {},
  ) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.22;
    this.renderer.shadowMap.enabled = true;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(24, 1, 0.1, 60);
    this.view = view;
    this.aim = height;
    this.tick = tick;
    this.dog = new Dog(breed);
    this.scene.add(this.dog.root);
    this.scene.add(new THREE.HemisphereLight("#eaf5ff", "#b7a58a", 1.9));
    const sun = new THREE.DirectionalLight("#fff3dc", 2.7);
    sun.position.set(-3.2, 5.5, 4.4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, {
      left: -6,
      right: 6,
      top: 4,
      bottom: -3,
    });
    sun.shadow.radius = 7;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun);
    const back = new THREE.DirectionalLight("#cfe8ff", 1.3);
    back.position.set(3, 3, -4);
    this.scene.add(back);
    if (ground) {
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(40, 14),
        new THREE.ShadowMaterial({ color: "#12331f", opacity: 0.32 }),
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      this.scene.add(floor);
    }
    this.calm = matchMedia("(prefers-reduced-motion: reduce)");
    this.shown = true;
    this.last = 0;
    this.frame = this.frame.bind(this);
    this.resizer = new ResizeObserver(() => this.resize());
    this.resizer.observe(canvas);
    this.watcher = new IntersectionObserver(([entry]) => {
      this.shown = entry.isIntersecting;
      this.start();
    });
    this.watcher.observe(canvas);
    document.addEventListener("visibilitychange", () => this.start());
    this.resize();
    this.start();
  }

  resize() {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    if (!width || !height) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    const distance =
      this.view / Math.tan((this.camera.fov * Math.PI) / 360) / 1;
    this.camera.position.set(0, this.aim + distance * 0.13, distance);
    this.camera.lookAt(0, this.aim, 0);
    this.camera.updateProjectionMatrix();
    this.halfWidth = this.view * this.camera.aspect;
    this.draw(0);
  }

  start() {
    if (this.running || !this.shown || document.hidden) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this.frame);
  }

  frame(now) {
    if (!this.shown || document.hidden) {
      this.running = false;
      return;
    }
    const dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000));
    this.last = now;
    this.draw(this.calm.matches && !this.dog.action ? dt * 0.12 : dt);
    requestAnimationFrame(this.frame);
  }

  draw(dt) {
    this.tick?.(dt);
    this.dog.update(dt);
    this.renderer.render(this.scene, this.camera);
  }

  portrait(id, size = 320, yaw = 0.42) {
    const before = this.dog.dog.id;
    this.dog.setBreed(id);
    this.dog.yaw = this.dog.targetYaw = yaw;
    this.dog.look(0, 0);
    this.dog.nextBlink = 2;
    for (let index = 0; index < 60; index += 1) this.dog.update(0.03);
    this.dog.nextBlink = 2;
    this.dog.update(0.2);
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(size, size, false);
    this.camera.aspect = 1;
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
    const url = this.canvas.toDataURL("image/webp", 0.9);
    this.dog.setBreed(before);
    this.resize();
    return url;
  }
}
