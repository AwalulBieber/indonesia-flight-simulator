import { ArcRotateCamera, Color3, DynamicTexture, Engine, HemisphericLight, Mesh, MeshBuilder, Scene, StandardMaterial, TransformNode, Vector3 } from "@babylonjs/core";
import { SceneLoader } from "@babylonjs/core/Loading/sceneLoader";
import "@babylonjs/loaders/glTF/2.0";
import { onSharedAircraftState, sendSharedAircraftState, type SharedAircraftState } from "./multiplayer";

export function mountPrototype(startWithCinematic = false): () => void {
  const canvas = document.querySelector<HTMLCanvasElement>("#sim-canvas");
  if (!canvas) return () => undefined;
  const engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: true, antialias: true }, true);
  const scene = new Scene(engine);
  scene.clearColor = new Color3(0.025, 0.055, 0.085).toColor4(1);
  const target = new Vector3(16, 2.3, 8);
  const camera = new ArcRotateCamera("aircraft-camera", -Math.PI / 2.5, Math.PI / 3.1, 31, target, scene);
  camera.attachControl(canvas, true);
  camera.lowerRadiusLimit = 0.35;
  camera.upperRadiusLimit = 70;
  camera.wheelDeltaPercentage = 0.012;
  camera.panningSensibility = 0;

  const skyLight = new HemisphericLight("sky-light", new Vector3(0, 1, 0), scene);
  skyLight.intensity = 0.95;
  const clockElement = document.querySelector<HTMLElement>("#world-clock");
  const weatherElement = document.querySelector<HTMLElement>("#world-weather");
  const temperatureElement = document.querySelector<HTMLElement>("#world-temperature");
  const visibilityElement = document.querySelector<HTMLElement>("#world-visibility");
  const airportWorldLocations: Record<string, { name: string; latitude: number; longitude: number; timezone: string }> = {
    WIII: { name: "Jakarta", latitude: -6.1256, longitude: 106.6559, timezone: "Asia/Jakarta" },
    WARR: { name: "Surabaya", latitude: -7.3798, longitude: 112.7870, timezone: "Asia/Jakarta" },
    WADD: { name: "Bali", latitude: -8.7482, longitude: 115.1672, timezone: "Asia/Makassar" },
    WIMM: { name: "Medan", latitude: 3.6422, longitude: 98.8853, timezone: "Asia/Jakarta" },
    WALL: { name: "Makassar", latitude: -5.0616, longitude: 119.5540, timezone: "Asia/Makassar" },
    WATT: { name: "Lombok", latitude: -8.7573, longitude: 116.2767, timezone: "Asia/Makassar" },
    WADL: { name: "Bima", latitude: -8.5396, longitude: 118.6873, timezone: "Asia/Makassar" },
    WAOO: { name: "Banjarmasin", latitude: -3.4424, longitude: 114.7633, timezone: "Asia/Makassar" },
    WAHI: { name: "Yogyakarta", latitude: -7.9053, longitude: 110.0574, timezone: "Asia/Jakarta" },
    WICC: { name: "Bandung", latitude: -6.9006, longitude: 107.5761, timezone: "Asia/Jakarta" },
    WICM: { name: "Semarang", latitude: -6.9727, longitude: 110.3750, timezone: "Asia/Jakarta" },
    WIPT: { name: "Padang", latitude: -0.7869, longitude: 100.2806, timezone: "Asia/Jakarta" },
    WIBB: { name: "Pekanbaru", latitude: 0.4608, longitude: 101.4445, timezone: "Asia/Jakarta" },
    WIOO: { name: "Pontianak", latitude: -0.1507, longitude: 109.4039, timezone: "Asia/Pontianak" },
    WALS: { name: "Balikpapan", latitude: -1.2683, longitude: 116.8945, timezone: "Asia/Makassar" },
    WAMM: { name: "Manado", latitude: 1.5493, longitude: 124.9260, timezone: "Asia/Makassar" },
    WAMH: { name: "Ternate", latitude: 0.8314, longitude: 127.3815, timezone: "Asia/Makassar" },
    WAKK: { name: "Jayapura", latitude: -2.5769, longitude: 140.5164, timezone: "Asia/Jayapura" },
    WABP: { name: "Biak", latitude: -1.1900, longitude: 136.1079, timezone: "Asia/Jayapura" },
    WASR: { name: "Sorong", latitude: -0.8940, longitude: 131.2870, timezone: "Asia/Jayapura" },
  };
  let weatherAirportCode = "WIII";
  try {
    const setup = JSON.parse(localStorage.getItem("ifs-pilot-profile-v1") || "{}") as { flightSetup?: { departure?: string } };
    weatherAirportCode = String(setup.flightSetup?.departure || "WIII");
  } catch { weatherAirportCode = "WIII"; }
  const weatherLocation = airportWorldLocations[weatherAirportCode] || airportWorldLocations.WIII;
  let worldWeatherCode = -1;
  let worldWindSpeed = 0;
  let worldWindDirection = 0;
  let worldCloudCover = 0;
  let worldRainRate = 0;
  let daylightBlend = 0;
  let twilightBlend = 0;
  let turbulenceStrength = 0;
  let weatherRefreshTimer = 0;
  const weatherLabel = (code: number) => {
    if (code === 0) return "CLEAR";
    if (code <= 3) return "CLOUDY";
    if (code <= 48) return "FOG";
    if (code <= 67) return "RAIN";
    if (code <= 77) return "SNOW";
    if (code <= 82) return "SHOWERS";
    if (code <= 86) return "SNOW";
    if (code <= 99) return "THUNDERSTORM";
    return "UNKNOWN";
  };
  const updateWorldClock = () => {
    if (clockElement) clockElement.textContent = "LOCAL TIME · " + new Intl.DateTimeFormat("id-ID", { timeZone: weatherLocation.timezone, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(new Date()) + (weatherLocation.timezone === "Asia/Makassar" ? " WITA · " : " WIB · ") + weatherLocation.name.toUpperCase();
    const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: weatherLocation.timezone, hour: "2-digit", hourCycle: "h23" }).format(new Date()));
    const minute = Number(new Intl.DateTimeFormat("en-US", { timeZone: weatherLocation.timezone, minute: "2-digit" }).format(new Date()));
    const localHour = hour + minute / 60;
    const sunriseBlend = Math.max(0, 1 - Math.abs(localHour - 6.5) / 1.8);
    const sunsetBlend = Math.max(0, 1 - Math.abs(localHour - 17.5) / 1.8);
    const twilight = Math.max(sunriseBlend, sunsetBlend);
    const daylight = localHour >= 6 && localHour < 18;
    daylightBlend = daylight ? Math.min(1, localHour < 7 ? localHour - 6 : localHour > 17 ? 18 - localHour : 1) : 0;
    twilightBlend = twilight;
    skyLight.intensity = daylight ? 0.62 + (1 - twilight) * 0.33 : 0.14 + twilight * 0.22;
    const nightSky = new Color3(0.012, 0.025, 0.055);
    const daySky = new Color3(0.30, 0.52, 0.68);
    const dawnSky = new Color3(0.78, 0.42, 0.30);
    const duskSky = new Color3(0.68, 0.31, 0.27);
    const daylightAmount = daylight ? Math.max(0, Math.min(1, localHour < 7 ? localHour - 6 : localHour > 17 ? 18 - localHour : 1)) : 0;
    const baseSky = Color3.Lerp(nightSky, daySky, daylightAmount);
    const warmSky = localHour < 12 ? dawnSky : duskSky;
    const twilightColor = Color3.Lerp(baseSky, warmSky, Math.min(1, twilight * 0.78));
    scene.clearColor = Color3.Lerp(baseSky, twilightColor, twilight).toColor4(1);
  };
  const refreshWorldWeather = async () => {
    if (weatherElement) weatherElement.textContent = "WEATHER · UPDATING";
    try {
      const url = "https://api.open-meteo.com/v1/forecast?latitude=" + weatherLocation.latitude + "&longitude=" + weatherLocation.longitude + "&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m,cloud_cover,precipitation,rain,showers&timezone=auto";
      const response = await fetch(url);
      if (!response.ok) throw new Error("Weather service unavailable");
      const data = await response.json() as { current?: { temperature_2m?: number; weather_code?: number; relative_humidity_2m?: number; wind_speed_10m?: number; wind_direction_10m?: number; cloud_cover?: number; precipitation?: number; rain?: number; showers?: number } };
      const current = data.current;
      if (!current || typeof current.weather_code !== "number") throw new Error("Weather data unavailable");
      worldWeatherCode = current.weather_code;
      worldWindSpeed = typeof current.wind_speed_10m === "number" ? current.wind_speed_10m : 0;
      worldCloudCover = typeof current.cloud_cover === "number" ? Math.max(0, Math.min(100, current.cloud_cover)) : (current.weather_code === 0 ? 5 : 55);
      worldRainRate = Math.max(0, current.precipitation || 0, current.rain || 0, current.showers || 0);
      const label = weatherLabel(worldWeatherCode);
      turbulenceStrength = label === "THUNDERSTORM" ? 5 : worldWindSpeed >= 35 ? 4 : label === "RAIN" || label === "SHOWERS" || worldWindSpeed >= 20 ? 2.5 : worldWindSpeed >= 12 ? 1 : 0;
      if (weatherElement) weatherElement.textContent = "WEATHER · " + label;
      if (temperatureElement) temperatureElement.textContent = typeof current.temperature_2m === "number" ? Math.round(current.temperature_2m) + "°C" : "--°C";
      const cloudElement = document.querySelector<HTMLElement>("#world-cloud-cover");
      if (cloudElement) cloudElement.textContent = "CLOUD · " + Math.round(worldCloudCover) + "%";
      const windElement = document.querySelector<HTMLElement>("#world-wind");
      if (windElement) windElement.textContent = "WIND · " + Math.round(worldWindSpeed) + " KM/H";
      const windDirection = typeof current.wind_direction_10m === "number" ? current.wind_direction_10m : null;
      if (windDirection !== null) worldWindDirection = windDirection;
      const windDirectionElement = document.querySelector<HTMLElement>("#world-wind-direction");
      const compass = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
      if (windDirectionElement) {
        windDirectionElement.textContent = windDirection === null
          ? "DIR · --"
          : "DIR · " + compass[Math.round(windDirection / 45) % 8] + " " + Math.round(windDirection) + "°";
      }
      scene.fogMode = Scene.FOGMODE_EXP;
      scene.fogDensity = label === "FOG" ? 0.035 : label === "RAIN" || label === "SHOWERS" || label === "THUNDERSTORM" ? 0.012 : label === "CLOUDY" ? 0.004 : 0;
      scene.fogColor = new Color3(0.48, 0.57, 0.63);
    } catch {
      if (weatherElement) weatherElement.textContent = "WEATHER · DATA UNAVAILABLE";
      const cloudElement = document.querySelector<HTMLElement>("#world-cloud-cover");
      if (cloudElement) cloudElement.textContent = "CLOUD · --";
      if (temperatureElement) temperatureElement.textContent = "--°C";
      worldWindSpeed = 0;
      worldWindDirection = 0;
      worldCloudCover = 0;
      worldRainRate = 0;
      turbulenceStrength = 0;
      const windElement = document.querySelector<HTMLElement>("#world-wind");
      if (windElement) windElement.textContent = "WIND · --";
    }
  };
  updateWorldClock();
  const worldClockTimer = window.setInterval(updateWorldClock, 1000);
  void refreshWorldWeather();
  const worldWeatherTimer = window.setInterval(() => { void refreshWorldWeather(); }, 600000);


  const material = (name: string, color: Color3, roughness = 0.8) => {
    const mat = new StandardMaterial(name, scene);
    mat.diffuseColor = color;
    mat.specularColor = new Color3(0.22, 0.25, 0.28);
    mat.specularPower = 48 * (1 - roughness) + 8;
    return mat;
  };
  const groundMat = material("ground-material", new Color3(0.10, 0.20, 0.19));
  const runwayMat = material("runway-material", new Color3(0.10, 0.12, 0.15));
  runwayMat.specularColor = new Color3(0.12, 0.14, 0.17);
  runwayMat.specularPower = 12;
  let runwayWetness = 0;
  const puddleMat = material("runway-rain-puddles", new Color3(0.20, 0.25, 0.30), 0.08);
  puddleMat.specularColor = new Color3(0.82, 0.88, 0.95);
  puddleMat.specularPower = 96;
  puddleMat.alpha = 0.02;
  const runwayPuddles = Array.from({ length: 7 }, (_, i) => {
    const puddle = MeshBuilder.CreateBox("runway-rain-puddle", {
      width: 1.1 + (i % 3) * 0.7,
      height: 0.012,
      depth: 2.0 + (i % 2) * 1.4
    }, scene);
    puddle.position.set(-4.8 + (i % 4) * 3.1, 0.151, -24 + i * 7.2);
    puddle.material = puddleMat;
    return puddle;
  });
  const puddleRippleMat = material("runway-puddle-ripples", new Color3(0.58, 0.72, 0.84), 0.12);
  puddleRippleMat.emissiveColor = new Color3(0.08, 0.13, 0.18);
  puddleRippleMat.alpha = 0;
  const puddleRipples = Array.from({ length: 4 }, (_, i) => {
    const ripple = MeshBuilder.CreateTorus("runway-puddle-ripple", { diameter: 0.55, thickness: 0.025, tessellation: 12 }, scene);
    ripple.rotation.x = Math.PI / 2;
    ripple.position.set(-3.8 + (i % 2) * 7.4, 0.17, -17 + i * 11);
    ripple.material = puddleRippleMat;
    ripple.isVisible = false;
    return ripple;
  });
  let puddleRippleClock = 0;
  const markingMat = material("marking-material", new Color3(0.82, 0.86, 0.88));
  const bodyMat = material("aircraft-white", new Color3(0.82, 0.87, 0.91), 0.35);
  const accentMat = material("aircraft-teal", new Color3(0.05, 0.53, 0.60), 0.4);
  const darkMat = material("glass-and-tyres", new Color3(0.025, 0.055, 0.075), 0.2);
  const metalMat = material("engine-metal", new Color3(0.36, 0.43, 0.48), 0.3);

  const ground = MeshBuilder.CreateGround("test-ground", { width: 110, height: 110 }, scene);
  ground.material = groundMat;

  // Real-world local environment data from OpenStreetMap (Jakarta airport area).
  // OSM geometry is simplified into low-poly scene objects for mobile performance.
  const worldDataRoot = new TransformNode("osm-real-world-environment", scene);
  const buildingMat = material("osm-building-material", new Color3(0.48, 0.52, 0.55), 0.9);
  const roadMat = material("osm-road-material", new Color3(0.20, 0.24, 0.27), 0.95);
  const vegetationMat = material("osm-vegetation-material", new Color3(0.10, 0.31, 0.19), 1);
  const waterMat = material("osm-water-material", new Color3(0.06, 0.29, 0.43), 0.4);
  const cityLightMat = material("city-window-lights", new Color3(0.95, 0.68, 0.28), 0.25);
  cityLightMat.emissiveColor = new Color3(0.95, 0.48, 0.12);
  const airportLightMat = material("airport-night-lights", new Color3(0.78, 0.88, 1.0), 0.2);
  airportLightMat.emissiveColor = new Color3(0.52, 0.72, 1.0);
  const cityLightMeshes: ReturnType<typeof MeshBuilder.CreateBox>[] = [];
  const airportLightMeshes: ReturnType<typeof MeshBuilder.CreateSphere>[] = [];
  const distantCityLightMeshes: ReturnType<typeof MeshBuilder.CreateSphere>[] = [];
  const starMeshes: ReturnType<typeof MeshBuilder.CreateSphere>[] = [];
  const sunHaloMat = material("day-sky-sun-halo", new Color3(1, 0.66, 0.32), 0.1);
  sunHaloMat.emissiveColor = new Color3(1, 0.38, 0.12);
  sunHaloMat.disableLighting = true;
  sunHaloMat.alpha = 0.16;
  const sunHalo = MeshBuilder.CreateSphere("day-sky-sun-halo", { diameter: 8.5, segments: 12 }, scene);
  sunHalo.position.set(42, 30, 48);
  sunHalo.material = sunHaloMat;
  sunHalo.isVisible = false;
  const sunMat = material("day-sky-sun", new Color3(1, 0.88, 0.58), 0.1);
  sunMat.emissiveColor = new Color3(1, 0.72, 0.34);
  sunMat.disableLighting = true;
  const sun = MeshBuilder.CreateSphere("day-sky-sun", { diameter: 3.6, segments: 12 }, scene);
  sun.position.copyFrom(sunHalo.position);
  sun.material = sunMat;
  sun.isVisible = false;
  const moonMat = material("night-sky-moon", new Color3(0.88, 0.9, 0.82), 0.1);
  moonMat.emissiveColor = new Color3(0.42, 0.44, 0.38);
  moonMat.disableLighting = true;
  const moon = MeshBuilder.CreateSphere("night-sky-moon", { diameter: 3.4, segments: 12 }, scene);
  moon.position.set(-42, 27, 48);
  moon.material = moonMat;
  moon.isVisible = false;
  const starMat = material("night-sky-stars", new Color3(0.82, 0.88, 1), 0.1);
  starMat.emissiveColor = new Color3(0.68, 0.78, 1);
  starMat.disableLighting = true;
  for (let i = 0; i < 64; i++) {
    const angle = i * 2.399963;
    const radius = 52 + (i % 5) * 3.2;
    const star = MeshBuilder.CreateSphere("night-sky-star", { diameter: 0.12 + (i % 3) * 0.035, segments: 4 }, scene);
    star.position.set(Math.cos(angle) * radius, 34 + (i % 7) * 2.1, Math.sin(angle) * radius);
    star.material = starMat;
    star.isVisible = false;
    starMeshes.push(star);
  }
  const distantCityLightMat = material("distant-city-lights", new Color3(0.95, 0.62, 0.25), 0.2);
  distantCityLightMat.emissiveColor = new Color3(0.8, 0.38, 0.08);
  for (let i = 0; i < 48; i++) {
    const angle = i * 2.399963;
    const radius = 34 + (i % 4) * 4;
    const light = MeshBuilder.CreateSphere("distant-city-light", { diameter: 0.22 + (i % 3) * 0.07, segments: 5 }, scene);
    light.position.set(Math.cos(angle) * radius, 0.16, Math.sin(angle) * radius);
    light.material = distantCityLightMat;
    light.isVisible = false;
    distantCityLightMeshes.push(light);
  }
  // Three lightweight cloud layers: dense low clouds, softer mid clouds and thin high clouds.
  const cloudBands = [
    { altitude: 16, size: 1.12, drift: 1.0, verticalScale: 0.42, opacity: 0.76, color: new Color3(0.72, 0.78, 0.83), nodes: [] as TransformNode[] },
    { altitude: 27, size: 1.35, drift: 0.68, verticalScale: 0.28, opacity: 0.58, color: new Color3(0.78, 0.83, 0.88), nodes: [] as TransformNode[] },
    { altitude: 39, size: 1.72, drift: 0.42, verticalScale: 0.14, opacity: 0.40, color: new Color3(0.88, 0.91, 0.94), nodes: [] as TransformNode[] }
  ];
  const cloudBandMaterials: StandardMaterial[] = [];
  cloudBands.forEach((band, bandIndex) => {
    const bandMat = material("live-cloud-band-" + bandIndex, band.color, 1);
    cloudBandMaterials.push(bandMat);
    bandMat.alpha = band.opacity;
    bandMat.disableLighting = true;
    for (let i = 0; i < 4; i++) {
      const layer = new TransformNode("live-cloud-band-" + bandIndex + "-cluster-" + i, scene);
      layer.position.set(-42 + i * 28 + bandIndex * 5, band.altitude, -38 + (i % 2) * 54 + bandIndex * 7);
      for (let j = 0; j < 3; j++) {
        const puff = MeshBuilder.CreateSphere("live-cloud-puff", { diameter: 8 + j * 2, segments: 7 }, scene);
        puff.parent = layer;
        puff.position.set((j - 1) * 4.2 * band.size, (j % 2) * 0.7, (j % 2) * 1.4);
        puff.scaling.set(band.size, band.verticalScale * band.size, band.size * 0.82);
        puff.material = bandMat;
      }
      band.nodes.push(layer);
    }
  });
  const rainMat = material("live-rain-streak", new Color3(0.55, 0.72, 0.86), 0.25);
  rainMat.disableLighting = true;
  rainMat.alpha = 0.55;
  const rainDrops = Array.from({ length: 42 }, (_, i) => {
    const drop = MeshBuilder.CreateCylinder("live-rain-streak", { height: 0.8, diameter: 0.025, tessellation: 5 }, scene);
    drop.position.set(-24 + (i % 7) * 8, 7 + (i % 6) * 2, -22 + Math.floor(i / 7) * 7);
    drop.rotation.z = 0.16;
    drop.material = rainMat;
    drop.isVisible = false;
    return drop;
  });
  const worldCenter = { lat: weatherLocation.latitude, lon: weatherLocation.longitude };
  const toScene = (lat: number, lon: number) => ({
    x: (lon - worldCenter.lon) * 111320 * Math.cos(worldCenter.lat * Math.PI / 180) * 0.1,
    z: -(lat - worldCenter.lat) * 111320 * 0.1
  });
  const loadRealWorldGeometry = async () => {
    const query = '[out:json][timeout:25];(way["building"](around:650,' + worldCenter.lat + ',' + worldCenter.lon + ');way["highway"](around:650,' + worldCenter.lat + ',' + worldCenter.lon + ');way["landuse"~"forest|grass|wood"](around:650,' + worldCenter.lat + ',' + worldCenter.lon + ');way["natural"="water"](around:650,' + worldCenter.lat + ',' + worldCenter.lon + '););out center geom;';
    try {
      const response = await fetch("https://overpass-api.de/api/interpreter", { method: "POST", headers: { "Content-Type": "text/plain;charset=UTF-8" }, body: query });
      if (!response.ok) throw new Error("OpenStreetMap data unavailable");
      const payload = await response.json() as { elements?: Array<{ type: string; tags?: Record<string,string>; center?: {lat:number;lon:number}; geometry?: Array<{lat:number;lon:number}> }> };
      const elements = (payload.elements || []).slice(0, 420);
      let buildingCount = 0, roadCount = 0, greenCount = 0, waterCount = 0;
      for (const element of elements) {
        const tags = element.tags || {};
        const points = (element.geometry || []).map(point => toScene(point.lat, point.lon));
        if (tags.building && element.center && buildingCount < 180) {
          const center = toScene(element.center.lat, element.center.lon);
          const xs = points.map(point => point.x), zs = points.map(point => point.z);
          const width = Math.max(1.1, Math.min(8, xs.length ? Math.max(...xs) - Math.min(...xs) : 3));
          const depth = Math.max(1.1, Math.min(8, zs.length ? Math.max(...zs) - Math.min(...zs) : 3));
          const height = tags.building === "apartments" || tags.building === "commercial" ? 3.5 : 1.4 + (buildingCount % 4) * 0.45;
          const mesh = MeshBuilder.CreateBox("osm-building-" + buildingCount, { width, depth, height }, scene);
          mesh.position.set(center.x, height / 2, center.z);
          mesh.material = buildingMat;
          mesh.parent = worldDataRoot;
          const windowRows = Math.max(1, Math.min(3, Math.floor(height / 1.25)));
          const windowColumns = Math.max(1, Math.min(3, Math.floor(width / 1.8)));
          for (let row = 0; row < windowRows; row++) {
            for (let column = 0; column < windowColumns; column++) {
              const windowLight = MeshBuilder.CreateBox("osm-city-window-light", { width: 0.22, height: 0.18, depth: 0.035 }, scene);
              windowLight.position.set(center.x - width * 0.28 + column * 0.55, 0.55 + row * 0.72, center.z - depth / 2 - 0.025);
              windowLight.material = cityLightMat;
              windowLight.parent = worldDataRoot;
              cityLightMeshes.push(windowLight);
            }
          }
          buildingCount++;
        } else if (tags.highway && points.length >= 2 && roadCount < 65) {
          const path = points.filter((point,index) => index === 0 || Math.hypot(point.x-points[index-1].x,point.z-points[index-1].z) > 0.4).map(point => new Vector3(point.x,0.11,point.z));
          if (path.length >= 2) {
            const road = MeshBuilder.CreateTube("osm-road-" + roadCount, { path, radius: tags.highway === "motorway" ? 0.42 : 0.22, tessellation: 5 }, scene);
            road.material = roadMat;
            road.parent = worldDataRoot;
            roadCount++;
          }
        } else if ((tags.landuse === "forest" || tags.landuse === "wood" || tags.landuse === "grass") && element.center && greenCount < 35) {
          const center = toScene(element.center.lat, element.center.lon);
          const patch = MeshBuilder.CreateGround("osm-green-area-" + greenCount, { width: 4 + greenCount % 5, height: 4 + greenCount % 4 }, scene);
          patch.position.set(center.x,0.035,center.z);
          patch.material = vegetationMat;
          patch.parent = worldDataRoot;
          greenCount++;
        } else if (tags.natural === "water" && element.center && waterCount < 20) {
          const center = toScene(element.center.lat, element.center.lon);
          const xs = points.map(point => point.x), zs = points.map(point => point.z);
          const patch = MeshBuilder.CreateGround("osm-water-area-" + waterCount, { width: Math.max(2, Math.min(12, xs.length ? Math.max(...xs)-Math.min(...xs) : 3)), height: Math.max(2, Math.min(12, zs.length ? Math.max(...zs)-Math.min(...zs) : 3)) }, scene);
          patch.position.set(center.x,0.045,center.z);
          patch.material = waterMat;
          patch.parent = worldDataRoot;
          waterCount++;
        }
      }
      const status = document.querySelector<HTMLElement>("#terminal-flow-status");
      if (status) status.textContent = "Real map loaded · " + buildingCount + " buildings · " + roadCount + " roads · OpenStreetMap";
    } catch {
      const status = document.querySelector<HTMLElement>("#terminal-flow-status");
      if (status) status.textContent = "Real map data unavailable · showing local airport prototype";
    }
  };
  void loadRealWorldGeometry();
  const runway = MeshBuilder.CreateBox("runway", { width: 15, height: 0.12, depth: 70 }, scene);
  runway.position.y = 0.08;
  runway.material = runwayMat;
  for (const x of [-7.1, 7.1]) {
    for (let z = -31; z <= 31; z += 6) {
      const lamp = MeshBuilder.CreateSphere("runway-edge-light", { diameter: 0.32, segments: 6 }, scene);
      lamp.position.set(x, 0.28, z);
      lamp.material = airportLightMat;
      lamp.isVisible = false;
      airportLightMeshes.push(lamp);
    }
  }
  const runwayReflectionMat = material("runway-light-reflections", new Color3(0.58, 0.72, 0.88), 0.08);
  runwayReflectionMat.emissiveColor = new Color3(0.18, 0.30, 0.48);
  runwayReflectionMat.alpha = 0;
  const runwayLightReflections: ReturnType<typeof MeshBuilder.CreateBox>[] = [];
  for (const x of [-6.65, 6.65]) {
    for (let z = -31; z <= 31; z += 6) {
      const reflection = MeshBuilder.CreateBox("runway-light-reflection", { width: 0.34, height: 0.008, depth: 1.5 }, scene);
      reflection.position.set(x, 0.155, z);
      reflection.material = runwayReflectionMat;
      reflection.isVisible = false;
      runwayLightReflections.push(reflection);
    }
  }
  for (const x of [-8, -4, 0, 4, 8]) {
    const apronLamp = MeshBuilder.CreateSphere("apron-guidance-light", { diameter: 0.24, segments: 6 }, scene);
    apronLamp.position.set(14 + x, 0.2, 17);
    apronLamp.material = airportLightMat;
    apronLamp.isVisible = false;
    airportLightMeshes.push(apronLamp);
  }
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

  // Compact terminal/apron environment. Geometry is deliberately low-poly for mobile testing.
  const terminalMat = material("terminal-concrete", new Color3(0.48, 0.56, 0.61), 0.7);
  const roofMat = material("terminal-roof", new Color3(0.12, 0.19, 0.25), 0.5);
  const glassMat = material("terminal-glass", new Color3(0.08, 0.27, 0.34), 0.22);
  const yellowMat = material("gate-markings", new Color3(0.92, 0.66, 0.16));
  const vehicleWhite = material("service-vehicle-white", new Color3(0.78, 0.83, 0.84), 0.5);
  const vehicleOrange = material("service-vehicle-orange", new Color3(0.91, 0.39, 0.12), 0.5);
  const terminal = MeshBuilder.CreateBox("terminal-main-building", { width: 22, height: 5.2, depth: 12 }, scene);
  terminal.position.set(28, 2.65, 8);
  terminal.material = terminalMat;
  const terminalRoof = MeshBuilder.CreateBox("terminal-roof", { width: 23, height: 0.45, depth: 13 }, scene);
  terminalRoof.position.set(28, 5.45, 8);
  terminalRoof.material = roofMat;
  const glassBand = MeshBuilder.CreateBox("terminal-glass-front", { width: 20, height: 2.4, depth: 0.12 }, scene);
  glassBand.position.set(28, 2.8, 1.92);
  glassBand.material = glassMat;
  for (let x = 19; x <= 37; x += 3) {
    const mullion = MeshBuilder.CreateBox("terminal-window-mullion", { width: 0.12, height: 2.5, depth: 0.2 }, scene);
    mullion.position.set(x, 2.8, 1.85);
    mullion.material = terminalMat;
  }
  // Visible terminal interior props: check-in desks, seating rows, columns and gate signage.
  const interiorFloor = MeshBuilder.CreateBox("terminal-interior-floor", { width: 20.5, height: 0.12, depth: 11.2 }, scene);
  interiorFloor.position.set(28, 0.12, 8);
  interiorFloor.material = roofMat;
  const counterMat = material("check-in-counter", new Color3(0.20, 0.31, 0.38));
  const seatMat = material("terminal-seats", new Color3(0.08, 0.42, 0.48));
  for (const x of [21, 25, 29, 33, 36]) {
    const counter = MeshBuilder.CreateBox("check-in-counter", { width: 2.3, height: 1.05, depth: 0.8 }, scene);
    counter.position.set(x, 0.72, 6.1);
    counter.material = counterMat;
    const counterTop = MeshBuilder.CreateBox("check-in-counter-top", { width: 2.4, height: 0.12, depth: 0.9 }, scene);
    counterTop.position.set(x, 1.3, 6.1);
    counterTop.material = markingMat;
  }
  for (const z of [9.2, 10.8]) {
    for (const x of [22, 25, 28, 31, 34]) {
      const seatBase = MeshBuilder.CreateBox("terminal-seat-base", { width: 1.1, height: 0.18, depth: 0.42 }, scene);
      seatBase.position.set(x, 0.62, z);
      seatBase.material = metalMat;
      const seatBack = MeshBuilder.CreateBox("terminal-seat-back", { width: 1.1, height: 0.65, depth: 0.16 }, scene);
      seatBack.position.set(x, 1.0, z + 0.18);
      seatBack.material = seatMat;
    }
  }
  for (const x of [18.5, 37.5]) {
    const column = MeshBuilder.CreateCylinder("terminal-support-column", { height: 4.8, diameter: 0.3, tessellation: 10 }, scene);
    column.position.set(x, 2.6, 8.5);
    column.material = terminalMat;
  }
  const gateSign = MeshBuilder.CreateBox("gate-sign-panel", { width: 4.8, height: 0.75, depth: 0.16 }, scene);
  gateSign.position.set(28, 4.45, 1.78);
  gateSign.material = accentMat;
  for (const x of [20, 28, 36]) {
    const gatePost = MeshBuilder.CreateBox("gate-number-post", { width: 0.12, height: 1.3, depth: 0.12 }, scene);
    gatePost.position.set(x, 3.8, 1.65);
    gatePost.material = yellowMat;
  }
  const terminalCanopy = MeshBuilder.CreateBox("terminal-entrance-canopy", { width: 17, height: 0.28, depth: 1.8 }, scene);
  terminalCanopy.position.set(28, 5.0, 1.1);
  terminalCanopy.material = roofMat;

  // Gate apron stand markings and a simple jet bridge reaching toward the parked aircraft.
  for (const x of [17, 23, 29, 35]) {
    const standLine = MeshBuilder.CreateBox("stand-guidance-line", { width: 0.16, height: 0.025, depth: 8 }, scene);
    standLine.position.set(x, 0.11, -1.2);
    standLine.material = yellowMat;
    const stopLine = MeshBuilder.CreateBox("stand-stop-line", { width: 4.5, height: 0.025, depth: 0.16 }, scene);
    stopLine.position.set(x, 0.12, -5.1);
    stopLine.material = yellowMat;
  }
  const bridgeArm = MeshBuilder.CreateBox("jet-bridge-arm", { width: 13, height: 1.25, depth: 1.6 }, scene);
  bridgeArm.position.set(12.5, 3.5, 1.1);
  bridgeArm.material = terminalMat;
  const bridgeGlass = MeshBuilder.CreateBox("jet-bridge-window", { width: 11.8, height: 0.48, depth: 1.66 }, scene);
  bridgeGlass.position.set(12.5, 3.55, 1.08);
  bridgeGlass.material = glassMat;
  const bridgeSupport = MeshBuilder.CreateBox("jet-bridge-support", { width: 0.55, height: 2.4, depth: 0.65 }, scene);
  bridgeSupport.position.set(12.5, 1.25, 1.1);
  bridgeSupport.material = terminalMat;
  // Low-poly floodlight masts with visible light heads.
  for (const x of [17, 39]) {
    const mast = MeshBuilder.CreateCylinder("apron-light-mast", { height: 9, diameter: 0.18, tessellation: 8 }, scene);
    mast.position.set(x, 4.5, -3);
    mast.material = metalMat;
    const head = MeshBuilder.CreateBox("apron-light-head", { width: 1.15, height: 0.35, depth: 0.5 }, scene);
    head.position.set(x, 9.05, -3);
    head.material = markingMat;
  }
  // Static service-vehicle props provide scale and apron context; no operational simulation yet.
  const makeVehicle = (name: string, x: number, z: number, color: StandardMaterial, width = 1.35, length = 2.5) => {
    const van = MeshBuilder.CreateBox(name, { width, height: 0.85, depth: length }, scene);
    van.position.set(x, 0.62, z);
    van.material = color;
    const cabin = MeshBuilder.CreateBox(name + "-cab", { width: width * 0.88, height: 0.48, depth: length * 0.38 }, scene);
    cabin.position.set(x, 1.26, z - length * 0.22);
    cabin.material = glassMat;
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        const wheel = MeshBuilder.CreateCylinder(name + "-wheel", { height: 0.16, diameter: 0.42, tessellation: 10 }, scene);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(x + side * width * 0.48, 0.35, z + end * length * 0.32);
        wheel.material = darkMat;
      }
    }
  };
  makeVehicle("baggage-tractor", 19, 10, vehicleOrange, 1.1, 2.1);
  makeVehicle("airport-operations-van", 25, 14, vehicleWhite, 1.45, 2.8);
  makeVehicle("catering-truck", 34, 12, vehicleWhite, 1.8, 3.8);
  const serviceCart = MeshBuilder.CreateBox("baggage-cart", { width: 2.5, height: 0.65, depth: 1.2 }, scene);
  serviceCart.position.set(21.5, 0.48, 15.2);
  serviceCart.material = vehicleOrange;
  // Small tropical edge details hint at an Indonesian coastal airport environment.
  const palmMat = material("palm-trunk", new Color3(0.28, 0.22, 0.14));
  const leafMat = material("palm-leaves", new Color3(0.10, 0.34, 0.25));
  for (const x of [44, 48, 52]) {
    const trunk = MeshBuilder.CreateCylinder("palm-trunk", { height: 4, diameter: 0.28, tessellation: 7 }, scene);
    trunk.position.set(x, 2, 17);
    trunk.material = palmMat;
    const crown = MeshBuilder.CreateSphere("palm-crown", { diameter: 3, segments: 6 }, scene);
    crown.scaling.y = 0.45;
    crown.position.set(x, 4.1, 17);
    crown.material = leafMat;
  }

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


  // A320 cockpit: textured third-party GLB, loaded as a real model (not procedural box geometry).
  const trimMat = material("cockpit-trim", new Color3(0.28, 0.36, 0.42), 0.55);
  const cockpitSwitches: Array<{ mesh: Mesh; label: string; enabled: boolean }> = [];
  const instrumentScreens: Array<{ screen: Mesh; texture: DynamicTexture }> = [];
  const cockpitTarget = new Vector3(3.4, 2.62, 0.88);
  // The source model's nose points toward -Z, so the pilot looks forward along -Z.
  const cockpitLookTarget = cockpitTarget.add(new Vector3(0, 0, -1.75));
  let cockpitModelRoot: TransformNode | null = null;
  let cockpitModelContainer: TransformNode | null = null;
  let activeCameraPreset = "orbit";
  let pendingCockpitEntry = !startWithCinematic;
  const cockpitThrottlePivots: TransformNode[] = [];
  let parkingBrakeSet = true;
  let cockpitModelStatus: "loading" | "ready" | "failed" = "loading";

  // Prefer jsDelivr and retry GitHub raw if the CDN is unavailable.
  const A320_MODEL_BASES = [
    "https://cdn.jsdelivr.net/gh/Vaatsal-source/FlightSimulator@2799198a8593c9f8fec3b15b59a611c713efad21/public/models/aircraft/",
    "https://raw.githubusercontent.com/Vaatsal-source/FlightSimulator/2799198a8593c9f8fec3b15b59a611c713efad21/public/models/aircraft/"
  ];
  const A320_EYE = new Vector3(-0.45, 0.69, 2.6);
  const cockpitModelBasePosition = new Vector3(cockpitTarget.x - A320_EYE.x, cockpitTarget.y - A320_EYE.y, cockpitTarget.z - A320_EYE.z);
  const A320_HOTSPOTS: Array<{ label: string; point: [number, number, number]; radius: number }> = [
    { label: "BATTERY 1", point: [-0.031, 1.116, 2.44], radius: 0.017 },
    { label: "BATTERY 2", point: [-0.002, 1.115, 2.44], radius: 0.017 },
    { label: "EXT POWER", point: [0.041, 1.091, 2.38], radius: 0.019 },
    { label: "ADIRS 1", point: [-0.283, 1.151, 2.612], radius: 0.024 },
    { label: "ADIRS 2", point: [-0.231, 1.159, 2.61], radius: 0.024 },
    { label: "ADIRS 3", point: [-0.185, 1.17, 2.609], radius: 0.024 },
    { label: "GROUND POWER", point: [-0.279, 1.018, 2.24], radius: 0.021 },
    { label: "BEACON", point: [-0.098, 1.009, 2.189], radius: 0.019 },
    { label: "APU BLEED", point: [0, 1.05, 2.274], radius: 0.021 },
    { label: "APU MASTER", point: [-0.002, 1.015, 2.186], radius: 0.021 },
    { label: "APU START", point: [-0.001, 1.0, 2.147], radius: 0.021 },
    { label: "SEATBELT", point: [0.037, 0.996, 2.141], radius: 0.019 },
    { label: "TAXI LIGHT", point: [-0.043, 1.0, 2.145], radius: 0.019 },
    { label: "LANDING LIGHT", point: [-0.102, 0.996, 2.141], radius: 0.014 },
    { label: "ENGINE 1", point: [-0.023, 0.045, 2.304], radius: 0.021 },
    { label: "ENGINE 2", point: [0.026, 0.045, 2.304], radius: 0.021 },
    { label: "FLAPS", point: [0.079, 0.035, 2.402], radius: 0.032 },
    { label: "PARK BRAKE", point: [0.021, 0.035, 2.549], radius: 0.036 },
    { label: "BARO", point: [-0.251, 0.596, 1.968], radius: 0.03 },
    { label: "FCU", point: [-0.053, 0.605, 1.976], radius: 0.05 },
    { label: "ECAM", point: [0.015, 0.35, 1.77], radius: 0.08 },
    { label: "ECAM SD", point: [0.015, 0.19, 1.817], radius: 0.07 },
    { label: "MCDU", point: [-0.186, 0.058, 1.917], radius: 0.06 },
    { label: "RMP", point: [-0.189, 0.03, 2.128], radius: 0.05 }
  ];

  const addA320Screen = (
    name: string,
    tl: [number, number, number],
    tr: [number, number, number],
    bl: [number, number, number]
  ) => {
    if (!cockpitModelRoot) return;
    const topLeft = new Vector3(...tl);
    const topRight = new Vector3(...tr);
    const bottomLeft = new Vector3(...bl);
    const width = Vector3.Distance(topLeft, topRight);
    const height = Vector3.Distance(topLeft, bottomLeft);
    const center = topRight.add(bottomLeft).scale(0.5).add(new Vector3(0, 0, 0.002));
    const display = MeshBuilder.CreatePlane("a320-live-" + name, { width, height }, scene);
    display.position.copyFrom(center);
    display.rotation.x = -Math.atan2(Math.abs(bottomLeft.z - topLeft.z), Math.abs(topLeft.y - bottomLeft.y));
    display.parent = cockpitModelRoot;
    display.isPickable = true;
    const texture = new DynamicTexture("a320-live-texture-" + name, { width: 512, height: 384 }, scene, false);
    const displayMaterial = new StandardMaterial("a320-live-material-" + name, scene);
    displayMaterial.diffuseTexture = texture;
    displayMaterial.emissiveTexture = texture;
    displayMaterial.emissiveColor = new Color3(1, 1, 1);
    displayMaterial.disableLighting = true;
    displayMaterial.backFaceCulling = false;
    display.material = displayMaterial;
    instrumentScreens.push({ screen: display, texture });
  };

  const cockpitStatusElement = document.querySelector<HTMLElement>("#cockpit-system-status");
  if (cockpitStatusElement) cockpitStatusElement.textContent = "LOADING A320 COCKPIT · 0%";
  const loadA320Cockpit = async () => {
    let lastError: unknown = new Error("No A320 model source responded");
    for (const baseUrl of A320_MODEL_BASES) {
      try {
        return await SceneLoader.ImportMeshAsync("", baseUrl, "cockpit-airliner.glb", scene, (event) => {
          if (!cockpitStatusElement) return;
          const progress = event.lengthComputable && event.total > 0 ? Math.round(event.loaded / event.total * 100) : null;
          cockpitStatusElement.textContent = progress === null ? "LOADING A320 COCKPIT…" : "LOADING A320 COCKPIT · " + progress + "%";
        });
      } catch (error) {
        lastError = error;
        console.warn("A320 model source failed; trying next source", baseUrl, error);
      }
    }
    throw lastError;
  };

  void loadA320Cockpit().then((loaded) => {
    const container = new TransformNode("a320-cockpit-container", scene);
    const gltfRoot = loaded.meshes.find(mesh => mesh.name === "__root__") || loaded.meshes[0];
    if (!gltfRoot) throw new Error("A320 GLB contains no root mesh");
    for (const mesh of loaded.meshes) {
      if (!mesh.parent) mesh.parent = container;
      mesh.isPickable = false;
      mesh.receiveShadows = true;
    }
    cockpitModelRoot = gltfRoot as TransformNode;
    for (const [index, name] of ["thrust-left", "thrust-right"].entries()) {
      const lever = loaded.meshes.find(mesh => mesh.name === name);
      if (!lever) continue;
      const parent = lever.parent || cockpitModelRoot;
      const pivot = new TransformNode("a320-" + name + "-pivot", scene);
      pivot.parent = parent;
      pivot.position.set(index === 0 ? -0.09 : 0.091, -0.4, 2.3);
      const originalPosition = lever.position.clone();
      lever.parent = pivot;
      lever.position.copyFrom(originalPosition.subtract(pivot.position));
      cockpitThrottlePivots.push(pivot);
    }
    container.position.copyFrom(cockpitModelBasePosition);
    container.setEnabled(false);
    cockpitModelContainer = container;
    for (const hotspot of A320_HOTSPOTS) {
      const hit = MeshBuilder.CreateSphere("a320-hit-" + hotspot.label.toLowerCase().replace(/[^a-z0-9]+/g, "-"), { diameter: hotspot.radius * 2, segments: 8 }, scene);
      hit.position.set(...hotspot.point);
      hit.parent = cockpitModelRoot;
      hit.isPickable = true;
      const hitMaterial = new StandardMaterial("a320-hit-material-" + hotspot.label, scene);
      hitMaterial.alpha = 0.001;
      hitMaterial.disableDepthWrite = true;
      hit.material = hitMaterial;
      cockpitSwitches.push({ mesh: hit, label: hotspot.label, enabled: hotspot.label === "PARK BRAKE" });
    }
    addA320Screen("captain-pfd", [-0.634, 0.426, 1.748], [-0.449, 0.426, 1.748], [-0.634, 0.269, 1.794]);
    addA320Screen("captain-nd", [-0.436, 0.426, 1.748], [-0.261, 0.426, 1.748], [-0.436, 0.269, 1.794]);
    addA320Screen("engine-warning", [-0.079, 0.431, 1.747], [0.109, 0.431, 1.747], [-0.079, 0.269, 1.794]);
    addA320Screen("system-display", [-0.082, 0.245, 1.801], [0.112, 0.245, 1.801], [-0.082, 0.133, 1.833]);
    addA320Screen("first-officer-nd", [0.258, 0.426, 1.748], [0.437, 0.426, 1.748], [0.258, 0.269, 1.794]);
    addA320Screen("first-officer-pfd", [0.452, 0.426, 1.748], [0.634, 0.426, 1.748], [0.452, 0.269, 1.794]);
    cockpitModelStatus = "ready";
    exteriorMeshes.forEach(mesh => { mesh.isVisible = false; });
    activeCameraPreset = "cockpit";
    cockpitModelContainer.setEnabled(true);
    camera.alpha = Math.PI / 2;
    camera.beta = Math.PI / 2.12;
    camera.radius = 1.75;
    camera.setTarget(cockpitLookTarget);
    if (pendingCockpitEntry) {
      pendingCockpitEntry = false;
      document.querySelector<HTMLButtonElement>('[data-camera="cockpit"]')?.click();
    }
    refreshCockpitSystems();
  }).catch((error) => {
    cockpitModelStatus = "failed";
    activeCameraPreset = "orbit";
    cockpitModelContainer?.setEnabled(false);
    exteriorMeshes.forEach(mesh => { mesh.isVisible = true; });
    scene.meshes.filter(mesh => /^(main-wing|wing-center-accent|horizontal-tail|vertical-tail|turbofan-nacelle|engine-intake|main-gear-strut|main-gear-wheel|nose-gear-strut|nose-wheel)$/.test(mesh.name)).forEach(mesh => { mesh.isVisible = true; });
    camera.alpha = -Math.PI / 2.5;
    camera.beta = Math.PI / 3.1;
    camera.radius = 42;
    camera.setTarget(target);
    const status = document.querySelector<HTMLElement>("#cockpit-system-status");
    if (status) status.textContent = "A320 MODEL UNAVAILABLE · EXTERIOR VIEW ACTIVE";
    console.warn("A320 cockpit model failed to load from both sources", error);
  });

  // Passenger cabin blockout: lightweight seats, aisle, sidewalls and overhead bins.
  const cabinFloor = MeshBuilder.CreateBox("passenger-cabin-floor", { width: 2.15, height: 0.12, depth: 9.8 }, scene);
  cabinFloor.position.set(3.4, 2.05, 9.0);
  cabinFloor.material = roofMat;
  const cabinWallMat = material("cabin-sidewall", new Color3(0.68, 0.73, 0.77), 0.75);
  const cabinSeatMat = material("passenger-seat-fabric", new Color3(0.08, 0.29, 0.36), 0.9);
  const cabinTrimMat = material("passenger-seat-trim", new Color3(0.24, 0.33, 0.38), 0.65);
  const aisleMat = material("cabin-aisle", new Color3(0.28, 0.31, 0.34), 0.95);
  const aisle = MeshBuilder.CreateBox("cabin-center-aisle", { width: 0.42, height: 0.025, depth: 9.5 }, scene);
  aisle.position.set(3.4, 2.13, 9.0);
  aisle.material = aisleMat;
  const cabinSideLeft = MeshBuilder.CreateBox("cabin-left-sidewall", { width: 0.08, height: 1.55, depth: 9.8 }, scene);
  cabinSideLeft.position.set(2.32, 2.78, 9.0);
  cabinSideLeft.material = cabinWallMat;
  const cabinSideRight = cabinSideLeft.clone("cabin-right-sidewall");
  if (cabinSideRight) cabinSideRight.position.x = 4.48;
  const overheadBins: ReturnType<typeof MeshBuilder.CreateBox>[] = [];
  for (const x of [2.55, 4.25]) {
    const bin = MeshBuilder.CreateBox("overhead-baggage-bin", { width: 0.48, height: 0.38, depth: 9.5 }, scene);
    bin.position.set(x, 3.42, 9.0);
    bin.material = cabinTrimMat;
    overheadBins.push(bin);
    const binDoor = MeshBuilder.CreateBox("overhead-bin-door", { width: 0.035, height: 0.28, depth: 9.25 }, scene);
    binDoor.position.set(x + (x < 3.4 ? 0.25 : -0.25), 3.37, 9.0);
    binDoor.material = cabinWallMat;
    overheadBins.push(binDoor);
  }
  const passengerSeats: ReturnType<typeof MeshBuilder.CreateBox>[] = [];
  for (let row = 0; row < 8; row++) {
    const z = 5.0 + row * 1.08;
    for (const x of [2.82, 3.4, 3.98]) {
      const base = MeshBuilder.CreateBox("passenger-seat-base", { width: 0.48, height: 0.16, depth: 0.52 }, scene);
      base.position.set(x, 2.23, z);
      base.material = cabinTrimMat;
      const back = MeshBuilder.CreateBox("passenger-seat-back", { width: 0.48, height: 0.68, depth: 0.16 }, scene);
      back.position.set(x, 2.62, z + 0.2);
      back.material = cabinSeatMat;
      const head = MeshBuilder.CreateBox("passenger-seat-headrest", { width: 0.34, height: 0.2, depth: 0.18 }, scene);
      head.position.set(x, 3.05, z + 0.2);
      head.material = cabinTrimMat;
      passengerSeats.push(base, back, head);
    }
  }
  // Cabin service area: compact galley modules and a lavatory enclosure.
  const galleyMat = material("cabin-galley", new Color3(0.42, 0.48, 0.52), 0.65);
  const galley = MeshBuilder.CreateBox("aft-galley-unit", { width: 1.85, height: 1.25, depth: 0.72 }, scene);
  galley.position.set(3.4, 2.72, 13.45);
  galley.material = galleyMat;
  const galleyWorktop = MeshBuilder.CreateBox("galley-worktop", { width: 1.9, height: 0.08, depth: 0.76 }, scene);
  galleyWorktop.position.set(3.4, 3.35, 13.45);
  galleyWorktop.material = cabinWallMat;
  const galleyPanels: ReturnType<typeof MeshBuilder.CreateBox>[] = [galley, galleyWorktop];
  for (const x of [2.85, 3.4, 3.95]) {
    const compartment = MeshBuilder.CreateBox("galley-storage-panel", { width: 0.42, height: 0.52, depth: 0.045 }, scene);
    compartment.position.set(x, 2.95, 13.06);
    compartment.material = cabinTrimMat;
    galleyPanels.push(compartment);
  }
  const lavatory = MeshBuilder.CreateBox("lavatory-enclosure", { width: 0.92, height: 1.75, depth: 1.05 }, scene);
  lavatory.position.set(4.0, 2.92, 13.55);
  lavatory.material = cabinWallMat;
  const lavatoryDoor = MeshBuilder.CreateBox("lavatory-door", { width: 0.72, height: 1.42, depth: 0.06 }, scene);
  lavatoryDoor.position.set(3.95, 2.82, 13.0);
  lavatoryDoor.material = cabinTrimMat;
  const aftCabinDoor = MeshBuilder.CreateBox("aft-cabin-door", { width: 1.0, height: 1.72, depth: 0.12 }, scene);
  aftCabinDoor.position.set(2.75, 2.9, 13.5);
  aftCabinDoor.material = cabinTrimMat;
  const serviceArea = [ ...galleyPanels, lavatory, lavatoryDoor, aftCabinDoor ];

  // Ceiling light strips use emissive material rather than many dynamic lights.
  const cabinLightMat = new StandardMaterial("cabin-light-emission", scene);
  cabinLightMat.diffuseColor = new Color3(0.72, 0.83, 0.88);
  cabinLightMat.emissiveColor = new Color3(0.42, 0.58, 0.68);
  const cabinLights: ReturnType<typeof MeshBuilder.CreateBox>[] = [];
  for (const x of [3.05, 3.75]) {
    const lightStrip = MeshBuilder.CreateBox("cabin-ceiling-light-strip", { width: 0.08, height: 0.035, depth: 8.9 }, scene);
    lightStrip.position.set(x, 3.62, 9.0);
    lightStrip.material = cabinLightMat;
    cabinLights.push(lightStrip);
  }

  // Stylized, game-quality human NPC blockout: varied clothing, hair, limbs and proportions.
  const passengerClothes = [material("npc-shirt-blue", new Color3(0.12, 0.28, 0.52)), material("npc-shirt-olive", new Color3(0.25, 0.34, 0.22)), material("npc-shirt-rust", new Color3(0.52, 0.22, 0.15)), material("npc-shirt-neutral", new Color3(0.32, 0.34, 0.38))];
  const passengerSkin = [material("npc-skin-one", new Color3(0.68, 0.48, 0.35)), material("npc-skin-two", new Color3(0.48, 0.31, 0.23)), material("npc-skin-three", new Color3(0.78, 0.59, 0.45))];
  const passengerHair = material("npc-hair", new Color3(0.075, 0.055, 0.045));
  const passengerPants = material("npc-trousers", new Color3(0.10, 0.14, 0.20));
  const passengerShoes = material("npc-shoes", new Color3(0.045, 0.05, 0.06));
  const passengerRoots: TransformNode[] = [];
  const passengerMeshes: Array<ReturnType<typeof MeshBuilder.CreateSphere | typeof MeshBuilder.CreateCylinder | typeof MeshBuilder.CreateBox>> = [];
  const boardingTargets: Array<{ root: TransformNode; x: number; z: number; delay: number }> = [];
  let boardingStartedAt = -1;
  let boardingComplete = false;
  for (let row = 0; row < 6; row++) {
    const z = 5.0 + row * 1.08;
    for (let seat = 0; seat < 3; seat++) {
      const x = [2.82, 3.4, 3.98][seat];
      const root = new TransformNode("passenger-npc-root", scene);
      root.position.set(3.4, 2.12, 13.0);
      const shirt = passengerClothes[(row + seat) % passengerClothes.length];
      const skin = passengerSkin[(row * 2 + seat) % passengerSkin.length];
      const torso = MeshBuilder.CreateCylinder("npc-torso", { height: 0.62, diameterTop: 0.36, diameterBottom: 0.44, tessellation: 10 }, scene);
      torso.parent = root; torso.position.y = 0.83; torso.material = shirt;
      const head = MeshBuilder.CreateSphere("npc-head", { diameter: 0.34, segments: 10 }, scene);
      head.parent = root; head.position.y = 1.36; head.material = skin;
      const hair = MeshBuilder.CreateSphere("npc-hair", { diameter: 0.35, segments: 8 }, scene);
      hair.parent = root; hair.position.set(0, 1.49, 0.015); hair.scaling.y = 0.48; hair.material = passengerHair;
      for (const side of [-1, 1]) {
        const arm = MeshBuilder.CreateCylinder("npc-arm", { height: 0.56, diameter: 0.13, tessellation: 8 }, scene);
        arm.parent = root; arm.position.set(side * 0.27, 0.84, 0.015); arm.rotation.z = side * -0.16; arm.material = shirt;
        const leg = MeshBuilder.CreateCylinder("npc-leg", { height: 0.48, diameter: 0.17, tessellation: 8 }, scene);
        leg.parent = root; leg.position.set(side * 0.12, 0.29, 0.02); leg.material = passengerPants;
        const shoe = MeshBuilder.CreateBox("npc-shoe", { width: 0.17, height: 0.11, depth: 0.3 }, scene);
        shoe.parent = root; shoe.position.set(side * 0.12, 0.07, -0.06); shoe.material = passengerShoes;
      }
      root.setEnabled(false);
      passengerRoots.push(root);
      passengerMeshes.push(torso, head, hair);
      boardingTargets.push({ root, x, z: z + 0.12, delay: (row * 3 + seat) * 520 });
    }
  }
  // Terminal NPCs: original open-world-inspired characters with carry-on luggage.
  let jetBridgeStartedAt = -1;
  let jetBridgeComplete = false;
  let deboardingStartedAt = -1;
  let deboardingComplete = false;
  let passengerDoorOpen = false;
  const passengerDoorPivot = new TransformNode("aircraft-passenger-door-hinge", scene);
  passengerDoorPivot.position.set(4.02, 2.95, 4.15);
  const passengerDoor = MeshBuilder.CreateBox("aircraft-passenger-door", { width: 0.12, height: 1.45, depth: 0.82 }, scene);
  passengerDoor.parent = passengerDoorPivot;
  passengerDoor.position.set(0.08, 0, 0.41);
  passengerDoor.material = bodyMat;
  const bridgeExtension = MeshBuilder.CreateBox("jet-bridge-aircraft-connector", { width: 3.3, height: 1.15, depth: 1.35 }, scene);
  bridgeExtension.position.set(5.45, 3.45, 1.1);
  bridgeExtension.material = terminalMat;
  const bridgeExtensionGlass = MeshBuilder.CreateBox("jet-bridge-connector-glass", { width: 3.0, height: 0.42, depth: 1.39 }, scene);
  bridgeExtensionGlass.position.set(5.45, 3.5, 1.08);
  bridgeExtensionGlass.material = glassMat;
  const terminalRoots: TransformNode[] = [];
  const terminalTargets: Array<{ root: TransformNode; startX: number; startZ: number; endX: number; endZ: number; gateX: number; gateZ: number; delay: number }> = [];
  let terminalWalkStartedAt = -1;
  let terminalWalkComplete = false;
  const luggageMat = material("npc-carry-on", new Color3(0.16, 0.20, 0.25), 0.55);
  const luggageHandleMat = material("npc-luggage-handle", new Color3(0.55, 0.60, 0.64), 0.35);
  for (let i = 0; i < 8; i++) {
    const root = new TransformNode("terminal-passenger-root", scene);
    const startX = 19.5 + (i % 4) * 1.15;
    const startZ = 12.1 + Math.floor(i / 4) * 0.8;
    root.position.set(startX, 0.2, startZ);
    const shirt = passengerClothes[i % passengerClothes.length];
    const skin = passengerSkin[(i + 1) % passengerSkin.length];
    const body = MeshBuilder.CreateCylinder("terminal-npc-torso", { height: 0.68, diameterTop: 0.38, diameterBottom: 0.46, tessellation: 12 }, scene);
    body.parent = root; body.position.y = 0.88; body.material = shirt;
    const neck = MeshBuilder.CreateCylinder("terminal-npc-neck", { height: 0.12, diameter: 0.14, tessellation: 8 }, scene);
    neck.parent = root; neck.position.y = 1.26; neck.material = skin;
    const head = MeshBuilder.CreateSphere("terminal-npc-head", { diameter: 0.38, segments: 12 }, scene);
    head.parent = root; head.position.y = 1.48; head.material = skin;
    const hair = MeshBuilder.CreateSphere("terminal-npc-hair", { diameter: 0.39, segments: 10 }, scene);
    hair.parent = root; hair.position.set(0, 1.61, 0.015); hair.scaling.y = 0.48; hair.material = passengerHair;
    for (const side of [-1, 1]) {
      const arm = MeshBuilder.CreateCylinder("terminal-npc-arm", { height: 0.58, diameterTop: 0.12, diameterBottom: 0.16, tessellation: 8 }, scene);
      arm.parent = root; arm.position.set(side * 0.29, 0.9, 0); arm.rotation.z = side * -0.2; arm.material = shirt;
      const hand = MeshBuilder.CreateSphere("terminal-npc-hand", { diameter: 0.14, segments: 8 }, scene);
      hand.parent = root; hand.position.set(side * 0.31, 0.58, 0.01); hand.material = skin;
      const leg = MeshBuilder.CreateCylinder("terminal-npc-leg", { height: 0.52, diameter: 0.18, tessellation: 8 }, scene);
      leg.parent = root; leg.position.set(side * 0.12, 0.31, 0); leg.material = passengerPants;
      const shoe = MeshBuilder.CreateBox("terminal-npc-shoe", { width: 0.18, height: 0.11, depth: 0.31 }, scene);
      shoe.parent = root; shoe.position.set(side * 0.12, 0.06, -0.06); shoe.material = passengerShoes;
    }
    const suitcase = MeshBuilder.CreateBox("carry-on-suitcase", { width: 0.38, height: 0.52, depth: 0.2 }, scene);
    suitcase.parent = root; suitcase.position.set(0.48, 0.38, -0.02); suitcase.material = luggageMat;
    const handle = MeshBuilder.CreateBox("carry-on-handle", { width: 0.04, height: 0.2, depth: 0.04 }, scene);
    handle.parent = root; handle.position.set(0.48, 0.74, -0.02); handle.material = luggageHandleMat;
    root.setEnabled(false);
    terminalRoots.push(root);
    terminalTargets.push({ root, startX, startZ, endX: [21,25,29,33,36,21,25,29][i], endZ: 7.55 + (i % 2) * 0.55, gateX: 13.2 + (i % 4) * 0.45, gateZ: 1.7 + Math.floor(i / 4) * 0.45, delay: i * 650 });
  }

  // Airport staff and animated service traffic: original low-poly NPCs and vehicles.
  const staffUniform = material("airport-staff-uniform", new Color3(0.08, 0.28, 0.38));
  const staffVest = material("ground-crew-hi-vis", new Color3(0.92, 0.58, 0.08));
  const staffRoots: TransformNode[] = [];
  const marshallerArms: Array<{ arm: ReturnType<typeof MeshBuilder.CreateCylinder>; side: number }> = [];
  const staffRoutes: Array<{ root: TransformNode; fromX: number; fromZ: number; toX: number; toZ: number; delay: number }> = [];
  for (let i = 0; i < 4; i++) {
    const root = new TransformNode("airport-staff-root", scene);
    const fromX = [20.2, 25.2, 30.2, 35.2][i];
    const fromZ = [5.2, 5.2, 7.0, 7.0][i];
    root.position.set(fromX, 0.18, fromZ);
    const torso = MeshBuilder.CreateCylinder("airport-staff-torso", { height: 0.7, diameterTop: 0.38, diameterBottom: 0.46, tessellation: 10 }, scene);
    torso.parent = root; torso.position.y = 0.88; torso.material = i < 2 ? staffUniform : staffVest;
    const head = MeshBuilder.CreateSphere("airport-staff-head", { diameter: 0.36, segments: 10 }, scene);
    head.parent = root; head.position.y = 1.48; head.material = passengerSkin[i % passengerSkin.length];
    const hair = MeshBuilder.CreateSphere("airport-staff-hair", { diameter: 0.37, segments: 8 }, scene);
    hair.parent = root; hair.position.set(0, 1.61, 0.01); hair.scaling.y = 0.42; hair.material = passengerHair;
    for (const side of [-1, 1]) {
      const arm = MeshBuilder.CreateCylinder("airport-staff-arm", { height: 0.56, diameter: 0.13, tessellation: 8 }, scene);
      arm.parent = root; arm.position.set(side * 0.27, 0.88, 0); arm.rotation.z = side * -0.12; arm.material = torso.material;
      if (i === 0) marshallerArms.push({ arm, side });
      const leg = MeshBuilder.CreateCylinder("airport-staff-leg", { height: 0.5, diameter: 0.17, tessellation: 8 }, scene);
      leg.parent = root; leg.position.set(side * 0.12, 0.3, 0); leg.material = passengerPants;
    }
    root.setEnabled(false);
    staffRoots.push(root);
    staffRoutes.push({ root, fromX, fromZ, toX: [21.0, 26.0, 31.0, 34.0][i], toZ: [6.1, 6.1, 2.8, 2.8][i], delay: i * 420 });
  }
  const serviceTrafficRoots: TransformNode[] = [];
  const cateringLiftPlatforms: Array<ReturnType<typeof MeshBuilder.CreateBox>> = [];
  const serviceTrafficRoutes: Array<{ root: TransformNode; startX: number; startZ: number; endX: number; endZ: number; delay: number }> = [];
  for (let i = 0; i < 2; i++) {
    const root = new TransformNode("animated-service-vehicle-root", scene);
    const startX = i === 0 ? 18 : 37;
    const startZ = i === 0 ? 15.5 : 13.5;
    const body = MeshBuilder.CreateBox("animated-service-vehicle-body", { width: 1.45, height: 0.8, depth: 2.5 }, scene);
    body.parent = root; body.position.y = 0.58; body.material = i === 0 ? vehicleOrange : vehicleWhite;
    const cab = MeshBuilder.CreateBox("animated-service-vehicle-cab", { width: 1.25, height: 0.48, depth: 0.9 }, scene);
    cab.parent = root; cab.position.set(0, 1.18, -0.55); cab.material = glassMat;
    if (i === 1) {
      const liftPost = MeshBuilder.CreateBox("catering-lift-post", { width: 0.16, height: 1.45, depth: 0.16 }, scene);
      liftPost.parent = root; liftPost.position.set(0.48, 1.0, 0.55); liftPost.material = metalMat;
      const liftPlatform = MeshBuilder.CreateBox("catering-lift-platform", { width: 1.65, height: 0.12, depth: 1.25 }, scene);
      liftPlatform.parent = root; liftPlatform.position.set(0.48, 1.85, 0.55); liftPlatform.material = vehicleWhite;
      cateringLiftPlatforms.push(liftPlatform);
      const platformRail = MeshBuilder.CreateBox("catering-lift-rail", { width: 1.55, height: 0.48, depth: 0.08 }, scene);
      platformRail.parent = root; platformRail.position.set(0.48, 2.13, 1.12); platformRail.material = metalMat;
    }
    for (const side of [-1, 1]) for (const end of [-1, 1]) {
      const wheel = MeshBuilder.CreateCylinder("animated-service-wheel", { height: 0.14, diameter: 0.38, tessellation: 8 }, scene);
      wheel.parent = root; wheel.rotation.z = Math.PI / 2; wheel.position.set(side * 0.72, 0.32, end * 0.78); wheel.material = darkMat;
    }
    root.position.set(startX, 0, startZ);
    root.setEnabled(false);
    serviceTrafficRoots.push(root);
    serviceTrafficRoutes.push({ root, startX, startZ, endX: i === 0 ? 33 : 20, endZ: i === 0 ? 14.8 : 3.8, delay: i * 1800 });
  }
  // Baggage loader and lightweight moving luggage props for the apron scene.
  // Lightweight GPU, fuel truck and passenger stairs ground-service units.
  const groundServiceRoots: TransformNode[] = [];
  const gpuCableMeshes: Array<ReturnType<typeof MeshBuilder.CreateCylinder>> = [];
  const fuelHoseMeshes: Array<ReturnType<typeof MeshBuilder.CreateCylinder>> = [];
  const groundServiceRoutes: Array<{ root: TransformNode; startX: number; startZ: number; endX: number; endZ: number; delay: number }> = [];
  const groundServiceLabels = ["gpu-cart", "fuel-truck", "passenger-stairs"];
  for (let i = 0; i < 3; i++) {
    const root = new TransformNode("ground-service-" + groundServiceLabels[i], scene);
    const startX = [17, 22, 27][i], startZ = [19, 19, 19][i];
    const body = MeshBuilder.CreateBox("ground-service-body", { width: i === 1 ? 1.9 : 1.35, height: i === 1 ? 1.05 : 0.72, depth: i === 2 ? 2.8 : 2.1 }, scene);
    body.parent = root; body.position.y = i === 1 ? 0.72 : 0.52; body.material = i === 1 ? vehicleOrange : vehicleWhite;
    const cab = MeshBuilder.CreateBox("ground-service-cab", { width: 1.1, height: 0.58, depth: 0.85 }, scene);
    cab.parent = root; cab.position.set(0, i === 1 ? 1.48 : 1.0, -0.48); cab.material = glassMat;
    for (const side of [-1, 1]) for (const end of [-1, 1]) {
      const wheel = MeshBuilder.CreateCylinder("ground-service-wheel", { height: 0.13, diameter: 0.34, tessellation: 8 }, scene);
      wheel.parent = root; wheel.rotation.z = Math.PI / 2; wheel.position.set(side * 0.72, 0.28, end * 0.68); wheel.material = darkMat;
    }
    if (i === 0) {
      const cable = MeshBuilder.CreateCylinder("gpu-power-cable", { height: 1.8, diameter: 0.08, tessellation: 8 }, scene);
      cable.parent = root; cable.rotation.x = Math.PI / 2; cable.position.set(0, 0.62, 1.45); cable.material = darkMat;
      cable.scaling.y = 0.12; gpuCableMeshes.push(cable);
    } else if (i === 1) {
      const tank = MeshBuilder.CreateCylinder("fuel-truck-tank", { height: 1.5, diameter: 0.85, tessellation: 12 }, scene);
      tank.parent = root; tank.rotation.z = Math.PI / 2; tank.position.y = 1.45; tank.material = metalMat;
      const hose = MeshBuilder.CreateCylinder("fuel-hose", { height: 1.2, diameter: 0.07, tessellation: 8 }, scene);
      hose.parent = root; hose.position.set(1.0, 0.85, 0.35); hose.material = darkMat;
      hose.scaling.y = 0.15; fuelHoseMeshes.push(hose);
    } else {
      const stair = MeshBuilder.CreateBox("passenger-stair-flight", { width: 1.15, height: 1.5, depth: 2.1 }, scene);
      stair.parent = root; stair.position.set(0, 1.15, 1.25); stair.rotation.x = -0.42; stair.material = metalMat;
      for (let step = 0; step < 5; step++) {
        const tread = MeshBuilder.CreateBox("passenger-stair-tread", { width: 1.18, height: 0.07, depth: 0.32 }, scene);
        tread.parent = root; tread.position.set(0, 0.55 + step * 0.22, 0.55 + step * 0.3); tread.material = vehicleWhite;
      }
    }
    root.position.set(startX, 0, startZ); root.setEnabled(false);
    groundServiceRoots.push(root);
    groundServiceRoutes.push({ root, startX, startZ, endX: [8.5, 11.2, 14.2][i], endZ: [13.8, 16.2, 12.8][i], delay: i * 900 });
  }
  let groundServicesStartedAt = -1;
  let groundServicesComplete = false;
  let stairsBoardingStartedAt = -1;
  let stairsBoardingComplete = false;
  const baggageLoader = new TransformNode("baggage-loader-root", scene);
  baggageLoader.position.set(10.2, 0, 10.8);
  baggageLoader.setEnabled(false);
  const loaderBody = MeshBuilder.CreateBox("baggage-loader-body", { width: 1.35, height: 0.72, depth: 2.1 }, scene);
  loaderBody.parent = baggageLoader; loaderBody.position.set(0, 0.55, 0); loaderBody.material = vehicleWhite;
  const loaderCab = MeshBuilder.CreateBox("baggage-loader-cab", { width: 1.1, height: 0.62, depth: 0.85 }, scene);
  loaderCab.parent = baggageLoader; loaderCab.position.set(0, 1.12, -0.55); loaderCab.material = glassMat;
  for (const side of [-1, 1]) for (const end of [-1, 1]) {
    const wheel = MeshBuilder.CreateCylinder("baggage-loader-wheel", { height: 0.14, diameter: 0.38, tessellation: 8 }, scene);
    wheel.parent = baggageLoader; wheel.rotation.z = Math.PI / 2; wheel.position.set(side * 0.68, 0.3, end * 0.68); wheel.material = darkMat;
  }
  const conveyor = MeshBuilder.CreateBox("baggage-loader-conveyor", { width: 0.92, height: 0.16, depth: 4.7 }, scene);
  conveyor.parent = baggageLoader; conveyor.position.set(-0.1, 1.48, 2.9); conveyor.rotation.x = -0.08; conveyor.material = metalMat;
  const conveyorSideA = MeshBuilder.CreateBox("baggage-conveyor-rail", { width: 0.09, height: 0.2, depth: 4.7 }, scene);
  conveyorSideA.parent = baggageLoader; conveyorSideA.position.set(-0.62, 1.62, 2.9); conveyorSideA.rotation.x = -0.08; conveyorSideA.material = vehicleOrange;
  const conveyorSideB = conveyorSideA.clone("baggage-conveyor-rail-b");
  if (conveyorSideB) conveyorSideB.position.x = 0.42;
  const cargoOpening = MeshBuilder.CreateBox("aircraft-cargo-opening", { width: 0.08, height: 0.92, depth: 1.75 }, scene);
  cargoOpening.position.set(4.04, 2.05, 12.15);
  cargoOpening.material = darkMat;
  const cargoDoorPivot = new TransformNode("aircraft-cargo-door-hinge", scene);
  cargoDoorPivot.position.set(4.0, 2.05, 11.28);
  const cargoDoor = MeshBuilder.CreateBox("aircraft-cargo-door", { width: 0.12, height: 0.92, depth: 1.75 }, scene);
  cargoDoor.parent = cargoDoorPivot;
  cargoDoor.position.set(0.08, 0, 0.87);
  cargoDoor.material = bodyMat;
  cargoDoorPivot.rotation.y = 0;
  const panelMat = material("cargo-bay-interior", new Color3(0.055, 0.085, 0.12), 0.45);
  const cargoBayInterior = MeshBuilder.CreateBox("aircraft-cargo-bay-interior", { width: 0.5, height: 0.62, depth: 1.3 }, scene);
  cargoBayInterior.position.set(3.95, 2.05, 12.15);
  cargoBayInterior.material = panelMat;
  let cargoDoorOpen = false;
  const baggageBoxes: Array<{ mesh: ReturnType<typeof MeshBuilder.CreateBox>; offset: number }> = [];
  const baggageMatA = material("baggage-case-blue", new Color3(0.08, 0.25, 0.48), 0.65);
  const baggageMatB = material("baggage-case-orange", new Color3(0.72, 0.28, 0.08), 0.65);
  for (let i = 0; i < 5; i++) {
    const bag = MeshBuilder.CreateBox("moving-baggage-case", { width: 0.52, height: 0.42, depth: 0.58 }, scene);
    bag.parent = baggageLoader; bag.position.set(-0.1, 1.82, 0.8 + i * 0.82); bag.material = i % 2 ? baggageMatA : baggageMatB;
    bag.isVisible = false;
    baggageBoxes.push({ mesh: bag, offset: i * 0.9 });
  }
  let baggageStartedAt = -1;
  let baggageComplete = false;
  let apronActivityStartedAt = -1;
  let apronActivityComplete = false;

  const cabinDetails = [cabinFloor, aisle, cabinSideLeft, cabinSideRight, ...overheadBins, ...passengerSeats, ...serviceArea, ...cabinLights];
  cabinDetails.forEach(mesh => { mesh.isVisible = false; });
  const exteriorMeshes = [fuselage, nose, windshield];
  // Keep a visible exterior aircraft while the remote cockpit model is loading.
  exteriorMeshes.forEach(mesh => { mesh.isVisible = true; });
  const fps = document.querySelector<HTMLElement>("#scene-fps");
  const presets: Record<string, { alpha: number; beta: number; radius: number; cockpit?: boolean; cabin?: boolean; target?: Vector3 }> = {
    orbit: { alpha: -Math.PI / 2.5, beta: Math.PI / 3.1, radius: 42 },
    front: { alpha: -Math.PI / 2, beta: Math.PI / 2.1, radius: 32 },
    side: { alpha: 0, beta: Math.PI / 2.2, radius: 38 },
    top: { alpha: -Math.PI / 2, beta: 0.18, radius: 40 },
    cockpit: { alpha: Math.PI / 2, beta: Math.PI / 2.12, radius: 1.75, cockpit: true, target: cockpitLookTarget },
    cabin: { alpha: Math.PI / 2, beta: Math.PI / 2.15, radius: 5.8, cockpit: true, cabin: true, target: new Vector3(3.4, 2.75, 9.2) },
    terminal: { alpha: -Math.PI / 2.7, beta: Math.PI / 2.65, radius: 25, target: new Vector3(28, 1.4, 9) }
  };
  // Keep the aircraft exterior visible until the cockpit asset has loaded.
  const flightVisualParts = scene.meshes.filter(mesh => /^(fuselage|nose-cone|main-wing|wing-center-accent|horizontal-tail|vertical-tail|turbofan-nacelle|engine-intake|cockpit-windshield|main-gear-strut|main-gear-wheel|nose-gear-strut|nose-wheel)$/.test(mesh.name));
  const flightOriginalPositions = flightVisualParts.map(mesh => mesh.position.clone());
  const flightOffset = Vector3.Zero();

  // Remote aircraft are lightweight client-side representations of other room members.
  const remoteAircraft = new Map<string, {
    root: TransformNode;
    target: Vector3;
    heading: number;
    targetHeading: number;
    lastSeen: number;
    label: ReturnType<typeof MeshBuilder.CreatePlane>;
    labelTexture: DynamicTexture;
    name: string;
    phase: string;
  }>();
  const remoteBodyMat = material("remote-aircraft-body", new Color3(0.16, 0.76, 0.82), 0.42);
  const remoteAccentMat = material("remote-aircraft-accent", new Color3(0.055, 0.30, 0.38), 0.5);
  const makeRemoteAircraft = (state: SharedAircraftState) => {
    const root = new TransformNode("remote-aircraft-" + state.playerId, scene);
    const body = MeshBuilder.CreateCylinder("remote-fuselage-" + state.playerId, { height: 15, diameterTop: 0.55, diameterBottom: 1.08, tessellation: 12 }, scene);
    body.rotation.x = Math.PI / 2; body.material = remoteBodyMat; body.parent = root;
    const nose = MeshBuilder.CreateSphere("remote-nose-" + state.playerId, { diameter: 1.08, segments: 8 }, scene);
    nose.scaling.z = 1.35; nose.position.z = -8.0; nose.material = remoteBodyMat; nose.parent = root;
    const wings = MeshBuilder.CreateBox("remote-wings-" + state.playerId, { width: 13.5, height: 0.18, depth: 2.2 }, scene);
    wings.position.z = 0.2; wings.position.y = -0.16; wings.material = remoteBodyMat; wings.parent = root;
    const tail = MeshBuilder.CreateBox("remote-tail-" + state.playerId, { width: 5.2, height: 0.14, depth: 1.2 }, scene);
    tail.position.set(0, 0.12, 6.0); tail.material = remoteBodyMat; tail.parent = root;
    const fin = MeshBuilder.CreateBox("remote-fin-" + state.playerId, { width: 0.16, height: 1.8, depth: 1.5 }, scene);
    fin.position.set(0, 0.9, 6.0); fin.material = remoteAccentMat; fin.parent = root;
    const label = MeshBuilder.CreatePlane("remote-label-" + state.playerId, { width: 7.5, height: 1.65 }, scene);
    label.billboardMode = Mesh.BILLBOARDMODE_ALL;
    label.position.y = 5.2;
    label.parent = root;
    const labelTexture = new DynamicTexture("remote-label-texture-" + state.playerId, { width: 512, height: 112 }, scene, true);
    labelTexture.hasAlpha = true;
    const labelMaterial = new StandardMaterial("remote-label-material-" + state.playerId, scene);
    labelMaterial.diffuseTexture = labelTexture;
    labelMaterial.opacityTexture = labelTexture;
    labelMaterial.emissiveColor = new Color3(1, 1, 1);
    labelMaterial.disableLighting = true;
    label.material = labelMaterial;
    const drawLabel = (name: string, phase: string) => {
      labelTexture.clear();
      labelTexture.drawText(name.slice(0, 22), null, 48, "bold 34px Arial", "#f4fbff", "rgba(8,18,29,0.88)", true);
      labelTexture.drawText(phase.slice(0, 22), null, 88, "24px Arial", "#76dce8", "transparent", true);
    };
    drawLabel(state.name, state.phase);
    root.position.set(state.x, state.y, state.z);
    root.rotation.y = (state.heading - 180) * Math.PI / 180;
    root.setEnabled(true);
    return { root, target: new Vector3(state.x, state.y, state.z), heading: state.heading, targetHeading: state.heading, lastSeen: Date.now(), label, labelTexture, name: state.name, phase: state.phase };
  };
  const removeRemoteAircraft = (playerId: string) => {
    const aircraft = remoteAircraft.get(playerId);
    if (!aircraft) return;
    aircraft.labelTexture.dispose();
    aircraft.root.getChildMeshes().forEach(mesh => mesh.dispose());
    aircraft.root.dispose();
    remoteAircraft.delete(playerId);
  };
  const stopRemoteUpdates = onSharedAircraftState(state => {
    if (state.airport !== departureCode) {
      removeRemoteAircraft(state.playerId);
      return;
    }
    let aircraft = remoteAircraft.get(state.playerId);
    if (!aircraft) {
      aircraft = makeRemoteAircraft(state);
      remoteAircraft.set(state.playerId, aircraft);
    }
    aircraft.target.set(state.x, state.y, state.z);
    aircraft.targetHeading = state.heading;
    aircraft.lastSeen = Date.now();
    if (aircraft.name !== state.name || aircraft.phase !== state.phase) {
      aircraft.name = state.name;
      aircraft.phase = state.phase;
      aircraft.labelTexture.clear();
      aircraft.labelTexture.drawText(state.name.slice(0, 22), null, 48, "bold 34px Arial", "#f4fbff", "rgba(8,18,29,0.88)", true);
      aircraft.labelTexture.drawText(state.phase.slice(0, 22), null, 88, "24px Arial", "#76dce8", "transparent", true);
    }
  });
  let lastMultiplayerSend = 0;
  let flightActive = false;
  let flightThrottle = 0;
  let flightSteering = 0;
  let simulatedHeading = 180;
  const simDestinations = [
    { code: "WIII", name: "JAKARTA", bearing: 285 },
    { code: "WADD", name: "BALI", bearing: 115 },
    { code: "WARR", name: "SURABAYA", bearing: 95 },
    { code: "WAAA", name: "MAKASSAR", bearing: 65 }
  ];
  let selectedDestination = 0;
  let routeDistance = 0;
  let flightLanded = false;
  let flightElapsedSeconds = 0;
  let savedFlightCount = 0;
  const gameFailureTypes = [
    { title: "DISPLAY GLITCH", detail: "Simulated cockpit display interruption." },
    { title: "CABIN SYSTEM ALERT", detail: "Simulated cabin comfort system alert." },
    { title: "AUX POWER FAULT", detail: "Simulated auxiliary system warning." }
  ];
  let activeGameFailure: {title:string;detail:string} | null = null;
  let nextGameFailureAt = 38 + Math.random() * 24;
  const updateGameFailureAlert = () => {
    const alert = document.querySelector<HTMLElement>("#failure-alert");
    const title = document.querySelector<HTMLElement>("#failure-alert-title");
    const detail = document.querySelector<HTMLElement>("#failure-alert-detail");
    if (alert) alert.hidden = !activeGameFailure;
    if (title) title.textContent = activeGameFailure?.title || "SYSTEM ALERT";
    if (detail) detail.textContent = activeGameFailure?.detail || "No active event";
  };
  const routeLength = 45;
  // Approximate scheduled flight durations (minutes) between supported game airports.
  // Gameplay compresses each route to one quarter of its real-world duration.
  const routeDurationMinutes: Record<string, number> = {
    "WIII-WARR": 95, "WIII-WADD": 120, "WIII-WIMM": 140, "WIII-WALL": 155,
    "WARR-WADD": 60, "WARR-WIMM": 145, "WARR-WALL": 110,
    "WADD-WIMM": 165, "WADD-WALL": 95, "WIMM-WALL": 250
  };
  const profileForRoute = (() => {
    try { return JSON.parse(localStorage.getItem("ifs-pilot-profile-v1") || "{}") as { flightSetup?: { departure?: string; arrival?: string } }; }
    catch { return {}; }
  })();
  const departureCode = String(profileForRoute.flightSetup?.departure || "WIII");
  const arrivalCode = String(profileForRoute.flightSetup?.arrival || "WARR");
  const routeKey = departureCode + "-" + arrivalCode;
  const reverseRouteKey = arrivalCode + "-" + departureCode;
  const realFlightMinutes = routeDurationMinutes[routeKey] || routeDurationMinutes[reverseRouteKey] || 100;
  const targetGameDurationSeconds = realFlightMinutes * 60 / 4;
  const updateFlightProgress = () => {
    const percent = Math.min(100, Math.round((routeDistance / routeLength) * 100));
    const phase = flightLanded ? "LANDED" : percent >= 100 ? "LANDING READY" : percent >= 72 ? "APPROACH" : "EN ROUTE";
    const fill = document.querySelector<HTMLElement>("#flight-progress-fill");
    const percentLabel = document.querySelector<HTMLElement>("#flight-progress-percent");
    const waypointLabel = document.querySelector<HTMLElement>("#flight-progress-waypoint");
    const destinationLabel = document.querySelector<HTMLElement>("#flight-progress-destination");
    const speedLabel = document.querySelector<HTMLElement>("#flight-progress-speed");
    if (fill) fill.style.width = percent + "%";
    if (percentLabel) percentLabel.textContent = percent + "%";
    if (waypointLabel) waypointLabel.textContent = "PHASE · " + phase;
    if (destinationLabel) destinationLabel.textContent = "TO · " + simDestinations[selectedDestination].name;
    if (speedLabel) speedLabel.textContent = "SIM SPEED · " + Math.round(flightThrottle * 320);
    const timeLabel = document.querySelector<HTMLElement>("#flight-time-status");
    const formatTime = (seconds: number) => Math.floor(seconds / 60) + "m " + String(seconds % 60).padStart(2, "0") + "s";
    if (timeLabel) {
      const elapsed = Math.max(0, Math.floor(flightElapsedSeconds));
      const target = Math.max(0, Math.round(targetGameDurationSeconds));
      timeLabel.textContent = "TIME · " + formatTime(elapsed) + " / EST. " + formatTime(target);
    }
    const turbulenceLabel = document.querySelector<HTMLElement>("#flight-turbulence-status");
    if (turbulenceLabel) turbulenceLabel.textContent = "AIR · " + (turbulenceStrength >= 4 ? "ROUGH" : turbulenceStrength >= 2 ? "BUMPY" : turbulenceStrength > 0 ? "LIGHT" : "SMOOTH");
    const remainingLabel = document.querySelector<HTMLElement>("#flight-remaining-status");
    if (remainingLabel) {
      const remainingDistance = Math.max(0, routeLength - routeDistance);
      const remainingSeconds = flightThrottle > 0
        ? Math.ceil(remainingDistance / (routeLength / targetGameDurationSeconds * flightThrottle))
        : 0;
      remainingLabel.textContent = flightLanded ? "REMAINING · ARRIVED"
        : routeDistance >= routeLength ? "REMAINING · LANDING READY"
        : flightThrottle <= 0 ? "REMAINING · PAUSED"
        : "REMAINING · " + formatTime(remainingSeconds);
    }
    const resultBanner = document.querySelector<HTMLElement>("#flight-result-banner");
    const resultDestination = document.querySelector<HTMLElement>("#flight-result-destination");
    if (resultBanner) resultBanner.hidden = !flightLanded;
    if (resultDestination) resultDestination.textContent = "Arrived at " + simDestinations[selectedDestination].name + " · " + simDestinations[selectedDestination].code;
    const resultDuration = document.querySelector<HTMLElement>("#flight-result-duration");
    const resultSaved = document.querySelector<HTMLElement>("#flight-result-saved");
    if (resultDuration) resultDuration.textContent = "Simulated time · " + Math.floor(flightElapsedSeconds / 60) + "m " + Math.floor(flightElapsedSeconds % 60) + "s";
    if (resultSaved) resultSaved.textContent = "Saved on this device · " + savedFlightCount + " flight" + (savedFlightCount === 1 ? "" : "s") + " in log";
    const landButton = document.querySelector<HTMLButtonElement>('[data-cabin-action="land-flight"]');
    if (landButton) { landButton.disabled = percent < 100 || flightLanded; landButton.textContent = flightLanded ? "Landing complete" : "Complete landing"; }
  };

  let flightVertical = 0;
  let previousFlightFrame = performance.now();
  let nextLightningAt = previousFlightFrame + 9000;
  let lightningFlashUntil = 0;
  const flightStatus = (message: string) => {
    const status = document.querySelector<HTMLElement>("#terminal-flow-status");
    if (status) status.textContent = message + " · simulation only";
  };
  const analogCleanup: Array<() => void> = [];
  const throttlePad = document.querySelector<HTMLElement>("#throttle-pad");
  const throttleThumb = document.querySelector<HTMLElement>("#throttle-thumb");
  const maneuverPad = document.querySelector<HTMLElement>("#maneuver-pad");
  const maneuverThumb = document.querySelector<HTMLElement>("#maneuver-thumb");
  const updateAnalogVisuals = () => {
    if (throttleThumb) throttleThumb.style.bottom = (flightThrottle * 100) + "%";
    if (maneuverThumb) maneuverThumb.style.left = ((flightSteering + 1) * 50) + "%";
  };
  const bindAnalog = (pad: HTMLElement | null, axis: "throttle" | "maneuver") => {
    if (!pad) return;
    let pointer: number | null = null;
    const update = (event: PointerEvent) => {
      const rect = pad.getBoundingClientRect();
      if (axis === "throttle") flightThrottle = Math.max(0, Math.min(1, 1 - (event.clientY - rect.top) / rect.height));
      else flightSteering = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2));
      updateAnalogVisuals();
      flightStatus(axis === "throttle" ? "Throttle " + Math.round(flightThrottle * 100) + "%" : "Maneuver " + Math.round(flightSteering * 100));
    };
    const down = (event: PointerEvent) => { pointer = event.pointerId; pad.setPointerCapture(pointer); update(event); };
    const move = (event: PointerEvent) => { if (pointer === event.pointerId) update(event); };
    const up = (event: PointerEvent) => { if (pointer !== event.pointerId) return; pointer = null; if (axis === "maneuver") { flightSteering = 0; updateAnalogVisuals(); } };
    pad.addEventListener("pointerdown", down);
    pad.addEventListener("pointermove", move);
    pad.addEventListener("pointerup", up);
    pad.addEventListener("pointercancel", up);
    analogCleanup.push(() => { pad.removeEventListener("pointerdown", down); pad.removeEventListener("pointermove", move); pad.removeEventListener("pointerup", up); pad.removeEventListener("pointercancel", up); });
  };
  bindAnalog(throttlePad, "throttle");
  bindAnalog(maneuverPad, "maneuver");
  updateAnalogVisuals();
  updateFlightProgress();
  const refreshCockpitSystems = () => {
    updateFlightProgress();
    const isOn = (label: string) => cockpitSwitches.find(item => item.label === label)?.enabled === true;
    const powered = isOn("BATTERY 1") && isOn("BATTERY 2");
    const screensOn = powered;
    instrumentScreens.forEach(({ screen, texture }, index) => {
      const ctx = texture.getContext();
      ctx.clearRect(0, 0, 512, 384);
      ctx.fillStyle = "#06131c";
      ctx.fillRect(0, 0, 512, 384);
      if (screensOn) {
        const speed = Math.round(flightThrottle * 320);
        const heading = Math.round((simulatedHeading + 360) % 360);
        const altitude = Math.round(1200 + Math.max(0, flightOffset.z * -8));
        ctx.fillStyle = "#42d9ed";
        ctx.font = "bold 25px Arial";
        ctx.fillText(index === 0 || index === 5 ? "PRIMARY FLIGHT DISPLAY" : index === 1 || index === 4 ? "NAVIGATION DISPLAY" : index === 2 ? "ENGINE WARNING" : "SYSTEM DISPLAY", 22, 42);
        ctx.strokeStyle = "#247b8b";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(20, 58); ctx.lineTo(492, 58); ctx.stroke();
        ctx.fillStyle = "#e5faff";
        ctx.font = "bold 52px Arial";
        if (index === 0 || index === 5) {
          ctx.fillText(String(speed), 24, 145);
          ctx.font = "20px Arial"; ctx.fillText("SIM SPEED", 26, 178);
          ctx.font = "bold 38px Arial"; ctx.fillText(String(altitude), 24, 260);
          ctx.font = "20px Arial"; ctx.fillText("ALTITUDE", 26, 292);
        } else if (index === 1 || index === 4) {
          ctx.font = "bold 34px Arial";
          ctx.fillText(String(heading).padStart(3, "0") + "°", 24, 105);
          ctx.font = "17px Arial"; ctx.fillText("HEADING  ·  " + (flightActive ? "ACTIVE" : "STANDBY"), 26, 130);
          // Stylized in-game navigation radar: illustrative route, not real navigation data.
          const cx = 256, cy = 258, radius = 104;
          ctx.strokeStyle = "#1d7180"; ctx.lineWidth = 2;
          [35, 68, 102].forEach(r => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); });
          ctx.beginPath(); ctx.moveTo(cx - radius, cy); ctx.lineTo(cx + radius, cy); ctx.moveTo(cx, cy - radius); ctx.lineTo(cx, cy + radius); ctx.stroke();
          ctx.setLineDash([7, 7]); ctx.strokeStyle = "#42d9ed"; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(cx, cy + 72); ctx.lineTo(cx + 48, cy + 20); ctx.lineTo(cx + 18, cy - 42); ctx.lineTo(cx + 72, cy - 82); ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = "#42d9ed"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx, cy + 72); ctx.lineTo(cx + 72, cy - 82); ctx.stroke();
          ctx.save(); ctx.translate(cx, cy); ctx.rotate((heading - 180) * Math.PI / 180);
          ctx.fillStyle = "#f4fbff"; ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(12, 13); ctx.lineTo(0, 7); ctx.lineTo(-12, 13); ctx.closePath(); ctx.fill(); ctx.restore();
          const destination = simDestinations[selectedDestination];
          ctx.fillStyle = "#42d9ed"; ctx.font = "bold 18px Arial"; ctx.fillText(destination.code + " · " + destination.name, 22, 365);
          ctx.fillStyle = "#a9c6d0"; ctx.font = "14px Arial"; ctx.fillText(routeDistance >= routeLength ? "LANDING READY" : "DIRECT ROUTE · " + Math.min(100, Math.round(routeDistance / routeLength * 100)) + "%", 22, 345);
          ctx.fillStyle = "#f7c96a"; ctx.beginPath(); ctx.arc(cx + Math.cos((destination.bearing - heading) * Math.PI / 180) * 76, cy - Math.sin((destination.bearing - heading) * Math.PI / 180) * 76, 7, 0, Math.PI * 2); ctx.fill();
        } else if (index === 2) {
          ctx.fillText(flightThrottle > 0 ? "RUN" : "IDLE", 24, 145);
          ctx.font = "20px Arial"; ctx.fillText("ENGINE", 26, 178);
          ctx.font = "bold 34px Arial"; ctx.fillText(Math.round(flightThrottle * 100) + "%", 24, 260);
          ctx.font = "20px Arial"; ctx.fillText("THROTTLE", 26, 292);
        } else {
          ctx.font = "bold 30px Arial";
          ctx.fillText("ELECTRICAL", 24, 115);
          ctx.font = "21px Arial";
          ctx.fillText("BAT 1  " + (isOn("BATTERY 1") ? "ON" : "OFF"), 24, 175);
          ctx.fillText("BAT 2  " + (isOn("BATTERY 2") ? "ON" : "OFF"), 24, 215);
          ctx.fillText("APU    " + (isOn("APU MASTER") ? "ON" : "OFF"), 24, 255);
          ctx.fillText("EXT PWR " + (isOn("EXT POWER") ? "ON" : "OFF"), 24, 295);
        }
      }
      texture.update();
      const screenMaterial = screen.material as StandardMaterial;
      screenMaterial.emissiveColor = screensOn ? new Color3(0.015, 0.32, 0.42) : new Color3(0, 0, 0);

    });
    const status = document.querySelector<HTMLElement>("#cockpit-system-status");
    const active = cockpitSwitches.filter(item => item.enabled).map(item => item.label);
    const state = cockpitModelStatus === "loading" ? "COCKPIT MODEL LOADING" : cockpitModelStatus === "failed" ? "COCKPIT MODEL FAILED" : screensOn ? "A320 DISPLAYS ACTIVE" : "COLD & DARK · BATTERIES OFF";
    if (status) status.textContent = state + (active.length ? " · " + active.join(" / ") : "");
  };
  const cockpitTapHandler = (event: PointerEvent) => {
    const renderScaleX = engine.getRenderWidth() / Math.max(1, canvas.clientWidth);
    const renderScaleY = engine.getRenderHeight() / Math.max(1, canvas.clientHeight);
    const picked = scene.pick(event.offsetX * renderScaleX, event.offsetY * renderScaleY);
    const mesh = picked?.hit ? picked.pickedMesh : null;
    if (mesh === instrumentScreens[1]?.screen) {
      selectedDestination = (selectedDestination + 1) % simDestinations.length;
      routeDistance = 0;
      refreshCockpitSystems();
      flightStatus("Destination set to " + simDestinations[selectedDestination].name);
      return;
    }
    const control = cockpitSwitches.find(item => item.mesh === mesh);
    if (!control) return;
    control.enabled = !control.enabled;
    const changed = ((control.mesh.material || trimMat) as StandardMaterial).clone("cockpit-switch-" + control.label + "-" + Math.round(performance.now())) as StandardMaterial | null;
    if (!changed) return;
    changed.emissiveColor = control.enabled ? new Color3(0.08, 0.62, 0.72) : new Color3(0.015, 0.025, 0.035);
    control.mesh.material = changed;
    if (control.label === "MCDU") {
      selectedDestination = (selectedDestination + 1) % simDestinations.length;
      routeDistance = 0;
      flightStatus("MCDU route set to " + simDestinations[selectedDestination].name);
    }
    if (control.label === "FCU") {
      simulatedHeading = (simulatedHeading + 10) % 360;
      flightStatus("FCU heading selected · " + String(simulatedHeading).padStart(3, "0") + "°");
    }
    if (control.label === "PARK BRAKE") {
      parkingBrakeSet = control.enabled;
      const state = document.querySelector<HTMLElement>("#cockpit-system-status");
      if (state) state.textContent = control.enabled ? "PARKING BRAKE · SET" : "PARKING BRAKE · RELEASED";
    }
    refreshCockpitSystems();
    flightStatus(control.label + (control.enabled ? " enabled" : " disabled"));
  };
  canvas.addEventListener("pointerup", cockpitTapHandler);
  analogCleanup.push(() => canvas.removeEventListener("pointerup", cockpitTapHandler));
  const cabinActionButtons = document.querySelectorAll<HTMLButtonElement>("[data-cabin-action]");
  const inspectionChecks = Array.from(document.querySelectorAll<HTMLInputElement>("[data-check-item]"));
  const inspectionStart = document.querySelector<HTMLButtonElement>('[data-cabin-action="flight-start"]');
  const inspectionProgress = document.querySelector<HTMLElement>("#checklist-progress");
  const inspectionStatus = document.querySelector<HTMLElement>("#checklist-status");
  const updateInspection = () => {
    const completed = inspectionChecks.filter(item => item.checked).length;
    if (inspectionProgress) inspectionProgress.textContent = completed + " / " + inspectionChecks.length;
    if (inspectionStatus) inspectionStatus.textContent = completed === inspectionChecks.length ? "Inspection complete · flight unlocked" : "Inspection pending";
    if (inspectionStart) {
      inspectionStart.disabled = completed !== inspectionChecks.length;
      if (completed !== inspectionChecks.length) {
        inspectionStart.textContent = "Complete inspection first";
        inspectionStart.classList.remove("selected");
      } else if (!flightActive && !flightLanded) {
        inspectionStart.textContent = "Start free flight";
      }
    }
  };
  inspectionChecks.forEach(item => item.addEventListener("change", updateInspection));
  document.querySelector<HTMLButtonElement>("#checklist-reset")?.addEventListener("click", () => {
    inspectionChecks.forEach(item => { item.checked = false; });
    updateInspection();
  });
  updateInspection();
  let cabinLightsOn = true;
  let passengersVisible = true;
  let aftDoorOpen = false;
  const cabinActionHandlers: Array<() => void> = [];
  cabinActionButtons.forEach(button => {
    const handler = () => {
      const action = button.dataset.cabinAction;
      if (action === "lights") {
        cabinLightsOn = !cabinLightsOn;
        cabinLights.forEach(mesh => { mesh.isVisible = cabinLightsOn; });
        button.textContent = cabinLightsOn ? "Lights: On" : "Lights: Off";
        button.classList.toggle("selected", cabinLightsOn);
      } else if (action === "passengers") {
        passengersVisible = !passengersVisible;
        passengerRoots.forEach(root => root.setEnabled(passengersVisible));
        button.textContent = passengersVisible ? "Passengers: On" : "Passengers: Off";
        button.classList.toggle("selected", passengersVisible);
      } else if (action === "boarding") {
        document.querySelector<HTMLButtonElement>('[data-camera="cabin"]')?.click();
        boardingStartedAt = performance.now();
        boardingComplete = false;
        passengerRoots.forEach(root => root.setEnabled(passengersVisible));
        button.textContent = "Boarding: In progress";
        button.classList.add("selected");
      } else if (action === "terminal-walk") {
        document.querySelector<HTMLButtonElement>('[data-camera="terminal"]')?.click();
        terminalWalkStartedAt = performance.now();
        terminalWalkComplete = false;
        terminalRoots.forEach(root => root.setEnabled(true));
        button.textContent = "Terminal: Check-in";
        const flowStatus = document.querySelector<HTMLElement>("#terminal-flow-status");
        if (flowStatus) flowStatus.textContent = "Check-in in progress · boarding passes being prepared";
        button.classList.add("selected");
      } else if (action === "apron-activity") {
        document.querySelector<HTMLButtonElement>('[data-camera="terminal"]')?.click();
        apronActivityStartedAt = performance.now();
        apronActivityComplete = false;
        staffRoots.forEach(root => root.setEnabled(true));
        serviceTrafficRoots.forEach(root => root.setEnabled(true));
        button.textContent = "Apron: Active";
        button.classList.add("selected");
        const flowStatus = document.querySelector<HTMLElement>("#terminal-flow-status");
        if (flowStatus) flowStatus.textContent = "Airport staff and ground service vehicles active · simulation only";
      } else if (action === "reset-apron") {
        apronActivityStartedAt = -1;
        apronActivityComplete = false;
        staffRoots.forEach(root => root.setEnabled(false));
        serviceTrafficRoots.forEach(root => root.setEnabled(false));
        staffRoutes.forEach(staff => { staff.root.position.set(staff.fromX, 0.18, staff.fromZ); });
        serviceTrafficRoutes.forEach(vehicle => { vehicle.root.position.set(vehicle.startX, 0, vehicle.startZ); });
        const startButton = document.querySelector<HTMLButtonElement>('[data-cabin-action="apron-activity"]');
        if (startButton) { startButton.textContent = "Start apron activity"; startButton.classList.remove("selected"); }
        button.textContent = "Reset apron";
        const flowStatus = document.querySelector<HTMLElement>("#terminal-flow-status");
        if (flowStatus) flowStatus.textContent = "Apron activity reset · simulation only";
      } else if (action === "stairs-boarding") {
        document.querySelector<HTMLButtonElement>('[data-camera="terminal"]')?.click();
        stairsBoardingStartedAt = performance.now();
        stairsBoardingComplete = false;
        terminalTargets.forEach(passenger => { passenger.root.position.set(passenger.gateX, 0.2, passenger.gateZ); passenger.root.setEnabled(true); });
        button.textContent = "Stairs: Boarding";
        button.classList.add("selected");
        const flowStatus = document.querySelector<HTMLElement>("#terminal-flow-status");
        if (flowStatus) flowStatus.textContent = "Passengers walking to mobile stairs · simulation only";
      } else if (action === "reset-stairs-boarding") {
        stairsBoardingStartedAt = -1;
        stairsBoardingComplete = false;
        terminalTargets.forEach(passenger => { passenger.root.position.set(passenger.gateX, 0.2, passenger.gateZ); passenger.root.rotation.y = 0; passenger.root.setEnabled(false); });
        const startButton = document.querySelector<HTMLButtonElement>('[data-cabin-action="stairs-boarding"]');
        if (startButton) { startButton.textContent = "Start stairs boarding"; startButton.classList.remove("selected"); }
        button.textContent = "Reset stairs boarding";
        const flowStatus = document.querySelector<HTMLElement>("#terminal-flow-status");
        if (flowStatus) flowStatus.textContent = "Passenger stairs boarding reset · simulation only";
      } else if (action === "deboarding") {
        document.querySelector<HTMLButtonElement>('[data-camera="terminal"]')?.click();
        deboardingStartedAt = performance.now();
        deboardingComplete = false;
        passengerDoorOpen = true;
        passengerDoorPivot.rotation.y = -1.05;
        terminalTargets.forEach((passenger, index) => {
          passenger.root.position.set(3.4 + (index % 3 - 1) * 0.42, 2.12, 5.2 + Math.floor(index / 3) * 0.48);
          passenger.root.rotation.y = 0;
          passenger.root.setEnabled(true);
        });
        button.textContent = "Deboarding: In progress";
        button.classList.add("selected");
        const flowStatus = document.querySelector<HTMLElement>("#terminal-flow-status");
        if (flowStatus) flowStatus.textContent = "Passenger door open · jet bridge connected · passengers leaving cabin · simulation only";
      } else if (action === "reset-deboarding") {
        deboardingStartedAt = -1;
        deboardingComplete = false;
        passengerDoorOpen = false;
        passengerDoorPivot.rotation.y = 0;
        terminalTargets.forEach(passenger => {
          passenger.root.position.set(passenger.gateX, 0.2, passenger.gateZ);
          passenger.root.rotation.y = 0;
          passenger.root.setEnabled(false);
        });
        const startButton = document.querySelector<HTMLButtonElement>('[data-cabin-action="deboarding"]');
        if (startButton) { startButton.textContent = "Start deboarding"; startButton.classList.remove("selected"); }
        button.textContent = "Reset deboarding";
        const flowStatus = document.querySelector<HTMLElement>("#terminal-flow-status");
        if (flowStatus) flowStatus.textContent = "Deboarding reset · simulation only";
      } else if (action === "jetbridge") {
        document.querySelector<HTMLButtonElement>('[data-camera="cabin"]')?.click();
        jetBridgeStartedAt = performance.now();
        jetBridgeComplete = false;
        terminalTargets.forEach(passenger => { passenger.root.position.set(passenger.gateX, 0.2, passenger.gateZ); passenger.root.setEnabled(true); });
        button.textContent = "Jet bridge: Boarding";
        button.classList.add("selected");
        const flowStatus = document.querySelector<HTMLElement>("#terminal-flow-status");
        if (flowStatus) flowStatus.textContent = "Passengers walking through jet bridge into cabin · simulation only";
      } else if (action === "reset-jetbridge") {
        jetBridgeStartedAt = -1;
        jetBridgeComplete = false;
        terminalTargets.forEach(passenger => {
          passenger.root.position.set(passenger.gateX, 0.2, passenger.gateZ);
          passenger.root.rotation.y = 0;
          passenger.root.setEnabled(false);
        });
        const startButton = document.querySelector<HTMLButtonElement>('[data-cabin-action="jetbridge"]');
        if (startButton) { startButton.textContent = "Start jet bridge boarding"; startButton.classList.remove("selected"); }
        button.textContent = "Reset jet bridge";
        const flowStatus = document.querySelector<HTMLElement>("#terminal-flow-status");
        if (flowStatus) flowStatus.textContent = "Jet bridge boarding reset · simulation only";
      } else if (action === "ground-services") {
        groundServicesStartedAt = performance.now();
        groundServicesComplete = false;
        groundServiceRoots.forEach(root => root.setEnabled(true));
        if (serviceTrafficRoots[1]) {
          serviceTrafficRoots[1].position.set(20, 0, 3.8);
          serviceTrafficRoots[1].setEnabled(true);
        }
        button.textContent = "Ground services: Active";
        button.classList.add("selected");
        const flowStatus = document.querySelector<HTMLElement>("#terminal-flow-status");
        if (flowStatus) flowStatus.textContent = "GPU, fuel truck and passenger stairs approaching aircraft · simulation only";
      } else if (action === "reset-ground-services") {
        groundServicesStartedAt = -1;
        groundServicesComplete = false;
        groundServiceRoutes.forEach(route => route.root.position.set(route.startX, 0, route.startZ));
        gpuCableMeshes.forEach(mesh => { mesh.scaling.y = 0.12; });
        fuelHoseMeshes.forEach(mesh => { mesh.scaling.y = 0.15; });
        cateringLiftPlatforms.forEach(platform => { platform.position.y = 1.2; });
        groundServiceRoots.forEach(root => root.setEnabled(false));
        if (serviceTrafficRoots[1]) serviceTrafficRoots[1].setEnabled(false);
        const startButton = document.querySelector<HTMLButtonElement>('[data-cabin-action="ground-services"]');
        if (startButton) { startButton.textContent = "Start ground services"; startButton.classList.remove("selected"); }
        button.textContent = "Reset ground services";
        const flowStatus = document.querySelector<HTMLElement>("#terminal-flow-status");
        if (flowStatus) flowStatus.textContent = "Ground services reset · simulation only";
      } else if (action === "baggage") {
        baggageStartedAt = performance.now();
        baggageComplete = false;
        baggageLoader.setEnabled(true);
        baggageBoxes.forEach(item => { item.mesh.isVisible = true; });
        button.textContent = "Baggage: Loading";
        button.classList.add("selected");
        const flowStatus = document.querySelector<HTMLElement>("#terminal-flow-status");
        if (flowStatus) flowStatus.textContent = "Baggage loader active · luggage moving on conveyor · simulation only";
      } else if (action === "reset-baggage") {
        baggageStartedAt = -1;
        baggageComplete = false;
        cargoDoorOpen = false;
        cargoDoorPivot.rotation.y = 0;
        baggageBoxes.forEach(item => { item.mesh.isVisible = false; item.mesh.position.z = 0.8 + item.offset; });
        baggageLoader.setEnabled(false);
        const startButton = document.querySelector<HTMLButtonElement>('[data-cabin-action="baggage"]');
        if (startButton) { startButton.textContent = "Start baggage loading"; startButton.classList.remove("selected"); }
        button.textContent = "Reset baggage";
        const flowStatus = document.querySelector<HTMLElement>("#terminal-flow-status");
        if (flowStatus) flowStatus.textContent = "Baggage loading reset · simulation only";
      } else if (action === "resolve-failure") {
        if (activeGameFailure) {
          const resolvedTitle = activeGameFailure.title;
          activeGameFailure = null;
          nextGameFailureAt = flightElapsedSeconds + 32 + Math.random() * 28;
          updateGameFailureAlert();
          flightStatus(resolvedTitle + " resolved · game event");
        }
      } else if (action === "flight-start") {
        if (cockpitModelStatus !== "ready") {
          flightStatus(cockpitModelStatus === "loading" ? "A320 cockpit is still loading" : "A320 cockpit model unavailable · reload the simulator");
          return;
        }
        if (inspectionChecks.some(item => !item.checked)) {
          flightStatus("Complete the game inspection checklist first");
          updateInspection();
          return;
        }
        flightActive = !flightActive;
        button.textContent = flightActive ? "Pause flight" : "Resume flight";
        button.classList.toggle("selected", flightActive);
        flightStatus(flightActive ? "Free-flight controls active" : "Flight paused");
      } else if (action === "land-flight") {
        if (routeDistance >= routeLength && !flightLanded) {
          flightLanded = true;
          flightActive = false;
          flightThrottle = 0;
          try {
            const key = "ifs-flight-log-v1";
            const previous = JSON.parse(localStorage.getItem(key) || "[]");
            const log = Array.isArray(previous) ? previous : [];
            log.unshift({ destination: simDestinations[selectedDestination].name, airport: simDestinations[selectedDestination].code, durationSeconds: Math.round(flightElapsedSeconds), completedAt: new Date().toISOString() });
            const recent = log.slice(0, 10);
            localStorage.setItem(key, JSON.stringify(recent));
            savedFlightCount = recent.length;
            const profileKey = "ifs-pilot-profile-v1";
            const profile = JSON.parse(localStorage.getItem(profileKey) || "{}");
            profile.xp = Math.max(0, Number(profile.xp) || 0) + 100;
            profile.completedFlights = Math.max(0, Number(profile.completedFlights) || 0) + 1;
            profile.totalSeconds = Math.max(0, Number(profile.totalSeconds) || 0) + Math.round(flightElapsedSeconds);
            const activeAircraft = String(profile.activeAircraft || "A320");
            const aircraftCondition = profile.aircraftCondition && typeof profile.aircraftCondition === "object" ? profile.aircraftCondition : {};
            const currentCondition = Math.max(0, Math.min(100, Number(aircraftCondition[activeAircraft] ?? 100)));
            aircraftCondition[activeAircraft] = Math.max(0, currentCondition - 3);
            profile.aircraftCondition = aircraftCondition;
            const aircraftDamage = profile.aircraftDamage && typeof profile.aircraftDamage === "object" ? profile.aircraftDamage : {};
            const currentDamage = Math.max(0, Math.min(100, Number(aircraftDamage[activeAircraft] ?? 0)));
            aircraftDamage[activeAircraft] = Math.min(100, currentDamage + 5);
            profile.aircraftDamage = aircraftDamage;
            const contractRates: Record<string, number> = { "Starter Contract": 250, "Regional Contract": 450, "Express Contract": 700 };
            const contract = String(profile.contract || "Starter Contract");
            const basePay = contractRates[contract] ?? 250;
            const durationBonus = Math.min(250, Math.floor(Math.max(0, flightElapsedSeconds) / 60) * 5);
            const payout = basePay + durationBonus;
            profile.credits = Math.max(0, Number(profile.credits) || 0) + payout;
            profile.lastPayout = payout;
            profile.totalEarned = Math.max(0, Number(profile.totalEarned) || 0) + payout;
            profile.updatedAt = new Date().toISOString();
            const salaryKey = "ifs-salary-history-v1";
            const previousSalary = JSON.parse(localStorage.getItem(salaryKey) || "[]");
            const salaryLog = Array.isArray(previousSalary) ? previousSalary : [];
            salaryLog.unshift({ payout, contract, airline: profile.airline || "Independent", airport: simDestinations[selectedDestination].code, completedAt: profile.updatedAt });
            localStorage.setItem(salaryKey, JSON.stringify(salaryLog.slice(0, 20)));
            localStorage.setItem(profileKey, JSON.stringify(profile));
          } catch { savedFlightCount = 0; }
          
          flightSteering = 0;
          updateAnalogVisuals();
          updateFlightProgress();
          const start = document.querySelector<HTMLButtonElement>('[data-cabin-action="flight-start"]');
          if (start) { start.textContent = "Flight landed"; start.classList.remove("selected"); }
          flightStatus("Landing completed");
        }
      } else if (action === "flight-reset") {
        flightActive = false;
        flightLanded = false;
        flightThrottle = 0;
        flightSteering = 0;
        parkingBrakeSet = true;
        const parkingBrakeControl = cockpitSwitches.find(item => item.label === "PARK BRAKE");
        if (parkingBrakeControl) parkingBrakeControl.enabled = true;
        routeDistance = 0;
        flightElapsedSeconds = 0;
        savedFlightCount = 0;
        activeGameFailure = null;
        nextGameFailureAt = 38 + Math.random() * 24;
        updateGameFailureAlert();
        flightLanded = false;
        updateFlightProgress();
        flightOffset.set(0, 0, 0);
        cockpitModelContainer?.position.copyFrom(cockpitModelBasePosition);
        flightVisualParts.forEach((mesh, index) => { mesh.position.copyFrom(flightOriginalPositions[index]); mesh.rotation.z = 0; });
        const start = document.querySelector<HTMLButtonElement>('[data-cabin-action="flight-start"]');
        if (start) { start.textContent = "Start free flight"; start.classList.remove("selected"); }
        updateAnalogVisuals();
        camera.setTarget(activeCameraPreset === "cockpit" ? cockpitLookTarget : target);
        flightStatus("Flight controls reset");
      } else if (action === "render-performance" || action === "render-balanced" || action === "render-quality") {
        const scale = action === "render-performance" ? 1.5 : action === "render-quality" ? 1 : 1.2;
        engine.setHardwareScalingLevel(scale);
        document.querySelectorAll<HTMLButtonElement>("[data-cabin-action^='render-']").forEach(item => item.classList.toggle("selected", item === button));
        const labels: Record<string, string> = { "render-performance": "Performance", "render-balanced": "Balanced", "render-quality": "Quality" };
        const flowStatus = document.querySelector<HTMLElement>("#terminal-flow-status");
        if (flowStatus) flowStatus.textContent = "Graphics preset: " + labels[action] + " · render scale adjusted · simulation only";
      } else if (action === "door") {
        aftDoorOpen = !aftDoorOpen;
        aftCabinDoor.rotation.y = aftDoorOpen ? -1.15 : 0;
        button.textContent = aftDoorOpen ? "Door: Open" : "Door: Closed";
        button.classList.toggle("selected", aftDoorOpen);
      }
    };
    button.addEventListener("click", handler);
    cabinActionHandlers.push(() => button.removeEventListener("click", handler));
  });
  const presetButtons = document.querySelectorAll<HTMLButtonElement>("[data-camera]");
  const handlers: Array<() => void> = [];
  presetButtons.forEach(button => {
    const handler = () => {
      const preset = presets[button.dataset.camera || "orbit"];
      if (!preset) return;
      activeCameraPreset = button.dataset.camera || "orbit";
      camera.alpha = preset.alpha;
      cockpitModelContainer?.setEnabled(activeCameraPreset === "cockpit");
      exteriorMeshes.forEach(mesh => { mesh.isVisible = !preset.cockpit; });
      terminalRoots.forEach(root => root.setEnabled(button.dataset.camera === "terminal" || (button.dataset.camera === "cabin" && jetBridgeStartedAt >= 0) || (button.dataset.camera === "terminal" && stairsBoardingStartedAt >= 0)));
      staffRoots.forEach(root => root.setEnabled(button.dataset.camera === "terminal" && apronActivityStartedAt >= 0));
      serviceTrafficRoots.forEach((root, index) => root.setEnabled(button.dataset.camera === "terminal" && (apronActivityStartedAt >= 0 || (index === 1 && groundServicesStartedAt >= 0))));
      groundServiceRoots.forEach(root => root.setEnabled(button.dataset.camera === "terminal" && groundServicesStartedAt >= 0));
      cabinDetails.forEach(mesh => { mesh.isVisible = Boolean(preset.cabin); });
      cabinLights.forEach(mesh => { mesh.isVisible = Boolean(preset.cabin) && cabinLightsOn; });
      passengerRoots.forEach(root => root.setEnabled(Boolean(preset.cabin) && passengersVisible));
      camera.lowerRadiusLimit = preset.cockpit ? 0.35 : 9;
      camera.upperRadiusLimit = preset.cockpit ? 8 : 70;
      camera.setTarget(preset.target || target);
      camera.alpha = preset.alpha;
      camera.beta = preset.beta;
      camera.radius = preset.radius;
      presetButtons.forEach(item => item.classList.toggle("selected", item === button));
    };
    button.addEventListener("click", handler);
    handlers.push(() => button.removeEventListener("click", handler));
  });

  // Enter the cockpit automatically when the A320 model is ready.

  let cinematicObserver: ReturnType<typeof scene.onBeforeRenderObservable.add> | undefined;
  const beginAirportCinematic = () => {
    document.querySelector<HTMLButtonElement>('[data-camera="terminal"]')?.click();
    document.querySelector<HTMLButtonElement>('[data-cabin-action="ground-services"]')?.click();
    const overlay = document.createElement("div");
    overlay.className = "ifs-3d-cinematic";
    overlay.innerHTML = "<div class='ifs-3d-cinematic-copy'><small>INDONESIA FLIGHT SIMULATOR</small><strong id='ifs-cinema-title'>AIRPORT OPERATIONS</strong><span id='ifs-cinema-subtitle'>Aktivitas area terminal dan apron</span></div><button type='button' class='ifs-3d-cinematic-skip'>SKIP</button>";
    document.body.appendChild(overlay);
    camera.detachControl();
    const start = performance.now();
    const initial = { alpha: camera.alpha, beta: camera.beta, radius: camera.radius, target: camera.target.clone(), at: 0 };
    const shots = [
      { at: 0, alpha: -Math.PI / 2.7, beta: Math.PI / 2.65, radius: 25, target: new Vector3(28, 1.4, 9), title: "AIRPORT OPERATIONS", subtitle: "Aktivitas area terminal dan apron" },
      { at: 2600, alpha: -Math.PI / 2.5, beta: Math.PI / 3.1, radius: 36, target: new Vector3(16, 2.3, 8), title: "AIRCRAFT PREPARATION", subtitle: "Pesawat dan layanan darat dalam satu scene 3D" },
      { at: 5400, alpha: -Math.PI / 2, beta: Math.PI / 2.1, radius: 18, target: new Vector3(3.4, 2.5, 2), title: "FLIGHT DECK", subtitle: "Mendekati pesawat virtual" }
    ];
    let ended = false;
    const finish = () => {
      if (ended) return;
      ended = true;
      if (cinematicObserver) scene.onBeforeRenderObservable.remove(cinematicObserver);
      cinematicObserver = undefined;
      overlay.remove();
      document.querySelector<HTMLButtonElement>('[data-camera="cockpit"]')?.click();
      camera.attachControl(canvas, true);
    };
    overlay.querySelector<HTMLButtonElement>(".ifs-3d-cinematic-skip")?.addEventListener("click", finish);
    cinematicObserver = scene.onBeforeRenderObservable.add(() => {
      const elapsed = performance.now() - start;
      if (elapsed >= 7900) { finish(); return; }
      const index = elapsed < shots[1].at ? 0 : elapsed < shots[2].at ? 1 : 2;
      const next = shots[index];
      const prev = index === 0 ? initial : shots[index - 1];
      const segmentStart = index === 0 ? 0 : next.at;
      const segmentEnd = index === 2 ? 7900 : shots[index + 1].at;
      const progress = Math.max(0, Math.min(1, (elapsed - segmentStart) / Math.max(1, segmentEnd - segmentStart)));
      const eased = progress * progress * (3 - 2 * progress);
      camera.alpha = prev.alpha + (next.alpha - prev.alpha) * eased;
      camera.beta = prev.beta + (next.beta - prev.beta) * eased;
      camera.radius = prev.radius + (next.radius - prev.radius) * eased;
      camera.setTarget(Vector3.Lerp(prev.target, next.target, eased));
      const title = overlay.querySelector<HTMLElement>("#ifs-cinema-title");
      const subtitle = overlay.querySelector<HTMLElement>("#ifs-cinema-subtitle");
      if (title && subtitle) { title.textContent = next.title; subtitle.textContent = next.subtitle; }
    });
  };
  if (startWithCinematic) beginAirportCinematic();
  const boardingObserver = scene.onBeforeRenderObservable.add(() => {
    if (deboardingStartedAt >= 0 && !deboardingComplete) {
      const elapsed = performance.now() - deboardingStartedAt;
      let allExited = true;
      terminalTargets.forEach((passenger, index) => {
        const progress = Math.max(0, Math.min(1, (elapsed - index * 620) / 6200));
        if (progress < 1) allExited = false;
        const eased = progress * progress * (3 - 2 * progress);
        const startX = 3.4 + (index % 3 - 1) * 0.42;
        const startZ = 5.2 + Math.floor(index / 3) * 0.48;
        const bridgeX = 13.1 + (index % 2) * 0.35;
        const bridgeZ = 1.65 + Math.floor(index / 2) * 0.18;
        const gateX = 20.0 + (index % 4) * 1.05;
        const gateZ = 8.0 + Math.floor(index / 4) * 1.1;
        const firstLeg = Math.min(1, eased * 2);
        const secondLeg = Math.max(0, (eased - 0.5) * 2);
        passenger.root.position.x = firstLeg < 1 ? startX + (bridgeX - startX) * firstLeg : bridgeX + (gateX - bridgeX) * secondLeg;
        passenger.root.position.z = firstLeg < 1 ? startZ + (bridgeZ - startZ) * firstLeg : bridgeZ + (gateZ - bridgeZ) * secondLeg;
        passenger.root.position.y = firstLeg < 1 ? 2.12 + (3.15 - 2.12) * firstLeg : 3.15 + (0.2 - 3.15) * secondLeg;
        passenger.root.rotation.y = firstLeg < 1 ? Math.PI / 2 : 0;
        if (progress >= 1) passenger.root.setEnabled(false);
      });
      if (allExited) {
        deboardingComplete = true;
        passengerDoorOpen = false;
        passengerDoorPivot.rotation.y = 0;
        const deboardingButton = document.querySelector<HTMLButtonElement>('[data-cabin-action="deboarding"]');
        if (deboardingButton) deboardingButton.textContent = "Deboarding: Complete";
        const flowStatus = document.querySelector<HTMLElement>("#terminal-flow-status");
        if (flowStatus) flowStatus.textContent = "Passengers exited cabin and reached terminal · passenger door closed · simulation only";
      }
    }
    if (baggageStartedAt >= 0 && !baggageComplete) {
      const baggageElapsed = performance.now() - baggageStartedAt;
      const doorProgress = Math.max(0, Math.min(1, baggageElapsed / 1100));
      cargoDoorPivot.rotation.y = -1.05 * doorProgress;
      cargoDoorOpen = doorProgress >= 1;
      let allDelivered = true;
      for (const item of baggageBoxes) {
        const progress = Math.max(0, Math.min(1, (baggageElapsed - 1100 - item.offset * 420) / 4200));
        if (progress < 1) allDelivered = false;
        const eased = progress * progress * (3 - 2 * progress);
        item.mesh.position.x = -0.1 - eased * 5.0;
        if (progress >= 1) item.mesh.isVisible = false;
        item.mesh.position.z = 0.8 + item.offset;
        item.mesh.position.y = 1.82 + Math.sin(progress * Math.PI) * 0.04;
      }
      if (allDelivered) {
        baggageComplete = true;
        const baggageButton = document.querySelector<HTMLButtonElement>('[data-cabin-action="baggage"]');
        if (baggageButton) baggageButton.textContent = "Baggage: Complete";
        const flowStatus = document.querySelector<HTMLElement>("#terminal-flow-status");
        cargoDoorOpen = true;
        if (flowStatus) flowStatus.textContent = "Cargo door open · baggage transferred into aircraft hold · simulation only";
      }
    }
    if (groundServicesStartedAt >= 0 && !groundServicesComplete) {
      const elapsed = performance.now() - groundServicesStartedAt;
      let allArrived = true;
      for (const route of groundServiceRoutes) {
        const progress = Math.max(0, Math.min(1, (elapsed - route.delay) / 5200));
        if (progress < 1) allArrived = false;
        const eased = progress * progress * (3 - 2 * progress);
        route.root.position.x = route.startX + (route.endX - route.startX) * eased;
        route.root.position.z = route.startZ + (route.endZ - route.startZ) * eased;
      }
      // Connect the GPU lead and fuel hose only after the vehicles have reached their parked positions.
      const serviceConnect = Math.max(0, Math.min(1, (elapsed - 6100) / 1700));
      gpuCableMeshes.forEach(mesh => { mesh.scaling.y = 0.12 + serviceConnect * 0.88; });
      fuelHoseMeshes.forEach(mesh => { mesh.scaling.y = 0.15 + serviceConnect * 0.85; });
      cateringLiftPlatforms.forEach(platform => {
        const lift = Math.max(0, Math.min(1, (elapsed - 6500) / 3000));
        const easedLift = lift * lift * (3 - 2 * lift);
        platform.position.y = 1.2 + easedLift * 0.85;
      });
      if (allArrived && serviceConnect >= 1) {
        groundServicesComplete = true;
        const startButton = document.querySelector<HTMLButtonElement>('[data-cabin-action="ground-services"]');
        if (startButton) startButton.textContent = "Ground services: Positioned";
        const flowStatus = document.querySelector<HTMLElement>("#terminal-flow-status");
        if (flowStatus) flowStatus.textContent = "GPU connected · fuel hose connected · catering lift raised · passenger stairs ready · simulation only";
      }
    }
    if (apronActivityStartedAt >= 0 && !apronActivityComplete) {
      const activityElapsed = performance.now() - apronActivityStartedAt;
      let staffDone = true;
      const liftMotion = Math.max(0, Math.min(1, (activityElapsed - 900) / 2600));
      cateringLiftPlatforms.forEach(platform => { platform.position.y = 1.2 + liftMotion * 0.65; });
      for (const marshaller of marshallerArms) {
        marshaller.arm.rotation.z = marshaller.side * (-0.12 + Math.sin(activityElapsed * 0.006) * 0.52);
      }
      for (const staff of staffRoutes) {
        const t = Math.max(0, Math.min(1, (activityElapsed - staff.delay) / 3600));
        if (t < 1) staffDone = false;
        const eased = t * t * (3 - 2 * t);
        staff.root.position.x = staff.fromX + (staff.toX - staff.fromX) * eased;
        staff.root.position.z = staff.fromZ + (staff.toZ - staff.fromZ) * eased;
        staff.root.position.y = 0.18 + (t > 0 && t < 1 ? Math.abs(Math.sin(activityElapsed * 0.012)) * 0.035 : 0);
        staff.root.rotation.y = Math.atan2(staff.toX - staff.fromX, staff.toZ - staff.fromZ);
      }
      let vehiclesDone = true;
      for (const vehicle of serviceTrafficRoutes) {
        const t = Math.max(0, Math.min(1, (activityElapsed - vehicle.delay) / 6800));
        if (t < 1) vehiclesDone = false;
        const eased = t * t * (3 - 2 * t);
        vehicle.root.position.x = vehicle.startX + (vehicle.endX - vehicle.startX) * eased;
        vehicle.root.position.z = vehicle.startZ + (vehicle.endZ - vehicle.startZ) * eased;
        vehicle.root.rotation.y = Math.atan2(vehicle.endX - vehicle.startX, vehicle.endZ - vehicle.startZ);
      }
      if (staffDone && vehiclesDone) {
        apronActivityComplete = true;
        const activityButton = document.querySelector<HTMLButtonElement>('[data-cabin-action="apron-activity"]');
        if (activityButton) activityButton.textContent = "Apron: Completed";
        const flowStatus = document.querySelector<HTMLElement>("#terminal-flow-status");
        if (flowStatus) flowStatus.textContent = "Marshaller signaling · ground crew positioned · catering lift raised · simulation only";
      }
    }
    if (terminalWalkStartedAt >= 0 && !terminalWalkComplete) {
      const elapsed = performance.now() - terminalWalkStartedAt;
      let finished = true;
      for (const passenger of terminalTargets) {
        const checkinT = Math.max(0, Math.min(1, (elapsed - passenger.delay) / 4200));
        const gateT = Math.max(0, Math.min(1, (elapsed - 5600 - passenger.delay) / 4200));
        if (gateT < 1) finished = false;
        const easedCheckin = checkinT * checkinT * (3 - 2 * checkinT);
        const easedGate = gateT * gateT * (3 - 2 * gateT);
        const checkinX = passenger.startX + (passenger.endX - passenger.startX) * easedCheckin;
        const checkinZ = passenger.startZ + (passenger.endZ - passenger.startZ) * easedCheckin;
        passenger.root.position.x = gateT > 0 ? passenger.endX + (passenger.gateX - passenger.endX) * easedGate : checkinX;
        passenger.root.position.z = gateT > 0 ? passenger.endZ + (passenger.gateZ - passenger.endZ) * easedGate : checkinZ;
        const walking = (checkinT > 0 && checkinT < 1) || (gateT > 0 && gateT < 1);
        passenger.root.position.y = 0.2 + (walking ? Math.abs(Math.sin(elapsed * 0.012)) * 0.035 : 0);
        const dx = gateT > 0 ? passenger.gateX - passenger.endX : passenger.endX - passenger.startX;
        const dz = gateT > 0 ? passenger.gateZ - passenger.endZ : passenger.endZ - passenger.startZ;
        passenger.root.rotation.y = Math.atan2(dx, dz);
      }
      const flowStatus = document.querySelector<HTMLElement>("#terminal-flow-status");
      const checkedIn = elapsed >= 5600;
      if (flowStatus) flowStatus.textContent = checkedIn ? "Check-in complete · boarding passes issued · walking to jet bridge" : "Passengers approaching check-in counters";
      if (finished) { terminalWalkComplete = true; const walkButton = document.querySelector<HTMLButtonElement>('[data-cabin-action="terminal-walk"]'); if (walkButton) walkButton.textContent = "Terminal: At jet bridge"; if (flowStatus) flowStatus.textContent = "Check-in complete · boarding passes issued · passengers at jet bridge"; }
    }
    if (stairsBoardingStartedAt >= 0 && !stairsBoardingComplete) {
      const elapsed = performance.now() - stairsBoardingStartedAt;
      let allBoarded = true;
      terminalTargets.forEach((passenger, index) => {
        const progress = Math.max(0, Math.min(1, (elapsed - passenger.delay * 0.25) / 7600));
        if (progress < 1) allBoarded = false;
        const x0 = passenger.gateX, z0 = passenger.gateZ;
        const x1 = 14.2 + (index % 2) * 0.22, z1 = 11.5;
        const x2 = 14.2 + (index % 2) * 0.22, z2 = 13.6;
        const x3 = 3.2 + (index % 2) * 0.68, z3 = 6.0 + Math.floor(index / 2) * 0.82;
        const phase = progress < 0.38 ? 0 : progress < 0.76 ? 1 : 2;
        const local = phase === 0 ? progress / 0.38 : phase === 1 ? (progress - 0.38) / 0.38 : (progress - 0.76) / 0.24;
        const eased = local * local * (3 - 2 * local);
        if (phase === 0) {
          passenger.root.position.x = x0 + (x1 - x0) * eased;
          passenger.root.position.z = z0 + (z1 - z0) * eased;
          passenger.root.position.y = 0.2 + Math.abs(Math.sin(elapsed * 0.009)) * 0.035;
        } else if (phase === 1) {
          passenger.root.position.x = x1 + (x2 - x1) * eased;
          passenger.root.position.z = z1 + (z2 - z1) * eased;
          passenger.root.position.y = 0.2 + 2.0 * eased;
        } else {
          passenger.root.position.x = x2 + (x3 - x2) * eased;
          passenger.root.position.z = z2 + (z3 - z2) * eased;
          passenger.root.position.y = 2.2 - 2.0 * eased;
        }
        passenger.root.rotation.y = Math.atan2(x3 - x0, z3 - z0);
      });
      if (allBoarded) {
        stairsBoardingComplete = true;
        const stairsButton = document.querySelector<HTMLButtonElement>('[data-cabin-action="stairs-boarding"]');
        if (stairsButton) stairsButton.textContent = "Stairs: Complete";
        const flowStatus = document.querySelector<HTMLElement>("#terminal-flow-status");
        if (flowStatus) flowStatus.textContent = "Passengers boarded via mobile stairs · simulation only";
      }
    }
    if (jetBridgeStartedAt >= 0 && !jetBridgeComplete) {
      const bridgeElapsed = performance.now() - jetBridgeStartedAt;
      let allInside = true;
      terminalTargets.forEach((passenger, index) => {
        const progress = Math.max(0, Math.min(1, (bridgeElapsed - passenger.delay * 0.35) / 5200));
        if (progress < 1) allInside = false;
        const eased = progress * progress * (3 - 2 * progress);
        const startX = passenger.gateX;
        const startZ = passenger.gateZ;
        const cabinX = 3.0 + (index % 2) * 0.72;
        const cabinZ = 5.0 + Math.floor(index / 2) * 1.05;
        passenger.root.position.x = startX + (cabinX - startX) * eased;
        passenger.root.position.z = startZ + (cabinZ - startZ) * eased;
        passenger.root.position.y = 0.2 + 1.9 * eased + (progress > 0 && progress < 1 ? Math.sin(progress * Math.PI) * 0.06 : 0);
        passenger.root.rotation.y = Math.atan2(cabinX - startX, cabinZ - startZ);
      });
      if (allInside) {
        jetBridgeComplete = true;
        const bridgeButton = document.querySelector<HTMLButtonElement>('[data-cabin-action="jetbridge"]');
        if (bridgeButton) bridgeButton.textContent = "Jet bridge: Complete";
        const flowStatus = document.querySelector<HTMLElement>("#terminal-flow-status");
        if (flowStatus) flowStatus.textContent = "Passengers reached cabin seating area · simulation only";
      }
    }
    if (boardingStartedAt < 0 || boardingComplete) return;
    const elapsed = performance.now() - boardingStartedAt;
    let finished = true;
    for (const passenger of boardingTargets) {
      const local = Math.max(0, Math.min(1, (elapsed - passenger.delay) / 1800));
      if (local < 1) finished = false;
      const eased = local * local * (3 - 2 * local);
      passenger.root.position.x = 3.4 + (passenger.x - 3.4) * eased;
      passenger.root.position.z = 13.0 + (passenger.z - 13.0) * eased;
      passenger.root.position.y = 2.12 + (local > 0 && local < 1 ? Math.sin(local * Math.PI) * 0.08 : 0);
    }
    if (finished) {
      boardingComplete = true;
      const button = document.querySelector<HTMLButtonElement>('[data-cabin-action="boarding"]');
      if (button) button.textContent = "Boarding: Complete";
    }
  });
  let frameCount = 0;
  let lastUpdate = performance.now();
  let lastCockpitDisplayUpdate = 0;
  engine.runRenderLoop(() => {
    const flightNow = performance.now();
    const delta = Math.min(0.05, Math.max(0, (flightNow - previousFlightFrame) / 1000));
    previousFlightFrame = flightNow;
    if (flightNow - lastCockpitDisplayUpdate >= 150) {
      lastCockpitDisplayUpdate = flightNow;
      refreshCockpitSystems();
    }
    const throttleLeverAngle = -0.3 * flightThrottle;
    cockpitThrottlePivots.forEach(pivot => { pivot.rotation.x += (throttleLeverAngle - pivot.rotation.x) * Math.min(1, delta * 12); });
    if (flightActive) {
      flightElapsedSeconds += delta;
      updateFlightProgress();
      if (!activeGameFailure && flightElapsedSeconds >= nextGameFailureAt) {
        activeGameFailure = gameFailureTypes[Math.floor(Math.random() * gameFailureTypes.length)];
        updateGameFailureAlert();
        flightStatus(activeGameFailure.title + " · game event");
      }
    }
    const weatherIsFoggy = worldWeatherCode >= 45 && worldWeatherCode <= 48;
    const weatherIsWet = (worldWeatherCode >= 51 && worldWeatherCode <= 67) || (worldWeatherCode >= 80 && worldWeatherCode <= 82) || worldWeatherCode >= 95;
    const weatherIsStormy = worldWeatherCode >= 95;
    const cloudCoverage = weatherIsFoggy ? Math.max(worldCloudCover, 70) : weatherIsWet ? Math.max(worldCloudCover, 78) : worldCloudCover;
    const rainIntensity = weatherIsWet ? Math.max(worldRainRate > 0 ? Math.min(1, worldRainRate / 12) : 0.22, weatherIsStormy ? 0.78 : 0.12) : 0;
    const targetRunwayWetness = weatherIsWet ? Math.min(0.96, 0.22 + rainIntensity * 0.72) : weatherIsFoggy ? 0.18 : 0;
    runwayWetness += (targetRunwayWetness - runwayWetness) * Math.min(1, delta * 0.22);
    runwayMat.specularColor = new Color3(0.12, 0.14, 0.17).add(new Color3(0.52, 0.56, 0.62).scale(runwayWetness));
    runwayMat.specularPower = 12 + runwayWetness * 68;
    puddleMat.alpha += (runwayWetness * 0.42 - puddleMat.alpha) * Math.min(1, delta * 0.9);
    runwayPuddles.forEach(puddle => { puddle.isVisible = runwayWetness > 0.08; });
    const reflectionStrength = runwayWetness * Math.max(0, 1 - daylightBlend) * 0.72;
    runwayReflectionMat.alpha += (reflectionStrength - runwayReflectionMat.alpha) * Math.min(1, delta * 1.4);
    runwayLightReflections.forEach(reflection => { reflection.isVisible = reflectionStrength > 0.025; });
    puddleRippleClock += delta;
    const ripplePhase = (puddleRippleClock % 1.8) / 1.8;
    const rippleScale = 0.55 + ripplePhase * 1.35;
    const rippleAlpha = runwayWetness > 0.12 ? runwayWetness * (1 - ripplePhase) * 0.42 : 0;
    puddleRippleMat.alpha += (rippleAlpha - puddleRippleMat.alpha) * Math.min(1, delta * 2.5);
    puddleRipples.forEach((ripple, index) => {
      ripple.isVisible = runwayWetness > 0.12;
      const phaseOffset = (ripplePhase + index * 0.24) % 1;
      const scale = 0.55 + phaseOffset * 1.35;
      ripple.scaling.set(scale, scale, scale);
    });
    const visibilityLabel = weatherIsFoggy || (weatherIsStormy && worldCloudCover >= 85)
      ? "LOW"
      : weatherIsStormy || (weatherIsWet && worldCloudCover >= 70)
        ? "REDUCED"
        : cloudCoverage >= 65
          ? "MODERATE"
          : "GOOD";
    if (visibilityElement) visibilityElement.textContent = "VISIBILITY · " + visibilityLabel;
    const weatherFogDensity = weatherIsFoggy ? 0.035 : weatherIsStormy ? 0.016 : weatherIsWet ? 0.012 : cloudCoverage >= 80 ? 0.006 : cloudCoverage >= 50 ? 0.003 : 0;
    const horizonHazeDensity = 0.00065 + daylightBlend * 0.00035 + twilightBlend * 0.00055;
    const targetFogDensity = Math.max(weatherFogDensity, horizonHazeDensity);
    scene.fogMode = Scene.FOGMODE_EXP;
    scene.fogDensity += (targetFogDensity - scene.fogDensity) * Math.min(1, delta * 0.8);
    const clearHorizonTint = Color3.Lerp(new Color3(0.20, 0.29, 0.40), new Color3(0.62, 0.72, 0.79), daylightBlend);
    const warmHorizonTint = new Color3(0.72, 0.43, 0.36);
    const horizonTint = Color3.Lerp(clearHorizonTint, warmHorizonTint, twilightBlend * 0.55);
    scene.fogColor = weatherIsStormy ? new Color3(0.32, 0.39, 0.47) : weatherIsFoggy ? new Color3(0.58, 0.64, 0.68) : Color3.Lerp(horizonTint, new Color3(0.48, 0.57, 0.63), cloudCoverage / 180);
    const cloudDim = Math.min(0.48, cloudCoverage / 100 * 0.48);
    const stormDim = weatherIsStormy ? 0.24 : weatherIsWet ? 0.12 : weatherIsFoggy ? 0.08 : 0;
    const targetAmbient = Math.max(0.12, (0.18 + daylightBlend * 0.82 + twilightBlend * 0.08) * (1 - cloudDim - stormDim));
    skyLight.intensity += (targetAmbient - skyLight.intensity) * Math.min(1, delta * 0.7);
    const daylightTint = new Color3(0.92, 0.95, 1.0);
    const overcastTint = weatherIsStormy ? new Color3(0.43, 0.49, 0.58) : new Color3(0.68, 0.74, 0.80);
    skyLight.diffuse = Color3.Lerp(overcastTint, daylightTint, Math.max(0.12, daylightBlend) * (1 - cloudDim * 0.55));
    if (weatherIsStormy && flightNow >= nextLightningAt) {
      lightningFlashUntil = flightNow + 170;
      nextLightningAt = flightNow + 8500 + Math.random() * 9000;
    }
    const lightningBlend = weatherIsStormy ? Math.max(0, (lightningFlashUntil - flightNow) / 170) : 0;
    if (lightningBlend > 0) {
      skyLight.intensity += lightningBlend * 0.95;
      skyLight.diffuse = Color3.Lerp(skyLight.diffuse, new Color3(0.88, 0.92, 1), lightningBlend * 0.82);
    }
    skyLight.groundColor = weatherIsStormy ? new Color3(0.12, 0.15, 0.19) : new Color3(0.24, 0.28, 0.30);
    const nightLightBlend = Math.max(0, Math.min(1, 1 - daylightBlend));
    const cityLightsActive = nightLightBlend > 0.18;
    for (const light of cityLightMeshes) {
      light.isVisible = cityLightsActive;
      light.visibility = nightLightBlend;
    }
    for (const light of airportLightMeshes) {
      light.isVisible = cityLightsActive;
      light.visibility = nightLightBlend;
    }
    for (const light of distantCityLightMeshes) {
      light.isVisible = cityLightsActive;
      light.visibility = nightLightBlend * 0.82;
    }
    for (const star of starMeshes) {
      star.isVisible = nightLightBlend > 0.28;
      star.visibility = Math.max(0, (nightLightBlend - 0.18) / 0.82);
    }
    sun.isVisible = daylightBlend > 0.04;
    sun.visibility = Math.min(1, daylightBlend * 1.15);
    sunHalo.isVisible = daylightBlend > 0.04;
    sunHalo.visibility = Math.min(1, daylightBlend * 0.9);
    moon.isVisible = nightLightBlend > 0.22;
    moon.visibility = Math.max(0, Math.min(1, (nightLightBlend - 0.12) / 0.88));
    const visibleClusters = cloudCoverage > 4 ? Math.max(1, Math.ceil((cloudCoverage / 100) * 12)) : 0;
    const cloudScale = 0.72 + (cloudCoverage / 100) * 0.58;
    const stormCloudTint = new Color3(0.34, 0.39, 0.47);
    const fogCloudTint = new Color3(0.82, 0.85, 0.87);
    cloudBands.forEach((band, bandIndex) => {
      const bandMat = cloudBandMaterials[bandIndex];
      const weatherOpacity = weatherIsStormy ? 0.98 : weatherIsWet ? 0.88 : weatherIsFoggy ? 0.76 : 1;
      bandMat.alpha = band.opacity * weatherOpacity * (0.55 + cloudCoverage / 220);
      bandMat.diffuseColor = weatherIsStormy
        ? Color3.Lerp(band.color, stormCloudTint, 0.68)
        : weatherIsFoggy
          ? Color3.Lerp(band.color, fogCloudTint, 0.62)
          : weatherIsWet
            ? Color3.Lerp(band.color, stormCloudTint, 0.24)
            : band.color;
    });
    let cloudIndex = 0;
    for (const band of cloudBands) {
      for (const cloud of band.nodes) {
        cloud.setEnabled(cloudIndex < visibleClusters);
        cloud.scaling.setAll(cloudScale);
        const windRadians = worldWindDirection * Math.PI / 180;
        const cloudDrift = delta * (0.12 + worldWindSpeed * 0.009) * band.drift;
        cloud.position.x += Math.sin(windRadians) * cloudDrift;
        cloud.position.z -= Math.cos(windRadians) * cloudDrift;
        if (cloud.position.x > 54) cloud.position.x = -54;
        if (cloud.position.x < -54) cloud.position.x = 54;
        if (cloud.position.z > 58) cloud.position.z = -58;
        if (cloud.position.z < -58) cloud.position.z = 58;
        cloudIndex++;
      }
    }
    const activeRainDrops = Math.round(rainDrops.length * rainIntensity);
    rainMat.alpha = 0.18 + rainIntensity * 0.58;
    const windRadians = (worldWindDirection + 180) * Math.PI / 180;
    for (let index = 0; index < rainDrops.length; index++) {
      const drop = rainDrops[index];
      const active = weatherIsWet && index < activeRainDrops;
      drop.isVisible = active;
      if (active) {
        const fallSpeed = 8 + rainIntensity * 13;
        const windDrift = worldWindSpeed * 0.012;
        drop.rotation.z = 0.08 + Math.min(0.48, windDrift);
        drop.position.y -= delta * fallSpeed;
        drop.position.x += Math.sin(windRadians) * delta * windDrift * 8;
        drop.position.z -= Math.cos(windRadians) * delta * windDrift * 8;
        if (drop.position.y < 1.5) {
          drop.position.y = 16 + Math.random() * 4;
          drop.position.x = -28 + Math.random() * 56;
          drop.position.z = -28 + Math.random() * 56;
        }
      }
    }
    if (flightActive && flightThrottle > 0 && !parkingBrakeSet) {
      const weatherDrift = Math.sin(flightElapsedSeconds * 2.4) * turbulenceStrength * 0.12;
      simulatedHeading = (simulatedHeading + (flightSteering * 34 + weatherDrift) * delta + 360) % 360;
      updateFlightProgress();
      const forward = flightThrottle * (routeLength / targetGameDurationSeconds) * delta; // 4x time compression: game duration is one quarter of the route estimate.
      if (routeDistance < routeLength) {
        routeDistance = Math.min(routeLength, routeDistance + forward);
        if (routeDistance >= routeLength) {
          flightStatus("Destination reached · landing ready");
          updateFlightProgress();
          flightActive = false;
          const start = document.querySelector<HTMLButtonElement>('[data-cabin-action="flight-start"]');
          if (start) { start.textContent = "Resume flight"; start.classList.remove("selected"); }
        }
      }
      const lateral = flightSteering * forward * 0.55;
      const movement = new Vector3(lateral, 0, -forward);
      flightOffset.addInPlace(movement);
      cockpitModelContainer?.position.addInPlace(movement);
      flightVisualParts.forEach(mesh => { mesh.position.addInPlace(movement); mesh.rotation.z = -flightSteering * 0.22; });
      camera.setTarget((activeCameraPreset === "cockpit" ? cockpitLookTarget : target).add(flightOffset));
    }
    const nowForMultiplayer = Date.now();
    remoteAircraft.forEach((aircraft, id) => {
      if (nowForMultiplayer - aircraft.lastSeen > 9000) {
        removeRemoteAircraft(id);
        return;
      }
      aircraft.root.position.x += (aircraft.target.x - aircraft.root.position.x) * Math.min(1, delta * 7);
      aircraft.root.position.y += (aircraft.target.y - aircraft.root.position.y) * Math.min(1, delta * 7);
      aircraft.root.position.z += (aircraft.target.z - aircraft.root.position.z) * Math.min(1, delta * 7);
      const headingDelta = ((aircraft.targetHeading - aircraft.heading + 540) % 360) - 180;
      aircraft.heading = (aircraft.heading + headingDelta * Math.min(1, delta * 7) + 360) % 360;
      aircraft.root.rotation.y = (aircraft.heading - 180) * Math.PI / 180;
    });
    if (nowForMultiplayer - lastMultiplayerSend >= 350) {
      lastMultiplayerSend = nowForMultiplayer;
      sendSharedAircraftState({
        x: 3.4 + flightOffset.x,
        y: 2.45 + flightOffset.y,
        z: 8 + flightOffset.z,
        heading: simulatedHeading,
        airborne: flightActive,
        phase: flightLanded ? "LANDED" : routeDistance >= routeLength ? "LANDING READY" : flightActive ? "IN FLIGHT" : "ON GROUND"
      });
    }
    if (flightActive) refreshCockpitSystems();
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
    window.clearInterval(worldClockTimer);
    window.clearInterval(worldWeatherTimer);
    handlers.forEach(remove => remove());
    cabinActionHandlers.forEach(remove => remove());
    analogCleanup.forEach(remove => remove());
    scene.onBeforeRenderObservable.remove(boardingObserver);
    stopRemoteUpdates();
    remoteAircraft.forEach((_aircraft, id) => removeRemoteAircraft(id));
    camera.detachControl();
    scene.dispose();
    engine.dispose();
  };
}
