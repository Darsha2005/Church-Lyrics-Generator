/* ==========================================================================
   SANCTUARY 2.0 — Professional Dual-Monitor Projection Engine
   Real Multi-Screen Display Detection • Disconnect/Reconnect Handling
   Independent Lifecycle • Freeze/Pause • Projection Settings • Wake Lock
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});

  const SETTINGS_KEY = 's2_proj_settings_v1';
  const EXT_BOUNDS_KEY = 's2_external_screen_v1';

  const DEFAULT_SETTINGS = {
    enabled: true,
    targetDisplayKey: 'auto-external', // 'auto-external' | display key
    aspectRatio: '16:9', // '16:9' | '4:3' | 'fill'
    marginsPx: 44,
    transition: 'fade', // 'fade' | 'rise' | 'dissolve' | 'cut'
    showMeta: true,
    autoReconnect: true,
    autoFullscreen: true,
    blackoutShortcut: 'b',
    keepAwake: true
  };

  function readJson(key, fallback) {
    try {
      const v = JSON.parse(localStorage.getItem(key) || 'null');
      return v && typeof v === 'object' ? v : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJson(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
  }

  const ProjectionEngine = {
    settings: Object.assign({}, DEFAULT_SETTINGS),
    displays: [],
    screenDetailsObj: null,
    lastExternalCount: 0,
    isPaused: false,
    frozenSnapshot: null,
    wakeLock: null,
    apiSupported: typeof global.getScreenDetails === 'function',
    permissionState: 'unknown', // 'unknown' | 'granted' | 'denied' | 'unsupported'
    disconnectedAlert: false,

    init() {
      this.settings = Object.assign({}, DEFAULT_SETTINGS, readJson(SETTINGS_KEY, {}));
      if (!this.apiSupported) this.permissionState = 'unsupported';

      // Sync settings into LiveSync state immediately so projector.html picks them up
      if (WLS.LiveSync) {
        WLS.LiveSync.publishState({
          projectionConfig: Object.assign({}, this.settings),
          outputFrozen: false
        });
        WLS.LiveSync.subscribeConnection(() => this.renderStatus());
      }

      this.bindUI();
      this.loadSettingsToForm();
      this.renderDisplays();
      this.renderStatus();

      // Re-check displays gracefully if permission was already granted previously
      if (global.navigator?.permissions?.query) {
        global.navigator.permissions
          .query({ name: 'window-management' })
          .then((status) => {
            this.permissionState = status.state;
            if (status.state === 'granted') {
              this.detectDisplays(true);
            }
            status.onchange = () => {
              this.permissionState = status.state;
              this.renderDisplays();
            };
          })
          .catch(() => {});
      }

      // Keyboard shortcut for blackout (user-configurable)
      document.addEventListener('keydown', (e) => {
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
        const shortcut = String(this.settings.blackoutShortcut || 'b').toLowerCase();
        if (e.key.toLowerCase() === shortcut && !e.metaKey && !e.ctrlKey && !e.altKey) {
          // Avoid double-triggering on views that already handle 'b' explicitly
          if (document.getElementById('view-dual-screen')?.classList.contains('active')) {
            e.preventDefault();
            this.toggleBlackout();
          }
        }
      });

      if (this.settings.keepAwake) {
        this.requestWakeLock();
      }
      document.addEventListener('visibilitychange', () => {
        // Re-acquire wake lock safely when returning to operator tab — NEVER close or touch projector!
        if (document.visibilityState === 'visible' && this.settings.keepAwake) {
          this.requestWakeLock();
        }
      });
    },

    /* -------------------- Real Display Detection -------------------- */
    async detectDisplays(silent = false) {
      if (typeof global.getScreenDetails !== 'function') {
        this.permissionState = 'unsupported';
        this.displays = [
          {
            key: 'fallback-primary',
            label: 'Current Browser Screen',
            width: global.screen?.width || 1280,
            height: global.screen?.height || 720,
            availLeft: global.screen?.availLeft || 0,
            availTop: global.screen?.availTop || 0,
            availWidth: global.screen?.availWidth || 1280,
            availHeight: global.screen?.availHeight || 720,
            dpr: global.devicePixelRatio || 1,
            isPrimary: true,
            connected: true
          }
        ];
        if (!silent) {
          WLS.toast('Multi-Screen API is not supported in this browser. Use Google Chrome or Edge for automatic external monitor placement.', 'warning');
        }
        this.renderDisplays();
        return this.displays;
      }

      try {
        const details = await global.getScreenDetails();
        this.permissionState = 'granted';
        if (this.screenDetailsObj !== details) {
          this.screenDetailsObj = details;
          details.addEventListener('screenschange', () => this.handleScreensChange());
        }
        this.updateDisplaysFromDetails(details, silent);
      } catch (err) {
        this.permissionState = 'denied';
        if (!silent) {
          WLS.toast('Display permission denied. Allow "Window placement" in Chrome site settings to detect external monitors.', 'warning');
        }
        this.renderDisplays();
      }
      return this.displays;
    },

    updateDisplaysFromDetails(details, silent = false) {
      const rawScreens = Array.from(details?.screens || []);
      const prevExtCount = this.lastExternalCount;

      this.displays = rawScreens.map((s, idx) => {
        const key = `${s.isPrimary ? 'primary' : 'ext'}_${s.width}x${s.height}_${s.left}_${s.top}`;
        return {
          key,
          label: s.label || (s.isPrimary ? 'Primary Display' : `External Display ${idx}`),
          width: s.width,
          height: s.height,
          left: s.left,
          top: s.top,
          availLeft: s.availLeft ?? s.left ?? 0,
          availTop: s.availTop ?? s.top ?? 0,
          availWidth: s.availWidth ?? s.width ?? 1920,
          availHeight: s.availHeight ?? s.height ?? 1080,
          dpr: s.devicePixelRatio || 1,
          isPrimary: Boolean(s.isPrimary),
          connected: true,
          raw: s
        };
      });

      const extDisplays = this.displays.filter((d) => !d.isPrimary);
      this.lastExternalCount = extDisplays.length;

      // Save chosen/external bounds for instant popup placement
      const target = this.getTargetDisplay();
      if (target && !target.isPrimary) {
        writeJson(EXT_BOUNDS_KEY, {
          key: target.key,
          left: target.availLeft,
          top: target.availTop,
          width: target.availWidth,
          height: target.availHeight,
          label: target.label
        });
      }

      // Disconnect detection
      if (prevExtCount > 0 && extDisplays.length === 0) {
        this.disconnectedAlert = true;
        WLS.toast('External monitor disconnected! Presentation state is preserved safely.', 'warning');
        this.renderDisconnectBanner();
      } else if (extDisplays.length > 0 && this.disconnectedAlert) {
        this.disconnectedAlert = false;
        this.renderDisconnectBanner();
        WLS.toast(`External monitor reconnected (${extDisplays[0].label} • ${extDisplays[0].width}×${extDisplays[0].height})!`, 'success');
        if (this.settings.autoReconnect) {
          this.repositionProjectorToTarget();
        }
      } else if (!silent) {
        WLS.toast(`Detected ${this.displays.length} display${this.displays.length === 1 ? '' : 's'} (${extDisplays.length} external).`, 'success');
      }

      this.renderDisplays();
    },

    handleScreensChange() {
      if (this.screenDetailsObj) {
        this.updateDisplaysFromDetails(this.screenDetailsObj, true);
      }
    },

    getTargetDisplay() {
      if (!this.displays.length) return null;
      if (this.settings.targetDisplayKey && this.settings.targetDisplayKey !== 'auto-external') {
        const match = this.displays.find((d) => d.key === this.settings.targetDisplayKey);
        if (match) return match;
      }
      // Prefer external display (NEVER accidentally pick MacBook primary if an external monitor exists!)
      return this.displays.find((d) => !d.isPrimary) || null;
    },

    async repositionProjectorToTarget() {
      const win = WLS.LiveSync?.projectorWindow;
      const target = this.getTargetDisplay();
      if (!win || win.closed || !target) return false;
      try {
        win.moveTo(target.availLeft, target.availTop);
        win.resizeTo(target.availWidth, target.availHeight);
        if (this.settings.autoFullscreen && target.raw && win.document?.documentElement?.requestFullscreen) {
          await win.document.documentElement.requestFullscreen({ screen: target.raw }).catch(() => {});
        }
        return true;
      } catch (_) {
        return false;
      }
    },

    /* -------------------- Launch / Controls / Freeze / Stop -------------------- */
    launchProjector() {
      if (!this.settings.enabled) {
        WLS.toast('Projection is disabled in Projection Settings. Enable it first.', 'warning');
        return null;
      }
      // Push latest settings before launching
      WLS.LiveSync?.publishState({
        projectionConfig: Object.assign({}, this.settings),
        outputFrozen: this.isPaused
      });
      const win = WLS.LiveSync?.openProjectorWindow();
      this.renderStatus();
      return win;
    },

    stopProjection() {
      const win = WLS.LiveSync?.projectorWindow;
      if (win && !win.closed) {
        try { win.close(); } catch (_) {}
      }
      if (WLS.LiveSync) {
        WLS.LiveSync.projectorWindow = null;
        WLS.LiveSync.emitConnectionStatus?.();
      }
      WLS.toast('Projection window stopped explicitly.', 'info');
      this.renderStatus();
    },

    pauseOutput() {
      this.isPaused = true;
      this.frozenSnapshot = WLS.LiveSync?.state ? JSON.parse(JSON.stringify(WLS.LiveSync.state)) : null;
      WLS.LiveSync?.publishState({ outputFrozen: true }, true);
      WLS.toast('Output FROZEN on projector — you can browse/edit freely on MacBook.', 'warning');
      this.renderStatus();
    },

    resumeOutput() {
      this.isPaused = false;
      this.frozenSnapshot = null;
      WLS.LiveSync?.publishState({ outputFrozen: false }, true);
      WLS.toast('Output RESUMED live sync to projector.', 'success');
      this.renderStatus();
    },

    toggleBlackout() {
      const cur = WLS.LiveSync?.state?.screenMode;
      const next = cur === 'blank' || cur === 'blackout' ? 'live' : 'blank';
      WLS.LiveSync?.publishState({ screenMode: next }, true);
      WLS.toast(next === 'blank' ? 'BLACKOUT active on projector.' : 'Live slide restored.', next === 'blank' ? 'warning' : 'success');
      this.renderStatus();
    },

    emergencyBlank() {
      this.isPaused = false;
      WLS.LiveSync?.publishState({ screenMode: 'blank', outputFrozen: false }, true);
      WLS.toast('Emergency blank screen activated.', 'danger');
      this.renderStatus();
    },

    restoreLive() {
      this.isPaused = false;
      WLS.LiveSync?.publishState({
        screenMode: 'live',
        outputFrozen: false,
        countdown: Object.assign({}, WLS.LiveSync.state?.countdown || {}, { showOnProjector: false })
      }, true);
      WLS.toast('Restored live slide on projector.', 'success');
      this.renderStatus();
    },

    async requestWakeLock() {
      try {
        if (global.navigator?.wakeLock?.request && document.visibilityState === 'visible') {
          this.wakeLock = await global.navigator.wakeLock.request('screen');
          this.wakeLock.addEventListener?.('release', () => { this.wakeLock = null; this.renderStatus(); });
          this.renderStatus();
        }
      } catch (_) {}
    },

    releaseWakeLock() {
      if (this.wakeLock) {
        try { this.wakeLock.release(); } catch (_) {}
        this.wakeLock = null;
      }
      this.renderStatus();
    },

    /* -------------------- Settings Persistence -------------------- */
    saveSettings(patch) {
      this.settings = Object.assign({}, this.settings, patch);
      writeJson(SETTINGS_KEY, this.settings);
      if (this.settings.keepAwake) this.requestWakeLock();
      else this.releaseWakeLock();
      WLS.LiveSync?.publishState({ projectionConfig: Object.assign({}, this.settings) }, true);
      this.renderStatus();
    },

    loadSettingsToForm() {
      const s = this.settings;
      const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
      const setCk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = Boolean(v); };

      setCk('peEnabledCheck', s.enabled);
      set('peAspectSelect', s.aspectRatio);
      set('peMarginsRange', s.marginsPx);
      const mLbl = document.getElementById('peMarginsVal');
      if (mLbl) mLbl.textContent = `${s.marginsPx}px`;
      set('peTransitionSelect', s.transition);
      setCk('peShowMetaCheck', s.showMeta);
      setCk('peAutoReconnectCheck', s.autoReconnect);
      setCk('peAutoFsCheck', s.autoFullscreen);
      setCk('peKeepAwakeCheck', s.keepAwake);
      set('peBlackoutKeyInput', s.blackoutShortcut);
    },

    bindUI() {
      document.getElementById('peDetectDisplaysBtn')?.addEventListener('click', () => this.detectDisplays(false));
      document.getElementById('peLaunchBtn')?.addEventListener('click', () => this.launchProjector());
      document.getElementById('peStopBtn')?.addEventListener('click', () => {
        WLS.confirmDialog('Stop Projection Window', 'Close the independent external projector window? Your current slide and song remain saved.', () => this.stopProjection());
      });
      document.getElementById('pePauseBtn')?.addEventListener('click', () => this.pauseOutput());
      document.getElementById('peResumeBtn')?.addEventListener('click', () => this.resumeOutput());
      document.getElementById('peBlackoutBtn')?.addEventListener('click', () => this.toggleBlackout());
      document.getElementById('peEmergencyBtn')?.addEventListener('click', () => this.emergencyBlank());
      document.getElementById('peRestoreBtn')?.addEventListener('click', () => this.restoreLive());
      document.getElementById('peClearBtn')?.addEventListener('click', () => {
        WLS.LiveSync?.publishState({ screenMode: 'clear' }, true);
        WLS.toast('Cleared lyrics text on projector.', 'info');
      });

      document.getElementById('peTargetDisplaySelect')?.addEventListener('change', (e) => {
        this.saveSettings({ targetDisplayKey: e.target.value });
        this.renderDisplays();
      });
      document.getElementById('peEnabledCheck')?.addEventListener('change', (e) => this.saveSettings({ enabled: e.target.checked }));
      document.getElementById('peAspectSelect')?.addEventListener('change', (e) => this.saveSettings({ aspectRatio: e.target.value }));
      document.getElementById('peMarginsRange')?.addEventListener('input', (e) => {
        const v = Number(e.target.value) || 0;
        const mLbl = document.getElementById('peMarginsVal');
        if (mLbl) mLbl.textContent = `${v}px`;
        this.saveSettings({ marginsPx: v });
      });
      document.getElementById('peTransitionSelect')?.addEventListener('change', (e) => {
        this.saveSettings({ transition: e.target.value });
        try { localStorage.setItem('s2_proj_transition', e.target.value); } catch (_) {}
      });
      document.getElementById('peShowMetaCheck')?.addEventListener('change', (e) => {
        this.saveSettings({ showMeta: e.target.checked });
        try { localStorage.setItem('s2_proj_show_meta', e.target.checked ? '1' : '0'); } catch (_) {}
      });
      document.getElementById('peAutoReconnectCheck')?.addEventListener('change', (e) => this.saveSettings({ autoReconnect: e.target.checked }));
      document.getElementById('peAutoFsCheck')?.addEventListener('change', (e) => this.saveSettings({ autoFullscreen: e.target.checked }));
      document.getElementById('peKeepAwakeCheck')?.addEventListener('change', (e) => this.saveSettings({ keepAwake: e.target.checked }));
      document.getElementById('peBlackoutKeyInput')?.addEventListener('input', (e) => {
        const k = String(e.target.value || 'b').trim().slice(0, 1).toLowerCase() || 'b';
        this.saveSettings({ blackoutShortcut: k });
      });
    },

    renderDisconnectBanner() {
      const b = document.getElementById('peDisconnectBanner');
      if (b) b.classList.toggle('d-none', !this.disconnectedAlert);
    },

    renderDisplays() {
      const sel = document.getElementById('peTargetDisplaySelect');
      const cards = document.getElementById('peDisplaysList');
      const permBadge = document.getElementById('pePermissionBadge');

      if (permBadge) {
        const map = {
          granted: ['text-bg-success', 'Multi-Screen Ready'],
          denied: ['text-bg-warning text-dark', 'Permission Needed'],
          unsupported: ['text-bg-secondary', 'Browser Unsupported (Use Chrome/Edge)'],
          unknown: ['text-bg-dark border border-secondary-subtle', 'Click Detect Displays']
        };
        const [cls, txt] = map[this.permissionState] || map.unknown;
        permBadge.className = `badge ${cls}`;
        permBadge.textContent = txt;
      }

      if (sel) {
        const opts = ['<option value="auto-external">Auto External Display (Recommended)</option>'];
        this.displays.forEach((d) => {
          opts.push(`<option value="${WLS.escapeHtml(d.key)}" ${this.settings.targetDisplayKey === d.key ? 'selected' : ''}>${WLS.escapeHtml(d.label)} — ${d.width}×${d.height} (${d.isPrimary ? 'Primary' : 'External'})</option>`);
        });
        sel.innerHTML = opts.join('');
      }

      if (cards) {
        if (!this.displays.length) {
          cards.innerHTML = `<div class="small text-secondary py-2">No display list queried yet. Click <strong>Detect Displays</strong> to read actual connected monitors from your OS (requires Chrome/Edge permission).</div>`;
          return;
        }
        const target = this.getTargetDisplay();
        cards.innerHTML = this.displays
          .map((d) => {
            const isTarget = target && target.key === d.key;
            return `
              <div class="wls-list-row mb-2 ${isTarget ? 'border-warning' : ''}">
                <div class="min-w-0">
                  <div class="d-flex align-items-center gap-2">
                    <i class="bi ${d.isPrimary ? 'bi-laptop' : 'bi-display'} text-primary"></i>
                    <span class="fw-semibold small text-light text-truncate">${WLS.escapeHtml(d.label)}</span>
                    <span class="badge ${d.isPrimary ? 'text-bg-secondary' : 'text-bg-success'}" style="font-size:0.62rem;">${d.isPrimary ? 'Primary' : 'External'}</span>
                    ${isTarget ? '<span class="badge text-bg-warning text-dark" style="font-size:0.62rem;">Target</span>' : ''}
                  </div>
                  <div class="text-secondary font-monospace mt-1" style="font-size:0.72rem;">${d.width}×${d.height} @ ${d.dpr}x • pos (${d.left ?? 0}, ${d.top ?? 0})</div>
                </div>
                <button class="btn ${isTarget ? 'btn-primary' : 'btn-outline-secondary'} btn-sm" data-pick-disp="${WLS.escapeHtml(d.key)}" type="button">${isTarget ? 'Selected' : 'Use'}</button>
              </div>`;
          })
          .join('');

        cards.querySelectorAll('[data-pick-disp]').forEach((btn) => {
          btn.addEventListener('click', () => {
            this.saveSettings({ targetDisplayKey: btn.dataset.pickDisp });
            this.renderDisplays();
          });
        });
      }
    },

    renderStatus() {
      const conn = WLS.LiveSync?.getConnectionStatus ? WLS.LiveSync.getConnectionStatus() : {};
      const statePill = document.getElementById('peOutputStatusPill');
      const freezeBadge = document.getElementById('peFreezeBadge');
      const wakeBadge = document.getElementById('peWakeBadge');
      const pauseBtn = document.getElementById('pePauseBtn');
      const resumeBtn = document.getElementById('peResumeBtn');

      if (statePill) {
        const alive = Boolean(conn.projectorConnected || (WLS.LiveSync?.projectorWindow && !WLS.LiveSync.projectorWindow.closed));
        statePill.className = `badge ${alive ? 'text-bg-success' : 'text-bg-secondary'}`;
        statePill.textContent = alive ? 'Projector Window LIVE' : 'Projector Window Closed';
      }
      if (freezeBadge) freezeBadge.classList.toggle('d-none', !this.isPaused);
      if (pauseBtn) pauseBtn.classList.toggle('d-none', this.isPaused);
      if (resumeBtn) resumeBtn.classList.toggle('d-none', !this.isPaused);
      if (wakeBadge) {
        wakeBadge.textContent = this.wakeLock ? 'Wake Lock Active' : 'Wake Lock Off';
        wakeBadge.className = `badge ${this.wakeLock ? 'text-bg-info text-dark' : 'text-bg-dark border border-secondary-subtle'}`;
      }
    }
  };

  WLS.ProjectionEngine = ProjectionEngine;
})(window);
