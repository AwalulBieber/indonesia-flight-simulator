import "./style.css";
import { renderMultiplayer, mountMultiplayer } from "./multiplayer";

type Section = "overview" | "flight" | "hangar" | "academy" | "multiplayer" | "prototype" | "flightlog" | "profile";
const sections: { id: Section; label: string; icon: string }[] = [
  { id: "overview", label: "Overview", icon: "⌂" },
  { id: "flight", label: "Flight planner", icon: "↗" },
  { id: "hangar", label: "Hangar", icon: "✈" },
  { id: "academy", label: "Academy", icon: "◎" },
  { id: "multiplayer", label: "Multiplayer", icon: "⌘" },
  { id: "prototype", label: "3D lab", icon: "◈" },
  { id: "flightlog", label: "Flight log", icon: "▤" },
];

const aircraftPhotoMap: Record<string,string> = {
  A320:"https://cdn.mos.cms.futurecdn.net/v2/t%3A0%2Cl%3A250%2Ccw%3A1500%2Cch%3A1125%2Cq%3A80%2Cw%3D1500/x9o5Vvcnbv42orDfjujJaW.jpg",
  B737:"https://images.unsplash.com/photo-1717381992957-470c50329925?auto=format&fit=crop&fm=jpg&q=80&w=1600",
  A330:"https://cdn1.matadornetwork.com/blogs/1/2024/06/turkish-airlines-denver-istanbul.jpg",
  B777:"https://dubaipoints.ae/images/stock/news-emirates-skywards-season-of-rewards-2026.jpg"
};
const airportPhotoMap: Record<string,string> = {
  WIII:"https://upload.wikimedia.org/wikipedia/commons/2/28/Soekarno-Hatta_Airport_aerial_view.jpg",
  WARR:"https://img.inews.co.id/files/networks/2026/01/17/d1670_pesawat.jpg",
  WADD:"https://awsimages.detik.net.id/community/media/visual/2016/03/06/f13c25ac-34e6-4def-aed3-895a5048b6c9.jpg?w=1200",
  WIMM:"https://radarbanyumas.disway.id/upload/dd23cec3a8769056425b67e4ea405b65.jpg",
  WALL:"https://bandaraonline.com/wp-content/uploads/2011/04/bandara-sultan-hasanudin2-scaled.jpg",
  WAHI:"https://forum.worldofairports.com/uploads/default/optimized/3X/c/7/c71492bee5450e57d68d3822163b58bf223d5ae5_2_1024x639.jpeg"
};
const aircraftNameById: Record<string,string> = {
  A320:"Airbus A320 family",B737:"Boeing 737 family",A330:"Airbus A330 family",B777:"Boeing 777 family"
};

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("App root #app was not found.");

app.innerHTML = `
  <div class="orientation-notice" role="status"><div class="rotate-icon">▱</div><strong>Putar perangkatmu</strong><span>Indonesia Flight Simulator dirancang untuk dimainkan dalam posisi landscape.</span></div>
  <section class="start-screen" id="start-screen">
    <div class="start-top"><div class="start-brand"><span class="brand-mark">IF</span><span><strong>INDONESIA</strong><small>FLIGHT SIMULATOR</small></span></div><span class="start-version">EARLY ACCESS · SIMULATION</span></div>
    <div class="start-content"><div class="start-copy"><div class="eyebrow"><span class="eyebrow-line"></span> THE INDONESIAN SKIES AWAIT</div><h1>YOUR WORLD.<br><span>YOUR FLIGHT.</span></h1><p>Jelajahi langit Indonesia. Terbang sendiri atau bergabung dengan pilot dan ATC lain dalam dunia multiplayer.</p>
      <div class="start-actions"><button class="start-play" data-start-section="prototype" data-start-cinematic="true"><span>▶</span> PLAY</button><button class="start-secondary" data-start-section="multiplayer">⌘ MULTIPLAYER</button></div>
      <div class="start-links"><button data-start-section="academy">ACADEMY</button><button data-start-section="hangar">HANGAR</button><button data-start-section="flightlog">FLIGHT LOG</button><button data-start-section="profile">PROFILE</button><button id="install-app-button" type="button" hidden>INSTALL APP</button></div>
    </div><div class="start-scene" aria-hidden="true"><div class="start-horizon"></div><div class="start-sun"></div><div class="start-cloud cloud-one"></div><div class="start-cloud cloud-two"></div><div class="start-runway"></div><div class="start-plane">✈</div><div class="start-coordinate">INDONESIA REGION<br>06°07' S · 106°39' E</div></div></div>
    <div class="start-footer"><span>INDONESIA FLIGHT SIMULATOR</span><span>SIMULATION ONLY · NOT FOR REAL-WORLD NAVIGATION</span></div>
  </section>
  <div class="app-shell" id="app-shell" hidden>
    <aside class="sidebar">
      <a class="brand" href="#" data-section="overview" aria-label="Indonesia Flight Simulator home"><span class="brand-mark">IF</span><span class="brand-copy"><strong>INDONESIA</strong><small>FLIGHT SIMULATOR</small></span></a>
      <div class="nav-label">FLIGHT DECK</div>
      <nav class="side-nav" aria-label="Main navigation">
        ${sections.map(item => `<button class="nav-item ${item.id === "overview" ? "active" : ""}" data-section="${item.id}"><span class="nav-icon">${item.icon}</span><span>${item.label}</span></button>`).join("")}
      </nav>
      <div class="sidebar-bottom"><div class="connection"><span class="status-dot amber"></span><span>Offline preview</span></div><span class="build-tag">BUILD 0.2.0 · 3D PROTOTYPE</span></div>
    </aside>
    <main class="main-content">
      <header class="topbar"><div class="breadcrumb"><button class="menu-return" id="menu-return" type="button">← MENU</button><span>SIMULATOR</span><b>/</b><strong id="current-section">OVERVIEW</strong></div><div class="top-actions"><span class="region-pill"><span class="status-dot"></span> INDONESIA REGION</span><button class="profile-button" data-section="profile" aria-label="Pilot profile">P</button></div></header>
      <div id="page-content"></div>
      <footer><span>INDONESIA FLIGHT SIMULATOR</span><span>SIMULATION ONLY · NOT FOR REAL-WORLD NAVIGATION</span></footer>
    </main>
  </div>
`;

const page = document.querySelector<HTMLDivElement>("#page-content");
if (!page) throw new Error("Page content root was not found.");

function overview() {
  return `
    <section class="welcome"><div><div class="eyebrow"><span class="eyebrow-line"></span> YOUR NEXT JOURNEY STARTS HERE</div><h1>Welcome to the<br><span>flight deck.</span></h1><p>Bangun pengalaman penerbangan virtual Indonesia.</p><div class="welcome-actions"><button class="primary-button" data-section="flight">Plan a flight <span>↗</span></button><span class="micro-note">FOUNDATION BUILD · 0.1.0</span></div></div><div class="hero-art" aria-hidden="true"><div class="radar-ring ring-one"></div><div class="radar-ring ring-two"></div><div class="radar-cross"></div><div class="plane-symbol">✈</div><span class="coordinate coord-top">06°07' S</span><span class="coordinate coord-bottom">106°39' E</span></div></section>
    <section class="stats-grid"><article class="stat-card"><span class="stat-label">SIMULATION REGION</span><strong>Indonesia</strong><small>One connected world · planned</small></article><article class="stat-card"><span class="stat-label">AIRCRAFT FLEET</span><strong>0 <em>available</em></strong><small>Aircraft module in development</small></article><article class="stat-card"><span class="stat-label">ONLINE WORLD</span><strong><i class="status-dot amber"></i> Offline</strong><small>Multiplayer backend not connected</small></article><article class="stat-card"><span class="stat-label">PROJECT STAGE</span><strong>01 <em>/ 06</em></strong><small>Foundation</small></article></section>
    <section class="section-heading"><div><div class="eyebrow">GET READY</div><h2>Flight operations</h2></div><span class="section-note">FOUNDATION MODULES</span></section>
    <section class="operation-grid">
      <button class="operation-card featured" data-section="flight"><span class="card-icon">↗</span><span class="card-kicker">PLAN YOUR ROUTE</span><strong>Flight planner</strong><span class="card-description">Buat draft perjalanan antarbandara Indonesia.</span><span class="card-arrow">↗</span></button>
      <button class="operation-card" data-section="hangar"><span class="card-icon">✈</span><span class="card-kicker">AIRCRAFT COLLECTION</span><strong>Aircraft hangar</strong><span class="card-description">Lihat katalog pesawat yang direncanakan.</span><span class="card-arrow">↗</span></button>
      <button class="operation-card" data-section="academy"><span class="card-icon">◎</span><span class="card-kicker">LEARN THE BASICS</span><strong>Aviation academy</strong><span class="card-description">Jelajahi modul pengenalan simulator.</span><span class="card-arrow">↗</span></button>
      <button class="operation-card" data-section="multiplayer"><span class="card-icon">⌘</span><span class="card-kicker">SHARED WORLD</span><strong>Online world</strong><span class="card-description">Lihat status fondasi multiplayer.</span><span class="card-arrow">↗</span></button>
    </section>
    <section class="bottom-grid"><article class="panel project-panel"><div class="panel-heading"><div><div class="eyebrow">DEVELOPMENT STATUS</div><h2>Project foundation</h2></div><span class="status-label">IN PROGRESS</span></div><div class="progress-track"><span></span></div><div class="progress-meta"><span>Stage 1 · Foundation</span><strong>01 / 06</strong></div><p>Dashboard, navigasi, dan kerangka aplikasi sedang dibangun. Sistem 3D dan simulasi akan menyusul setelah fondasi stabil.</p></article><article class="panel region-panel"><div class="eyebrow">SIMULATION REGION</div><h2>Indonesia</h2><div class="region-visual"><div class="map-grid"></div><div class="island-shape island-a"></div><div class="island-shape island-b"></div><div class="island-shape island-c"></div><span class="map-pin pin-a"></span><span class="map-pin pin-b"></span><span class="map-pin pin-c"></span><span class="map-caption">INDONESIAN ARCHIPELAGO · CONCEPT</span></div><span class="region-foot">ONE WORLD · ONE COMMUNITY</span></article></section>`;
}

function flightPlanner() {
  const aircraftCatalog = [{id:"A320",name:"Airbus A320 family"},{id:"B737",name:"Boeing 737 family"},{id:"A330",name:"Airbus A330 family"},{id:"B777",name:"Boeing 777 family"}];
  let profile: {ownedAircraft?:string[];activeAircraft?:string} = {};
  try { profile = JSON.parse(localStorage.getItem("ifs-pilot-profile-v1") || "{}"); } catch { profile = {}; }
  const owned = Array.isArray(profile.ownedAircraft) ? profile.ownedAircraft : ["A320"];
  const available = aircraftCatalog.filter(item => owned.includes(item.id));
  const active = available.find(item => item.id === profile.activeAircraft) || available[0] || aircraftCatalog[0];
  const aircraftOptions = available.map(item => `<option value="${item.id}" ${item.id === active.id ? "selected" : ""}>${item.name}</option>`).join("");
  const aircraftPhotos: Record<string,string> = {"A320":"https://cdn.mos.cms.futurecdn.net/v2/t%3A0%2Cl%3A250%2Ccw%3A1500%2Cch%3A1125%2Cq%3A80%2Cw%3D1500/x9o5Vvcnbv42orDfjujJaW.jpg","B737":"https://images.unsplash.com/photo-1717381992957-470c50329925?auto=format&fit=crop&fm=jpg&q=80&w=1600","A330":"https://cdn1.matadornetwork.com/blogs/1/2024/06/turkish-airlines-denver-istanbul.jpg","B777":"https://dubaipoints.ae/images/stock/news-emirates-skywards-season-of-rewards-2026.jpg"};
  const airportPhotos: Record<string,string> = {"WIII":"https://upload.wikimedia.org/wikipedia/commons/2/28/Soekarno-Hatta_Airport_aerial_view.jpg","WARR":"https://img.inews.co.id/files/networks/2026/01/17/d1670_pesawat.jpg","WADD":"https://awsimages.detik.net.id/community/media/visual/2016/03/06/f13c25ac-34e6-4def-aed3-895a5048b6c9.jpg?w=1200","WIMM":"https://radarbanyumas.disway.id/upload/dd23cec3a8769056425b67e4ea405b65.jpg","WALL":"https://bandaraonline.com/wp-content/uploads/2011/04/bandara-sultan-hasanudin2-scaled.jpg","WAHI":"https://forum.worldofairports.com/uploads/default/optimized/3X/c/7/c71492bee5450e57d68d3822163b58bf223d5ae5_2_1024x639.jpeg"};
  return `<section class="page-intro"><div class="eyebrow">ROUTE WORKSPACE</div><h1>Flight <span>planner.</span></h1><p>Buat draft rute menggunakan pesawat yang sudah dimiliki di Hangar.</p></section>
    <section class="planner-layout"><article class="panel planner-panel"><div class="panel-heading"><div><div class="eyebrow">NEW FLIGHT</div><h2>Journey details</h2></div><span class="status-label">LOCAL DRAFT</span></div>
    <form id="flight-form" class="flight-form"><div class="photo-choice-grid">
      <div class="photo-choice"><div class="photo-choice-image"><img id="departure-photo" src="${airportPhotoMap.WIII}" alt="Bandara Soekarno-Hatta Jakarta" loading="lazy"><span>DEPARTURE AIRPORT</span></div><div class="photo-choice-caption"><strong id="departure-photo-name">Soekarno-Hatta</strong><small id="departure-photo-code">WIII · JAKARTA</small></div></div>
      <div class="photo-choice"><div class="photo-choice-image"><img id="arrival-photo" src="${airportPhotoMap.WARR}" alt="Bandara Juanda Surabaya" loading="lazy"><span>ARRIVAL AIRPORT</span></div><div class="photo-choice-caption"><strong id="arrival-photo-name">Juanda</strong><small id="arrival-photo-code">WARR · SURABAYA</small></div></div>
    </div><label>Departure airport<select id="departure"><option value="WIII">Jakarta · Soekarno-Hatta (WIII)</option><option value="WARR">Surabaya · Juanda (WARR)</option><option value="WADD">Bali · Ngurah Rai (WADD)</option><option value="WIMM">Medan · Kualanamu (WIMM)</option><option value="WALL">Makassar · Sultan Hasanuddin (WALL)</option><option value="WATT">Lombok · Zainuddin Abdul Madjid (WATT)</option><option value="WADL">Bima · Sultan Muhammad Salahuddin (WADL)</option><option value="WAOO">Banjarmasin · Syamsudin Noor (WAOO)</option><option value="WAHI">Yogyakarta · Yogyakarta International (WAHI)</option><option value="WICC">Bandung · Husein Sastranegara (WICC)</option><option value="WICM">Semarang · Jenderal Ahmad Yani (WICM)</option><option value="WIPT">Padang · Minangkabau (WIPT)</option><option value="WIBB">Pekanbaru · Sultan Syarif Kasim II (WIBB)</option><option value="WIOO">Pontianak · Supadio (WIOO)</option><option value="WALS">Balikpapan · Sultan Aji Muhammad Sulaiman (WALS)</option><option value="WAMM">Manado · Sam Ratulangi (WAMM)</option><option value="WAMH">Ternate · Sultan Babullah (WAMH)</option><option value="WAKK">Jayapura · Sentani (WAKK)</option><option value="WABP">Biak · Frans Kaisiepo (WABP)</option><option value="WASR">Sorong · Domine Eduard Osok (WASR)</option></select></label>
    <label>Arrival airport<select id="arrival"><option value="WARR">Surabaya · Juanda (WARR)</option><option value="WIII">Jakarta · Soekarno-Hatta (WIII)</option><option value="WADD">Bali · Ngurah Rai (WADD)</option><option value="WIMM">Medan · Kualanamu (WIMM)</option><option value="WALL">Makassar · Sultan Hasanuddin (WALL)</option><option value="WATT">Lombok · Zainuddin Abdul Madjid (WATT)</option><option value="WADL">Bima · Sultan Muhammad Salahuddin (WADL)</option><option value="WAOO">Banjarmasin · Syamsudin Noor (WAOO)</option><option value="WAHI">Yogyakarta · Yogyakarta International (WAHI)</option><option value="WICC">Bandung · Husein Sastranegara (WICC)</option><option value="WICM">Semarang · Jenderal Ahmad Yani (WICM)</option><option value="WIPT">Padang · Minangkabau (WIPT)</option><option value="WIBB">Pekanbaru · Sultan Syarif Kasim II (WIBB)</option><option value="WIOO">Pontianak · Supadio (WIOO)</option><option value="WALS">Balikpapan · Sultan Aji Muhammad Sulaiman (WALS)</option><option value="WAMM">Manado · Sam Ratulangi (WAMM)</option><option value="WAMH">Ternate · Sultan Babullah (WAMH)</option><option value="WAKK">Jayapura · Sentani (WAKK)</option><option value="WABP">Biak · Frans Kaisiepo (WABP)</option><option value="WASR">Sorong · Domine Eduard Osok (WASR)</option></select></label>
    <label>Aircraft from hangar<select id="aircraft">${aircraftOptions}</select></label>
    <div class="aircraft-selected-photo"><img id="planner-aircraft-photo" src="${aircraftPhotoMap[active.id]}" alt="${active.name}" loading="lazy"><div><small>SELECTED AIRCRAFT</small><strong id="planner-aircraft-name">${active.name}</strong></div></div>
    <button class="primary-button" type="submit">Prepare flight briefing <span>↗</span></button></form><p class="form-hint">Hanya pesawat yang sudah dimiliki bisa dipilih. Beli pesawat tambahan melalui Hangar.</p></article>
    <aside class="panel route-preview"><div class="eyebrow">FLIGHT BRIEFING</div><div class="briefing-summary"><div class="briefing-route"><span id="briefing-from-code">WIII</span><b>→</b><span id="briefing-to-code">WARR</span></div><div class="briefing-aircraft" id="briefing-aircraft">${active.name.toUpperCase()}</div><div class="briefing-grid"><div><small>GAME WEATHER</small><strong id="briefing-weather">Clear</strong></div><div><small>WORLD TIME</small><strong id="briefing-time">Day</strong></div><div><small>ROUTE LENGTH</small><strong id="briefing-distance">Direct route</strong></div><div><small>EST. GAME TIME</small><strong id="briefing-duration">23m 45s</strong></div><div><small>MISSION</small><strong>Free flight</strong></div></div></div><div class="eyebrow briefing-subhead">ROUTE PREVIEW</div><div class="route-line"><span class="route-node"></span><div><small>FROM</small><strong id="from-code">WIII</strong><span id="from-name">Jakarta · Soekarno-Hatta</span></div></div><div class="route-connector"></div><div class="route-line"><span class="route-node destination"></span><div><small>TO</small><strong id="to-code">WARR</strong><span id="to-name">Surabaya · Juanda</span></div></div><div class="preview-note" id="draft-status">Select airports, then prepare your briefing.</div><button class="primary-button" id="start-briefed-flight" type="button" disabled>Start flight <span>✈</span></button></aside></section>`;
}

function hangar() {
  const fleet = [
    {id:"A320",name:"Airbus A320 family",type:"NARROW-BODY · SHORT / MEDIUM RANGE",price:1800},
    {id:"B737",name:"Boeing 737 family",type:"NARROW-BODY · SHORT / MEDIUM RANGE",price:2200},
    {id:"A330",name:"Airbus A330 family",type:"WIDE-BODY · LONG RANGE",price:4200},
    {id:"B777",name:"Boeing 777 family",type:"WIDE-BODY · LONG RANGE",price:5500}
  ];
  let profile: {credits?:number;ownedAircraft?:string[];activeAircraft?:string;aircraftCondition?:Record<string,number>;aircraftDamage?:Record<string,number>} = {};
  try { profile = JSON.parse(localStorage.getItem("ifs-pilot-profile-v1") || "{}"); } catch { profile = {}; }
  const owned = Array.isArray(profile.ownedAircraft) ? profile.ownedAircraft : ["A320"];
  const active = owned.includes(String(profile.activeAircraft || "")) ? String(profile.activeAircraft) : (owned[0] || "");
  const credits = Math.max(0, Math.floor(Number(profile.credits) || 0));
  const conditions = profile.aircraftCondition || {};
  const damages = profile.aircraftDamage || {};
  const cards = fleet.map(a => {
    const isOwned = owned.includes(a.id), isActive = active === a.id;
    const condition = Math.max(0, Math.min(100, Math.floor(Number(conditions[a.id] ?? 100))));
    const conditionLabel = condition >= 75 ? "GOOD" : condition >= 40 ? "SERVICE DUE" : "NEEDS SERVICE";
    const damage = Math.max(0, Math.min(100, Math.floor(Number(damages[a.id] ?? 0))));
    const damageLabel = damage === 0 ? "NO DAMAGE" : damage < 30 ? "MINOR" : "REPAIR NEEDED";
    return `<article class="aircraft-card ${isActive ? "aircraft-active" : ""}"><div class="aircraft-visual"><img src="${({A320:"https://cdn.mos.cms.futurecdn.net/v2/t%3A0%2Cl%3A250%2Ccw%3A1500%2Cch%3A1125%2Cq%3A80%2Cw%3D1500/x9o5Vvcnbv42orDfjujJaW.jpg",B737:"https://images.unsplash.com/photo-1717381992957-470c50329925?auto=format&fit=crop&fm=jpg&q=80&w=1600",A330:"https://cdn1.matadornetwork.com/blogs/1/2024/06/turkish-airlines-denver-istanbul.jpg",B777:"https://dubaipoints.ae/images/stock/news-emirates-skywards-season-of-rewards-2026.jpg"} as Record<string,string>)[a.id]}" alt="${a.name}" loading="lazy"><span class="aircraft-code">${a.id}</span><span class="aircraft-status">${isActive ? "ACTIVE" : isOwned ? "OWNED" : "LOCKED"}</span></div><div class="aircraft-info"><div class="card-kicker">${a.type}</div><h2>${a.name}</h2><p>${isOwned ? (isActive ? "Pesawat aktif untuk profil simulator." : "Sudah menjadi bagian dari hangar kamu.") : "Beli menggunakan credits hasil penerbangan virtual."}</p>${isOwned ? `<div class="condition-block"><div class="condition-heading"><span>CONDITION</span><strong>${condition}% · ${conditionLabel}</strong></div><div class="condition-track"><i style="width:${condition}%"></i></div><div class="condition-heading damage-heading"><span>SIM DAMAGE</span><strong>${damage}% · ${damageLabel}</strong></div><div class="condition-track damage-track"><i style="width:${damage}%"></i></div></div>` : ""}<div class="aircraft-economy"><strong>${isOwned ? "OWNED" : a.price.toLocaleString("en-US") + " cr"}</strong><button class="camera-button aircraft-action" data-aircraft="${a.id}" data-action="${isOwned ? "select" : "buy"}" ${isActive ? "disabled" : ""}>${isActive ? "Selected" : isOwned ? "Select aircraft" : "Purchase"}</button></div>${isOwned && condition < 100 ? `<button class="camera-button aircraft-repair" data-aircraft="${a.id}">Service · 300 cr</button>` : ""}${isOwned && damage > 0 ? `<button class="camera-button aircraft-damage-repair" data-aircraft="${a.id}">Repair damage · ${250 + damage * 10} cr</button>` : ""}</div></article>`;
  }).join("");
  return `<section class="page-intro"><div class="eyebrow">AIRCRAFT COLLECTION</div><h1>Aircraft <span>hangar.</span></h1><p>Kelola armada, kondisi pesawat, dan perawatan virtual.</p></section><section class="hangar-wallet panel"><div><div class="eyebrow">HANGAR BALANCE</div><strong>${credits.toLocaleString("en-US")} cr</strong><span>Virtual credits</span></div><div><div class="eyebrow">OWNED AIRCRAFT</div><strong>${owned.length}</strong><span>Aircraft in collection</span></div></section><section class="hangar-grid">${cards}</section><p class="form-hint hangar-note">Kondisi dan damage merupakan statistik game. Service memulihkan condition; repair menghapus damage dengan biaya credits virtual.</p>`;
}
function academy() {
  let cert: { pilot?: boolean; atc?: boolean } = {};
  try { cert = JSON.parse(localStorage.getItem("ifs-academy-cert-v1") || "{}"); } catch { cert = {}; }
  return `<section class="page-intro"><div class="eyebrow">MULTIPLAYER TRAINING</div><h1>ATC & Pilot <span>academy.</span></h1><p>Belajar komunikasi voice sebelum mengambil tugas di sesi multiplayer.</p></section>
    <section class="academy-cert-grid"><article class="panel academy-cert-card"><div class="eyebrow">PILOT CERTIFICATION</div><h2>${cert.pilot ? "Pilot · LULUS" : "Pilot · BELUM LULUS"}</h2><p>Sertifikat latihan tersimpan di perangkat ini.</p></article><article class="panel academy-cert-card"><div class="eyebrow">ATC CERTIFICATION</div><h2>${cert.atc ? "ATC · LULUS" : "ATC · BELUM LULUS"}</h2><p>Sertifikat latihan tersimpan di perangkat ini.</p></article></section>
    <section class="panel academy-training"><div class="panel-heading"><div><div class="eyebrow">START TRAINING</div><h2>Voice communication</h2></div><span class="status-label">GAME SIMULATION</span></div>
      <div class="academy-role-tabs"><button type="button" class="camera-button selected" data-academy-role="pilot">Pilot course</button><button type="button" class="camera-button" data-academy-role="atc">ATC course</button></div>
      <div class="academy-lesson" id="academy-lesson"><strong>01 · Radio discipline</strong><p>Gunakan mikrofon saat giliran bicara, sampaikan pesan singkat, dengarkan sampai selesai, dan jangan memotong pembicaraan.</p><div class="academy-example"><small>CONTOH LATIHAN GAME</small><p>“Room latihan, ini Pilot 21. Siap mengikuti sesi komunikasi.”</p></div><button class="primary-button" id="academy-next" type="button">Materi berikutnya ↗</button></div>
      <div class="academy-mic-row"><div><strong>Microphone check</strong><p id="academy-mic-status">Izin mikrofon belum diperiksa.</p></div><button class="camera-button" id="academy-mic-test" type="button">Tes mikrofon</button></div>
      <div class="academy-exam" id="academy-exam" hidden><div class="eyebrow">FINAL KNOWLEDGE CHECK</div><h2>Saat pemain lain sedang berbicara, apa yang sebaiknya dilakukan?</h2><div id="academy-answers" class="academy-answers"><button type="button" data-answer="0">Tunggu giliran dan dengarkan sampai selesai.</button><button type="button" data-answer="1">Berbicara bersamaan agar cepat.</button><button type="button" data-answer="2">Matikan voice seluruh room.</button></div><p id="academy-result" class="form-hint"></p></div></section>
    <p class="form-hint">Sertifikat tahap ini disimpan lokal di perangkat. Verifikasi server dan penguncian role room akan ditambahkan sebelum rilis multiplayer publik.</p>`;
}
function prototype() {
  let profile: {activeAircraft?:string} = {};
  try { profile = JSON.parse(localStorage.getItem("ifs-pilot-profile-v1") || "{}"); } catch { profile = {}; }
  const aircraftNames: Record<string,string> = {A320:"Airbus A320 family",B737:"Boeing 737 family",A330:"Airbus A330 family",B777:"Boeing 777 family"};
  const selectedAircraft = aircraftNames[profile.activeAircraft || "A320"] || "Airbus A320 family";
  return `<section class="page-intro"><div class="eyebrow">RENDERING ENGINE TEST · ${selectedAircraft.toUpperCase()}</div><h1>3D <span>prototype.</span></h1><p>Selected aircraft: ${selectedAircraft}. Visual 3D saat ini masih menggunakan model prototype generik.</p></section>
    <section class="prototype-layout"><article class="panel prototype-panel"><div class="panel-heading"><div><div class="eyebrow">REAL-TIME SCENE</div><h2>Indonesia Flight Simulator · Test scene</h2></div><span class="status-label">EXPERIMENTAL</span></div><div class="camera-toolbar"><button class="camera-button selected" data-camera="orbit">Orbit 360°</button><button class="camera-button" data-camera="front">Front</button><button class="camera-button" data-camera="side">Side</button><button class="camera-button" data-camera="top">Top</button><button class="camera-button" data-camera="cockpit">Cockpit</button><button class="camera-button" data-camera="cabin">Cabin</button><button class="camera-button" data-camera="terminal">Terminal</button></div><div class="camera-toolbar cabin-controls"><button class="camera-button selected" data-cabin-action="lights">Lights: On</button><button class="camera-button selected" data-cabin-action="passengers">Passengers: On</button><button class="camera-button" data-cabin-action="boarding">Start boarding</button><button class="camera-button" data-cabin-action="terminal-walk">Walk to check-in</button><button class="camera-button" data-cabin-action="apron-activity">Start apron activity</button><button class="camera-button" data-cabin-action="reset-apron">Reset apron</button><button class="camera-button" data-cabin-action="baggage">Start baggage loading</button><button class="camera-button" data-cabin-action="reset-baggage">Reset baggage</button><button class="camera-button" data-cabin-action="ground-services">Start ground services</button><button class="camera-button" data-cabin-action="reset-ground-services">Reset ground services</button><button class="camera-button" data-cabin-action="stairs-boarding">Start stairs boarding</button><button class="camera-button" data-cabin-action="reset-stairs-boarding">Reset stairs boarding</button><button class="camera-button" data-cabin-action="jetbridge">Start jet bridge boarding</button><button class="camera-button" data-cabin-action="reset-jetbridge">Reset jet bridge</button><button class="camera-button" data-cabin-action="deboarding">Start deboarding</button><button class="camera-button" data-cabin-action="reset-deboarding">Reset deboarding</button><button class="camera-button" data-cabin-action="render-performance">Performance</button><button class="camera-button" data-cabin-action="flight-start">Start free flight</button><button class="camera-button" data-cabin-action="flight-reset">Reset flight</button><button class="camera-button" data-cabin-action="land-flight" disabled>Complete landing</button><button class="camera-button selected" data-cabin-action="render-balanced">Balanced</button><button class="camera-button" data-cabin-action="render-quality">Quality</button><button class="camera-button" data-cabin-action="door">Door: Closed</button></div><section class="panel cockpit-checklist"><div class="checklist-heading"><div><div class="eyebrow">GAME PRE-FLIGHT</div><h3>Aircraft inspection</h3></div><span id="checklist-progress">0 / 5</span></div><p>Checklist simulasi sederhana. Tandai semua pemeriksaan untuk membuka tombol Start flight.</p><div class="checklist-items"><label><input type="checkbox" data-check-item="power"> Power system status</label><label><input type="checkbox" data-check-item="display"> Cockpit display status</label><label><input type="checkbox" data-check-item="cabin"> Cabin ready status</label><label><input type="checkbox" data-check-item="doors"> Door status</label><label><input type="checkbox" data-check-item="controls"> Control response status</label></div><div class="checklist-footer"><span id="checklist-status">Inspection pending</span><button class="camera-button" id="checklist-reset" type="button">Reset checklist</button></div></section><div id="sim-canvas-wrap" class="sim-canvas-wrap"><canvas id="sim-canvas" aria-label="Interactive 3D prototype scene"></canvas><div class="scene-hud"><span>REAL WORLD ENVIRONMENT · JAKARTA REGION</span><span id="scene-fps">FPS: --</span></div><div class="scene-hud live-world-hud"><span id="world-clock">LOCAL TIME · --:--:-- WIB</span><span id="world-weather">WEATHER · CONNECTING</span><span id="world-temperature">--°C</span><span id="world-wind">WIND · --</span><span id="world-wind-direction">DIR · --</span><span id="world-cloud-cover">CLOUD · --</span><span id="world-visibility">VISIBILITY · --</span></div><div class="scene-hud terminal-flow-hud"><span id="terminal-flow-status">Terminal flow idle · simulation only</span></div><div class="scene-hud failure-alert" id="failure-alert" hidden><strong id="failure-alert-title">SYSTEM ALERT</strong><span id="failure-alert-detail">Simulated system event</span><button class="camera-button" data-cabin-action="resolve-failure" type="button">Resolve event</button></div><div class="scene-hud cockpit-system-hud"><span id="cockpit-system-status">ALL COCKPIT SWITCHES OFF</span></div><div class="flight-progress-hud"><div class="flight-progress-top"><span>FLIGHT PROGRESS</span><strong id="flight-progress-percent">0%</strong></div><div class="flight-progress-track"><i id="flight-progress-fill"></i></div><div class="flight-progress-details"><span id="flight-progress-waypoint">PHASE · EN ROUTE</span><span id="flight-progress-destination">TO · JAKARTA</span><span id="flight-progress-speed">SIM SPEED · 0</span><span id="flight-time-status">TIME · 0m 00s / EST. 23m 45s</span><span id="flight-remaining-status">REMAINING · --</span><span id="flight-turbulence-status">AIR · SMOOTH</span></div><div class="flight-result-banner" id="flight-result-banner" hidden><strong>FLIGHT COMPLETED</strong><span id="flight-result-destination">Destination reached</span><span id="flight-result-duration">Simulated time · 0m 0s</span><span id="flight-result-saved">Saved on this device · 0 flights in log</span></div></div><div class="flight-touch-controls"><div class="analog-group"><span>THROTTLE</span><div class="analog-pad throttle-pad" id="throttle-pad"><div class="analog-track"></div><div class="analog-thumb" id="throttle-thumb"></div></div><small>LOW · HIGH</small></div><div class="analog-group maneuver-group"><span>MANEUVER</span><div class="analog-pad maneuver-pad" id="maneuver-pad"><div class="analog-track horizontal"></div><div class="analog-thumb" id="maneuver-thumb"></div></div><small>LEFT · RIGHT</small></div></div></div><p class="form-hint">Geser untuk memutar kamera · Cubit atau scroll untuk zoom. Scene ini hanya menguji rendering, bukan prosedur penerbangan.</p></article>
    <aside class="panel prototype-info"><div class="eyebrow">TEST OBJECTIVES</div><h2>Device evaluation</h2><ul class="service-list"><li><span>WebGL rendering</span><b>ACTIVE</b></li><li><span>Camera interaction</span><b>ACTIVE</b></li><li><span>Basic lighting</span><b>ACTIVE</b></li><li><span>Mobile performance</span><b>MEASURE</b></li></ul><div class="preview-note">Engine belum dikunci. Hasil uji di Android akan dibandingkan sebelum keputusan final.</div></aside></section>`;
}


function flightlog() {
  let entries: Array<{destination?: string; airport?: string; durationSeconds?: number; completedAt?: string}> = [];
  try {
    const stored = JSON.parse(localStorage.getItem("ifs-flight-log-v1") || "[]");
    if (Array.isArray(stored)) entries = stored;
  } catch { entries = []; }
  let profile: {xp?: number; completedFlights?: number; totalSeconds?: number} = {};
  try { profile = JSON.parse(localStorage.getItem("ifs-pilot-profile-v1") || "{}"); } catch { profile = {}; }
  const xp = Math.max(0, Math.floor(profile.xp || 0));
  const level = Math.floor(xp / 500) + 1;
  const levelProgress = xp % 500;
  const totalSeconds = Math.max(entries.reduce((sum, entry) => sum + Math.max(0, Math.floor(entry.durationSeconds || 0)), 0), Math.floor(profile.totalSeconds || 0));
  const destinationCounts = entries.reduce<Record<string, number>>((counts, entry) => {
    const name = entry.destination || "Unknown";
    counts[name] = (counts[name] || 0) + 1;
    return counts;
  }, {});
  const favoriteDestination = Object.entries(destinationCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || "—";
  const rows = entries.length ? entries.map((entry, index) => {
    const date = entry.completedAt ? new Date(entry.completedAt) : null;
    const dateText = date && !Number.isNaN(date.getTime()) ? date.toLocaleString("id-ID", {dateStyle:"medium",timeStyle:"short"}) : "Tanggal tidak tersedia";
    const duration = Math.max(0, Math.floor(entry.durationSeconds || 0));
    return `<article class="flight-log-row"><div class="flight-log-index">${String(index + 1).padStart(2,"0")}</div><div class="flight-log-route"><strong>${entry.destination || "Tujuan tidak diketahui"}</strong><span>${entry.airport || "—"} · ${dateText}</span></div><div class="flight-log-duration"><strong>${Math.floor(duration / 60)}m ${duration % 60}s</strong><span>DURATION</span></div></article>`;
  }).join("") : '<div class="flight-log-empty"><strong>No flights recorded</strong><span>Penerbangan yang sudah selesai akan muncul di sini.</span></div>';
  return `<section class="page-intro"><div class="eyebrow">PILOT RECORDS</div><h1>Flight <span>log.</span></h1><p>Riwayat penerbangan yang selesai dan tersimpan di perangkat ini.</p></section><section class="pilot-level-card"><div><div class="eyebrow">PILOT PROGRESSION</div><div class="pilot-level-title"><strong>LEVEL ${level}</strong><span>${xp} XP</span></div><p>${levelProgress} / 500 XP menuju Level ${level + 1}</p><div class="pilot-xp-track"><i style="width:${levelProgress / 5}%"></i></div></div><div class="pilot-level-emblem">✦</div></section><section class="stats-grid flight-log-stats"><article class="stat-card"><span class="stat-label">COMPLETED FLIGHTS</span><strong>${profile.completedFlights ?? entries.length}</strong><small>Total penerbangan selesai</small></article><article class="stat-card"><span class="stat-label">SIMULATED AIR TIME</span><strong>${Math.floor(totalSeconds / 3600)}h ${Math.floor((totalSeconds % 3600) / 60)}m</strong><small>Akumulasi durasi</small></article><article class="stat-card"><span class="stat-label">TOP DESTINATION</span><strong>${favoriteDestination}</strong><small>Tujuan paling sering</small></article></section><section class="panel flight-log-panel"><div class="panel-heading"><div><div class="eyebrow">RECENT FLIGHTS</div><h2>${entries.length} recorded flight${entries.length === 1 ? "" : "s"}</h2></div><span class="status-label">LOCAL SAVE</span></div><div class="flight-log-list">${rows}</div><p class="form-hint">Riwayat ini tersimpan secara lokal di perangkat dan belum disinkronkan ke akun online.</p></section>`;
}

function pilotProfile() {
  let profile: {pilotName?: string; xp?: number; completedFlights?: number; totalSeconds?: number; airline?: string; contract?: string; credits?: number; totalEarned?: number} = {};
  let entries: Array<{destination?: string; airport?: string; durationSeconds?: number; completedAt?: string}> = [];
  try { profile = JSON.parse(localStorage.getItem("ifs-pilot-profile-v1") || "{}"); } catch { profile = {}; }
  try {
    const stored = JSON.parse(localStorage.getItem("ifs-flight-log-v1") || "[]");
    if (Array.isArray(stored)) entries = stored;
  } catch { entries = []; }
  const pilotName = String(profile.pilotName || "Pilot");
  const safeName = pilotName.replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char] || char));
  const xp = Math.max(0, Math.floor(profile.xp || 0));
  const level = Math.floor(xp / 500) + 1;
  const totalSeconds = Math.max(0, Math.floor(profile.totalSeconds || 0));
  const ranks = [{name:"Cadet",xp:0},{name:"Trainee Pilot",xp:500},{name:"Junior Pilot",xp:1500},{name:"First Officer",xp:3000},{name:"Senior First Officer",xp:5000},{name:"Captain",xp:8000}];
  const rankIndex = ranks.reduce((current, rank, index) => xp >= rank.xp ? index : current, 0);
  const currentRank = ranks[rankIndex];
  const nextRank = ranks[rankIndex + 1];
  const rankProgress = nextRank ? Math.min(100, Math.max(0, ((xp - currentRank.xp) / (nextRank.xp - currentRank.xp)) * 100)) : 100;
  const airlines = ["Garuda Indonesia","Citilink","Batik Air","Lion Air","Super Air Jet"];
  const selectedAirline = airlines.includes(String(profile.airline || "")) ? String(profile.airline) : "";
  const contracts = [{name:"Starter Contract",pay:250,desc:"Kontrak pemula · pembayaran dasar Rp250 virtual"},{name:"Regional Contract",pay:450,desc:"Kontrak regional · pembayaran dasar Rp450 virtual"},{name:"Express Contract",pay:700,desc:"Kontrak express · pembayaran dasar Rp700 virtual"}];
  const selectedContract = contracts.find(item => item.name === profile.contract)?.name || "Starter Contract";
  const credits = Math.max(0, Math.floor(Number(profile.credits) || 0));
  const totalEarned = Math.max(0, Math.floor(Number(profile.totalEarned) || 0));
  const contractOptions = contracts.map(item => `<option value="${item.name}" ${item.name === selectedContract ? "selected" : ""}>${item.name} · ${item.pay} credits</option>`).join("");
  const airlineOptions = `<option value="" disabled ${selectedAirline ? "" : "selected"}>Choose an airline</option>` + airlines.map(airline => `<option value="${airline}" ${airline === selectedAirline ? "selected" : ""}>${airline}</option>`).join("");
  const recent = entries.slice(0, 3).map(entry => `<div class="profile-flight-row"><strong>${entry.destination || "Unknown destination"}</strong><span>${entry.airport || "—"} · ${Math.floor(Math.max(0, entry.durationSeconds || 0) / 60)}m</span></div>`).join("") || '<div class="flight-log-empty"><strong>Belum ada penerbangan</strong><span>Riwayat akan muncul setelah landing selesai.</span></div>';
  const completed = Math.max(entries.length, Math.floor(profile.completedFlights || 0));
  const destinations = new Set(entries.map(entry => entry.airport || entry.destination).filter(Boolean)).size;
  const achievements = [
    {icon:"✈",name:"First Landing",desc:"Selesaikan penerbangan pertama.",unlocked:completed >= 1},
    {icon:"★",name:"Frequent Flyer",desc:"Selesaikan 5 penerbangan.",unlocked:completed >= 5},
    {icon:"◷",name:"One Hour Club",desc:"Kumpulkan 1 jam waktu terbang.",unlocked:totalSeconds >= 3600},
    {icon:"✦",name:"Rising Pilot",desc:"Raih 500 XP.",unlocked:xp >= 500},
    {icon:"◎",name:"Island Explorer",desc:"Kunjungi 3 bandara berbeda.",unlocked:destinations >= 3}
  ];
  const achievementCards = achievements.map(item => `<article class="achievement-card ${item.unlocked ? "unlocked" : "locked"}"><div class="achievement-icon">${item.icon}</div><div><strong>${item.name}</strong><p>${item.desc}</p></div><span class="achievement-state">${item.unlocked ? "UNLOCKED" : "LOCKED"}</span></article>`).join("");
  const unlockedCount = achievements.filter(item => item.unlocked).length;
  return `<section class="page-intro"><div class="eyebrow">PILOT IDENTITY</div><h1>Pilot <span>profile.</span></h1><p>Identitas dan perkembangan pilot yang tersimpan di perangkat ini.</p></section><section class="pilot-profile-hero"><div class="pilot-avatar">P</div><div class="pilot-identity"><div class="eyebrow">SIMULATOR PILOT</div><h2>${safeName}</h2><span>LEVEL ${level} · ${xp} XP</span></div></section><section class="profile-grid"><article class="panel"><div class="eyebrow">PILOT DETAILS</div><h2>Profile name</h2><form id="pilot-profile-form" class="pilot-name-form"><label for="pilot-name">Display name</label><input id="pilot-name" maxlength="24" value="${safeName}" autocomplete="nickname"><button class="primary-button" type="submit">Save profile</button><p class="form-hint" id="pilot-profile-status">Nama hanya tersimpan di perangkat ini.</p></form></article><article class="panel"><div class="eyebrow">CAREER OVERVIEW</div><h2>Flight statistics</h2><div class="profile-stat-list"><div><span>Completed flights</span><strong>${profile.completedFlights ?? entries.length}</strong></div><div><span>Total simulated air time</span><strong>${Math.floor(totalSeconds / 3600)}h ${Math.floor((totalSeconds % 3600) / 60)}m</strong></div><div><span>Current level</span><strong>${level}</strong></div><div><span>Total experience</span><strong>${xp} XP</strong></div></div></article></section><section class="panel profile-recent"><div class="panel-heading"><div><div class="eyebrow">RECENT ACTIVITY</div><h2>Latest flights</h2></div><button class="camera-button" data-section="flightlog">Open flight log</button></div><div class="profile-flight-list">${recent}</div></section><section class="panel career-rank-panel"><div class="panel-heading"><div><div class="eyebrow">CAREER PROGRESSION</div><h2>Simulator rank</h2></div><span class="status-label">RANK ${rankIndex + 1} / ${ranks.length}</span></div><div class="career-rank-main"><div class="career-rank-emblem">✦</div><div class="career-rank-info"><strong>${currentRank.name}</strong><span>${xp} XP earned</span></div></div><div class="career-rank-track"><i style="width:${rankProgress}%"></i></div><div class="career-rank-foot"><span>${nextRank ? (nextRank.xp - xp) + " XP to " + nextRank.name : "Highest simulator rank achieved"}</span><strong>${Math.round(rankProgress)}%</strong></div><div class="career-rank-note">Rank ini merupakan progres virtual di simulator, bukan lisensi penerbangan dunia nyata.</div></section><section class="panel airline-career-panel"><div class="panel-heading"><div><div class="eyebrow">VIRTUAL AIRLINE CAREER</div><h2>Airline assignment</h2></div><span class="status-label">${selectedAirline ? "ASSIGNED" : "UNASSIGNED"}</span></div><div class="airline-career-content"><div class="airline-career-mark">${selectedAirline ? "✈" : "＋"}</div><div class="airline-career-copy"><strong>${selectedAirline || "No airline selected"}</strong><p>${selectedAirline ? "Kamu terdaftar di maskapai virtual ini. Penerbangan dan karier masih berjalan secara lokal." : "Pilih maskapai virtual untuk memulai perjalanan karier."}</p></div></div><form id="airline-career-form" class="airline-career-form"><label for="pilot-airline">Virtual airline</label><select id="pilot-airline">${airlineOptions}</select><button class="primary-button" type="submit">${selectedAirline ? "Update airline" : "Join airline"}</button><p class="form-hint" id="airline-career-status">Pilihan tersimpan di perangkat ini. Belum terhubung dengan maskapai sungguhan.</p></form></section><section class="panel salary-career-panel"><div class="panel-heading"><div><div class="eyebrow">PILOT PAYROLL</div><h2>Salary &amp; contracts</h2></div><span class="status-label">VIRTUAL CREDITS</span></div><div class="salary-balance-grid"><div><span>AVAILABLE BALANCE</span><strong>${credits.toLocaleString("en-US")} cr</strong></div><div><span>TOTAL EARNED</span><strong>${totalEarned.toLocaleString("en-US")} cr</strong></div></div><form id="salary-contract-form" class="salary-contract-form"><label for="pilot-contract">Active contract</label><select id="pilot-contract">${contractOptions}</select><p class="form-hint">${contracts.find(item => item.name === selectedContract)?.desc || ""}. Bonus durasi hingga 250 credits per penerbangan.</p><button class="primary-button" type="submit">Activate contract</button><p class="form-hint" id="salary-contract-status">Bayaran masuk setelah penerbangan selesai landing.</p></form></section><section class="panel salary-history-panel"><div class="panel-heading"><div><div class="eyebrow">PAYMENT RECORDS</div><h2>Recent payouts</h2></div></div><div id="salary-history-list" class="salary-history-list"></div></section><section class="panel achievement-panel"><div class="panel-heading"><div><div class="eyebrow">PILOT MILESTONES</div><h2>Achievements</h2></div><span class="status-label">${unlockedCount} / ${achievements.length} UNLOCKED</span></div><div class="achievement-grid">${achievementCards}</div></section>`;
}



const renderers: Record<Section, () => string> = {overview, flight:flightPlanner, hangar, academy, multiplayer:renderMultiplayer, prototype, flightlog, profile:pilotProfile};
let stopPrototype: (() => void) | undefined;
function setSection(section: Section, startFlight = false) {
  const title = section === "overview" ? "OVERVIEW" : section === "flight" ? "FLIGHT PLANNER" : section === "hangar" ? "AIRCRAFT HANGAR" : section === "academy" ? "AVIATION ACADEMY" : section === "prototype" ? "3D LAB" : section === "flightlog" ? "FLIGHT LOG" : section === "profile" ? "PILOT PROFILE" : "MULTIPLAYER";
  const current = document.querySelector<HTMLElement>("#current-section");
  if (current) current.textContent = title;
  stopPrototype?.();
  stopPrototype = undefined;
  page!.innerHTML = renderers[section]();
  if (section === "academy") {
    let role: "pilot" | "atc" = "pilot"; let step = 0; let micChecked = false;
    const lesson = document.querySelector<HTMLElement>("#academy-lesson");
    const exam = document.querySelector<HTMLElement>("#academy-exam");
    const result = document.querySelector<HTMLElement>("#academy-result");
    const modules = [
      { title:"01 · Radio discipline", text:"Gunakan mikrofon saat giliran bicara. Sampaikan pesan singkat, dengarkan sampai selesai, dan hindari memotong pembicaraan.", example:"Room latihan, ini Pilot 21. Siap mengikuti sesi komunikasi." },
      { title:"02 · Clear communication", text:"Sebutkan identitas game dan tujuan pesan. Berhenti bicara agar pemain lain bisa merespons. Minta pengulangan bila pesan kurang jelas.", example:"Pilot 21, pesan terakhir kurang jelas. Mohon ulangi untuk latihan." },
      { title:"03 · Role communication", text:"Pilot: ulangi inti pesan game dan minta klarifikasi bila belum paham. ATC: beri respons ringkas dan pastikan pemain memahami status simulasi.", example:"Pilot 21, pesan diterima. Siap melanjutkan sesi latihan." }
    ];
    const renderLesson = () => { if (!lesson) return; if (step >= modules.length) { lesson.innerHTML = "<strong>Materi selesai</strong><p>Lakukan tes mikrofon dan ujian singkat untuk memperoleh sertifikat latihan.</p>"; if (exam) exam.hidden = false; return; } const item = modules[step]; lesson.innerHTML = "<strong>" + item.title + "</strong><p>" + item.text + "</p><div class=\"academy-example\"><small>CONTOH LATIHAN GAME</small><p>“" + item.example + "”</p></div><button class=\"primary-button\" id=\"academy-next\" type=\"button\">" + (step === modules.length - 1 ? "Mulai ujian" : "Materi berikutnya ↗") + "</button>"; document.querySelector<HTMLButtonElement>("#academy-next")?.addEventListener("click", () => { step++; renderLesson(); }); };
    document.querySelectorAll<HTMLButtonElement>("[data-academy-role]").forEach(button => button.addEventListener("click", () => { role = button.dataset.academyRole === "atc" ? "atc" : "pilot"; step = 0; document.querySelectorAll("[data-academy-role]").forEach(el => el.classList.toggle("selected", el === button)); if (exam) exam.hidden = true; renderLesson(); }));
    document.querySelector<HTMLButtonElement>("#academy-next")?.addEventListener("click", () => { step++; renderLesson(); });
    document.querySelector<HTMLButtonElement>("#academy-mic-test")?.addEventListener("click", async () => { const status = document.querySelector<HTMLElement>("#academy-mic-status"); try { if (!navigator.mediaDevices?.getUserMedia) throw new Error("unsupported"); const stream = await navigator.mediaDevices.getUserMedia({ audio:true, video:false }); stream.getAudioTracks().forEach(track => track.stop()); micChecked = true; if (status) status.textContent = "Mikrofon terdeteksi dan izin berhasil."; } catch { micChecked = false; if (status) status.textContent = "Mikrofon tidak tersedia atau izin ditolak. Periksa izin browser."; } });
    document.querySelector<HTMLElement>("#academy-answers")?.addEventListener("click", event => { const target = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-answer]"); if (!target || !result) return; if (target.dataset.answer !== "0") { result.textContent = "Belum tepat. Beri giliran bicara kepada pemain lain."; return; } if (!micChecked) { result.textContent = "Jawaban benar. Tes mikrofon wajib dilakukan sebelum lulus."; return; } let cert: Record<string, unknown> = {}; try { cert = JSON.parse(localStorage.getItem("ifs-academy-cert-v1") || "{}"); } catch { cert = {}; } cert[role] = true; localStorage.setItem("ifs-academy-cert-v1", JSON.stringify(cert)); result.textContent = "LULUS! Sertifikat latihan " + (role === "pilot" ? "Pilot" : "ATC") + " tersimpan di perangkat ini."; document.querySelectorAll<HTMLButtonElement>("#academy-answers button").forEach(button => button.disabled = true); });
  }
  if (section === "multiplayer") mountMultiplayer();
  if (section === "prototype") {
    import("./prototype").then(module => {
      if (document.querySelector("#sim-canvas")) {
        stopPrototype = module.mountPrototype(startFlight);
        if (startFlight) window.setTimeout(() => document.querySelector<HTMLButtonElement>('[data-cabin-action="flight-start"]')?.click(), 8200);
      }
    });
  }
  document.querySelectorAll<HTMLElement>(".nav-item").forEach(el => el.classList.toggle("active", el.dataset.section === section));
  document.querySelectorAll<HTMLElement>("[data-section]").forEach(el => {
    if (!el.classList.contains("nav-item")) el.addEventListener("click", () => setSection(el.dataset.section as Section));
  });
  if (section === "profile") {
    document.querySelector<HTMLFormElement>("#pilot-profile-form")?.addEventListener("submit", event => {
      event.preventDefault();
      const input = document.querySelector<HTMLInputElement>("#pilot-name");
      const status = document.querySelector<HTMLElement>("#pilot-profile-status");
      const name = input?.value.trim().slice(0, 24) || "Pilot";
      let profile: Record<string, unknown> = {};
      try { profile = JSON.parse(localStorage.getItem("ifs-pilot-profile-v1") || "{}"); } catch { profile = {}; }
      profile.pilotName = name;
      localStorage.setItem("ifs-pilot-profile-v1", JSON.stringify(profile));
      if (status) status.textContent = "Profile name saved on this device.";
      const heading = document.querySelector<HTMLElement>(".pilot-identity h2");
      if (heading) heading.textContent = name;
    });
  }
  if (section === "profile") {
    document.querySelector<HTMLFormElement>("#airline-career-form")?.addEventListener("submit", event => {
      event.preventDefault();
      const picker = document.querySelector<HTMLSelectElement>("#pilot-airline");
      const status = document.querySelector<HTMLElement>("#airline-career-status");
      const allowed = ["Garuda Indonesia","Citilink","Batik Air","Lion Air","Super Air Jet"];
      const airline = picker?.value || "";
      if (!allowed.includes(airline)) {
        if (status) status.textContent = "Pilih maskapai dari daftar yang tersedia.";
        return;
      }
      let profile: Record<string, unknown> = {};
      try { profile = JSON.parse(localStorage.getItem("ifs-pilot-profile-v1") || "{}"); } catch { profile = {}; }
      profile.airline = airline;
      localStorage.setItem("ifs-pilot-profile-v1", JSON.stringify(profile));
      if (status) status.textContent = "Karier virtual diperbarui: " + airline + ".";
      const copy = document.querySelector<HTMLElement>(".airline-career-copy");
      if (copy) copy.innerHTML = "<strong>" + airline + "</strong><p>Kamu terdaftar di maskapai virtual ini. Penerbangan dan karier masih berjalan secara lokal.</p>";
      const badge = document.querySelector<HTMLElement>(".airline-career-panel .status-label");
      if (badge) badge.textContent = "ASSIGNED";
      const button = document.querySelector<HTMLButtonElement>("#airline-career-form button");
      if (button) button.textContent = "Update airline";
    });
  }
  if (section === "profile") {
    const contractForm = document.querySelector<HTMLFormElement>("#salary-contract-form");
    const contractSelect = document.querySelector<HTMLSelectElement>("#pilot-contract");
    const contractStatus = document.querySelector<HTMLElement>("#salary-contract-status");
    contractForm?.addEventListener("submit", event => {
      event.preventDefault();
      const allowed = ["Starter Contract","Regional Contract","Express Contract"];
      const contract = contractSelect?.value || "";
      if (!allowed.includes(contract)) {
        if (contractStatus) contractStatus.textContent = "Pilih kontrak yang tersedia.";
        return;
      }
      let profile: Record<string, unknown> = {};
      try { profile = JSON.parse(localStorage.getItem("ifs-pilot-profile-v1") || "{}"); } catch { profile = {}; }
      profile.contract = contract;
      localStorage.setItem("ifs-pilot-profile-v1", JSON.stringify(profile));
      if (contractStatus) contractStatus.textContent = "Kontrak aktif: " + contract + ".";
    });
    let salaryLog: Array<{payout?:number;contract?:string;airline?:string;airport?:string;completedAt?:string}> = [];
    try {
      const stored = JSON.parse(localStorage.getItem("ifs-salary-history-v1") || "[]");
      if (Array.isArray(stored)) salaryLog = stored;
    } catch { salaryLog = []; }
    const history = document.querySelector<HTMLElement>("#salary-history-list");
    if (history) history.innerHTML = salaryLog.slice(0, 5).map(item => "<div class=\"salary-history-row\"><div><strong>" + String(item.airline || "Independent") + "</strong><span>" + String(item.contract || "Starter Contract") + " · " + String(item.airport || "—") + "</span></div><b>+" + Math.max(0, Number(item.payout) || 0).toLocaleString("en-US") + " cr</b></div>").join("") || "<div class=\"flight-log-empty\"><strong>Belum ada pembayaran</strong><span>Gaji virtual muncul setelah landing berhasil.</span></div>";
  }
  if (section === "hangar") {
    document.querySelectorAll<HTMLButtonElement>(".aircraft-action").forEach(button => button.addEventListener("click", () => {
      const id = button.dataset.aircraft || "";
      const action = button.dataset.action;
      const prices: Record<string, number> = {A320:1800,B737:2200,A330:4200,B777:5500};
      let profile: Record<string, unknown> = {};
      try { profile = JSON.parse(localStorage.getItem("ifs-pilot-profile-v1") || "{}"); } catch { profile = {}; }
      const owned = Array.isArray(profile.ownedAircraft) ? profile.ownedAircraft.filter((item): item is string => typeof item === "string") : ["A320"];
      let credits = Math.max(0, Math.floor(Number(profile.credits) || 0));
      if (!Object.prototype.hasOwnProperty.call(prices, id)) return;
      if (action === "buy") {
        const price = prices[id];
        if (owned.includes(id)) return;
        if (credits < price) {
          const note = document.querySelector<HTMLElement>(".hangar-note");
          if (note) note.textContent = "Credits belum cukup. Selesaikan penerbangan virtual untuk mendapat saldo.";
          else alert("Credits belum cukup. Selesaikan penerbangan virtual untuk mendapat saldo.");
          return;
        }
        credits -= price;
        owned.push(id);
        profile.credits = credits;
        profile.ownedAircraft = owned;
        profile.activeAircraft = id;
      } else if (action === "select" && owned.includes(id)) {
        profile.ownedAircraft = owned;
        profile.activeAircraft = id;
      } else return;
      localStorage.setItem("ifs-pilot-profile-v1", JSON.stringify(profile));
      setSection("hangar");
    }));
  }
  if (section === "hangar") {
    document.querySelectorAll<HTMLButtonElement>(".aircraft-repair").forEach(button => button.addEventListener("click", () => {
      const id = button.dataset.aircraft || "";
      let profile: Record<string, unknown> = {};
      try { profile = JSON.parse(localStorage.getItem("ifs-pilot-profile-v1") || "{}"); } catch { profile = {}; }
      const owned = Array.isArray(profile.ownedAircraft) ? profile.ownedAircraft : ["A320"];
      const credits = Math.max(0, Math.floor(Number(profile.credits) || 0));
      if (!owned.includes(id)) return;
      if (credits < 300) {
        const note = document.querySelector<HTMLElement>(".hangar-note");
        if (note) note.textContent = "Credits belum cukup untuk service. Selesaikan penerbangan virtual untuk mendapat credits.";
        return;
      }
      const conditions = profile.aircraftCondition && typeof profile.aircraftCondition === "object" ? profile.aircraftCondition as Record<string,number> : {};
      conditions[id] = 100;
      profile.aircraftCondition = conditions;
      profile.credits = credits - 300;
      localStorage.setItem("ifs-pilot-profile-v1", JSON.stringify(profile));
      setSection("hangar");
    }));
  }
  if (section === "hangar") {
    document.querySelectorAll<HTMLButtonElement>(".aircraft-damage-repair").forEach(button => button.addEventListener("click", () => {
      const id = button.dataset.aircraft || "";
      let profile: Record<string, unknown> = {};
      try { profile = JSON.parse(localStorage.getItem("ifs-pilot-profile-v1") || "{}"); } catch { profile = {}; }
      const owned = Array.isArray(profile.ownedAircraft) ? profile.ownedAircraft : ["A320"];
      const damages = profile.aircraftDamage && typeof profile.aircraftDamage === "object" ? profile.aircraftDamage as Record<string,number> : {};
      const damage = Math.max(0, Math.min(100, Number(damages[id] ?? 0)));
      const cost = 250 + damage * 10;
      const credits = Math.max(0, Math.floor(Number(profile.credits) || 0));
      if (!owned.includes(id) || damage <= 0) return;
      if (credits < cost) {
        const note = document.querySelector<HTMLElement>(".hangar-note");
        if (note) note.textContent = "Credits belum cukup untuk memperbaiki damage. Selesaikan penerbangan virtual untuk mendapat credits.";
        return;
      }
      damages[id] = 0;
      profile.aircraftDamage = damages;
      profile.credits = credits - cost;
      localStorage.setItem("ifs-pilot-profile-v1", JSON.stringify(profile));
      setSection("hangar");
    }));
  }
  if (section === "flight") {
    const departure = document.querySelector<HTMLSelectElement>("#departure");
    const arrival = document.querySelector<HTMLSelectElement>("#arrival");
    const routeDurationMinutes: Record<string, number> = {
      "WIII-WARR": 95, "WIII-WADD": 120, "WIII-WIMM": 140, "WIII-WALL": 155,
      "WARR-WADD": 60, "WARR-WIMM": 145, "WARR-WALL": 110,
      "WADD-WIMM": 165, "WADD-WALL": 95, "WIMM-WALL": 250
    };
    const getGameDurationLabel = (fromCode: string, toCode: string) => {
      const direct = fromCode + "-" + toCode;
      const reverse = toCode + "-" + fromCode;
      const realMinutes = routeDurationMinutes[direct] || routeDurationMinutes[reverse] || 100;
      const gameSeconds = Math.round(realMinutes * 60 / 4);
      const minutes = Math.floor(gameSeconds / 60);
      const seconds = gameSeconds % 60;
      return minutes + "m " + String(seconds).padStart(2, "0") + "s";
    };
    const updateRoute = () => {
      if (!departure || !arrival) return;
      const duration = document.querySelector<HTMLElement>("#briefing-duration");
      if (duration) duration.textContent = getGameDurationLabel(departure.value, arrival.value);
      const from = departure.options[departure.selectedIndex];
      const to = arrival.options[arrival.selectedIndex];
      document.querySelector("#from-code")!.textContent = departure.value;
      document.querySelector("#from-name")!.textContent = from.text.split(" · ")[0] + " · " + from.text.split(" · ").slice(1).join(" · ").replace(/ \(.*\)/, "");
      document.querySelector("#to-code")!.textContent = arrival.value;
      const briefingFrom = document.querySelector<HTMLElement>("#briefing-from-code");
      const briefingTo = document.querySelector<HTMLElement>("#briefing-to-code");
      if (briefingFrom) briefingFrom.textContent = departure.value;
      if (briefingTo) briefingTo.textContent = arrival.value;
      document.querySelector("#to-name")!.textContent = to.text.split(" · ")[0] + " · " + to.text.split(" · ").slice(1).join(" · ").replace(/ \(.*\)/, "");
      const getAirportTitle = (option: HTMLOptionElement) => option.text.split(" · ").slice(1).join(" · ").replace(/ \(.*\)/, "");
      const fromPhoto = document.querySelector<HTMLImageElement>("#departure-photo");
      const toPhoto = document.querySelector<HTMLImageElement>("#arrival-photo");
      if (fromPhoto) {
        const photoUrl = airportPhotoMap[departure.value];
        if (photoUrl) { fromPhoto.src = photoUrl; fromPhoto.parentElement?.classList.remove("no-photo"); fromPhoto.alt = "Bandara " + getAirportTitle(from); }
        else { fromPhoto.removeAttribute("src"); fromPhoto.parentElement?.classList.add("no-photo"); fromPhoto.alt = "Foto bandara belum tersedia"; }
      }
      if (toPhoto) {
        const photoUrl = airportPhotoMap[arrival.value];
        if (photoUrl) { toPhoto.src = photoUrl; toPhoto.parentElement?.classList.remove("no-photo"); toPhoto.alt = "Bandara " + getAirportTitle(to); }
        else { toPhoto.removeAttribute("src"); toPhoto.parentElement?.classList.add("no-photo"); toPhoto.alt = "Foto bandara belum tersedia"; }
      }
      const setPhotoText = (selector: string, value: string) => { const el = document.querySelector<HTMLElement>(selector); if (el) el.textContent = value; };
      setPhotoText("#departure-photo-name", getAirportTitle(from));
      setPhotoText("#arrival-photo-name", getAirportTitle(to));
      setPhotoText("#departure-photo-code", departure.value + " · " + from.text.split(" · ")[0].toUpperCase());
      setPhotoText("#arrival-photo-code", arrival.value + " · " + to.text.split(" · ")[0].toUpperCase());
    };
    departure?.addEventListener("change", updateRoute);
    arrival?.addEventListener("change", updateRoute);
    const aircraftSelect = document.querySelector<HTMLSelectElement>("#aircraft");
    aircraftSelect?.addEventListener("change", () => {
      const id = aircraftSelect.value;
      const photo = document.querySelector<HTMLImageElement>("#planner-aircraft-photo");
      const name = document.querySelector<HTMLElement>("#planner-aircraft-name");
      if (photo) { photo.src = aircraftPhotoMap[id] || ""; photo.alt = aircraftNameById[id] || "Aircraft"; }
      if (name) name.textContent = aircraftCatalog.find(item => item.id === id)?.name || "Aircraft";
    });
    updateRoute();
    document.querySelector("#flight-form")?.addEventListener("submit", event => {
      event.preventDefault();
      const status = document.querySelector<HTMLElement>("#draft-status");
      if (departure?.value === arrival?.value) {
        if (status) status.textContent = "Departure dan arrival harus berbeda.";
        return;
      }
      const aircraft = document.querySelector<HTMLSelectElement>("#aircraft");
      const aircraftCatalog: Record<string,string> = {A320:"Airbus A320 family",B737:"Boeing 737 family",A330:"Airbus A330 family",B777:"Boeing 777 family"};
      const aircraftId = aircraft?.value || "A320";
      const aircraftName = aircraftCatalog[aircraftId] || "Aircraft";
      let profile: Record<string, unknown> = {};
      try { profile = JSON.parse(localStorage.getItem("ifs-pilot-profile-v1") || "{}"); } catch { profile = {}; }
      const owned = Array.isArray(profile.ownedAircraft) ? profile.ownedAircraft : ["A320"];
      if (!owned.includes(aircraftId)) {
        if (status) status.textContent = "Pesawat ini belum dimiliki. Pilih pesawat dari Hangar.";
        return;
      }
      profile.activeAircraft = aircraftId;
      profile.flightSetup = {departure: departure?.value || "WIII", arrival: arrival?.value || "WARR", aircraftId};
      localStorage.setItem("ifs-pilot-profile-v1", JSON.stringify(profile));
      const weather = ["Clear", "Cloudy", "Light rain"][Math.floor(Math.random() * 3)];
      const time = ["Day", "Sunset", "Night"][Math.floor(Math.random() * 3)];
      const setText = (id: string, value: string) => { const el = document.querySelector<HTMLElement>(id); if (el) el.textContent = value; };
      setText("#briefing-aircraft", aircraftName.toUpperCase());
      setText("#briefing-weather", weather);
      setText("#briefing-time", time);
      setText("#briefing-distance", "Direct route");
      setText("#briefing-duration", getGameDurationLabel(departure?.value || "WIII", arrival?.value || "WARR"));
      if (status) status.textContent = "Flight briefing ready: " + departure?.value + " → " + arrival?.value + ". Game scenario only.";
      const startButton = document.querySelector<HTMLButtonElement>("#start-briefed-flight");
      if (startButton) startButton.disabled = false;
    });
  }
  document.querySelector<HTMLButtonElement>("#start-briefed-flight")?.addEventListener("click", () => {
    const startButton = document.querySelector<HTMLButtonElement>("#start-briefed-flight");
    if (startButton?.disabled) return;
    setSection("prototype", true);
  });
}

function playFlightCinematic(onComplete: () => void) {
  document.querySelector("#flight-cinematic")?.remove();
  const overlay = document.createElement("section");
  overlay.id = "flight-cinematic";
  overlay.className = "flight-cinematic";
  overlay.setAttribute("aria-label", "Airport cinematic");
  overlay.innerHTML = "<div class='cinema-frame'><div class='cinema-sky'></div><div class='cinema-terminal'><div class='terminal-glass'></div><div class='terminal-roof'></div><div class='terminal-lights'></div></div><div class='cinema-apron'></div><div class='cinema-plane'><span class='cinema-wing'></span><span class='cinema-fuselage'></span><span class='cinema-tail'></span></div><div class='cinema-people people-a'><i></i><i></i><i></i><i></i></div><div class='cinema-people people-b'><i></i><i></i><i></i></div><div class='cinema-service-vehicle'><span></span></div><div class='cinema-copy'><small>INDONESIA FLIGHT SIMULATOR · FLIGHT PREPARATION</small><strong id='cinema-caption'>AIRPORT IN MOTION</strong><span id='cinema-subcaption'>Aktivitas terminal dan area apron</span></div><div class='cinema-progress'><i></i></div><button class='cinema-skip' type='button'>SKIP CINEMATIC ↗</button><div class='cinema-timecode'>FLIGHT SEQUENCE · 01</div></div>";
  document.body.appendChild(overlay);
  const captions = [["AIRPORT IN MOTION","Aktivitas terminal dan area apron"],["GROUND OPERATIONS","Kru dan kendaraan layanan bersiap"],["AIRCRAFT READY","Pesawat virtual memasuki sequence"],["ENTERING FLIGHT DECK","Beralih ke tampilan cockpit"]];
  let finished = false;
  let step = 0;
  const finish = () => {
    if (finished) return;
    finished = true;
    window.clearInterval(interval);
    window.clearTimeout(timeout);
    overlay.classList.add("cinema-exit");
    window.setTimeout(() => { overlay.remove(); onComplete(); }, 650);
  };
  const interval = window.setInterval(() => {
    step++;
    if (step >= captions.length) { finish(); return; }
    const caption = overlay.querySelector<HTMLElement>("#cinema-caption");
    const subcaption = overlay.querySelector<HTMLElement>("#cinema-subcaption");
    if (caption) caption.textContent = captions[step][0];
    if (subcaption) subcaption.textContent = captions[step][1];
    overlay.querySelector(".cinema-frame")?.setAttribute("data-scene", String(step + 1));
  }, 2400);
  const timeout = window.setTimeout(finish, 10500);
  overlay.querySelector<HTMLButtonElement>(".cinema-skip")?.addEventListener("click", finish);
}

setSection("overview");
const startScreen = document.querySelector<HTMLElement>("#start-screen");
const appShell = document.querySelector<HTMLElement>("#app-shell");
document.querySelectorAll<HTMLButtonElement>("[data-start-section]").forEach(button => {
  button.addEventListener("click", () => {
    const target = button.dataset.startSection as Section;
    if (!target) return;
    startScreen?.classList.add("start-screen-hidden");
    if (appShell) appShell.hidden = false;
    setSection(target, button.dataset.startCinematic === "true");
  });
});
document.querySelector<HTMLButtonElement>("#menu-return")?.addEventListener("click", () => {
  stopPrototype?.();
  if (appShell) appShell.hidden = true;
  startScreen?.classList.remove("start-screen-hidden");
});
document.querySelectorAll<HTMLElement>(".nav-item").forEach(el => el.addEventListener("click", () => setSection(el.dataset.section as Section)));


// Install as a standalone app so Android opens the simulator without browser chrome.
type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
let deferredInstallPrompt: InstallPromptEvent | null = null;
const installAppButton = document.querySelector<HTMLButtonElement>("#install-app-button");
window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  deferredInstallPrompt = event as InstallPromptEvent;
  if (installAppButton) installAppButton.hidden = false;
});
installAppButton?.addEventListener("click", async () => {
  if (!deferredInstallPrompt) return;
  await deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  installAppButton.hidden = true;
});
window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  if (installAppButton) installAppButton.hidden = true;
});
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(error => console.warn("PWA setup unavailable", error));
  });
}
