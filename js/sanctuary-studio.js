/* ==========================================================================
   SANCTUARY 2.0 — Studio Enhancement Module
   Command Palette (⌘K), Theme Manager, Shortcuts, Activity Log,
   Dashboard Real-Data Widgets, Editor Preview Guides/Zoom,
   Duplicate Detection & TXT/CSV Bulk Import/Export
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});

  const THEME_KEY = 'sanctuary2_theme_v1';
  const ACTIVITY_KEY = 'sanctuary2_activity_v1';
  const MAX_ACTIVITY = 40;

  const THEMES = [
    {
      id: 'sanctuary',
      name: 'Sanctuary Gold',
      desc: 'Midnight navy + champagne gold',
      swatch: 'linear-gradient(135deg, #07090f 0%, #171e30 55%, #d4af37 100%)'
    },
    {
      id: 'obsidian',
      name: 'Obsidian Gold',
      desc: 'Pure charcoal + warm gold',
      swatch: 'linear-gradient(135deg, #050507 0%, #1c1c24 55%, #e0b84c 100%)'
    },
    {
      id: 'royal',
      name: 'Royal Violet',
      desc: 'Deep indigo + violet + gold',
      swatch: 'linear-gradient(135deg, #080714 0%, #2e1065 55%, #d4af37 100%)'
    },
    {
      id: 'warm',
      name: 'Warm Sanctuary',
      desc: 'Espresso dark + amber glow',
      swatch: 'linear-gradient(135deg, #0c0908 0%, #3b2314 55%, #e0ad5c 100%)'
    },
    {
      id: 'minimal',
      name: 'Minimal Slate',
      desc: 'Distraction-free cool slate',
      swatch: 'linear-gradient(135deg, #0a0d12 0%, #1f2734 55%, #cbd5e1 100%)'
    }
  ];

  const WORKSPACE_GROUPS = {
    songs: {
      label: 'Songs',
      sidebar: 'songs',
      tabs: [
        { view: 'songs', label: 'Library' },
        { view: 'chords', label: 'Chords' },
        { view: 'pptx', label: 'PowerPoint' },
        { view: 'projects', label: 'Projects & Backups' }
      ]
    },
    editor: {
      label: 'Lyrics Editor',
      sidebar: 'editor',
      tabs: [
        { view: 'editor', label: 'Editor & Preview' },
        { view: 'generator', label: 'Slide Generator' }
      ]
    },
    bible: {
      label: 'Bible Studio',
      sidebar: 'bible-studio',
      tabs: [
        { view: 'bible-studio', label: 'Tamil & NLT Reader' },
        { view: 'bible', label: 'Quick Verse Slides' }
      ]
    },
    live: {
      label: 'Live Presentation',
      sidebar: 'live-control',
      tabs: [
        { view: 'prompter', label: 'Live Prompter' },
        { view: 'live-control', label: 'Console' },
        { view: 'service-planner', label: 'Service Order' },
        { view: 'dual-screen', label: 'Dual Screen' },
        { view: 'countdown', label: 'Countdown' },
        { view: 'announcements', label: 'Announcements' },
        { view: 'obs-overlay', label: 'OBS Overlay' },
        { view: 'mobile-remote', label: 'Mobile Remote' },
        { view: 'presentation', label: 'Full Deck' }
      ]
    }
  };

  const VIEW_TO_GROUP = {};
  Object.entries(WORKSPACE_GROUPS).forEach(([gKey, g]) => {
    g.tabs.forEach((t) => { VIEW_TO_GROUP[t.view] = gKey; });
  });

  const NAV_COMMANDS = [
    { id: 'nav:dashboard', group: 'Workspaces', label: 'Dashboard', icon: 'bi-house-door', view: 'dashboard' },
    { id: 'nav:songs', group: 'Workspaces', label: 'Songs', icon: 'bi-music-note-list', view: 'songs' },
    { id: 'nav:editor', group: 'Workspaces', label: 'Lyrics Editor', icon: 'bi-pencil-square', view: 'editor' },
    { id: 'nav:bible-studio', group: 'Workspaces', label: 'Bible Studio (Tamil & NLT)', icon: 'bi-book', view: 'bible-studio' },
    { id: 'nav:live-control', group: 'Workspaces', label: 'Live Presentation', icon: 'bi-broadcast', view: 'live-control' },
    { id: 'nav:backgrounds', group: 'Workspaces', label: 'Media Library', icon: 'bi-images', view: 'backgrounds' },
    { id: 'nav:settings', group: 'Workspaces', label: 'Settings', icon: 'bi-sliders', view: 'settings' },
    { id: 'nav:chords', group: 'Tools', label: 'Chord Manager', icon: 'bi-music-note', view: 'chords' },
    { id: 'nav:generator', group: 'Tools', label: 'Slide Generator & Formatter', icon: 'bi-stars', view: 'generator' },
    { id: 'nav:service-planner', group: 'Tools', label: 'Service Order Planner', icon: 'bi-calendar2-week', view: 'service-planner' },
    { id: 'nav:dual-screen', group: 'Tools', label: 'Dual Screen & Stage', icon: 'bi-display', view: 'dual-screen' },
    { id: 'nav:countdown', group: 'Tools', label: 'Countdown Timer', icon: 'bi-hourglass-split', view: 'countdown' },
    { id: 'nav:announcements', group: 'Tools', label: 'Announcements', icon: 'bi-megaphone', view: 'announcements' },
    { id: 'nav:obs-overlay', group: 'Tools', label: 'OBS Stream Overlay', icon: 'bi-camera-video', view: 'obs-overlay' },
    { id: 'nav:mobile-remote', group: 'Tools', label: 'Mobile Remote', icon: 'bi-phone', view: 'mobile-remote' },
    { id: 'nav:pptx', group: 'Tools', label: 'PowerPoint Library', icon: 'bi-file-earmark-slides', view: 'pptx' },
    { id: 'nav:projects', group: 'Tools', label: 'Projects & Backups', icon: 'bi-folder2-open', view: 'projects' }
  ];

  const SanctuaryStudio = {
    cmdSelectedIdx: 0,
    cmdFiltered: [],
    previewZoom: 1,
    clockTimer: null,

    init() {
      this.applyTheme(this.getTheme(), false);
      this.renderThemeGrid();
      this.bindGlobalShortcuts();
      this.bindCommandPalette();
      this.bindPreviewToolbar();
      this.bindLibraryEnhancements();
      this.bindDashboardClock();
      this.bindModesAndSidebarCollapse();
      this.hookActivityEvents();
      this.renderDashboardEnhancements();

      // Initialize Bible Studio, Live Prompter & Dual-Monitor Projection Engine
      if (WLS.BibleStudio) WLS.BibleStudio.init();
      if (WLS.ChurchPrompter) WLS.ChurchPrompter.init();
      if (WLS.ProjectionEngine) WLS.ProjectionEngine.init();
      this.syncNavigationUI('dashboard');

      document.getElementById('sidebarOpenProjectorBtn')?.addEventListener('click', () => {
        // Push currently active slide first so the monitor never sits on empty waiting screen
        if (WLS.Presentation && WLS.Presentation.slides?.length && !WLS.LiveSync?.state?.currentSlide) {
          try { WLS.Presentation.broadcastToPopout(true); } catch (_) {}
        }
        WLS.LiveSync?.openProjectorWindow();
      });

      global.addEventListener('online', () => this.renderSystemStatus());
      global.addEventListener('offline', () => this.renderSystemStatus());
    },

    syncNavigationUI(viewName) {
      const groupKey = VIEW_TO_GROUP[viewName];
      const group = groupKey ? WORKSPACE_GROUPS[groupKey] : null;
      const subnav = document.getElementById('s2Subnav');
      const titleEl = document.getElementById('topbarTitle');

      // Highlight parent sidebar item cleanly (keeps 7 items always consistent)
      const activeSidebarView = group ? group.sidebar : viewName;
      document.querySelectorAll('#mainNav .wls-nav-item').forEach((item) => {
        item.classList.toggle('active', item.dataset.view === activeSidebarView);
      });

      if (titleEl) {
        if (group) titleEl.textContent = group.label;
      }

      if (subnav) {
        if (!group || group.tabs.length <= 1) {
          subnav.classList.add('d-none');
          subnav.innerHTML = '';
        } else {
          subnav.classList.remove('d-none');
          subnav.innerHTML = group.tabs
            .map((t) => `<button type="button" class="s2-subnav-btn ${t.view === viewName ? 'active' : ''}" data-sub-view="${t.view}">${WLS.escapeHtml(t.label)}</button>`)
            .join('');
          subnav.querySelectorAll('[data-sub-view]').forEach((btn) => {
            btn.addEventListener('click', () => WLS.navigateTo(btn.dataset.subView));
          });
        }
      }
    },

    bindModesAndSidebarCollapse() {
      const collapseBtn = document.getElementById('collapseSidebarBtn');
      const sidebar = document.getElementById('appSidebar');
      if (localStorage.getItem('s2_sidebar_collapsed') === '1') {
        sidebar?.classList.add('is-collapsed');
      }
      collapseBtn?.addEventListener('click', () => {
        sidebar?.classList.toggle('is-collapsed');
        const collapsed = Boolean(sidebar?.classList.contains('is-collapsed'));
        localStorage.setItem('s2_sidebar_collapsed', collapsed ? '1' : '0');
        collapseBtn.innerHTML = collapsed ? '<i class="bi bi-layout-sidebar-inset"></i>' : '<i class="bi bi-layout-sidebar"></i>';
      });

      document.querySelectorAll('#s2ModeSwitcher [data-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const mode = btn.dataset.mode;
          document.querySelectorAll('#s2ModeSwitcher [data-mode]').forEach((b) => b.classList.toggle('active', b === btn));
          if (mode === 'live') {
            WLS.navigateTo('live-control');
            WLS.toast('Switched to LIVE MODE', 'info');
          } else if (mode === 'remote') {
            WLS.navigateTo('mobile-remote');
            WLS.toast('Switched to REMOTE MODE', 'info');
          } else {
            WLS.navigateTo('dashboard');
            WLS.toast('Switched to STUDIO MODE', 'info');
          }
        });
      });
    },

    /* -------------------- Theme Manager -------------------- */
    getTheme() {
      return localStorage.getItem(THEME_KEY) || 'sanctuary';
    },

    applyTheme(themeId, notify = true) {
      const valid = THEMES.find((t) => t.id === themeId) ? themeId : 'sanctuary';
      document.documentElement.setAttribute('data-sanctuary-theme', valid);
      try {
        localStorage.setItem(THEME_KEY, valid);
      } catch (_) {}
      this.renderThemeGrid();
      if (notify) {
        const meta = THEMES.find((t) => t.id === valid);
        WLS.toast(`Theme switched to ${meta.name}.`, 'success');
        this.logActivity('Changed Theme', meta.name, 'bi-palette-fill');
      }
    },

    renderThemeGrid() {
      const grid = document.getElementById('s2ThemeGrid');
      if (!grid) return;
      const active = this.getTheme();
      grid.innerHTML = THEMES.map(
        (t) => `
          <button type="button" class="s2-theme-card ${t.id === active ? 'active' : ''}" data-theme-id="${t.id}">
            <div class="s2-theme-swatch" style="background:${t.swatch};"></div>
            <div class="fw-semibold small d-flex align-items-center justify-content-between">
              <span>${WLS.escapeHtml(t.name)}</span>
              ${t.id === active ? '<i class="bi bi-check-circle-fill text-primary"></i>' : ''}
            </div>
            <div class="text-secondary" style="font-size:0.71rem;">${WLS.escapeHtml(t.desc)}</div>
          </button>
        `
      ).join('');

      grid.querySelectorAll('[data-theme-id]').forEach((btn) => {
        btn.addEventListener('click', () => this.applyTheme(btn.dataset.themeId, true));
      });
    },

    /* -------------------- Activity History -------------------- */
    getActivity() {
      try {
        const arr = JSON.parse(localStorage.getItem(ACTIVITY_KEY) || '[]');
        return Array.isArray(arr) ? arr : [];
      } catch (_) {
        return [];
      }
    },

    logActivity(action, detail = '', icon = 'bi-clock-history') {
      const list = this.getActivity();
      list.unshift({
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        action,
        detail: String(detail || '').slice(0, 100),
        icon,
        at: new Date().toISOString()
      });
      try {
        localStorage.setItem(ACTIVITY_KEY, JSON.stringify(list.slice(0, MAX_ACTIVITY)));
      } catch (_) {}
      this.renderActivityLog();
    },

    hookActivityEvents() {
      document.getElementById('dashClearActivityBtn')?.addEventListener('click', () => {
        WLS.confirmDialog('Clear Activity History', 'Clear the local studio activity log?', () => {
          localStorage.removeItem(ACTIVITY_KEY);
          this.renderActivityLog();
          WLS.toast('Activity history cleared.', 'info');
        });
      });

      // Seed initial entry only once if empty
      if (this.getActivity().length === 0) {
        this.logActivity('SANCTUARY 2.0 Ready', 'Studio initialized with existing library preserved', 'bi-stars');
      }

      // Wrap create/delete song softly to record real user events
      if (WLS.Storage && !WLS.Storage._s2Wrapped) {
        WLS.Storage._s2Wrapped = true;
        const origCreateSong = WLS.Storage.createSong.bind(WLS.Storage);
        WLS.Storage.createSong = (data) => {
          const song = origCreateSong(data);
          if (song) this.logActivity('Created Song', song.title, 'bi-plus-circle');
          return song;
        };
        const origDeleteSong = WLS.Storage.deleteSong.bind(WLS.Storage);
        WLS.Storage.deleteSong = (id) => {
          const existing = WLS.Storage.getSongById(id);
          const res = origDeleteSong(id);
          if (res && existing) this.logActivity('Deleted Song', existing.title, 'bi-trash');
          return res;
        };
        const origCreateProj = WLS.Storage.createProject.bind(WLS.Storage);
        WLS.Storage.createProject = (name) => {
          const p = origCreateProj(name);
          if (p) this.logActivity('Created Deck', p.name, 'bi-folder-plus');
          return p;
        };
      }
    },

    /* -------------------- Dashboard Enhancements -------------------- */
    bindDashboardClock() {
      const tick = () => {
        const el = document.getElementById('dashLiveClock');
        if (el) {
          el.textContent = new Date().toLocaleTimeString([], { hour12: true, hour: '2-digit', minute: '2-digit', second: '2-digit' });
        }
      };
      tick();
      if (this.clockTimer) clearInterval(this.clockTimer);
      this.clockTimer = setInterval(tick, 1000);
    },

    renderDashboardEnhancements() {
      this.renderFavoriteSongs();
      this.renderActivityLog();
      this.renderUpcomingServices();
      this.renderSystemStatus();
      this.renderStorageEstimate();
    },

    renderFavoriteSongs() {
      const el = document.getElementById('dashFavoriteSongs');
      if (!el || !WLS.Storage) return;
      const favs = WLS.Storage.getSongs().filter((s) => s.favorite).slice(0, 6);
      if (!favs.length) {
        el.innerHTML = `<div class="text-secondary small py-3 text-center"><i class="bi bi-star d-block fs-4 mb-1 opacity-50"></i>No favourite songs yet. Click the ★ icon in Song Library.</div>`;
        return;
      }
      el.innerHTML = favs
        .map(
          (s) => `
          <div class="wls-list-row">
            <div class="min-w-0">
              <div class="fw-semibold small text-truncate text-light"><i class="bi bi-star-fill text-primary me-1"></i>${WLS.escapeHtml(s.title)}</div>
              <div class="text-secondary" style="font-size:0.72rem;">${WLS.escapeHtml(s.category)} • ${WLS.escapeHtml(s.language)}</div>
            </div>
            <div class="d-flex gap-1 flex-shrink-0">
              <button class="btn btn-outline-light btn-sm s2-fav-edit" data-id="${s.id}" type="button" title="Edit"><i class="bi bi-pencil-square"></i></button>
              <button class="btn btn-outline-primary btn-sm s2-fav-live" data-id="${s.id}" type="button" title="Present"><i class="bi bi-play-fill"></i></button>
            </div>
          </div>`
        )
        .join('');

      el.querySelectorAll('.s2-fav-edit').forEach((btn) => {
        btn.addEventListener('click', () => {
          WLS.Editor.loadSong(btn.dataset.id);
          WLS.navigateTo('editor');
        });
      });
      el.querySelectorAll('.s2-fav-live').forEach((btn) => {
        btn.addEventListener('click', () => {
          WLS.Presentation.jumpToSong(btn.dataset.id);
          WLS.navigateTo('presentation');
        });
      });
    },

    renderActivityLog() {
      const el = document.getElementById('dashActivityLog');
      if (!el) return;
      const list = this.getActivity();
      if (!list.length) {
        el.innerHTML = `<div class="text-secondary small py-3 text-center">No recent activity recorded.</div>`;
        return;
      }
      el.innerHTML = list
        .slice(0, 12)
        .map(
          (item) => `
          <div class="s2-activity-item">
            <span class="s2-activity-icon"><i class="bi ${WLS.escapeHtml(item.icon || 'bi-clock-history')}"></i></span>
            <div class="min-w-0 flex-grow-1">
              <div class="text-light fw-semibold text-truncate">${WLS.escapeHtml(item.action)}</div>
              ${item.detail ? `<div class="text-secondary text-truncate" style="font-size:0.74rem;">${WLS.escapeHtml(item.detail)}</div>` : ''}
            </div>
            <span class="text-secondary text-nowrap" style="font-size:0.7rem;">${WLS.formatRelativeTime(item.at)}</span>
          </div>`
        )
        .join('');
    },

    async renderUpcomingServices() {
      const el = document.getElementById('dashUpcomingServices');
      if (!el) return;
      let plans = [];
      try {
        if (WLS.AppDB) plans = await WLS.AppDB.getAll('service_plans');
      } catch (_) {}
      if (!plans.length && WLS.ServicePlanner?.plans) {
        plans = WLS.ServicePlanner.plans;
      }
      if (!plans.length) {
        el.innerHTML = `<div class="text-secondary small py-3 text-center"><i class="bi bi-calendar2-week d-block fs-4 mb-1 opacity-50"></i>No worship services scheduled yet. Create one in Service Planner.</div>`;
        return;
      }
      const sorted = plans.slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || ''))).slice(0, 4);
      const today = new Date().toISOString().slice(0, 10);
      el.innerHTML = sorted
        .map((p) => {
          const isToday = p.date === today;
          const count = Array.isArray(p.items) ? p.items.length : 0;
          return `
            <div class="wls-list-row">
              <div class="min-w-0">
                <div class="d-flex align-items-center gap-2">
                  <span class="fw-semibold small text-truncate text-light">${WLS.escapeHtml(p.title || 'Worship Service')}</span>
                  ${isToday ? '<span class="badge text-bg-success" style="font-size:0.62rem;">TODAY</span>' : ''}
                </div>
                <div class="text-secondary" style="font-size:0.72rem;">${WLS.escapeHtml(p.date || 'No date')} • ${count} items${p.leader ? ` • ${WLS.escapeHtml(p.leader)}` : ''}</div>
              </div>
              <button class="btn btn-outline-primary btn-sm flex-shrink-0" data-open-service="${WLS.escapeHtml(p.id)}" type="button">Open</button>
            </div>`;
        })
        .join('');

      el.querySelectorAll('[data-open-service]').forEach((btn) => {
        btn.addEventListener('click', () => {
          WLS.navigateTo('service-planner');
          if (WLS.ServicePlanner && typeof WLS.ServicePlanner.selectPlan === 'function') {
            WLS.ServicePlanner.selectPlan(btn.dataset.openService);
          }
        });
      });
    },

    renderSystemStatus() {
      const el = document.getElementById('dashSystemStatus');
      const onlineBadge = document.getElementById('dashOnlineBadge');
      const online = global.navigator.onLine !== false;
      if (onlineBadge) {
        onlineBadge.className = `badge ${online ? 'text-bg-success' : 'text-bg-warning text-dark'}`;
        onlineBadge.textContent = online ? 'Online' : 'Offline Mode';
      }
      if (!el) return;
      const syncConn = WLS.LiveSync?.getConnectionStatus ? WLS.LiveSync.getConnectionStatus() : {};
      const checks = [
        { label: 'LocalStorage', ok: typeof global.localStorage !== 'undefined' },
        { label: 'IndexedDB', ok: typeof global.indexedDB !== 'undefined' },
        { label: 'Live Sync Bus', ok: typeof global.BroadcastChannel === 'function' },
        { label: 'Projector Tab', ok: Boolean(syncConn.projectorConnected), soft: true },
        { label: 'Stage Monitor', ok: Boolean(syncConn.stageConnected), soft: true },
        { label: 'OBS Overlay', ok: Boolean(syncConn.overlayConnected), soft: true }
      ];
      el.innerHTML = checks
        .map(
          (c) => `
          <div class="s2-status-item">
            <span class="text-light">${WLS.escapeHtml(c.label)}</span>
            <span class="s2-status-dot ${c.ok ? 'ok' : c.soft ? 'off' : 'warn'}" title="${c.ok ? 'Active' : c.soft ? 'Not opened' : 'Unavailable'}"></span>
          </div>`
        )
        .join('');
    },

    async renderStorageEstimate() {
      const txt = document.getElementById('dashStorageUsageText');
      const bar = document.getElementById('dashStorageBar');
      if (!WLS.AppDB || (!txt && !bar)) return;
      try {
        const est = await WLS.AppDB.estimateStorage();
        if (txt) txt.textContent = `${est.usageText} / ${est.quotaText}`;
        if (bar) bar.style.width = `${Math.max(2, est.percent || 0)}%`;
      } catch (_) {}
    },

    /* -------------------- Command Palette (Ctrl/Cmd + K) -------------------- */
    buildCommands() {
      const cmds = NAV_COMMANDS.slice();
      cmds.push(
        { id: 'act:new-song', group: 'Quick Actions', label: 'Create New Worship Song', icon: 'bi-plus-circle-fill', run: () => WLS.Songs.handleNewSong() },
        { id: 'act:new-proj', group: 'Quick Actions', label: 'Create New Presentation Deck', icon: 'bi-folder-plus', run: () => WLS.Projects.handleCreateProject() },
        { id: 'act:projector', group: 'Quick Actions', label: 'Open Audience Projector Window', icon: 'bi-display', run: () => WLS.LiveSync?.openProjectorWindow() },
        { id: 'act:stage', group: 'Quick Actions', label: 'Open Stage Confidence Monitor', icon: 'bi-easel2', run: () => WLS.LiveSync?.openStageWindow() },
        { id: 'act:obs', group: 'Quick Actions', label: 'Open OBS Transparent Overlay', icon: 'bi-camera-video', run: () => WLS.LiveSync?.openOverlayWindow() },
        { id: 'act:remote', group: 'Quick Actions', label: 'Open Mobile Remote Tab', icon: 'bi-phone', run: () => WLS.LiveSync?.openRemoteWindow() },
        { id: 'act:backup', group: 'Quick Actions', label: 'Export Full JSON Backup', icon: 'bi-download', run: () => WLS.Projects.handleExportBackup() },
        { id: 'act:dups', group: 'Quick Actions', label: 'Detect Duplicate Songs', icon: 'bi-layers-half', run: () => this.openDuplicateDetector() },
        { id: 'act:shortcuts', group: 'Quick Actions', label: 'View Keyboard Shortcuts', icon: 'bi-keyboard', run: () => this.openShortcutsModal() }
      );
      THEMES.forEach((t) => {
        cmds.push({ id: `theme:${t.id}`, group: 'Themes', label: `Switch Theme → ${t.name}`, icon: 'bi-palette-fill', run: () => this.applyTheme(t.id, true) });
      });
      (WLS.Storage?.getSongs() || []).forEach((s) => {
        cmds.push({
          id: `song:${s.id}`,
          group: 'Songs',
          label: s.title,
          meta: `${s.category} • ${s.language}`,
          icon: s.favorite ? 'bi-star-fill' : 'bi-music-note-beamed',
          searchExtra: (s.stanzas || []).map((st) => `${st.tamil || ''} ${st.tanglish || ''}`).join(' ').toLowerCase(),
          run: () => {
            WLS.Editor.loadSong(s.id);
            WLS.navigateTo('editor');
          }
        });
      });
      return cmds;
    },

    openCommandPalette() {
      const modalEl = document.getElementById('commandPaletteModal');
      if (!modalEl || !global.bootstrap) return;
      const modal = global.bootstrap.Modal.getOrCreateInstance(modalEl);
      modal.show();
      const input = document.getElementById('cmdPaletteInput');
      if (input) {
        input.value = '';
        this.renderCommandResults('');
        setTimeout(() => input.focus(), 140);
      }
    },

    openShortcutsModal() {
      const el = document.getElementById('shortcutsModal');
      if (el && global.bootstrap) global.bootstrap.Modal.getOrCreateInstance(el).show();
    },

    bindCommandPalette() {
      document.getElementById('openCmdPaletteBtn')?.addEventListener('click', () => this.openCommandPalette());
      document.getElementById('openShortcutsBtn')?.addEventListener('click', () => this.openShortcutsModal());

      const input = document.getElementById('cmdPaletteInput');
      input?.addEventListener('input', (e) => {
        this.cmdSelectedIdx = 0;
        this.renderCommandResults(e.target.value);
      });
      input?.addEventListener('keydown', (e) => {
        if (!this.cmdFiltered.length) return;
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          this.cmdSelectedIdx = (this.cmdSelectedIdx + 1) % this.cmdFiltered.length;
          this.highlightCmdItem();
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          this.cmdSelectedIdx = (this.cmdSelectedIdx - 1 + this.cmdFiltered.length) % this.cmdFiltered.length;
          this.highlightCmdItem();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          const chosen = this.cmdFiltered[this.cmdSelectedIdx];
          if (chosen) this.executeCommand(chosen);
        }
      });
    },

    renderCommandResults(query) {
      const listEl = document.getElementById('cmdPaletteResults');
      if (!listEl) return;
      const q = String(query || '').trim().toLowerCase();
      const all = this.buildCommands();
      this.cmdFiltered = all.filter((c) => {
        if (!q) return c.group !== 'Songs' || all.indexOf(c) < all.length;
        return (
          c.label.toLowerCase().includes(q) ||
          c.group.toLowerCase().includes(q) ||
          (c.meta || '').toLowerCase().includes(q) ||
          (c.searchExtra || '').includes(q)
        );
      }).slice(0, 32);

      if (!this.cmdFiltered.length) {
        listEl.innerHTML = `<div class="text-center text-secondary small py-4">No matching commands, songs, or views.</div>`;
        return;
      }

      let lastGroup = '';
      listEl.innerHTML = this.cmdFiltered
        .map((c, idx) => {
          const hdr = c.group !== lastGroup ? `<div class="s2-cmd-group">${WLS.escapeHtml(c.group)}</div>` : '';
          lastGroup = c.group;
          return `${hdr}
            <button type="button" class="s2-cmd-item ${idx === this.cmdSelectedIdx ? 'is-selected' : ''}" data-cmd-idx="${idx}">
              <div class="d-flex align-items-center gap-2 min-w-0">
                <i class="bi ${WLS.escapeHtml(c.icon)} text-primary"></i>
                <span class="text-truncate small fw-semibold">${WLS.escapeHtml(c.label)}</span>
              </div>
              <span class="text-secondary text-nowrap" style="font-size:0.72rem;">${WLS.escapeHtml(c.meta || c.group)}</span>
            </button>`;
        })
        .join('');

      listEl.querySelectorAll('[data-cmd-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const cmd = this.cmdFiltered[Number(btn.dataset.cmdIdx)];
          if (cmd) this.executeCommand(cmd);
        });
      });
    },

    highlightCmdItem() {
      const listEl = document.getElementById('cmdPaletteResults');
      if (!listEl) return;
      listEl.querySelectorAll('[data-cmd-idx]').forEach((el) => {
        const active = Number(el.dataset.cmdIdx) === this.cmdSelectedIdx;
        el.classList.toggle('is-selected', active);
        if (active) el.scrollIntoView({ block: 'nearest' });
      });
    },

    executeCommand(cmd) {
      const modalEl = document.getElementById('commandPaletteModal');
      if (modalEl && global.bootstrap) {
        global.bootstrap.Modal.getInstance(modalEl)?.hide();
      }
      if (cmd.view) {
        WLS.navigateTo(cmd.view);
      } else if (typeof cmd.run === 'function') {
        cmd.run();
      }
    },

    bindGlobalShortcuts() {
      document.addEventListener('keydown', (e) => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          this.openCommandPalette();
          return;
        }
        const tag = (e.target && e.target.tagName) || '';
        const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable;
        if (!isTyping && e.key === '?') {
          e.preventDefault();
          this.openShortcutsModal();
        }
      });
    },

    /* -------------------- Editor Preview Stage Controls -------------------- */
    bindPreviewToolbar() {
      const wrap = document.getElementById('s2EditorPreviewWrap');
      const box = document.getElementById('editorLivePreviewBox');
      const label = document.getElementById('s2PreviewZoomLabel');

      const applyZoom = () => {
        if (box) {
          box.style.transform = this.previewZoom === 1 ? '' : `scale(${this.previewZoom})`;
          box.style.transformOrigin = 'center center';
        }
        if (label) label.textContent = `${Math.round(this.previewZoom * 100)}%`;
      };

      document.getElementById('s2PreviewZoomIn')?.addEventListener('click', () => {
        this.previewZoom = Math.min(1.8, Math.round((this.previewZoom + 0.15) * 100) / 100);
        applyZoom();
      });
      document.getElementById('s2PreviewZoomOut')?.addEventListener('click', () => {
        this.previewZoom = Math.max(0.55, Math.round((this.previewZoom - 0.15) * 100) / 100);
        applyZoom();
      });
      document.getElementById('s2PreviewFitBtn')?.addEventListener('click', () => {
        this.previewZoom = 1;
        applyZoom();
        WLS.Formatter?.scaleVirtualSlide(document.getElementById('editorLivePreviewContent'));
      });
      document.getElementById('s2ToggleSafeAreaBtn')?.addEventListener('click', (e) => {
        wrap?.classList.toggle('show-safe-area');
        e.currentTarget.classList.toggle('active');
      });
      document.getElementById('s2ToggleCrosshairBtn')?.addEventListener('click', (e) => {
        wrap?.classList.toggle('show-crosshair');
        e.currentTarget.classList.toggle('active');
      });
      document.getElementById('s2PreviewFullscreenBtn')?.addEventListener('click', () => {
        if (!box) return;
        if (document.fullscreenElement) {
          document.exitFullscreen?.();
        } else {
          box.requestFullscreen?.().catch(() => WLS.toast('Fullscreen blocked by browser.', 'warning'));
        }
      });
    },

    /* -------------------- Song Library Enhancements -------------------- */
    bindLibraryEnhancements() {
      document.getElementById('libraryDuplicatesBtn')?.addEventListener('click', () => this.openDuplicateDetector());

      const bulkBtn = document.getElementById('libraryBulkImportBtn');
      const bulkInput = document.getElementById('libraryBulkImportInput');
      bulkBtn?.addEventListener('click', () => bulkInput?.click());
      bulkInput?.addEventListener('change', (e) => this.handleBulkImport(e));

      document.getElementById('libraryExportCsvBtn')?.addEventListener('click', () => this.exportSongsCsv());
      document.getElementById('libraryExportTxtBtn')?.addEventListener('click', () => this.exportSongsTxt());
    },

    findDuplicateGroups() {
      const songs = WLS.Storage?.getSongs() || [];
      const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9\u0B80-\u0BFF]+/g, ' ').trim();
      const map = new Map();
      songs.forEach((song) => {
        const key = norm(song.title);
        if (!key) return;
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(song);
      });
      return Array.from(map.values()).filter((group) => group.length > 1);
    },

    openDuplicateDetector() {
      const modalEl = document.getElementById('duplicateSongsModal');
      const body = document.getElementById('duplicateSongsBody');
      if (!modalEl || !body) return;
      const groups = this.findDuplicateGroups();
      if (!groups.length) {
        body.innerHTML = `<div class="text-center py-4"><i class="bi bi-check-circle-fill text-success fs-1 d-block mb-2"></i><h6 class="fw-semibold">No duplicate song titles detected!</h6><p class="small text-secondary mb-0">All ${WLS.Storage.getSongs().length} songs in your library have unique normalized titles.</p></div>`;
      } else {
        body.innerHTML = groups
          .map(
            (g) => `
            <div class="wls-card mb-2 p-3">
              <div class="small fw-bold text-primary mb-2">${WLS.escapeHtml(g[0].title)} (${g.length} copies)</div>
              <div class="d-flex flex-column gap-2">
                ${g
                  .map(
                    (s) => `
                    <div class="wls-list-row">
                      <div class="min-w-0">
                        <div class="small fw-semibold text-light text-truncate">${WLS.escapeHtml(s.title)}</div>
                        <div class="text-secondary" style="font-size:0.72rem;">${(s.stanzas || []).length} stanzas • Updated ${WLS.formatRelativeTime(s.updatedAt)}</div>
                      </div>
                      <div class="d-flex gap-1">
                        <button class="btn btn-outline-light btn-sm s2-dup-edit" data-id="${s.id}" type="button">Edit</button>
                        <button class="btn btn-outline-danger btn-sm s2-dup-del" data-id="${s.id}" type="button">Delete</button>
                      </div>
                    </div>`
                  )
                  .join('')}
              </div>
            </div>`
          )
          .join('');
        body.querySelectorAll('.s2-dup-edit').forEach((b) => {
          b.addEventListener('click', () => {
            global.bootstrap.Modal.getInstance(modalEl)?.hide();
            WLS.Editor.loadSong(b.dataset.id);
            WLS.navigateTo('editor');
          });
        });
        body.querySelectorAll('.s2-dup-del').forEach((b) => {
          b.addEventListener('click', () => {
            const s = WLS.Storage.getSongById(b.dataset.id);
            if (!s) return;
            WLS.confirmDialog('Delete Duplicate Song', `Delete "${s.title}"?`, () => {
              WLS.Storage.deleteSong(s.id);
              WLS.refreshAll();
              this.openDuplicateDetector();
            });
          });
        });
      }
      global.bootstrap.Modal.getOrCreateInstance(modalEl).show();
    },

    parseCsvLine(line) {
      const out = [];
      let cur = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
          else inQuotes = !inQuotes;
        } else if (ch === ',' && !inQuotes) {
          out.push(cur);
          cur = '';
        } else {
          cur += ch;
        }
      }
      out.push(cur);
      return out;
    },

    handleBulkImport(event) {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      const reader = new FileReader();
      reader.onload = () => {
        const text = String(reader.result || '').replace(/\r\n/g, '\n').trim();
        if (!text) { WLS.toast('File is empty.', 'warning'); return; }
        let added = 0;
        if (ext === 'csv') {
          const lines = text.split('\n').filter((l) => l.trim());
          lines.slice(1).forEach((line) => {
            const [title, category, language, tamil, tanglish] = this.parseCsvLine(line);
            if (!title || !title.trim()) return;
            const hasTa = Boolean((tamil || '').trim());
            const hasEn = Boolean((tanglish || '').trim());
            WLS.Storage.createSong({
              title: title.trim(),
              category: (category || 'Worship').trim(),
              language: (language || (hasTa && hasEn ? 'bilingual' : hasTa ? 'tamil' : 'tanglish')).trim(),
              stanzas: [
                {
                  id: `st_${Date.now()}_${added}`,
                  type: 'verse',
                  label: 'Verse 1',
                  tamil: (tamil || '').replace(/\\n/g, '\n').trim(),
                  tanglish: (tanglish || '').replace(/\\n/g, '\n').trim()
                }
              ]
            });
            added++;
          });
        } else {
          // TXT import: first line is title, blank-line separated blocks become stanzas
          const lines = text.split('\n');
          const title = lines[0].trim() || file.name.replace(/\.[^.]+$/, '');
          const blocks = lines.slice(1).join('\n').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
          const hasTamilChars = /[\u0B80-\u0BFF]/.test(text);
          const stanzas = (blocks.length ? blocks : [text]).map((blk, i) => {
            const isTa = /[\u0B80-\u0BFF]/.test(blk);
            return {
              id: `st_txt_${Date.now()}_${i}`,
              type: i === 0 ? 'chorus' : 'verse',
              label: i === 0 ? 'Chorus' : `Verse ${i}`,
              tamil: isTa ? blk : '',
              tanglish: isTa ? '' : blk
            };
          });
          WLS.Storage.createSong({
            title,
            category: 'Worship',
            language: hasTamilChars ? (stanzas.some((s) => s.tanglish) ? 'bilingual' : 'tamil') : 'tanglish',
            stanzas
          });
          added = 1;
        }
        WLS.refreshAll();
        WLS.toast(`Imported ${added} song${added === 1 ? '' : 's'} from ${ext.toUpperCase()}.`, 'success');
        this.logActivity(`Imported ${ext.toUpperCase()}`, `${added} song(s) from ${file.name}`, 'bi-file-earmark-arrow-up');
      };
      reader.readAsText(file);
    },

    exportSongsCsv() {
      const songs = WLS.Storage?.getSongs() || [];
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""').replace(/\n/g, '\\n')}"`;
      const rows = [['Title', 'Category', 'Language', 'Tamil Lyrics', 'Tanglish Lyrics'].map(esc).join(',')];
      songs.forEach((s) => {
        const ta = (s.stanzas || []).map((st) => st.tamil || '').filter(Boolean).join('\n\n');
        const tn = (s.stanzas || []).map((st) => st.tanglish || '').filter(Boolean).join('\n\n');
        rows.push([s.title, s.category, s.language, ta, tn].map(esc).join(','));
      });
      WLS.downloadFile(rows.join('\n'), `sanctuary-2-songs-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8');
      WLS.toast(`Exported ${songs.length} songs as CSV.`, 'success');
      this.logActivity('Exported CSV', `${songs.length} songs`, 'bi-filetype-csv');
    },

    exportSongsTxt() {
      const songs = WLS.Storage?.getSongs() || [];
      const body = songs
        .map((s) => {
          const stText = (s.stanzas || [])
            .map((st) => `[${st.label}]\n${[st.tamil, st.tanglish].filter(Boolean).join('\n')}`)
            .join('\n\n');
          return `=== ${s.title} (${s.category}) ===\n\n${stText}`;
        })
        .join('\n\n----------------------------------------\n\n');
      WLS.downloadFile(body, `sanctuary-2-songs-${new Date().toISOString().slice(0, 10)}.txt`, 'text/plain;charset=utf-8');
      WLS.toast(`Exported ${songs.length} songs as TXT.`, 'success');
      this.logActivity('Exported TXT', `${songs.length} songs`, 'bi-filetype-txt');
    }
  };

  WLS.SanctuaryStudio = SanctuaryStudio;

  function boot() {
    if (WLS.Storage && WLS.Storage.state) {
      SanctuaryStudio.init();
    } else {
      setTimeout(boot, 60);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 80));
  } else {
    setTimeout(boot, 80);
  }
})(window);
