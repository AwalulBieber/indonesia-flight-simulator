# Indonesia Flight Simulator

Browser-first, mobile-first aviation simulator project focused on Indonesia.

## Current stage

**Stage 1 — Foundation (in progress).** The initial repository now contains a Vite + TypeScript application shell and a responsive simulator dashboard. Babylon.js remains an evaluation candidate; the rendering engine will only be selected after a performance prototype is tested on Android devices.

## Requirements

- Node.js 20+
- npm

## Local development

```bash
npm install
npm run dev
```

## Validation

```bash
npm run typecheck
npm run build
```

## Current foundation

- Browser-first application shell.
- Mobile-first dashboard and navigation.
- Landscape-oriented gameplay layout with a rotate-device notice on narrow portrait screens.
- Rendering engine decision intentionally deferred pending Android performance testing.
- Backend, authentication, database, multiplayer, ATC, and 3D flight simulation will be developed in later stages.

## Roadmap

1. Foundation
2. Flight simulation
3. World and airports
4. Multiplayer and ATC
5. Advanced systems
6. Optimization and release

> This project is a game/simulation and is not intended for real-world navigation or flight training.
