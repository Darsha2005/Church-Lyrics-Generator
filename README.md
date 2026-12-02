# Worship Lyrics Studio — Live Church Presentation Control System

A client-side, GitHub Pages–ready Tamil, Tanglish, and English church worship lyrics & live presentation control suite built with **HTML5, CSS3, Vanilla JavaScript, and Bootstrap 5**.

---

## Core Modules & Features

### 1. Live Presentation Control (`#view-live-control`)
- Displays all worship songs from **Song Library** or the active **Service Setlist**, with instant search in Tamil and Tanglish.
- Click any slide to push it **immediately to the Projector Display (`projector.html`) and Stage Confidence Monitor (`stage.html`)**.
- Dedicated operator transport controls: **Next Slide**, **Previous Slide**, **Blank Screen (`B`)**, **Clear Screen (`C`)**, **Restore Screen (`R`)**, and **Logo Screen**.
- Real-time connection status indicators with clear notifications if the Projector or Stage Monitor window is disconnected.
- Keyboard shortcuts (when Live Lyrics Control is active):
  - `→` / `↓` / `PageDown` / `Space` — Next Slide
  - `←` / `↑` / `PageUp` — Previous Slide
  - `Home` / `End` — First / Last Slide
  - `B` — Toggle Blank Screen
  - `C` — Toggle Clear Screen (hides lyrics text while preserving background)
  - `R` — Restore Live Output (clears Blank/Clear/Countdown overlays)

### 2. Five-Minute Pre-Service Countdown Timer (`#view-countdown`)
- Default **`05:00`** countdown synchronized via epoch timestamps (`endAt`) so Operator, Projector, and Stage Monitor never drift apart.
- Supports **Start**, **Pause**, **Resume**, **Reset**, quick duration presets (`05:00`, `03:00`, `10:00`, `15:00`, `01:00`), custom Minutes/Seconds, editable heading & completion message, and an optional gold visual completion alert at `00:00`.

### 3. Church Announcements Manager (`#view-announcements`)
- Full CRUD (**Add, Edit, Save, Delete**) persisted locally in **IndexedDB** (`WLS_Announcements_DB`).
- Supports **Church Event**, **Service Timing**, **Offering Information**, **Special Meeting**, and **Notice** categories with Title, Description, Date, Time, Backdrop Color, and optional Image upload.
- Generates **16:9 dark charcoal & gold** slides with live preview, **Display on Projector**, and **Prev / Next Announcement** stepping.

### 4. Dedicated Bilingual Bible Verse Generator (`#view-bible`)
- Strict **manual verified Scripture entry**: enter Bible verse reference and separate **Tamil** and **English** verse text fields (no auto-generated or invented Bible verses).
- Customizable display mode (**Tamil + English**, **Tamil Only**, **English Only**), Tamil & English fonts and sizes, text alignment (`Left`, `Center`, `Right`), and custom solid/image backgrounds.
- Live 16:9 WYSIWYG slide preview, persistent library storage in **IndexedDB** (`WLS_BibleVerses_DB`), and one-click **Send Verse to Projector**.

### 5. Stage Confidence Monitor (`stage.html`)
- Dedicated read-only stage screen with **zero operator controls**, designed for worship leaders and musicians.
- High-contrast dark background displaying:
  - Current Song Title, Section & Slide Counter (`SLIDE X / Y`)
  - Current Lyrics Slide in large readable typography
  - **Next Slide Preview** highlighted in gold
  - **Upcoming Song in Service Queue**
  - Wall clock, live countdown timer badge, and clear status alerts if the main projector is Blanked or Cleared.

### 6. Dual Screen & Window Sync (`#view-dual-screen`, `projector.html`, `stage.html`)
- Launches separate clean windows for the **Congregation Projector (`projector.html`)** and **Stage Confidence Monitor (`stage.html`)**.
- Synchronizes instantaneously using the **`BroadcastChannel` API** (`wls_live_sync_v1`) paired with **`localStorage` (`wls_live_state_v1`)** fallback and automatic refresh/reconnection state recovery.

### 7. Preserved Studio Suite
All original modules remain intact:
- **Dashboard**, **Song Library**, **Lyrics Editor**, **Presentation Studio** (`.pdf` & `.pptx` export + fullscreen), **PowerPoint Library** (`.pptx` IndexedDB archive), **Smart Yellow Preview Lyrics Generator** (`1W–4W + 2Y`), **Projects & Backups** (`.json` export/import), and **Church Settings**.

---

## Multi-Window Usage Setup

1. Open the main Operator Console (`index.html`).
2. Navigate to **Live Presentation** or **Dual Screen & Stage**.
3. Click **Open Projector Window** (`projector.html`), move the window onto the congregation projector display, and press **`F`** to enter fullscreen.
4. Click **Open Stage Monitor Window** (`stage.html`), move that window onto the stage/confidence monitor display, and press **`F11`** (or browser fullscreen).
5. Control slides, countdown, announcements, and Scripture verses from the Operator window — all connected screens update immediately.

---

## Hosting on GitHub Pages & Important Synchronization Limitation

This project is 100% static HTML, CSS, and Vanilla JavaScript (no backend server required) and deploys directly to **GitHub Pages**:

1. Push the repository folder (`index.html`, `projector.html`, `stage.html`, `css/`, `js/`, `assets/`, `README.md`) to your GitHub repository.
2. Open **Repository Settings → Pages**.
3. Select the branch (e.g. `main`) and root folder (`/`) and click **Save**.
4. Open your published `https://<username>.github.io/<repo>/` URL.

> **Important Limitation (Same-Browser vs. Cross-Device Sync):**
> Because **GitHub Pages** hosts static client-side files only, **`BroadcastChannel` + `localStorage` synchronization works exclusively between windows/tabs opened in the same browser on the same computer** (ideal for dual/triple-monitor church projection setups connected via HDMI/DisplayPort/wireless display to one sanctuary PC).
>
> **Separate physical devices** (such as a tablet/phone on stage and a FOH laptop on separate browsers or over the internet) **cannot synchronize with each other on static GitHub Pages alone** — real-time cross-device sync over a network requires adding a real-time backend server or WebSocket service.

---

## Local Development Preview

```bash
python3 -m http.server 8095 --directory .
```

Then open `http://localhost:8095` in Chrome, Edge, Firefox, or Safari.
