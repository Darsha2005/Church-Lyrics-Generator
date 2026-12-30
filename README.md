# SANCTUARY 2.0 — Worship Presentation & Bible Studio

A streamlined, commercial-grade **Tamil, Tanglish & English** church worship presentation and scripture studio.

- **GitHub Repository:** `https://github.com/Darsha2005/Church-Lyrics-Generator`
- **GitHub Pages Ready:** Pure static HTML5 / CSS3 / Vanilla JS with relative paths.

---

## Clean 7-Workspace Architecture

1. **Dashboard** — Minimal studio home with active deck continue strip, recent songs, recent presentations, Bible shortcut, upcoming service, favourites, and activity log.
2. **Songs** (`Library` | `Chords` | `PowerPoint` | `Projects & Backups`) — Search Tamil/Tanglish/title, favourites, chord key/BPM badges, duplicate detection, bulk TXT/CSV/JSON import & export, chord transpose, and `.pptx` library.
3. **Lyrics Editor** (`Editor & Preview` | `Slide Generator`) — Bilingual Tamil & Tanglish editor preserving `Latha Bold` 40px / `Amasis MT Pro Bold` 48px / `1.5` spacing / `4→2+2`, 5 built-in presets + custom preset save/rename/delete, Undo/Redo, and 16:9 preview toolbar (Zoom, Fit, Safe-Area, Crosshair, Fullscreen).
4. **Bible Studio** (`Tamil & NLT Reader` | `Quick Verse Slides`) — Full **66-book OT/NT canon** with authentic Tamil book names (`ஆதியாகமம்` – `வெளிப்படுத்தின விசேஷம்`), parallel Tamil & NLT comparison, bookmarks, favourites, highlights, personal notes, reading plans, and live projector sync. **Copyright-safe:** NLT is never scraped or bundled; configure an authorized API key (`api.nlt.to`) or import legally licensed JSON in `Bible Studio → Providers`.
5. **Live Presentation** (`Console` | `Service Order` | `Dual Screen` | `Countdown` | `Announcements` | `OBS Overlay` | `Mobile Remote` | `Full Deck`) — Synchronized operator console, Audience Projector (`projector.html`), Stage Confidence Monitor (`stage.html` with `A−/A+` & contrast themes), transparent OBS Browser Source (`overlay.html`), and mobile remote (`remote.html`).
6. **Media Library** — 7 original built-in SVG worship backgrounds + custom JPG/PNG/WEBP/MP4/WebM uploads stored in IndexedDB with brightness/contrast/blur/scrim controls.
7. **Settings** — 5 refined themes (*Sanctuary Gold*, *Obsidian Gold*, *Royal Violet*, *Warm Sanctuary*, *Minimal Slate*), branding, typography & slide formatting rules, and full JSON backup/restore.

### Productivity Shortcuts
- **`⌘K` / `Ctrl+K`**: Global Command Palette (jump to any workspace, tool, song, theme, or action)
- **`?`**: Keyboard Shortcuts modal (`←`/`→`/`Space`, `B` Blank, `C` Clear, `R` Restore, `F` Fullscreen)
- **Collapsible Sidebar**: Toggle icon-rail mode from the header

---

## Removed Redundant Sections (Redesign Audit)
- Cluttered 22-item top-level sidebar replaced by **7 focused workspaces** with contextual underline sub-navigation.
- Removed standalone **AI Assistant** (`js/ai-assistant.js`), **Worship Analytics** (`js/worship-analytics.js`), and **Team & Roles** (`js/team-manager.js`) pages. (Built-in offline Tamil → Tanglish transliteration remains inside **Lyrics Editor**.)
- Removed oversized Dashboard KPI cards and duplicate charts.

---

## Running Locally

```bash
python3 -m http.server 8098 --directory .
# Open http://localhost:8098
```

## External Integrations & Honest Limitations
- **NLT / Tamil Bible:** Configure authorized API credentials or import licensed JSON in **Bible Studio → Providers**. See `.env.example`.
- **OBS Overlay:** Add **Sources → Browser** in OBS pointing to `overlay.html` (`1920×1080` or `1280×720`, transparent background).
- **Mobile Remote:** Static hosting syncs tabs/windows in the **same browser on the same device** via `BroadcastChannel` + `localStorage`. Separate-device phone control requires connecting a `ws://`/`wss://` WebSocket relay server.
- **Data Preservation:** All existing `localStorage` (`wls_studio_state_v1`) and IndexedDB (`WLS_Master_DB`) data remain fully preserved. A safety git branch (`backup-before-redesign-v3`) points to the pre-redesign commit.
