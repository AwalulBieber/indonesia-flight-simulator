import "./style.css";

type Section = "overview" | "flight" | "hangar" | "academy" | "multiplayer";

const sections: { id: Section; label: string; icon: string }[] = [
  { id: "overview", label: "Overview", icon: "⌂" },
  { id: "flight", label: "Flight planner", icon: "↗" },
  { id: "hangar", label: "Hangar", icon: "✈" },
  { id: "academy", label: "Academy", icon: "◎" },
  { id: "multiplayer", label: "Multiplayer", icon: "⌘" },
];

const app = document.querySelector<HTMLDivElement>("#app");

if (!app) throw new Error("App root #app was not found.");

app.innerHTML = `
  <div class="orientation-notice" role="status">
    <div class="rotate-icon">▱</div>
    <strong>Putar perangkatmu</strong>
    <span>Simulator dirancang untuk dimainkan dalam posisi landscape.</span>
  </div>
  <div class="app-shell">
    <aside class="sidebar">
      <a class="brand" href="#" aria-label="Indonesia Flight Simulator home">
        <span class="brand-mark">IF</span>
        <span class="brand-copy"><strong>INDONESIA</strong><small>FLIGHT SIMULATOR</small></span>
      </a>
      <div class="nav-label">FLIGHT DECK</div>
      <nav class="side-nav" aria-label="Main navigation">
        ${sections.map((item) => `
          <button class="nav-item ${item.id === "overview" ? "active" : ""}" data-section="${item.id}">
            <span class="nav-icon">${item.icon}</span><span>${item.label}</span>
          </button>
        `).join("")}
      </nav>
      <div class="sidebar-bottom">
        <div class="connection"><span class="status-dot"></span><span>Foundation preview</span></div>
        <span class="build-tag">BUILD 0.1.0 · EARLY FOUNDATION</span>
      </div>
    </aside>

    <main class="main-content">
      <header class="topbar">
        <div class="breadcrumb"><span>SIMULATOR</span><b>/</b><strong id="current-section">OVERVIEW</strong></div>
        <div class="top-actions"><span class="region-pill"><span class="status-dot"></span> INDONESIA REGION</span><button class="profile-button" aria-label="Pilot profile">P</button></div>
      </header>

      <section class="welcome">
        <div>
          <div class="eyebrow"><span class="eyebrow-line"></span> YOUR NEXT JOURNEY STARTS HERE</div>
          <h1>Welcome to the<br /><span>flight deck.</span></h1>
          <p>Jelajahi fondasi dunia penerbangan virtual Indonesia.</p>
        </div>
        <div class="hero-art" aria-hidden="true">
          <div class="radar-ring ring-one"></div><div class="radar-ring ring-two"></div>
          <div class="radar-cross"></div><div class="plane-symbol">✈</div>
          <span class="coordinate coord-top">06°07' S</span><span class="coordinate coord-bottom">106°39' E</span>
        </div>
      </section>

      <section class="section-heading">
        <div><div class="eyebrow">GET READY</div><h2>Flight operations</h2></div>
        <span class="section-note">FOUNDATION MODULES</span>
      </section>

      <section class="operation-grid">
        <button class="operation-card featured" data-section="flight">
          <span class="card-icon">↗</span><span class="card-kicker">PLAN YOUR ROUTE</span>
          <strong>Flight planner</strong><span class="card-description">Rencanakan perjalanan penerbangan berikutnya.</span><span class="card-arrow">↗</span>
        </button>
        <button class="operation-card" data-section="hangar">
          <span class="card-icon">✈</span><span class="card-kicker">AIRCRAFT COLLECTION</span>
          <strong>Aircraft hangar</strong><span class="card-description">Lihat armada dan detail pesawat.</span><span class="card-arrow">↗</span>
        </button>
        <button class="operation-card" data-section="academy">
          <span class="card-icon">◎</span><span class="card-kicker">LEARN THE BASICS</span>
          <strong>Aviation academy</strong><span class="card-description">Mulai dari pengenalan dunia simulator.</span><span class="card-arrow">↗</span>
        </button>
        <button class="operation-card" data-section="multiplayer">
          <span class="card-icon">⌘</span><span class="card-kicker">SHARED WORLD</span>
          <strong>Online world</strong><span class="card-description">Fondasi pengalaman multiplayer bersama.</span><span class="card-arrow">↗</span>
        </button>
      </section>

      <section class="bottom-grid">
        <article class="panel project-panel">
          <div class="panel-heading"><div><div class="eyebrow">DEVELOPMENT STATUS</div><h2>Project foundation</h2></div><span class="status-label">IN PROGRESS</span></div>
          <div class="progress-track"><span></span></div>
          <div class="progress-meta"><span>Stage 1 · Foundation</span><strong>01 / 06</strong></div>
          <p>Dashboard awal sudah disiapkan. Sistem 3D, penerbangan, dan layanan online akan dibangun bertahap.</p>
        </article>
        <article class="panel region-panel">
          <div class="eyebrow">SIMULATION REGION</div><h2>Indonesia</h2>
          <div class="region-visual"><div class="map-grid"></div><div class="island-shape island-a"></div><div class="island-shape island-b"></div><div class="island-shape island-c"></div><span class="map-pin pin-a"></span><span class="map-pin pin-b"></span><span class="map-pin pin-c"></span><span class="map-caption">INDONESIAN ARCHIPELAGO</span></div>
          <span class="region-foot">ONE WORLD · ONE COMMUNITY</span>
        </article>
      </section>
      <footer><span>INDONESIA FLIGHT SIMULATOR</span><span>NOT FOR REAL-WORLD NAVIGATION</span></footer>
    </main>
  </div>
`;

const pageCopy: Record<Section, { title: string; heading: string; description: string }> = {
  overview: { title: "OVERVIEW", heading: "Welcome to the\nflight deck.", description: "Jelajahi fondasi dunia penerbangan virtual Indonesia." },
  flight: { title: "FLIGHT PLANNER", heading: "Plan your\nnext journey.", description: "Perencanaan rute akan hadir pada tahap pengembangan berikutnya." },
  hangar: { title: "AIRCRAFT HANGAR", heading: "Your fleet,\nyour journey.", description: "Hangar pesawat akan dibangun setelah fondasi aplikasi." },
  academy: { title: "AVIATION ACADEMY", heading: "Learn. Practice.\nTake flight.", description: "Pusat pembelajaran dan latihan simulator." },
  multiplayer: { title: "MULTIPLAYER", heading: "One world.\nShared skies.", description: "Fondasi dunia online dan interaksi pemain." },
};

function setSection(section: Section) {
  const copy = pageCopy[section];
  const current = document.querySelector<HTMLElement>("#current-section");
  const heading = document.querySelector<HTMLElement>(".welcome h1");
  const description = document.querySelector<HTMLElement>(".welcome p");
  if (current) current.textContent = copy.title;
  if (heading) heading.innerHTML = copy.heading.split("\n").map((line) => `<span class="heading-line">${line}</span>`).join("<br>");
  if (description) description.textContent = copy.description;
  document.querySelectorAll<HTMLElement>("[data-section]").forEach((element) => {
    element.classList.toggle("active", element.dataset.section === section);
  });
}

document.querySelectorAll<HTMLElement>("[data-section]").forEach((element) => {
  element.addEventListener("click", () => {
    const section = element.dataset.section as Section | undefined;
    if (section) setSection(section);
  });
});
