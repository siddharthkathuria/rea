import { DogStage, tennisBall } from "../ui/dog3d.js";

export function openPark(canvas, breed) {
  const ball = tennisBall();
  const phase = { name: "idle", time: 0, from: 0, to: 0, home: 0 };
  let x = 0;
  const narrow = () => canvas.clientWidth < 760;
  const place = () => {
    phase.home = narrow() ? 0 : stage.halfWidth * 0.42;
  };

  function tick(dt) {
    if (!stage) return;
    const { dog } = stage;
    phase.time += dt;
    const run = (target) => {
      const gap = target - x;
      const step = Math.sign(gap) * Math.min(Math.abs(gap), 4.6 * dt);
      x += step;
      dog.walk(true);
      dog.face(Math.sign(gap || 1) * 1.4);
      return Math.abs(target - x) < 0.02;
    };
    if (phase.name === "fly") {
      const p = Math.min(1, phase.time / 0.75);
      ball.position.set(
        phase.from + (phase.to - phase.from) * p,
        0.17 + Math.sin(p * Math.PI) * 1.5,
        0.75,
      );
      ball.rotation.z -= dt * 12;
      const reach = Math.sign(phase.to - x) * 0.95;
      if (phase.time > 0.22) run(phase.to - reach);
      if (p === 1 && phase.time > 0.22 && run(phase.to - reach))
        Object.assign(phase, { name: "back", time: 0 });
    } else if (phase.name === "back") {
      const done = run(phase.home);
      const facing = Math.sign(phase.home - x || 1);
      ball.position.set(
        x + (done ? -0.4 : facing * 0.92),
        done ? 0.17 : 1.1,
        done ? 1.1 : 0.12,
      );
      if (done) {
        Object.assign(phase, { name: "idle", time: 0 });
        dog.walk(false);
        dog.face(0.42);
        dog.play("jump");
        ball.position.set(x - (narrow() ? 0.62 : 1.25), 0.17, 0.95);
      }
    }
    dog.root.position.x = x;
  }

  let stage;
  stage = new DogStage(canvas, { breed, view: 1.7, height: 1.28, tick });
  stage.scene.add(ball);
  const settle = () => {
    place();
    if (phase.name === "idle") {
      x = phase.home;
      stage.dog.root.position.x = x;
      ball.position.set(x - (narrow() ? 0.62 : 1.25), 0.17, 0.95);
    }
  };
  settle();
  stage.dog.face(0.42);
  new ResizeObserver(settle).observe(canvas);

  return {
    dog: stage.dog,
    lookAt(clientX, clientY) {
      const box = canvas.getBoundingClientRect();
      const dogX = box.x + box.width * (0.5 + x / stage.halfWidth / 2);
      stage.dog.look(
        (clientX - dogX) / 420,
        (box.y + box.height * 0.45 - clientY) / 420,
      );
    },
    fetch(target) {
      if (phase.name !== "idle") return;
      const edge = Math.min(stage.halfWidth - 1, narrow() ? 0.7 : 9);
      const to = Math.max(
        narrow() ? -edge : -0.2,
        Math.min(
          edge,
          target ??
            (narrow()
              ? Math.random() > 0.5
                ? edge
                : -edge
              : x > 1
                ? 0
                : edge),
        ),
      );
      if (stage.calm.matches) {
        stage.dog.play("bark");
        return;
      }
      Object.assign(phase, { name: "fly", time: 0, from: ball.position.x, to });
    },
    toWorld(clientX) {
      const box = canvas.getBoundingClientRect();
      return ((clientX - box.x) / box.width - 0.5) * 2 * stage.halfWidth;
    },
  };
}
