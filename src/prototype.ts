import { ArcRotateCamera, Color3, Engine, HemisphericLight, MeshBuilder, Scene, StandardMaterial, Vector3 } from "@babylonjs/core";

export function mountPrototype(): () => void {
  const canvas = document.querySelector<HTMLCanvasElement>("#sim-canvas");
  if (!canvas) return () => undefined;
  const engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: true, antialias: true }, true);
  const scene = new Scene(engine);
  scene.clearColor = new Color3(0.025, 0.055, 0.085).toColor4(1);
  const target = new Vector3(3.4, 2.2, 8);
  const camera = new ArcRotateCamera("aircraft-camera", -Math.PI / 2.5, Math.PI / 3.1, 31, target, scene);
  camera.attachControl(canvas, true);
  camera.lowerRadiusLimit = 9;
  camera.upperRadiusLimit = 70;
  camera.wheelDeltaPercentage = 0.012;
  camera.panningSensibility = 0;
  new HemisphericLight("sky-light", new Vector3(0, 1, 0), scene).intensity = 0.95;

  const material = (name: string, color: Color3, roughness = 0.8) => {
    const mat = new StandardMaterial(name, scene);
    mat.diffuseColor = color;
    mat.specularColor = new Color3(0.22, 0.25, 0.28);
    mat.specularPower = 48 * (1 - roughness) + 8;
    return mat;
  };
  const groundMat = material("ground-material", new Color3(0.10, 0.20, 0.19));
  const runwayMat = material("runway-material", new Color3(0.10, 0.12, 0.15));
  const markingMat = material("marking-material", new Color3(0.82, 0.86, 0.88));
  const bodyMat = material("aircraft-white", new Color3(0.82, 0.87, 0.91), 0.35);
  const accentMat = material("aircraft-teal", new Color3(0.05, 0.53, 0.60), 0.4);
  const darkMat = material("glass-and-tyres", new Color3(0.025, 0.055, 0.075), 0.2);
  const metalMat = material("engine-metal", new Color3(0.36, 0.43, 0.48), 0.3);

  const ground = MeshBuilder.CreateGround("test-ground", { width: 110, height: 110 }, scene);
  ground.material = groundMat;
  const runway = MeshBuilder.CreateBox("runway", { width: 15, height: 0.12, depth: 70 }, scene);
  runway.position.y = 0.08;
  runway.material = runwayMat;
  for (let z = -29; z <= 29; z += 8) {
    const stripe = MeshBuilder.CreateBox("runway-marking", { width: 0.38, height: 0.03, depth: 4 }, scene);
    stripe.position.set(0, 0.16, z);
    stripe.material = markingMat;
  }
  const taxi = MeshBuilder.CreateBox("taxiway", { width: 10, height: 0.1, depth: 19 }, scene);
  taxi.position.set(12, 0.05, 20);
  taxi.material = runwayMat;
  const apron = MeshBuilder.CreateBox("apron", { width: 24, height: 0.08, depth: 20 }, scene);
  apron.position.set(14, 0.04, 8);
  apron.material = groundMat;

  // Stylized generic narrow-body aircraft; dimensions are illustrative, not a real aircraft model.
  const fuselage = MeshBuilder.CreateCylinder("fuselage", { height: 17, diameterTop: 0.62, diameterBottom: 1.28, tessellation: 28 }, scene);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.position.set(3.4, 2.45, 8);
  fuselage.material = bodyMat;
  const nose = MeshBuilder.CreateSphere("nose-cone", { diameter: 1.28, segments: 20 }, scene);
  nose.scaling.z = 1.45;
  nose.position.set(3.4, 2.45, -0.45);
  nose.material = bodyMat;
  const wing = MeshBuilder.CreateBox("main-wing", { width: 15.5, height: 0.22, depth: 2.8 }, scene);
  wing.position.set(3.4, 2.25, 8.2);
  wing.material = bodyMat;
  const wingAccent = MeshBuilder.CreateBox("wing-center-accent", { width: 4.5, height: 0.23, depth: 2.82 }, scene);
  wingAccent.position.set(3.4, 2.25, 8.2);
  wingAccent.material = accentMat;
  const tailplane = MeshBuilder.CreateBox("horizontal-tail", { width: 6.2, height: 0.16, depth: 1.55 }, scene);
  tailplane.position.set(3.4, 2.8, 14.7);
  tailplane.material = bodyMat;
  const fin = MeshBuilder.CreateBox("vertical-tail", { width: 0.22, height: 2.25, depth: 2.1 }, scene);
  fin.position.set(3.4, 3.35, 14.7);
  fin.material = accentMat;

  for (const x of [-1.1, 7.9]) {
    const engine = MeshBuilder.CreateCylinder("turbofan-nacelle", { height: 3.1, diameterTop: 1.05, diameterBottom: 1.05, tessellation: 24 }, scene);
    engine.rotation.x = Math.PI / 2;
    engine.position.set(x, 1.55, 8.1);
    engine.material = metalMat;
    const intake = MeshBuilder.CreateCylinder("engine-intake", { height: 0.08, diameter: 0.88, tessellation: 24 }, scene);
    intake.rotation.x = Math.PI / 2;
    intake.position.set(x, 1.55, 6.52);
    intake.material = darkMat;
  }
  // Dark cockpit glazing and a restrained row of cabin windows.
  const windshield = MeshBuilder.CreateBox("cockpit-windshield", { width: 0.88, height: 0.34, depth: 0.06 }, scene);
  windshield.position.set(3.4, 2.72, 1.25);
  windshield.material = darkMat;
  for (let i = 0; i < 13; i++) {
    for (const side of [-1, 1]) {
      const window = MeshBuilder.CreateSphere("cabin-window", { diameter: 0.13, segments: 8 }, scene);
      window.scaling.set(0.65, 1, 0.25);
      window.position.set(3.4 + side * 0.57, 2.65, 3 + i * 0.78);
      window.material = darkMat;
    }
  }
  // Landing gear and wheels are visible static details in this display prototype.
  for (const x of [1.8, 5.0]) {
    const strut = MeshBuilder.CreateCylinder("main-gear-strut", { height: 0.9, diameter: 0.12 }, scene);
    strut.position.set(x, 1.65, 9.1);
    strut.material = metalMat;
    const wheel = MeshBuilder.CreateCylinder("main-gear-wheel", { height: 0.24, diameter: 0.75, tessellation: 18 }, scene);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, 1.18, 9.1);
    wheel.material = darkMat;
  }
  const noseStrut = MeshBuilder.CreateCylinder("nose-gear-strut", { height: 0.7, diameter: 0.1 }, scene);
  noseStrut.position.set(3.4, 1.75, 2.0);
  noseStrut.material = metalMat;
  const noseWheel = MeshBuilder.CreateCylinder("nose-wheel", { height: 0.2, diameter: 0.55, tessellation: 18 }, scene);
  noseWheel.rotation.z = Math.PI / 2;
  noseWheel.position.set(3.4, 1.32, 2.0);
  noseWheel.material = darkMat;

  const fps = document.querySelector<HTMLElement>("#scene-fps");
  const presets: Record<string, { alpha: number; beta: number; radius: number }> = {
    orbit: { alpha: -Math.PI / 2.5, beta: Math.PI / 3.1, radius: 31 },
    front: { alpha: -Math.PI / 2, beta: Math.PI / 2.1, radius: 23 },
    side: { alpha: 0, beta: Math.PI / 2.2, radius: 27 },
    top: { alpha: -Math.PI / 2, beta: 0.18, radius: 29 }
  };
  const presetButtons = document.querySelectorAll<HTMLButtonElement>("[data-camera]");
  const handlers: Array<() => void> = [];
  presetButtons.forEach(button => {
    const handler = () => {
      const preset = presets[button.dataset.camera || "orbit"];
      if (!preset) return;
      camera.alpha = preset.alpha;
      camera.beta = preset.beta;
      camera.radius = preset.radius;
      presetButtons.forEach(item => item.classList.toggle("selected", item === button));
    };
    button.addEventListener("click", handler);
    handlers.push(() => button.removeEventListener("click", handler));
  });

  let frameCount = 0;
  let lastUpdate = performance.now();
  engine.runRenderLoop(() => {
    scene.render();
    frameCount++;
    const now = performance.now();
    if (now - lastUpdate >= 1000) {
      if (fps) fps.textContent = `FPS: ${Math.round(frameCount * 1000 / (now - lastUpdate))}`;
      frameCount = 0;
      lastUpdate = now;
    }
  });
  const resize = () => engine.resize();
  window.addEventListener("resize", resize);
  return () => {
    window.removeEventListener("resize", resize);
    handlers.forEach(remove => remove());
    camera.detachControl();
    scene.dispose();
    engine.dispose();
  };
}
