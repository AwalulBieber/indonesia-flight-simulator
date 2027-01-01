import { ArcRotateCamera, Color3, Engine, HemisphericLight, MeshBuilder, Scene, StandardMaterial, Vector3 } from "@babylonjs/core";

export function mountPrototype(): () => void {
  const canvas = document.querySelector<HTMLCanvasElement>("#sim-canvas");
  if (!canvas) return () => undefined;
  const engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: true, antialias: true }, true);
  const scene = new Scene(engine);
  scene.clearColor = new Color3(0.025, 0.055, 0.085).toColor4(1);
  const camera = new ArcRotateCamera("test-camera", -Math.PI / 2.5, Math.PI / 3.1, 34, new Vector3(0, 1, 0), scene);
  camera.attachControl(canvas, true);
  camera.lowerRadiusLimit = 12;
  camera.upperRadiusLimit = 65;
  camera.wheelDeltaPercentage = 0.015;
  new HemisphericLight("sky-light", new Vector3(0, 1, 0), scene).intensity = 0.9;

  const groundMat = new StandardMaterial("ground-material", scene);
  groundMat.diffuseColor = new Color3(0.12, 0.22, 0.25);
  const runwayMat = new StandardMaterial("runway-material", scene);
  runwayMat.diffuseColor = new Color3(0.12, 0.14, 0.17);
  const markingMat = new StandardMaterial("marking-material", scene);
  markingMat.diffuseColor = new Color3(0.75, 0.82, 0.86);
  const planeMat = new StandardMaterial("aircraft-material", scene);
  planeMat.diffuseColor = new Color3(0.78, 0.86, 0.91);
  const accentMat = new StandardMaterial("accent-material", scene);
  accentMat.diffuseColor = new Color3(0.12, 0.72, 0.78);

  const ground = MeshBuilder.CreateGround("test-ground", { width: 100, height: 100 }, scene);
  ground.material = groundMat;
  const runway = MeshBuilder.CreateBox("runway", { width: 12, height: 0.12, depth: 62 }, scene);
  runway.position.y = 0.08;
  runway.material = runwayMat;
  for (let z = -25; z <= 25; z += 8) {
    const stripe = MeshBuilder.CreateBox("runway-marking", { width: 0.35, height: 0.03, depth: 4 }, scene);
    stripe.position.set(0, 0.16, z);
    stripe.material = markingMat;
  }
  const taxi = MeshBuilder.CreateBox("taxiway", { width: 9, height: 0.1, depth: 17 }, scene);
  taxi.position.set(10, 0.05, 17);
  taxi.material = runwayMat;

  const fuselage = MeshBuilder.CreateCylinder("aircraft-fuselage", { height: 15, diameter: 1.25, tessellation: 20 }, scene);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.position.set(3.4, 2.2, 8);
  fuselage.material = planeMat;
  const wing = MeshBuilder.CreateBox("aircraft-wing", { width: 13, height: 0.22, depth: 2.1 }, scene);
  wing.position.set(3.4, 2.1, 8.5);
  wing.material = planeMat;
  const tail = MeshBuilder.CreateBox("aircraft-tail", { width: 4, height: 0.18, depth: 1.5 }, scene);
  tail.position.set(3.4, 2.6, 14.2);
  tail.material = planeMat;
  const fin = MeshBuilder.CreateBox("aircraft-fin", { width: 0.25, height: 1.7, depth: 1.5 }, scene);
  fin.position.set(3.4, 3.35, 14.2);
  fin.material = accentMat;
  const nose = MeshBuilder.CreateSphere("aircraft-nose", { diameter: 1.2, segments: 16 }, scene);
  nose.position.set(3.4, 2.2, 0.45);
  nose.material = planeMat;

  const fps = document.querySelector<HTMLElement>("#scene-fps");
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
    scene.dispose();
    engine.dispose();
  };
}
