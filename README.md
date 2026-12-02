# Worship Lyrics Studio — Professional Church Presentation & Management System

A static, GitHub Pages–ready Tamil, Tanglish, and English church worship presentation & sanctuary management suite built with **HTML5, CSS3, Vanilla JavaScript, Bootstrap 5, IndexedDB, BroadcastChannel, and PWA Service Worker**.

- **GitHub Repository:** `https://github.com/Darsha2005/Church-Lyrics-Generator`
- **GitHub Pages Subpath Ready:** Deploys directly under `/Church-Lyrics-Generator/` using relative paths and `.nojekyll`.

---

## Modules & Features

### Core & Live Presentation Suite
- **Dashboard (`#view-dashboard`)**: Studio telemetry, active project status, and quick shortcuts.
- **Song Library (`#view-songs`) & Lyrics Editor (`#view-editor`)**: Bilingual Tamil & Tanglish stanza management with live 16:9 previews.
- **Lyrics Generator (`#view-generator`)**: Smart 2-line yellow preview (`1W–4W + 2Y`), `4→2+2`, Sample PPTX style cloner, `.pptx` export, and Undo/Redo draft persistence.
- **Presentation Studio (`#view-presentation`) & PowerPoint Library (`#view-pptx`)**: Fullscreen deck, PDF/PPTX export, imported `.pptx` viewer.
- **Live Presentation (`#view-live-control`)**: Instant slide projection, **Prev/Next Song & Slide**, **Blank (`B`)**, **Clear (`C`)**, **Restore (`R`)**, service queue banner, and live previews.
- **Dual Screen & Stage (`#view-dual-screen`)**: One-click tab launchers for **Audience Projector (`projector.html`)** & **Stage Confidence Monitor (`stage.html`)**, live previews, and window connection tracking.
- **Countdown Timer (`#view-countdown`)**: Epoch-synchronized `05:00` countdown across Operator, Projector & Stage Monitor with Start/Pause/Resume/Reset and `00:00` visual completion alert.
- **Announcements (`#view-announcements`) & Bible Verse Generator (`#view-bible`)**: Persistent IndexedDB storage, 16:9 slides, strict verified manual scripture entry, and live projection.
- **Projects & Backups (`#view-projects`) & Church Settings (`#view-settings`)**: Full JSON backup export/import covering Songs, Projects, Settings, Services, Chords, and Backgrounds.

### Five Worship Management Upgrades

1. **Smart Service Planner (`#view-service-planner`, `js/service-planner.js`)**
   - Create, edit, duplicate, and delete Sunday & special worship services in IndexedDB (`WLS_Master_DB` → `service_plans` & `service_templates`).
   - Built-in templates (*Sunday Worship Service*, *Youth Meeting*, *Prayer Meeting*, *Special Worship*, *Christmas Service*, *Easter Service*, *Church Anniversary*) + save custom templates.
   - Drag-and-drop service order builder supporting Songs, Bible Verses, Announcements, Countdowns, Sermon Slides, PowerPoint Decks, and Media.
   - **`START SERVICE`** compiles all service items into a linear operator queue in Live Presentation and pushes slides synchronously across Projector, Stage Monitor, OBS Overlay & Remote.

2. **Worship Team Chord Manager (`#view-chords`, `js/chord-manager.js`)**
   - Stores musical metadata (`key`, `originalKey`, `bpm`, `timeSig`, `capo`, `category`, `artist`, optional English lyrics) and section chord charts per song in IndexedDB without ever modifying original song lyrics.
   - Chromatic transposition engine (`-1` / `+1` or target key) supporting sharps, flats, minor, 7th, maj7, sus, dim, aug, and **slash chords (`G/B`, `D/F#`)**.
   - Stage Monitor options: **Lyrics Only**, **Chords + Lyrics**, or **Chords Only**.

3. **Motion Background Studio (`#view-backgrounds`, `js/background-studio.js`)**
   - Upload **JPG, PNG, WEBP, MP4, and WebM** backgrounds into IndexedDB with storage usage meter (`navigator.storage.estimate()`).
   - Organize across 9 categories, assign default or per-song backgrounds, and customize **Brightness, Contrast, Blur, Opacity, Dark Overlay, Gradient Overlay, Text Shadow, Alignment, Position, and Scaling**.
   - Looping muted video backgrounds run persistently inside `projector.html` without interrupting slide navigation.

4. **OBS Livestream Overlay (`#view-obs-overlay`, `overlay.html`, `js/obs-overlay.js`)**
   - Dedicated transparent HTML overlay (`./overlay.html`) compatible with **1920×1080** and **1280×720** OBS Browser Sources (no navbars, no scrollbars).
   - Supports *Tamil + Tanglish Lyrics*, *Lyrics Only*, *Bible Verse Lower Third*, *Song Title Overlay*, *Announcement Overlay*, and *Custom Lower Third*, with live Show/Hide/Reset & simulated checkerboard preview.

5. **Mobile Remote Control & QR Pairing (`#view-mobile-remote`, `remote.html`, `js/mobile-remote.js`)**
   - Touch-optimized mobile controller (`./remote.html`) with large **PREV / NEXT / Blank / Clear / Restore**, Countdown controls, Song Switcher, Service Item Navigation, and QR pairing code.
   - Includes a real WebSocket adapter (`WLS.LiveSync.connectExternalBackend`) alongside same-browser `BroadcastChannel` + `localStorage` sync.

---

## OBS Setup Instructions

1. Open **Worship Lyrics Studio** (`index.html`) and click **OBS Stream Overlay** in the sidebar.
2. Click **Copy OBS URL** (for GitHub Pages: `https://Darsha2005.github.io/Church-Lyrics-Generator/overlay.html`).
3. In **OBS Studio**: click **Sources → + → Browser**, set dimensions to `1920 × 1080` (or `1280 × 720`), paste the URL, and ensure no custom opaque background CSS is added.
4. Keep OBS on the same computer/browser runtime or connect your own external WebSocket relay server for separate broadcast machines.

---

## Mobile Remote Setup & Synchronization Limitation

1. Click **Mobile Remote** in the sidebar to view your Pairing Code & QR Code, or click **Open Remote Tab**.
2. Open `remote.html?pair=<CODE>` on another tab in the same browser — transport controls immediately drive Operator, Projector, Stage Monitor & OBS Overlay.

> **Honest Cross-Device Architecture Limitation:**
> Because **GitHub Pages** hosts purely static files with no persistent WebSocket server or backend database, `BroadcastChannel` and `localStorage` synchronize windows/tabs strictly **within the same browser on the same device**.
>
> Connecting a physical phone or tablet on a different browser/network requires hosting a lightweight `ws://`/`wss://` WebSocket relay backend and connecting both Operator and `remote.html` via the **External Cross-Device WebSocket Relay** input. The UI never simulates or fakes a remote connection when no WebSocket server is connected.

---

## Running Locally & Deploying to GitHub Pages

### Local Run
```bash
python3 -m http.server 8095 --directory .
# Open http://localhost:8095
```

### Publish to GitHub Pages (`Darsha2005/Church-Lyrics-Generator`)
1. Ensure `.nojekyll`, `manifest.json`, `sw.js`, `index.html`, `projector.html`, `stage.html`, `overlay.html`, `remote.html`, `css/`, `js/`, `assets/`, and `README.md` are committed cleanly to `main`.
2. In GitHub **Settings → Pages**, set **Source** to `Deploy from a branch`, Branch `main`, Folder `/ (root)`.
3. Visit `https://Darsha2005.github.io/Church-Lyrics-Generator/`.
