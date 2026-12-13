"use client";

import { useEffect, useRef } from "react";

type Three = typeof import("three");

type Chip = { label: string; icon: React.ReactNode };

/**
 * The hero's robot, built in 3D from simple shapes: a glossy white hover-bot with a glass face and lime eyes.
 * It waves hello, blinks, follows the pointer with its head, and hovers. Given chips, a lime ring orbits its waist
 * and the chips ride it: bigger and lit at the front, faded and behind the robot at the back.
 * The host stays transparent until the first frame so the server-rendered pose can cover slow or unavailable WebGL.
 */
export function RobotModel({ className = "", chips = [], studio = false }: { className?: string; chips?: Chip[]; studio?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    let stop = () => {};
    let cancelled = false;
    const boot = () => Promise.all([import("three"), import("three/examples/jsm/environments/RoomEnvironment.js")])
      .then(([THREE, { RoomEnvironment }]) => {
        if (cancelled) return;
        const room = new RoomEnvironment();
        try {
          stop = start(THREE, host, room, studio);
        } finally {
          room.dispose();
        }
      })
      .catch(() => {});
    const nearby = studio && typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver(([entry], observer) => {
        if (!entry.isIntersecting || cancelled) return;
        observer.disconnect();
        void boot();
      }, { rootMargin: "200px" })
      : null;
    if (nearby) nearby.observe(host);
    else void boot();
    return () => {
      cancelled = true;
      nearby?.disconnect();
      stop();
    };
  }, [studio]);
  return (
    <div ref={ref} aria-hidden="true" className={`opacity-0 transition-opacity duration-1000 ${className}`}>
      {chips.map((c) => (
        <span
          key={c.label}
          data-chip
          className="orbit-chip pointer-events-none absolute left-0 top-0 hidden items-center gap-2 whitespace-nowrap rounded-full border border-cream/15 bg-night/75 py-1.5 pl-1.5 pr-3.5 backdrop-blur-md will-change-transform sm:flex"
        >
          <span className="orbit-chip-icon grid size-6 place-items-center rounded-full bg-lime/15 text-lime">{c.icon}</span>
          <span className="text-[13px] font-medium text-cream">{c.label}</span>
        </span>
      ))}
    </div>
  );
}

/** The robot's parts, so the animation can move them. */
function build(THREE: Three, studio: boolean) {
  const shell = new THREE.MeshPhysicalMaterial({ color: 0xf4f1ee, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x07070a, roughness: 0.05, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x2c2629, roughness: 0.35, metalness: 0.8 });
  const light = new THREE.MeshBasicMaterial({ color: 0xc6ff4d, toneMapped: false });
  const mesh = (geometry: import("three").BufferGeometry, material: import("three").Material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    return m;
  };

  const robot = new THREE.Group();

  // Body: a smooth egg, wide at the shoulders, with a lime light bar on the chest.
  const profile = [
    [0, -1],
    [0.32, -0.95],
    [0.58, -0.62],
    [0.71, -0.12],
    [0.69, 0.25],
    [0.55, 0.5],
    [0.26, 0.62],
    [0, 0.64],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const contour = studio ? new THREE.SplineCurve(profile).getPoints(48) : profile;
  robot.add(mesh(new THREE.LatheGeometry(contour, 64), shell));
  if (studio) {
    const bezel = mesh(new THREE.CapsuleGeometry(0.049, 0.29, 5, 16), metal, 0, 0.12, 0.69);
    bezel.rotation.z = Math.PI / 2;
    robot.add(bezel);
  }
  const bar = mesh(new THREE.CapsuleGeometry(studio ? 0.023 : 0.03, 0.26, 4, 12), light, 0, 0.12, studio ? 0.738 : 0.7);
  bar.rotation.z = Math.PI / 2;
  robot.add(bar);
  robot.add(mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.2, 24), metal, 0, 0.72, 0));

  // Arms float beside the body; each hangs from a pivot at the shoulder.
  const arm = (side: 1 | -1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.86, 0.32, 0);
    pivot.add(mesh(new THREE.CapsuleGeometry(0.15, 0.5, 8, 24), shell, 0, -0.4, 0), mesh(new THREE.SphereGeometry(0.09, 16, 16), metal));
    pivot.rotation.z = side * 0.16;
    robot.add(pivot);
    return pivot;
  };
  const arms = { left: arm(-1), right: arm(1) };

  // Head: a white helmet with a black glass face pushed through its front, lime eyes and a smile.
  const head = new THREE.Group();
  head.position.y = 1.45;
  const helmet = mesh(new THREE.SphereGeometry(0.75, 64, 48), shell);
  helmet.scale.set(1.18, 0.92, 1);
  const face = mesh(new THREE.SphereGeometry(0.75, 64, 48), glass, 0, -0.02, 0.2);
  face.scale.set(1, 0.68, 0.86);
  head.add(helmet, face);
  const eyes = ([-1, 1] as const).map((side) => {
    const eye = mesh(new THREE.CapsuleGeometry(0.065, 0.1, 6, 16), light, side * 0.26, 0.05, 0.79);
    eye.rotation.y = side * 0.32;
    head.add(eye);
    return eye;
  });
  const smile = mesh(new THREE.TorusGeometry(0.09, 0.018, 8, 32, Math.PI), light, 0, -0.17, 0.83);
  smile.rotation.z = Math.PI;
  head.add(smile);
  for (const side of [-1, 1]) {
    const ear = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 32), metal, side * 0.9, 0, 0);
    ear.rotation.z = Math.PI / 2;
    const ring = mesh(new THREE.TorusGeometry(0.15, 0.022, 8, 32), light, side * 0.975, 0, 0);
    ring.rotation.y = Math.PI / 2;
    head.add(ear, ring);
  }
  head.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.32, 12), metal, 0, 0.82, 0), mesh(new THREE.SphereGeometry(0.07, 16, 16), light, 0, 1, 0));
  robot.add(head);

  // Hover: a lime ring and light under the body (the soft glow around it is CSS, so it is never cut at the canvas edge).
  const ring = mesh(new THREE.TorusGeometry(0.2, 0.03, 8, 40), light, 0, -1.02, 0);
  ring.rotation.x = Math.PI / 2;
  const thrust = studio ? new THREE.PointLight(0xc6ff73, 1.5, 2.2) : new THREE.PointLight(0xa6ff00, 4, 3);
  thrust.position.y = -1.2;
  robot.add(ring, thrust);

  return { robot, head, arms, eyes };
}

function start(THREE: Three, host: HTMLDivElement, room: InstanceType<typeof import("three/examples/jsm/environments/RoomEnvironment.js").RoomEnvironment>, studio: boolean) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const paused = () => reduced.matches || document.documentElement.dataset.motion === "off";
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { antialias: true, alpha: true, powerPreference: "low-power" });
  if (!context) return () => {};
  let renderer: InstanceType<Three["WebGLRenderer"]>;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true });
  } catch {
    return () => {};
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  // Above the chips riding the back of the orbit, below the ones at the front.
  renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;z-index:10";

  const scene = new THREE.Scene();
  // The studio has a daylight key and a soft reflection from the aperture.
  // The sign-in scene keeps its original night lighting and pose.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(room, 0.04);
  scene.environment = environment.texture;
  pmrem.dispose();
  scene.environmentIntensity = studio ? 0.68 : 0.8;
  scene.add(new THREE.HemisphereLight(0xe6f2ee, studio ? 0x384038 : 0x08110f, studio ? 0.6 : 0.7));
  const key = new THREE.DirectionalLight(studio ? 0xfffef9 : 0xf2f7f4, studio ? 2.1 : 2);
  key.position.set(studio ? -3 : 3, 4, 5);
  const rim = new THREE.DirectionalLight(studio ? 0xe3fce9 : 0x4fb3a9, studio ? 3.5 : 3);
  rim.position.set(studio ? 4 : -4, 2, -3);
  scene.add(key, rim);

  const { robot, head, arms, eyes } = build(THREE, studio);
  scene.add(robot);

  // The orbit: a thin lime ring around the waist, tilted toward the camera, with a bead under each chip.
  const chips = [...host.querySelectorAll<HTMLElement>("[data-chip]")];
  const R = 1.55;
  const orbit = new THREE.Group();
  orbit.rotation.x = 0.28;
  const lime = { color: 0xa6ff00, transparent: true, toneMapped: false };
  const band = new THREE.Mesh(new THREE.TorusGeometry(R, 0.006, 6, 160), new THREE.MeshBasicMaterial({ ...lime, opacity: 0.6 }));
  const halo = new THREE.Mesh(new THREE.TorusGeometry(R, 0.035, 8, 160), new THREE.MeshBasicMaterial({ ...lime, opacity: 0.08, depthWrite: false }));
  band.rotation.x = halo.rotation.x = Math.PI / 2;
  const beads = chips.map(() => new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 12), new THREE.MeshBasicMaterial({ ...lime, opacity: 1 })));
  orbit.add(band, halo, ...beads);
  if (chips.length) scene.add(orbit);
  const spot = new THREE.Vector3();
  let w = 0;
  let h = 0;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0.7, 8);
  camera.lookAt(0, studio ? 0.68 : 0.62, 0);

  const pointer = { x: 0, y: 0 };
  const turn = { x: 0, y: 0 };
  const onMove = (e: PointerEvent) => {
    if (paused() || !visible || e.pointerType === "touch") return;
    const r = host.getBoundingClientRect();
    pointer.x = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2)));
    pointer.y = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height * 0.3)) / (window.innerHeight / 2)));
  };

  // Wave hello in the first few seconds; blink every few seconds.
  const ease = (a: number, b: number, t: number) => {
    const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };
  let blinkAt = 2.5;
  const clock = new THREE.Clock();
  // The robot's own clock only runs while motion is on, so "Pause motion" freezes it where it is.
  let t = 0;
  const draw = () => {
    const dt = Math.min(clock.getDelta(), 0.1);
    if (!paused()) {
      t += dt;
      turn.x += (pointer.x - turn.x) * 0.06;
      turn.y += (pointer.y - turn.y) * 0.06;
    }
    robot.position.y = Math.sin(t * 1.2) * 0.08;
    robot.rotation.y = studio ? -0.13 + turn.x * 0.18 : turn.x * 0.22;
    robot.rotation.z = (studio ? 0.065 : 0) + Math.sin(t * 0.8) * 0.025;
    head.rotation.y = turn.x * (studio ? 0.42 : 0.5);
    head.rotation.z = studio ? -0.085 : 0;
    head.rotation.x = turn.y * (studio ? 0.2 : 0.25);
    const lift = ease(0.3, 0.8, t) * (1 - ease(2.6, 3.2, t));
    arms.right.rotation.z = 0.16 + lift * (2.3 + 0.3 * Math.sin(t * 9));
    arms.left.rotation.z = -0.16 - Math.sin(t * 1.2 + 1) * 0.05;
    if (t > blinkAt + 0.14) blinkAt = t + 3 + Math.random() * 3;
    const open = t > blinkAt && t < blinkAt + 0.14 ? 0.12 : 1;
    eyes.forEach((e) => (e.scale.y = open));

    // One turn about every 24 seconds; the chip nearest the front is lit.
    orbit.position.y = -0.3 + robot.position.y;
    beads.forEach((b, i) => {
      const a = t * 0.26 + i * (Math.PI / 2) + 0.6;
      b.position.set(Math.cos(a) * R, 0, Math.sin(a) * R);
    });
    orbit.updateMatrixWorld();
    const depth = beads.map((b) => (spot.copy(b.position).applyMatrix4(orbit.matrixWorld).z / R + 1) / 2);
    const front = depth.indexOf(Math.max(...depth));
    chips.forEach((el, i) => {
      spot.copy(beads[i].position).applyMatrix4(orbit.matrixWorld).project(camera);
      const k = depth[i];
      el.style.transform = `translate(${((spot.x + 1) / 2) * w}px, ${((1 - spot.y) / 2) * h}px) translate(-50%, -150%) scale(${0.8 + k * 0.25})`;
      el.style.opacity = (0.3 + k * 0.7).toFixed(3);
      el.style.zIndex = k > 0.5 ? "20" : "5";
      el.dataset.lit = String(i === front);
    });
    renderer.render(scene, camera);
  };

  const resize = () => {
    w = host.clientWidth;
    h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Keep the whole robot in frame whatever the box's shape.
    camera.position.z = 8 * Math.max(1, 0.78 / camera.aspect);
    camera.updateProjectionMatrix();
    if (paused()) draw();
  };

  // Don't keep a GPU frame loop alive for a still or hidden sculpture.
  let visible = true;
  let frame = 0;
  const loop = () => {
    draw();
    frame = requestAnimationFrame(loop);
  };
  const wake = () => {
    if (paused() || !visible || document.hidden || !host.dataset.ready || context.isContextLost()) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else if (!frame) frame = requestAnimationFrame(loop);
  };
  const seen = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    wake();
  });
  const sized = new ResizeObserver(resize);

  resize();
  if (!paused()) draw();
  host.appendChild(canvas);
  host.style.opacity = "1";
  host.dataset.ready = "true";
  seen.observe(host);
  sized.observe(host);
  const onLost = () => {
    delete host.dataset.ready;
    host.style.opacity = "0";
    wake();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("motionchange", wake);
  reduced.addEventListener("change", wake);
  document.addEventListener("visibilitychange", wake);
  wake();

  return () => {
    delete host.dataset.ready;
    host.style.opacity = "0";
    cancelAnimationFrame(frame);
    seen.disconnect();
    sized.disconnect();
    canvas.removeEventListener("webglcontextlost", onLost);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("motionchange", wake);
    reduced.removeEventListener("change", wake);
    document.removeEventListener("visibilitychange", wake);
    scene.traverse((o) => {
      const m = o as import("three").Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        (m.material as import("three").Material).dispose();
      }
    });
    environment.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}
