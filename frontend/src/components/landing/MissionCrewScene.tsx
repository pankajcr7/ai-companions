"use client";

import { useEffect, useId, useRef } from "react";
import type * as Three from "three";
import type { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

type SceneState = { stage: number; playing: boolean };
const stations = [
  { x: -3.52, z: 0.18, lift: 0.88, yaw: 0.37, roll: -0.09 },
  { x: 0, z: -0.67, lift: 0.68, yaw: -0.04, roll: 0.035 },
  { x: 3.52, z: -0.02, lift: 0.80, yaw: -0.27, roll: 0.1 },
];
const stops = [
  { x: -2.7, z: 0.97 },
  { x: 0.19, z: 0.50 },
  { x: 2.95, z: 1.02 },
];

function makeRoom(T: typeof Three, RoundedBox: typeof RoundedBoxGeometry) {
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-6, 6, 2, -2, 0.1, 50);
  camera.position.set(0, 6.30, 12);
  camera.lookAt(0, 0.29, 0);

  const table = new T.Group();
  const slab = new T.Group();
  table.rotation.y = -0.12;
  table.add(slab);
  scene.add(table);
  scene.add(new T.HemisphereLight(0xffffff, 0x48433e, 1.15));
  for (const [x, y, z, color, power] of [
    [-4, 7, 3, 0xfffaf0, 2.7], [4, 3, -4, 0xd9e6f2, 3.5],
  ]) {
    const lamp = new T.DirectionalLight(color, power);
    lamp.position.set(x, y, z);
    scene.add(lamp);
  }

  const finish = (color: number, roughness: number, metalness: number) =>
    new T.MeshStandardMaterial({ color, roughness, metalness });
  const ceramic = new T.MeshPhysicalMaterial({
    color: 0xe6e5de, roughness: 0.26, metalness: 0.22, clearcoat: 0.78,
  });
  const glass = new T.MeshPhysicalMaterial({
    color: 0x0c1013, roughness: 0.17, metalness: 0.27, clearcoat: 1,
  });
  const alloy = finish(0x636968, 0.32, 0.72);
  const graphite = finish(0x292c2d, 0.46, 0.53);
  const rubber = finish(0x16181a, 0.68, 0.11);
  const inlay = finish(0x77776e, 0.49, 0.59);
  const paper = finish(0xe8e1cc, 0.83, 0);
  const ochre = finish(0xb48a51, 0.57, 0.34);
  const sphere = new T.SphereGeometry(1, 40, 24);

  function mesh(parent: Three.Object3D, geo: Three.BufferGeometry, mat: Three.Material, x = 0, y = 0, z = 0) {
    const item = new T.Mesh(geo, mat);
    item.position.set(x, y, z);
    parent.add(item);
    return item;
  }
  function box(parent: Three.Object3D, width: number, height: number, depth: number, radius: number,
               mat: Three.Material, x = 0, y = 0, z = 0) {
    const geometry = radius ? new RoundedBox(width, height, depth, 3, radius) : new T.BoxGeometry(width, height, depth);
    return mesh(parent, geometry, mat, x, y, z);
  }
  function oval(parent: Three.Object3D, width: number, height: number, depth: number,
                mat: Three.Material, x = 0, y = 0, z = 0) {
    const item = mesh(parent, sphere, mat, x, y, z);
    item.scale.set(width, height, depth);
    return item;
  }

  // Mill the top and its exposed layers from the same clipped-corner outline.
  function plate(width: number, depth: number, thickness: number, bottom: number, bevel: number, mat: Three.Material) {
    const w = width / 2, d = depth / 2, cut = 0.43;
    const profile = new T.Shape();
    profile.moveTo(-w + cut, -d);
    for (const [x, y] of [[w-cut,-d],[w,-d+cut],[w,d-cut],[w-cut,d],[-w+cut,d],[-w,d-cut],[-w,-d+cut]]) {
      profile.lineTo(x, y);
    }
    profile.closePath();
    const geometry = new T.ExtrudeGeometry(profile, {
      depth: thickness, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2,
    });
    geometry.rotateX(-Math.PI / 2);
    mesh(slab, geometry, mat, 0, bottom, 0);
  }
  plate(10.68, 3.1, 0.16, -0.31, 0.026, graphite);
  plate(10.70, 3.13, 0.032, -0.17, 0.007, alloy);
  plate(10.80, 3.22, 0.12, -0.135, 0.016, finish(0x373b3a, 0.52, 0.57));
  for (const side of [-1, 1]) {
    box(slab, 1.06, 0.24, 2.14, 0.07, rubber, side * 3.6, -0.41, 0.03);
    for (const z of [-1.30, 1.30]) {
      mesh(slab, new T.CylinderGeometry(0.054, 0.054, 0.012, 20), alloy, side * 4.85, 0.009, z);
      box(slab, 0.057, 0.006, 0.011, 0, rubber, side * 4.85, 0.017, z).rotation.y = side * 0.64;
    }
  }

  // A machined transport track joins all three places on the same work surface.
  const route = [[-4.48, 0.97], [-2.7, 0.97], [-1.02, 0.50], [1.25, 0.50], [2.95, 1.02], [4.42, 1.02]];
  for (let i = 1; i < route.length; i++) {
    const [x0,z0] = route[i-1], [x1,z1] = route[i];
    const link = box(slab, Math.hypot(x1-x0,z1-z0), 0.008, 0.025, 0,
      inlay, (x0+x1)/2, 0.009, (z0+z1)/2);
    link.rotation.y = -Math.atan2(z1-z0,x1-x0);
  }
  for (let i = 0; i < 17; i++) {
    const major = i % 4 === 0;
    box(slab, 0.014, 0.007, major ? 0.13 : 0.066, 0, inlay, -1.15 + i * 0.14, 0.009, 1.34);
  }

  // Printed contact shadows keep the small feet and hovering shells grounded.
  const ink = document.createElement("canvas");
  ink.width = ink.height = 64;
  const pen = ink.getContext("2d")!;
  const radial = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  radial.addColorStop(0, "rgba(0,0,0,.88)");
  radial.addColorStop(0.48, "rgba(0,0,0,.56)");
  radial.addColorStop(1, "rgba(0,0,0,0)");
  pen.fillStyle = radial;
  pen.fillRect(0, 0, 64, 64);
  const shadowMap = new T.CanvasTexture(ink);
  const shadow = new T.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false });
  function footprint(parent: Three.Object3D, x: number, y: number, z: number, w: number, d: number) {
    const item = mesh(parent, new T.PlaneGeometry(w, d), shadow, x, y, z);
    item.rotation.x = -Math.PI / 2;
  }
  footprint(slab, 0.05, -0.55, 0.18, 12.1, 4.25);

  const crew = stations.map(({ x, z, yaw, roll }, index) => {
    const place = new T.Group(), body = new T.Group();
    place.position.set(x, 0, z);
    body.rotation.set(-0.06, yaw, roll);
    place.add(body);
    table.add(place);
    footprint(place, 0.15, 0.017, -0.04, 2.09, 1.22);
    const eyes = new T.MeshBasicMaterial({ color: 0xffe9be, toneMapped: false });
    if (index === 0) {
      oval(body, 0.72, 0.68, 0.66, ceramic);
      oval(body, 0.55, 0.32, 0.32, glass, 0, 0.02, 0.44);
      for (const side of [-1,1]) {
        oval(body, 0.135, 0.26, 0.24, alloy, side*0.66, -0.03, 0);
        oval(body, 0.112, 0.055, 0.035, eyes, side*0.191, 0.052, 0.738).rotation.z = -side * 0.13;
      }
      box(body, 0.041, 0.26, 0.041, 0, alloy, 0, 0.70, -0.12);
      oval(body, 0.078, 0.078, 0.078, ochre, 0, 0.86, -0.12);
      oval(body, 0.27, 0.10, 0.25, graphite, 0, -0.626);
    } else if (index === 1) {
      box(body, 1.20, 0.95, 1, 0.24, ceramic);
      box(body, 0.95, 0.44, 0.17, 0.13, glass, 0, 0.055, 0.498);
      for (const side of [-1,1]) {
        box(body, 0.16, 0.39, 0.57, 0.079, alloy, side*0.63, -0.09, 0.013);
        box(body, 0.08, 0.18, 0.054, 0.028, eyes, side*0.17, 0.05, 0.591);
        box(body, 0.26, 0.183, 0.46, 0.077, rubber, side*0.32, -0.46, 0.015);
      }
      box(body, 0.50, 0.13, 0.65, 0.056, alloy, 0, 0.461, 0.005);
      for (const notch of [-0.16,0,0.16]) box(body, 0.067, 0.019, 0.13, 0.009, graphite, notch, 0.53, 0.14);
    } else {
      oval(body, 0.68, 0.60, 0.59, ceramic).rotation.z = 0.12;
      oval(body, 0.41, 0.40, 0.22, graphite, 0, 0.01, 0.42);
      oval(body, 0.34, 0.33, 0.15, glass, 0, 0.01, 0.543);
      mesh(body, new T.TorusGeometry(0.193, 0.016, 12, 48), eyes, 0, 0.016, 0.667);
      oval(body, 0.066, 0.066, 0.026, eyes, -0.016, 0.024, 0.695);
      for (const side of [-1,1]) {
        box(body, 0.18, 0.54, 0.42, 0.083, alloy, side*0.63, -0.075, -0.054).rotation.z = side*0.29;
      }
      oval(body, 0.22, 0.1, 0.222, graphite, 0, -0.57);
    }
    return { place, body, eyes };
  });

  // The handoff is a physical folder with a title block, three lines and an ochre corner tab.
  const folder = new T.Group();
  table.add(folder);
  box(folder, 1.03, 0.055, 0.7, 0.026, ochre, 0, 0.03);
  box(folder, 0.29, 0.045, 0.12, 0.02, ochre, -0.31, 0.035, -0.36);
  box(folder, 0.91, 0.042, 0.62, 0.018, paper, 0.01, 0.077, 0.012);
  box(folder, 0.29, 0.009, 0.074, 0, graphite, -0.19, 0.102, -0.16);
  for (const [z, width] of [[-0.03,0.63],[0.06,0.53],[0.15,0.35]]) {
    box(folder, width, 0.008, 0.018, 0, alloy, -0.33 + width/2, 0.102, z);
  }
  box(folder, 0.10, 0.009, 0.09, 0, ochre, 0.32, 0.103, -0.15);
  return { scene, camera, slab, crew, folder, shadowMap };
}

function TableProof({ stage }: { stage: number }) {
  const id = useId().replace(/:/g, "");
  const fill = (name: string) => `url(#${id}-${name})`;
  const shellSize = { transform: "scale(var(--ac-proof-scale, 1))", transformOrigin: "0 35px" };
  const [folderX, folderY] = [[260,151],[465,139],[666,174]][stage];
  return (
    <svg viewBox="0 0 900 250" preserveAspectRatio="xMidYMid meet" focusable="false">
      <defs>
        <linearGradient id={`${id}-top`} x2="1" y2="1" gradientUnits="objectBoundingBox">
          <stop stopColor="#626663"/><stop offset=".48" stopColor="#414745"/><stop offset="1" stopColor="#303534"/>
        </linearGradient>
        <linearGradient id={`${id}-edge`}><stop stopColor="#484d4c"/><stop offset=".54" stopColor="#272b2b"/><stop offset="1" stopColor="#161a1a"/></linearGradient>
        <radialGradient id={`${id}-shell`} cx="32%" cy="20%" r="86%">
          <stop stopColor="#fffef5"/><stop offset=".42" stopColor="#deded6"/><stop offset=".75" stopColor="#a5acab"/><stop offset="1" stopColor="#646e70"/>
        </radialGradient>
        <linearGradient id={`${id}-metal`} x2=".8" y2="1"><stop stopColor="#e2e5db"/><stop offset=".33" stopColor="#7d8888"/><stop offset="1" stopColor="#3d4343"/></linearGradient>
        <linearGradient id={`${id}-glass`} x2=".4" y2="1"><stop stopColor="#6a7271"/><stop offset=".46" stopColor="#202629"/><stop offset="1" stopColor="#0d1011"/></linearGradient>
        <radialGradient id={`${id}-shadow`}><stop stopColor="#080909" stopOpacity=".85"/><stop offset="1" stopColor="#080909" stopOpacity="0"/></radialGradient>
      </defs>
      <ellipse cx="465" cy="202" rx="399" ry="33" fill={fill("shadow")}/>
      <path d="m105 160 65 5v19l-15 6-49-4zm551 33 66 4v22l-14 5-52-3z" fill="#191d1c"/>
      <path d="m39 132 43-27 54-18 673 35 51 12 3 23-46 31-54 23-671-41-47-16z" fill={fill("edge")}/>
      <path d="m39 132 43-29 53-24 674 36 51 14 4 12-48 31-53 22-671-41-47-15z" fill={fill("top")} stroke="#818681" strokeWidth="1.5"/>
      <path d="m46 145 46 15 671 41 57-24 43-28" stroke="#838782" strokeWidth="1.5" fill="none"/>
      <g fill="none" stroke="#96988a" strokeWidth="1.8">
        <path d="m104 139 156 12 97-19 194 12 115 30 101 7"/>
        <path d="m388 164 0 5m9-5v3m9-2v3m9-3v3m9-3v5m9-4v3m9-2v3m9-2v3m9-3v5"/>
      </g>
      <g fill={fill("shadow")}><ellipse cx="199" cy="133" rx="65" ry="17"/><ellipse cx="463" cy="118" rx="58" ry="13"/><ellipse cx="699" cy="163" rx="61" ry="17"/></g>
      <g transform={`translate(192 ${stage===0?78:84}) rotate(-6)`}>
        <g style={shellSize}>
        <path d="m-2-35-1-19" stroke="#a2a6a0" strokeWidth="3"/><circle cy="-55" cx="-3" r="5" fill="#d4b584"/>
        <ellipse cy="39" rx="17" ry="7" fill="#373c3c"/>
        <ellipse cx="0" cy="-1" rx="45" ry="43" fill={fill("shell")}/>
        <ellipse cx="-40" cy="3" rx="8" ry="17" fill={fill("metal")}/>
        <ellipse cx="4" cy="5" rx="33" ry="20" fill={fill("glass")}/>
        <path d="m-12 5 9-2m12-1 9-2" stroke={stage===0?"#ffdda0":"#dbe0d7"} strokeWidth="6" strokeLinecap="round"/>
        </g>
      </g>
      <g transform={`translate(454 ${stage===1?74:81}) rotate(3)`}>
        <g style={shellSize}>
        <g fill="#242928"><rect x="-24" y="25" width="17" height="11" rx="4"/><rect x="13" y="25" width="17" height="11" rx="4"/></g>
        <rect x="-38" y="-30" width="78" height="62" rx="16" fill={fill("shell")}/>
        <path d="M-28-24q6-6 14-6h40q10 0 13 8" fill="none" stroke="#f5f4e9" strokeWidth="2"/>
        <rect x="-16" y="-34" width="35" height="8" rx="3" fill={fill("metal")}/>
        <rect x="-44" y="-8" width="9" height="23" rx="4" fill={fill("metal")}/>
        <rect x="37" y="-8" width="8" height="23" rx="4" fill={fill("metal")}/>
        <rect x="-29" y="-9" width="59" height="26" rx="8" fill={fill("glass")}/>
        <path d="M-10-1v8M11-1v8" stroke={stage===1?"#ffdda0":"#dbe0d7"} strokeWidth="4.5" strokeLinecap="round"/>
        </g>
      </g>
      <g transform={`translate(690 ${stage===2?110:116}) rotate(6)`}>
        <g style={shellSize}>
        <ellipse cy="36" rx="14" ry="6" fill="#303534"/>
        <ellipse rx="41" ry="38" fill={fill("shell")}/>
        <path d="m-37-8-7 21q-1 6 4 7l8-5zm76 0 6 17q2 7-3 9l-7-2z" fill={fill("metal")}/>
        <ellipse cx="-4" cy="6" rx="25" ry="25" fill="#6e7676"/><ellipse cx="-5" cy="7" rx="21" ry="21" fill={fill("glass")}/>
        <circle cx="-6" cy="7" r="12" stroke={stage===2?"#ffdda0":"#dbe0d7"} strokeWidth="2" fill="none"/><circle cx="-8" cy="6" r="4" fill={stage===2?"#ffdda0":"#dbe0d7"}/>
        </g>
      </g>
      <g transform={`translate(${folderX} ${folderY}) matrix(.89 .13 -.63 .48 0 0)`}>
        <path d="M-31-20h16l3 4h44v38h-63z" fill="#bc945e" stroke="#413b32" strokeWidth="1.8"/>
        <rect x="-27" y="-15" width="53" height="33" rx="1.5" fill="#eae4ce"/>
        <path d="M-22-9h17" stroke="#464842" strokeWidth="3"/><path d="M-22-2h35m-35 5H6m-28 5H0" fill="none" stroke="#787a70" strokeWidth="1.5"/>
        <path d="M16-11h6v6h-6z" fill="#bd9760"/>
      </g>
    </svg>
  );
}

export function MissionCrewScene({ stage, playing }: SceneState) {
  const host = useRef<HTMLDivElement>(null);
  const state = useRef({ stage, playing });
  const redraw = useRef<(() => void) | null>(null);
  useEffect(() => {
    state.current = { stage, playing };
    redraw.current?.();
  }, [stage, playing]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let cancelled = false;
    let stop = () => {};
    async function mount() {
      const [T, { RoundedBoxGeometry }, { RoomEnvironment }] = await Promise.all([
        import("three"),
        import("three/addons/geometries/RoundedBoxGeometry.js"),
        import("three/addons/environments/RoomEnvironment.js"),
      ]);
      if (cancelled || !el) return;
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "low-power" });
      if (!context) return;
      const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
      const room = makeRoom(T, RoundedBoxGeometry);
      function lightStudio() {
        const studio = new RoomEnvironment();
        const generator = new T.PMREMGenerator(renderer);
        const lightMap = generator.fromScene(studio, 0.06);
        generator.dispose();
        studio.dispose();
        room.scene.environment = lightMap.texture;
        return lightMap;
      }
      let lightMap = lightStudio();
      room.scene.environmentIntensity = 0.56;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.04;
      renderer.setClearColor(0x000000, 0);
      el.appendChild(canvas);

      const reduce = matchMedia("(prefers-reduced-motion: reduce)");
      const warm = new T.Color(0xffdda0), cool = new T.Color(0xc9cec6);
      let frame = 0, visible = false, lost = false, spread = 1;
      let position = state.current.stage, from = position, target = position, started = 0;

      function render(time: number) {
        frame = 0;
        if (!el || lost || !visible || document.hidden || !el.clientWidth || !el.clientHeight) return;
        const { stage, playing } = state.current;
        const still = reduce.matches || document.documentElement.dataset.motion === "off";
        if (target !== stage) {
          from = position;
          target = stage;
          started = time;
        }
        const progress = still || from === target ? 1 : Math.min(1, (time-started) / 740);
        position = from + (target-from) * (progress*progress*(3-2*progress));
        const lo = Math.floor(position), hi = Math.ceil(position), mix = position-lo;
        const x = T.MathUtils.lerp(stops[lo].x, stops[hi].x, mix);
        const z = T.MathUtils.lerp(stops[lo].z, stops[hi].z, mix);
        room.folder.position.set(x*spread, 0.02 + Math.sin(mix*Math.PI)*0.18, z);
        room.folder.rotation.y = -0.22 + Math.sin(position*Math.PI)*0.20;
        room.crew.forEach(({ body, eyes }, i) => {
          const station = stations[i], attention = Math.max(0, 1-Math.abs(position-i));
          const bob = playing && !still ? Math.sin(time*0.0037+i)*0.034 : 0;
          body.position.y = station.lift + attention*(0.11+bob);
          body.rotation.y = station.yaw + (position-i)*0.076;
          body.rotation.z = station.roll*(0.6+attention*0.65);
          eyes.color.copy(cool).lerp(warm, attention);
        });
        renderer.render(room.scene, room.camera);
        el.dataset.ready = "true";
        if (!still && (playing || progress < 1)) frame = requestAnimationFrame(render);
      }
      function request() {
        if (!frame && visible && !lost && !document.hidden) frame = requestAnimationFrame(render);
      }
      function fit() {
        if (!el) return;
        const { clientWidth: w, clientHeight: h } = el;
        if (!w || !h) return;
        spread = T.MathUtils.clamp((w/h)/3.62, 0.67, 1.22);
        room.slab.scale.x = spread;
        room.crew.forEach(({ place }, i) => { place.position.x = stations[i].x*spread; });
        const width = Math.max(12.0*spread, (w/h)*3.42);
        Object.assign(room.camera, { left:-width/2, right:width/2, top:width*h/w/2, bottom:-width*h/w/2 });
        room.camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        request();
      }
      const resize = new ResizeObserver(fit);
      const observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) request();
        else { cancelAnimationFrame(frame); frame = 0; }
      });
      function contextLost(event: Event) {
        event.preventDefault();
        lost = true;
        delete el!.dataset.ready;
      }
      function contextRestored() {
        lightMap.dispose();
        lightMap = lightStudio();
        lost = false;
        fit();
      }
      canvas.addEventListener("webglcontextlost", contextLost);
      canvas.addEventListener("webglcontextrestored", contextRestored);
      resize.observe(el);
      observer.observe(el);
      reduce.addEventListener("change", request);
      window.addEventListener("motionchange", request);
      document.addEventListener("visibilitychange", request);
      redraw.current = request;
      fit();
      stop = () => {
        redraw.current = null;
        cancelAnimationFrame(frame);
        resize.disconnect();
        observer.disconnect();
        reduce.removeEventListener("change", request);
        window.removeEventListener("motionchange", request);
        document.removeEventListener("visibilitychange", request);
        canvas.removeEventListener("webglcontextlost", contextLost);
        canvas.removeEventListener("webglcontextrestored", contextRestored);
        const materials = new Set<Three.Material>(), geometries = new Set<Three.BufferGeometry>();
        room.scene.traverse(node => {
          if (node instanceof T.Mesh) {
            geometries.add(node.geometry);
            for (const m of Array.isArray(node.material) ? node.material : [node.material]) materials.add(m);
          }
        });
        geometries.forEach(g => g.dispose());
        materials.forEach(m => m.dispose());
        room.shadowMap.dispose();
        lightMap.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
        canvas.remove();
        delete el.dataset.ready;
      };
    }
    mount().catch(() => { delete el.dataset.ready; });
    return () => { cancelled = true; stop(); };
  }, []);
  return <div className="ac-bay-canvas" aria-hidden="true" ref={host}><TableProof stage={stage} /></div>;
}
