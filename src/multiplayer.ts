import { createClient, type RealtimeChannel } from "@supabase/supabase-js";

const supabase = createClient(
  "https://jlzidfsudpwzhkxqwxkc.supabase.co",
  "sb_publishable_xTTJ2WhKTr1Cy3FXmk1BaA_OOrMuk7g",
  { realtime: { params: { eventsPerSecond: 8 } } }
);

type PlayerRole = "Pilot" | "ATC virtual" | "Ground crew" | "Penumpang";
type PlayerStatus = "Ready" | "Di bandara" | "Boarding" | "Terbang" | "Landing";

type RoomPlayer = {
  playerId: string;
  name: string;
  role: PlayerRole;
  status: PlayerStatus;
  airport: string;
  joinedAt: number;
};

type AtcEvent = { id: string; senderId: string; sender: string; airport: string; kind: "request" | "instruction"; text: string; sentAt: number };
let atcEvents: AtcEvent[] = [];

type VoiceSignal = { from: string; to: string; description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit };
let localVoiceStream: MediaStream | null = null;
const voicePeers = new Map<string, RTCPeerConnection>();
const voiceCandidates = new Map<string, RTCIceCandidateInit[]>();
let voiceMuted = false;
let voiceStatus = "Voice belum aktif";
const voiceAudio = new Map<string, HTMLAudioElement>();

function renderVoice() {
  const status = document.querySelector<HTMLElement>("#mp-voice-status");
  const button = document.querySelector<HTMLButtonElement>("#mp-voice-toggle");
  const mute = document.querySelector<HTMLButtonElement>("#mp-voice-mute");
  if (status) status.textContent = voiceStatus;
  if (button) button.textContent = localVoiceStream ? "Keluar voice" : "Aktifkan voice";
  if (mute) {
    mute.hidden = !localVoiceStream;
    mute.textContent = voiceMuted ? "Nyalakan mic" : "Mute mic";
  }
  renderAtc();
}
function sendVoiceSignal(event: string, payload: VoiceSignal) {
  if (roomChannel) void roomChannel.send({ type: "broadcast", event, payload });
}
function closeVoicePeer(id: string) {
  voicePeers.get(id)?.close();
  voicePeers.delete(id);
  voiceCandidates.delete(id);
  voiceAudio.get(id)?.remove();
  voiceAudio.delete(id);
}
async function makeVoicePeer(id: string) {
  if (!localVoiceStream || !roomChannel || voicePeers.has(id)) return voicePeers.get(id);
  const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
  voicePeers.set(id, pc);
  localVoiceStream.getTracks().forEach(track => pc.addTrack(track, localVoiceStream!));
  pc.onicecandidate = event => {
    if (event.candidate) sendVoiceSignal("voice-ice", { from: playerId, to: id, candidate: event.candidate.toJSON() });
  };
  pc.ontrack = event => {
    let audio = voiceAudio.get(id);
    if (!audio) {
      audio = document.createElement("audio");
      audio.autoplay = true;
      audio.playsInline = true;
      audio.dataset.voicePeer = id;
      document.body.appendChild(audio);
      voiceAudio.set(id, audio);
    }
    audio.srcObject = event.streams[0];
    void audio.play().catch(() => { voiceStatus = "Izinkan audio untuk mendengar pemain lain"; renderVoice(); });
  };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === "failed" || pc.connectionState === "closed") closeVoicePeer(id);
  };
  return pc;
}
async function startVoice() {
  if (!roomChannel) return;
  const role = (activeRoomPlayer || currentPlayer()).role;
  if (role !== "Pilot" && role !== "ATC virtual") {
    voiceStatus = "Voice khusus pemain Pilot dan ATC";
    renderVoice();
    return;
  }
  let certification: { pilot?: boolean; atc?: boolean } = {};
  try { certification = JSON.parse(localStorage.getItem("ifs-academy-cert-v1") || "{}"); } catch { certification = {}; }
  if ((role === "Pilot" && !certification.pilot) || (role === "ATC virtual" && !certification.atc)) {
    voiceStatus = "Selesaikan sertifikasi " + role + " di Academy terlebih dahulu";
    renderVoice();
    return;
  }
  try {
    localVoiceStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
    voiceMuted = false;
    voiceStatus = "Mic aktif · menghubungkan pemain";
    localVoiceStream.getAudioTracks().forEach(track => track.enabled = true);
    renderVoice();
    await roomChannel.send({ type: "broadcast", event: "voice-join", payload: { from: playerId } });
    for (const player of roomPlayers) {
      if (player.playerId !== playerId && player.playerId > playerId) {
        const pc = await makeVoicePeer(player.playerId);
        if (pc) {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          sendVoiceSignal("voice-offer", { from: playerId, to: player.playerId, description: pc.localDescription || undefined });
        }
      }
    }
  } catch {
    stopVoice();
    voiceStatus = "Mic tidak tersedia atau izin mikrofon ditolak";
    renderVoice();
  }
}
function stopVoice() {
  localVoiceStream?.getTracks().forEach(track => track.stop());
  localVoiceStream = null;
  for (const id of Array.from(voicePeers.keys())) closeVoicePeer(id);
  voiceMuted = false;
  voiceStatus = "Voice belum aktif";
  renderVoice();
}
async function handleVoiceSignal(event: string, payload: VoiceSignal) {
  if (!payload || payload.to !== playerId || !payload.from || !localVoiceStream) return;
  const id = payload.from;
  if (event === "voice-offer" && payload.description) {
    const pc = await makeVoicePeer(id);
    if (!pc) return;
    await pc.setRemoteDescription(payload.description);
    for (const candidate of voiceCandidates.get(id) || []) await pc.addIceCandidate(candidate);
    voiceCandidates.delete(id);
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    sendVoiceSignal("voice-answer", { from: playerId, to: id, description: pc.localDescription || undefined });
  } else if (event === "voice-answer" && payload.description) {
    const pc = voicePeers.get(id);
    if (pc) {
      await pc.setRemoteDescription(payload.description);
      for (const candidate of voiceCandidates.get(id) || []) await pc.addIceCandidate(candidate);
      voiceCandidates.delete(id);
    }
  } else if (event === "voice-ice" && payload.candidate) {
    const pc = voicePeers.get(id);
    if (pc?.remoteDescription) await pc.addIceCandidate(payload.candidate);
    else {
      const queued = voiceCandidates.get(id) || [];
      queued.push(payload.candidate);
      voiceCandidates.set(id, queued);
    }
  }
}

type ChatMessage = {
  id: string;
  senderId: string;
  name: string;
  role: PlayerRole;
  text: string;
  sentAt: number;
};

let roomChannel: RealtimeChannel | null = null;
let roomCode = "";
let connectionStatus = "Belum terhubung";
let roomPlayers: RoomPlayer[] = [];
let roomMessages: ChatMessage[] = [];
let activeRoomPlayer: RoomPlayer | null = null;
let playerId = localStorage.getItem("ifs-online-player-id-v1") || crypto.randomUUID();
localStorage.setItem("ifs-online-player-id-v1", playerId);

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char] || char);
}

function savedPilotName() {
  try {
    const profile = JSON.parse(localStorage.getItem("ifs-pilot-profile-v1") || "{}");
    return typeof profile.pilotName === "string" ? profile.pilotName.slice(0, 24) : "Pilot";
  } catch {
    return "Pilot";
  }
}

function currentPlayer(): RoomPlayer {
  const name = document.querySelector<HTMLInputElement>("#mp-name")?.value.trim().slice(0, 24) || savedPilotName();
  const activeRoom = document.querySelector<HTMLElement>("#mp-active-room");
  const inRoom = Boolean(activeRoom && !activeRoom.hidden);
  const scope = inRoom ? "#mp-active-room" : "#mp-lobby";
  const role = (document.querySelector<HTMLSelectElement>(scope + " #mp-role")?.value || "Pilot") as PlayerRole;
  const status = (document.querySelector<HTMLSelectElement>(scope + " #mp-status")?.value || "Ready") as PlayerStatus;
  const airport = document.querySelector<HTMLSelectElement>(scope + " #mp-airport")?.value || "WIII";
  return { playerId, name, role, status, airport, joinedAt: Date.now() };
}

function renderPlayers() {
  const target = document.querySelector<HTMLElement>("#mp-player-list");
  if (!target) return;
  if (!roomPlayers.length) {
    target.innerHTML = '<div class="mp-empty">Menunggu pemain lain bergabung...</div>';
    return;
  }
  target.innerHTML = roomPlayers
    .slice()
    .sort((a, b) => a.joinedAt - b.joinedAt)
    .map(player => `<div class="mp-player"><span class="mp-avatar">${escapeHtml(player.name.slice(0, 1).toUpperCase())}</span><span class="mp-player-copy"><strong>${escapeHtml(player.name)}${player.playerId === playerId ? " · Kamu" : ""}</strong><small>${escapeHtml(player.role)} · ${escapeHtml(player.airport)}</small></span><span class="mp-player-status">${escapeHtml(player.status)}</span></div>`)
    .join("");
}

function renderMessages() {
  const target = document.querySelector<HTMLElement>("#mp-chat-messages");
  if (!target) return;
  if (!roomMessages.length) {
    target.innerHTML = '<div class="mp-empty">Chat room masih kosong. Sapa pemain lain!</div>';
    return;
  }
  target.innerHTML = roomMessages.slice(-35).map(message => {
    const time = new Date(message.sentAt).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
    return `<div class="mp-message ${message.senderId === playerId ? "mine" : ""}"><div><strong>${escapeHtml(message.name)}</strong><small>${escapeHtml(message.role)} · ${time}</small></div><p>${escapeHtml(message.text)}</p></div>`;
  }).join("");
  target.scrollTop = target.scrollHeight;
}

function renderAtc() {
  const panel = document.querySelector<HTMLElement>("#mp-atc-panel");
  const feed = document.querySelector<HTMLElement>("#mp-atc-feed");
  const controls = document.querySelector<HTMLElement>("#mp-atc-controls");
  const requests = document.querySelector<HTMLElement>("#mp-atc-requests");
  if (!panel || !feed || !controls || !requests) return;
  const player = activeRoomPlayer || currentPlayer();
  panel.hidden = !roomChannel;
  controls.hidden = player.role !== "ATC virtual";
  requests.hidden = player.role !== "Pilot";
  [controls, requests].forEach(group => group.querySelectorAll<HTMLButtonElement>("button").forEach(button => { button.disabled = !localVoiceStream || voiceMuted; }));
  const relevant = atcEvents.filter(item => item.airport === player.airport).slice(-12);
  feed.innerHTML = relevant.length ? relevant.map(item => {
    const time = new Date(item.sentAt).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
    return `<div class="mp-atc-event"><div><strong>${escapeHtml(item.sender)}</strong><small>${escapeHtml(item.airport)} · ${time}</small></div><p>${item.kind === "request" ? "REQUEST" : "ATC"} · ${escapeHtml(item.text)}</p></div>`;
  }).join("") : '<div class="mp-empty">Belum ada komunikasi ATC di bandara ini.</div>';
}
function broadcastAtc(kind: AtcEvent["kind"], text: string) {
  if (!roomChannel) return;
  const player = activeRoomPlayer || currentPlayer();
  const event: AtcEvent = { id: crypto.randomUUID(), senderId: playerId, sender: player.name, airport: player.airport, kind, text: text.slice(0, 100), sentAt: Date.now() };
  atcEvents.push(event);
  atcEvents = atcEvents.slice(-30);
  renderAtc();
  void roomChannel.send({ type: "broadcast", event: "atc-event", payload: event });
}

function updateRoomView() {
  const lobby = document.querySelector<HTMLElement>("#mp-lobby");
  const active = document.querySelector<HTMLElement>("#mp-active-room");
  if (!lobby || !active) return;
  const connected = Boolean(roomChannel && roomCode);
  lobby.hidden = connected;
  active.hidden = !connected;
  const status = document.querySelector<HTMLElement>("#mp-connection-status");
  if (status) status.textContent = connectionStatus;
  const code = document.querySelector<HTMLElement>("#mp-room-code");
  if (code) code.textContent = roomCode || "------";
  const count = document.querySelector<HTMLElement>("#mp-player-count");
  if (count) count.textContent = String(roomPlayers.length);
  renderPlayers();
  renderMessages();
  renderAtc();
}

function updatePresence() {
  if (!roomChannel) return;
  activeRoomPlayer = currentPlayer();
  void roomChannel.track(activeRoomPlayer);
  renderAtc();
}

async function connectToRoom(code: string) {
  const draftPlayer = currentPlayer();
  activeRoomPlayer = draftPlayer;
  if (roomChannel) await supabase.removeChannel(roomChannel);
  roomCode = code;
  connectionStatus = "Menghubungkan...";
  roomPlayers = [];
  roomMessages = [];
  atcEvents = [];
  updateRoomView();
  const activeRole = document.querySelector<HTMLSelectElement>("#mp-active-room #mp-role");
  const activeAirport = document.querySelector<HTMLSelectElement>("#mp-active-room #mp-airport");
  const activeStatus = document.querySelector<HTMLSelectElement>("#mp-active-room #mp-status");
  if (activeRole) activeRole.value = draftPlayer.role;
  if (activeAirport) activeAirport.value = draftPlayer.airport;
  if (activeStatus) activeStatus.value = draftPlayer.status;

  const channel = supabase.channel(`ifs-room:${code}`, {
    config: {
      broadcast: { self: false },
      presence: { key: playerId }
    }
  });
  roomChannel = channel;
  updateRoomView();

  channel
    .on("presence", { event: "sync" }, () => {
      const state = channel.presenceState<RoomPlayer>();
      const players = Object.values(state).flat();
      const unique = new Map<string, RoomPlayer>();
      players.forEach(player => {
        if (player && typeof player.playerId === "string") unique.set(player.playerId, player);
      });
      roomPlayers = Array.from(unique.values());
      updateRoomView();
    })
    .on("broadcast", { event: "aircraft-state" }, ({ payload }) => {
      const state = payload as Partial<SharedAircraftState>;
      if (!state || typeof state.playerId !== "string" || state.playerId === playerId) return;
      if (![state.x, state.y, state.z, state.heading].every(value => typeof value === "number" && Number.isFinite(value))) return;
      const safeState: SharedAircraftState = {
        playerId: state.playerId,
        name: typeof state.name === "string" ? state.name.slice(0, 24) : "Pilot",
        role: typeof state.role === "string" ? state.role.slice(0, 24) : "Pilot",
        airport: typeof state.airport === "string" ? state.airport.slice(0, 8) : "WIII",
        x: Math.max(-10000, Math.min(10000, state.x as number)),
        y: Math.max(-1000, Math.min(10000, state.y as number)),
        z: Math.max(-10000, Math.min(10000, state.z as number)),
        heading: (state.heading as number) % 360,
        airborne: Boolean(state.airborne),
        phase: typeof state.phase === "string" ? state.phase.slice(0, 24) : "ONLINE",
        updatedAt: typeof state.updatedAt === "number" ? state.updatedAt : Date.now()
      };
      aircraftStateListeners.forEach(listener => listener(safeState));
    })
    .on("broadcast", { event: "voice-join" }, async ({ payload }) => {
      const from = (payload as { from?: string })?.from;
      if (from && from !== playerId && localVoiceStream && playerId < from && !voicePeers.has(from)) {
        const pc = await makeVoicePeer(from);
        if (pc) {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          sendVoiceSignal("voice-offer", { from: playerId, to: from, description: pc.localDescription || undefined });
        }
      }
    })
    .on("broadcast", { event: "voice-leave" }, ({ payload }) => {
      const from = (payload as { from?: string })?.from;
      if (from) closeVoicePeer(from);
    })
    .on("broadcast", { event: "voice-offer" }, ({ payload }) => { void handleVoiceSignal("voice-offer", payload as VoiceSignal).catch(() => { voiceStatus = "Koneksi voice gagal"; renderVoice(); }); })
    .on("broadcast", { event: "voice-answer" }, ({ payload }) => { void handleVoiceSignal("voice-answer", payload as VoiceSignal).catch(() => { voiceStatus = "Koneksi voice gagal"; renderVoice(); }); })
    .on("broadcast", { event: "voice-ice" }, ({ payload }) => { void handleVoiceSignal("voice-ice", payload as VoiceSignal).catch(() => undefined); })
    .on("broadcast", { event: "atc-event" }, ({ payload }) => {
      const item = payload as Partial<AtcEvent>;
      if (!item || typeof item.text !== "string" || typeof item.senderId !== "string" || typeof item.airport !== "string") return;
      if (item.senderId === playerId) return;
      atcEvents.push({ id: typeof item.id === "string" ? item.id : crypto.randomUUID(), senderId: item.senderId, sender: typeof item.sender === "string" ? item.sender.slice(0, 24) : "Player", airport: item.airport.slice(0, 8), kind: item.kind === "instruction" ? "instruction" : "request", text: item.text.slice(0, 100), sentAt: typeof item.sentAt === "number" ? item.sentAt : Date.now() });
      atcEvents = atcEvents.slice(-30);
      renderAtc();
    })
    .on("broadcast", { event: "chat" }, ({ payload }) => {
      const item = payload as Partial<ChatMessage>;
      if (!item || typeof item.text !== "string" || typeof item.senderId !== "string") return;
      roomMessages.push({
        id: typeof item.id === "string" ? item.id : crypto.randomUUID(),
        senderId: item.senderId,
        name: typeof item.name === "string" ? item.name.slice(0, 24) : "Pilot",
        role: (typeof item.role === "string" ? item.role : "Pilot") as PlayerRole,
        text: item.text.slice(0, 180),
        sentAt: typeof item.sentAt === "number" ? item.sentAt : Date.now()
      });
      roomMessages = roomMessages.slice(-60);
      renderMessages();
    })
    .subscribe(async status => {
      if (roomChannel !== channel) return;
      if (status === "SUBSCRIBED") {
        connectionStatus = "Terhubung · realtime aktif";
        await channel.track(currentPlayer());
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        connectionStatus = "Koneksi gagal · periksa konfigurasi Realtime";
      } else if (status === "CLOSED") {
        connectionStatus = "Koneksi terputus";
      }
      updateRoomView();
    });
}


export type SharedAircraftState = {
  playerId: string;
  name: string;
  role: string;
  airport: string;
  x: number;
  y: number;
  z: number;
  heading: number;
  airborne: boolean;
  phase: string;
  updatedAt: number;
};

const aircraftStateListeners = new Set<(state: SharedAircraftState) => void>();

export function onSharedAircraftState(listener: (state: SharedAircraftState) => void) {
  aircraftStateListeners.add(listener);
  return () => aircraftStateListeners.delete(listener);
}

export function sendSharedAircraftState(state: Omit<SharedAircraftState, "playerId" | "name" | "role" | "airport" | "updatedAt">) {
  if (!roomChannel || connectionStatus !== "Terhubung · realtime aktif") return;
  const player = activeRoomPlayer || currentPlayer();
  const payload: SharedAircraftState = {
    ...state,
    playerId,
    name: player.name,
    role: player.role,
    airport: player.airport,
    updatedAt: Date.now()
  };
  void roomChannel.send({ type: "broadcast", event: "aircraft-state", payload });
}

export function renderMultiplayer() {
  const joined = Boolean(roomChannel && roomCode);
  return `<section class="page-intro"><div class="eyebrow">SHARED AIRSPACE</div><h1>Online <span>world.</span></h1><p>Mabar di satu room, pilih peran, lihat pemain online, dan ngobrol realtime.</p></section>
    <section class="mp-shell">
      <article class="panel mp-connection-panel"><div class="eyebrow">MULTIPLAYER STATUS</div><div class="mp-status-line"><i class="status-dot ${joined ? "" : "amber"}"></i><strong id="mp-connection-status">${joined ? escapeHtml(connectionStatus) : "Belum terhubung"}</strong></div><p>Room memakai koneksi realtime. Kode room berfungsi sebagai undangan; jangan kirim informasi pribadi di chat.</p></article>
      <section id="mp-lobby" class="panel mp-lobby" ${joined ? "hidden" : ""}>
        <div class="panel-heading"><div><div class="eyebrow">JOIN THE COMMUNITY</div><h2>Masuk ke room</h2></div><span class="status-label">ONLINE TEST</span></div>
        <div class="mp-form-grid">
          <label>Nama pilot<input id="mp-name" maxlength="24" value="${escapeHtml(savedPilotName())}" placeholder="Nama pemain"></label>
          <label>Peran<select id="mp-role"><option>Pilot</option><option>ATC virtual</option><option>Ground crew</option><option>Penumpang</option></select></label>
          <label>Bandara<select id="mp-airport"><option value="WIII">Jakarta · WIII</option><option value="WARR">Surabaya · WARR</option><option value="WADD">Bali · WADD</option><option value="WIMM">Medan · WIMM</option><option value="WALL">Makassar · WALL</option><option value="WAOO">Banjarmasin · WAOO</option><option value="WIOO">Pontianak · WIOO</option><option value="WAKK">Jayapura · WAKK</option></select></label>
        </div>
        <div class="mp-lobby-actions"><button class="primary-button" id="mp-create-room" type="button">Buat room <span>＋</span></button><div class="mp-join-group"><input id="mp-join-code" maxlength="6" placeholder="KODE ROOM" aria-label="Kode room"><button class="camera-button" id="mp-join-room" type="button">Gabung</button></div></div>
        <p class="form-hint" id="mp-lobby-feedback">Buat room baru atau masukkan kode dari teman.</p>
      </section>
      <section id="mp-active-room" class="mp-room-layout" ${joined ? "" : "hidden"}>
        <article class="panel mp-room-panel"><div class="panel-heading"><div><div class="eyebrow">ROOM INVITATION</div><h2 id="mp-room-code">${escapeHtml(roomCode || "------")}</h2></div><button class="camera-button" id="mp-copy-code" type="button">Salin kode</button></div>
          <div class="mp-room-stats"><div><strong id="mp-player-count">${roomPlayers.length}</strong><small>PLAYERS ONLINE</small></div><div><strong>Realtime</strong><small>SHARED ROOM</small></div></div>
          <div class="mp-subheading"><strong>Players in room</strong><span>LIVE</span></div><div id="mp-player-list" class="mp-player-list"></div>
          <div class="mp-form-grid mp-update-grid"><label>Peran<select id="mp-role"><option>Pilot</option><option>ATC virtual</option><option>Ground crew</option><option>Penumpang</option></select></label><label>Status<select id="mp-status"><option>Ready</option><option>Di bandara</option><option>Boarding</option><option>Terbang</option><option>Landing</option></select></label><label>Bandara<select id="mp-airport"><option value="WIII">Jakarta · WIII</option><option value="WARR">Surabaya · WARR</option><option value="WADD">Bali · WADD</option><option value="WIMM">Medan · WIMM</option><option value="WALL">Makassar · WALL</option><option value="WAOO">Banjarmasin · WAOO</option><option value="WIOO">Pontianak · WIOO</option><option value="WAKK">Jayapura · WAKK</option></select></label></div>
          <section class="mp-voice-panel">
            <div class="panel-heading"><div><div class="eyebrow">LIVE RADIO</div><h2>Voice ATC · Pilot</h2></div><span class="status-label">MIC REQUIRED</span></div>
            <p id="mp-voice-status" class="form-hint">Voice belum aktif. Aktifkan mikrofon untuk komunikasi langsung.</p>
            <div class="mp-atc-actions"><button type="button" class="primary-button" id="mp-voice-toggle">Aktifkan voice</button><button type="button" class="camera-button" id="mp-voice-mute" hidden>Mute mic</button></div>
            <p class="form-hint">Gunakan voice hanya untuk komunikasi gameplay. Jangan bagikan informasi pribadi. Kamu bisa mute atau keluar kapan saja.</p>
          </section>
          <section id="mp-atc-panel" class="mp-atc-panel">
            <div class="panel-heading"><div><div class="eyebrow">AIR TRAFFIC CONTROL</div><h2>ATC frequency</h2></div><span class="status-label">LIVE</span></div>
            <div id="mp-atc-feed" class="mp-atc-feed"></div>
            <div id="mp-atc-requests" class="mp-atc-actions" hidden><strong>Request to ATC</strong><button type="button" data-atc-request="Request pushback">Request pushback</button><button type="button" data-atc-request="Request taxi">Request taxi</button><button type="button" data-atc-request="Request takeoff">Request takeoff</button><button type="button" data-atc-request="Request landing">Request landing</button></div>
            <div id="mp-atc-controls" class="mp-atc-actions" hidden><strong>ATC instructions</strong><button type="button" data-atc-instruction="Clearance approved">Approve clearance</button><button type="button" data-atc-instruction="Hold position">Hold position</button><button type="button" data-atc-instruction="Taxi approved">Taxi approved</button><button type="button" data-atc-instruction="Takeoff cleared">Takeoff cleared</button><button type="button" data-atc-instruction="Landing cleared">Landing cleared</button></div>
            <p class="form-hint">Komunikasi ini adalah gameplay simulasi. Instruksi hanya berlaku di dalam game.</p>
          </section>
          <button class="camera-button mp-leave-button" id="mp-leave-room" type="button">Keluar dari room</button>
        </article>
        <article class="panel mp-chat-panel"><div class="panel-heading"><div><div class="eyebrow">ROOM COMMUNICATION</div><h2>Live chat</h2></div><span class="status-label">LIVE</span></div><div id="mp-chat-messages" class="mp-chat-messages"></div><form id="mp-chat-form" class="mp-chat-form"><input id="mp-chat-input" maxlength="180" placeholder="Tulis pesan..." autocomplete="off" aria-label="Pesan chat"><button class="primary-button" type="submit">Kirim</button></form></article>
      </section>
      <p class="mp-footnote">Tahap multiplayer: room, presence, chat, dan posisi pesawat 3D realtime. Agar pesawat terlihat pada tahap ini, pemain perlu memilih bandara keberangkatan yang sama. Voice chat realtime memakai WebRTC; perlu izin mikrofon dan koneksi stabil. Room memakai channel publik dan pesan tidak disimpan permanen.</p>
    </section>`;
}

export function mountMultiplayer() {
  const lobbyFeedback = document.querySelector<HTMLElement>("#mp-lobby-feedback");
  const createButton = document.querySelector<HTMLButtonElement>("#mp-create-room");
  const joinButton = document.querySelector<HTMLButtonElement>("#mp-join-room");
  const codeInput = document.querySelector<HTMLInputElement>("#mp-join-code");

  createButton?.addEventListener("click", () => {
    const code = Math.random().toString(36).slice(2, 8).toUpperCase();
    void connectToRoom(code);
  });

  joinButton?.addEventListener("click", () => {
    const code = (codeInput?.value || "").trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) {
      if (lobbyFeedback) lobbyFeedback.textContent = "Masukkan kode room 6 karakter.";
      return;
    }
    void connectToRoom(code);
  });

  codeInput?.addEventListener("input", () => {
    codeInput.value = codeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
  });

  document.querySelectorAll<HTMLSelectElement>("#mp-active-room #mp-role, #mp-active-room #mp-status, #mp-active-room #mp-airport").forEach(input => {
    input.addEventListener("change", updatePresence);
  });

  document.querySelector<HTMLButtonElement>("#mp-copy-code")?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      const button = document.querySelector<HTMLButtonElement>("#mp-copy-code");
      if (button) button.textContent = "Kode tersalin";
    } catch {
      const feedback = document.querySelector<HTMLElement>("#mp-connection-status");
      if (feedback) feedback.textContent = "Salin kode room: " + roomCode;
    }
  });

  document.querySelector<HTMLButtonElement>("#mp-voice-toggle")?.addEventListener("click", () => {
    if (localVoiceStream) {
      if (roomChannel) void roomChannel.send({ type: "broadcast", event: "voice-leave", payload: { from: playerId } });
      stopVoice();
    } else void startVoice();
  });
  document.querySelector<HTMLButtonElement>("#mp-voice-mute")?.addEventListener("click", () => {
    if (!localVoiceStream) return;
    voiceMuted = !voiceMuted;
    localVoiceStream.getAudioTracks().forEach(track => track.enabled = !voiceMuted);
    voiceStatus = voiceMuted ? "Mic dimute" : "Mic aktif";
    renderVoice();
  });

  document.querySelector<HTMLButtonElement>("#mp-leave-room")?.addEventListener("click", async () => {
    const oldChannel = roomChannel;
    if (oldChannel && localVoiceStream) void oldChannel.send({ type: "broadcast", event: "voice-leave", payload: { from: playerId } });
    stopVoice();
    roomChannel = null;
    activeRoomPlayer = null;
    roomCode = "";
    roomPlayers = [];
    roomMessages = [];
    atcEvents = [];
    connectionStatus = "Keluar dari room";
    updateRoomView();
    if (oldChannel) await supabase.removeChannel(oldChannel);
    const feedback = document.querySelector<HTMLElement>("#mp-lobby-feedback");
    if (feedback) feedback.textContent = "Kamu sudah keluar dari room.";
  });

  document.querySelector<HTMLFormElement>("#mp-chat-form")?.addEventListener("submit", event => {
    event.preventDefault();
    const input = document.querySelector<HTMLInputElement>("#mp-chat-input");
    const message = input?.value.trim().slice(0, 180) || "";
    if (!message || !roomChannel) return;
    const player = currentPlayer();
    const payload: ChatMessage = {
      id: crypto.randomUUID(),
      senderId: playerId,
      name: player.name,
      role: player.role,
      text: message,
      sentAt: Date.now()
    };
    roomMessages.push(payload);
    roomMessages = roomMessages.slice(-60);
    renderMessages();
    void roomChannel.send({ type: "broadcast", event: "chat", payload });
    if (input) input.value = "";
  });

  document.querySelectorAll<HTMLButtonElement>("[data-atc-request]").forEach(button => button.addEventListener("click", () => broadcastAtc("request", button.dataset.atcRequest || "")));
  document.querySelectorAll<HTMLButtonElement>("[data-atc-instruction]").forEach(button => button.addEventListener("click", () => broadcastAtc("instruction", button.dataset.atcInstruction || "")));
  updateRoomView();
  renderVoice();
}
