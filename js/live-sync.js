/* ==========================================================================
   Worship Lyrics Studio — Real-Time Live Sync Engine
   Same-browser multi-window sync via BroadcastChannel + localStorage fallback
   Compatible with static hosting (GitHub Pages) — no backend required.
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});

  const CHANNEL_NAME = 'wls_live_sync_v1';
  const LEGACY_CHANNEL_NAME = 'wls_stage_sync';
  const STATE_KEY = 'wls_live_state_v1';
  const HEARTBEAT_KEY = 'wls_live_heartbeat_v1';
  const COMMAND_KEY = 'wls_live_cmd_v1';
  const HEARTBEAT_TTL_MS = 6500;

  function createDefaultCountdown() {
    return {
      durationSeconds: 300, // 05:00 default
      remainingSeconds: 300,
      status: 'idle', // 'idle' | 'running' | 'paused' | 'completed'
      endAt: null,
      title: 'Worship Service Begins In',
      completionMessage: 'Service Is Beginning • Praise the Lord!',
      visualAlertOnFinish: true,
      showOnProjector: false
    };
  }

  function createDefaultOverlay() {
    return {
      visible: true,
      layout: 'tamil_tanglish', // 'lyrics' | 'tamil_tanglish' | 'bible' | 'song_title' | 'announcement' | 'custom_lower_third'
      fontSize: 34,
      textColor: '#FFFFFF',
      tanglishColor: '#FACC15',
      bgOpacity: 0.72,
      bgColor: '#090b10',
      shadow: true,
      alignment: 'center',
      position: 'bottom', // 'bottom' | 'top' | 'center'
      showSongTitle: true,
      customText: ''
    };
  }

  function createDefaultChordOverlay() {
    return {
      showOnStage: 'lyrics', // 'lyrics' | 'chords_lyrics' | 'chords'
      key: '',
      originalKey: '',
      bpm: '',
      timeSig: '',
      capo: 0,
      chartText: ''
    };
  }

  function createDefaultRemoteSession() {
    return {
      pairingCode: '',
      pairedAt: 0,
      externalBackendUrl: '',
      externalConnected: false
    };
  }

  function createDefaultLiveState() {
    return {
      version: 1,
      updatedAt: Date.now(),
      contentKind: 'lyrics', // 'lyrics' | 'announcement' | 'bible' | 'countdown' | 'sermon'
      screenMode: 'live', // 'live' | 'blank' | 'clear' | 'logo'
      currentService: null,
      serviceItems: [],
      currentServiceItemIndex: -1,
      currentSongId: null,
      previousSlide: null,
      currentSlide: null,
      nextSlide: null,
      slideNumber: 0,
      totalSlides: 0,
      songTitle: 'No Song Selected',
      sectionLabel: '',
      upcomingSongTitle: '',
      deckModeLabel: 'Ready',
      currentBackground: null,
      fontZoom: 1,
      bgScrim: 0.35,
      showLowerThird: false,
      lowerThirdText: '',
      churchName: 'Grace Sanctuary',
      churchLogo: 'assets/icons/logo.svg',
      countdown: createDefaultCountdown(),
      overlay: createDefaultOverlay(),
      chordOverlay: createDefaultChordOverlay(),
      remoteSession: createDefaultRemoteSession()
    };
  }

  function computeCountdownRemaining(cd) {
    if (!cd) return 300;
    if (cd.status === 'running' && cd.endAt) {
      return Math.max(0, Math.ceil((cd.endAt - Date.now()) / 1000));
    }
    if (cd.status === 'completed') return 0;
    return Math.max(0, Number(cd.remainingSeconds ?? cd.durationSeconds ?? 300));
  }

  function safeParse(raw) {
    try {
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  const LiveSync = {
    role: 'operator',
    windowId: `win_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    channel: null,
    legacyChannel: null,
    state: createDefaultLiveState(),
    listeners: new Set(),
    connectionListeners: new Set(),
    commandListeners: new Set(),
    projectorWindow: null,
    stageWindow: null,
    overlayWindow: null,
    remoteWindow: null,
    heartbeats: { projector: 0, stage: 0, overlay: 0, remote: 0, operator: 0 },
    externalWs: null,
    externalWsConnected: false,
    heartbeatTimer: null,
    storagePollTimer: null,
    lastHandledCmdTs: 0,
    monitorTimer: null,
    initialized: false,

    init(role = 'operator') {
      this.role = role;
      this.loadStateFromStorage();
      this.loadHeartbeatsFromStorage();

      if (!this.initialized) {
        this.initialized = true;
        if (typeof global.BroadcastChannel === 'function') {
          this.channel = new global.BroadcastChannel(CHANNEL_NAME);
          this.channel.onmessage = (event) => this.handleChannelMessage(event.data);

          if (role === 'operator') {
            this.legacyChannel = new global.BroadcastChannel(LEGACY_CHANNEL_NAME);
          }
        }

        global.addEventListener('storage', (e) => {
          if (e.key === STATE_KEY && e.newValue) {
            const incoming = safeParse(e.newValue);
            if (incoming && (!this.state || incoming.updatedAt >= (this.state.updatedAt || 0))) {
              this.state = this.normalizeState(incoming);
              this.emitState();
            }
          } else if (e.key === HEARTBEAT_KEY && e.newValue) {
            const hb = safeParse(e.newValue);
            if (hb) {
              this.mergeHeartbeats(hb);
              this.emitConnectionStatus();
            }
          } else if (e.key === COMMAND_KEY && e.newValue && this.role === 'operator') {
            const cmd = safeParse(e.newValue);
            if (cmd && cmd.ts > this.lastHandledCmdTs) {
              this.lastHandledCmdTs = cmd.ts;
              this.emitCommand(cmd);
            }
          }
        });
      }

      if (role === 'operator') {
        this.startOperatorMonitor();
        this.postEnvelope({ type: 'PING', from: this.windowId, ts: Date.now() });
      } else {
        this.startDisplayHeartbeat(role);
        this.requestSync();
      }

      return this.state;
    },

    normalizeState(raw) {
      const base = createDefaultLiveState();
      const merged = Object.assign({}, base, raw || {});
      merged.countdown = Object.assign({}, createDefaultCountdown(), (raw && raw.countdown) || {});
      merged.overlay = Object.assign({}, createDefaultOverlay(), (raw && raw.overlay) || {});
      merged.chordOverlay = Object.assign({}, createDefaultChordOverlay(), (raw && raw.chordOverlay) || {});
      merged.remoteSession = Object.assign({}, createDefaultRemoteSession(), (raw && raw.remoteSession) || {});
      if (!Array.isArray(merged.serviceItems)) merged.serviceItems = [];
      return merged;
    },

    loadStateFromStorage() {
      const parsed = safeParse(localStorage.getItem(STATE_KEY));
      if (parsed) {
        this.state = this.normalizeState(parsed);
      }
      return this.state;
    },

    saveStateToStorage() {
      try {
        localStorage.setItem(STATE_KEY, JSON.stringify(this.state));
      } catch (err) {
        console.warn('LiveSync localStorage state save failed:', err);
      }
    },

    loadHeartbeatsFromStorage() {
      const parsed = safeParse(localStorage.getItem(HEARTBEAT_KEY));
      if (parsed) this.mergeHeartbeats(parsed);
    },

    mergeHeartbeats(hb) {
      ['operator', 'projector', 'stage', 'overlay', 'remote'].forEach((k) => {
        if (hb[k] && hb[k] > (this.heartbeats[k] || 0)) {
          this.heartbeats[k] = hb[k];
        }
      });
    },

    recordHeartbeat(role, ts = Date.now()) {
      this.heartbeats[role] = ts;
      try {
        const cur = safeParse(localStorage.getItem(HEARTBEAT_KEY)) || {};
        cur[role] = ts;
        localStorage.setItem(HEARTBEAT_KEY, JSON.stringify(cur));
      } catch (_) {}
      this.emitConnectionStatus();
    },

    postEnvelope(envelope) {
      if (this.channel) {
        try {
          this.channel.postMessage(envelope);
        } catch (_) {}
      }
    },

    handleChannelMessage(msg) {
      if (!msg || typeof msg !== 'object') return;
      if (msg.from === this.windowId) return;

      switch (msg.type) {
        case 'STATE_UPDATE':
          if (msg.payload) {
            this.state = this.normalizeState(msg.payload);
            this.emitState();
          }
          break;
        case 'HELLO':
          if (msg.role) {
            this.recordHeartbeat(msg.role, msg.ts || Date.now());
          }
          if (this.role === 'operator') {
            this.postEnvelope({
              type: 'STATE_UPDATE',
              from: this.windowId,
              payload: this.state
            });
          }
          break;
        case 'PING':
          if (this.role !== 'operator') {
            this.postEnvelope({
              type: 'HELLO',
              role: this.role,
              from: this.windowId,
              ts: Date.now()
            });
          }
          break;
        case 'REQUEST_SYNC':
          if (this.role === 'operator') {
            this.postEnvelope({
              type: 'STATE_UPDATE',
              from: this.windowId,
              payload: this.state
            });
          }
          break;
        case 'COMMAND':
          if (this.role === 'operator' && msg.cmd) {
            if (!msg.cmd.ts || msg.cmd.ts > this.lastHandledCmdTs) {
              this.lastHandledCmdTs = msg.cmd.ts || Date.now();
              this.emitCommand(msg.cmd);
            }
          }
          break;
        case 'GOODBYE':
          if (msg.role && this.role === 'operator') {
            this.heartbeats[msg.role] = 0;
            try {
              const cur = safeParse(localStorage.getItem(HEARTBEAT_KEY)) || {};
              cur[msg.role] = 0;
              localStorage.setItem(HEARTBEAT_KEY, JSON.stringify(cur));
            } catch (_) {}
            this.emitConnectionStatus();
          }
          break;
      }
    },

    startOperatorMonitor() {
      clearInterval(this.monitorTimer);
      this.monitorTimer = setInterval(() => {
        this.recordHeartbeat('operator');
        this.loadHeartbeatsFromStorage();
        this.postEnvelope({ type: 'PING', from: this.windowId, ts: Date.now() });
        this.emitConnectionStatus();
      }, 2200);
    },

    startDisplayHeartbeat(role) {
      const sendHello = () => {
        const now = Date.now();
        this.recordHeartbeat(role, now);
        this.postEnvelope({ type: 'HELLO', role, from: this.windowId, ts: now });
      };
      sendHello();
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = setInterval(sendHello, 2000);

      // Fast localStorage sync fallback so display tabs never miss updates if backgrounded
      clearInterval(this.storagePollTimer);
      this.storagePollTimer = setInterval(() => {
        const incoming = safeParse(localStorage.getItem(STATE_KEY));
        if (incoming && Number(incoming.updatedAt || 0) > Number(this.state?.updatedAt || 0)) {
          this.state = this.normalizeState(incoming);
          this.emitState();
        }
      }, 400);

      global.addEventListener('beforeunload', () => {
        this.postEnvelope({ type: 'GOODBYE', role, from: this.windowId, ts: Date.now() });
      });
    },

    onCommand(fn) {
      this.commandListeners.add(fn);
      return () => this.commandListeners.delete(fn);
    },

    emitCommand(cmd) {
      this.commandListeners.forEach((fn) => {
        try {
          fn(cmd);
        } catch (err) {
          console.error('LiveSync command error:', err);
        }
      });
    },

    sendCommand(action, data = {}) {
      const cmd = Object.assign({ action, ts: Date.now(), from: this.windowId }, data);
      try {
        localStorage.setItem(COMMAND_KEY, JSON.stringify(cmd));
      } catch (_) {}
      this.postEnvelope({ type: 'COMMAND', from: this.windowId, cmd });
    },

    requestSync() {
      this.loadStateFromStorage();
      this.emitState();
      this.postEnvelope({ type: 'REQUEST_SYNC', role: this.role, from: this.windowId, ts: Date.now() });
    },

    subscribe(fn) {
      this.listeners.add(fn);
      try {
        fn(this.state);
      } catch (_) {}
      return () => this.listeners.delete(fn);
    },

    subscribeConnection(fn) {
      this.connectionListeners.add(fn);
      try {
        fn(this.getConnectionStatus());
      } catch (_) {}
      return () => this.connectionListeners.delete(fn);
    },

    emitState() {
      this.listeners.forEach((fn) => {
        try {
          fn(this.state);
        } catch (err) {
          console.error('LiveSync listener error:', err);
        }
      });
    },

    emitConnectionStatus() {
      const status = this.getConnectionStatus();
      this.connectionListeners.forEach((fn) => {
        try {
          fn(status);
        } catch (_) {}
      });
    },

    getConnectionStatus() {
      const now = Date.now();
      this.loadHeartbeatsFromStorage();
      const projHandleOpen = Boolean(this.projectorWindow && !this.projectorWindow.closed);
      const stageHandleOpen = Boolean(this.stageWindow && !this.stageWindow.closed);
      const overlayHandleOpen = Boolean(this.overlayWindow && !this.overlayWindow.closed);
      const remoteHandleOpen = Boolean(this.remoteWindow && !this.remoteWindow.closed);
      const projAge = this.heartbeats.projector ? now - this.heartbeats.projector : Infinity;
      const stageAge = this.heartbeats.stage ? now - this.heartbeats.stage : Infinity;
      const overlayAge = this.heartbeats.overlay ? now - this.heartbeats.overlay : Infinity;
      const remoteAge = this.heartbeats.remote ? now - this.heartbeats.remote : Infinity;
      const opAge = this.heartbeats.operator ? now - this.heartbeats.operator : Infinity;

      return {
        broadcastSupported: typeof global.BroadcastChannel === 'function',
        operatorConnected: opAge <= HEARTBEAT_TTL_MS,
        projectorConnected: projHandleOpen || projAge <= HEARTBEAT_TTL_MS,
        stageConnected: stageHandleOpen || stageAge <= HEARTBEAT_TTL_MS,
        overlayConnected: overlayHandleOpen || overlayAge <= HEARTBEAT_TTL_MS,
        remoteConnectedLocal: remoteHandleOpen || remoteAge <= HEARTBEAT_TTL_MS,
        externalBackendConnected: Boolean(this.externalWs && this.externalWs.readyState === 1 && this.externalWsConnected),
        projectorAgeMs: projAge,
        stageAgeMs: stageAge,
        overlayAgeMs: overlayAge,
        remoteAgeMs: remoteAge
      };
    },

    publishState(partial = {}, forceBypassFreeze = false) {
      // When output is FROZEN/PAUSED, do not overwrite live slide content (operator can edit/browse freely!)
      const isFrozen = Boolean(this.state.outputFrozen && !forceBypassFreeze && partial.outputFrozen !== false);
      const next = Object.assign({}, this.state, isFrozen ? {} : partial, {
        version: (this.state.version || 0) + 1,
        updatedAt: Date.now()
      });
      if (partial.outputFrozen !== undefined) next.outputFrozen = Boolean(partial.outputFrozen);
      if (partial.projectionConfig) next.projectionConfig = Object.assign({}, this.state.projectionConfig || {}, partial.projectionConfig);
      if (!isFrozen) {
        if (partial.countdown) next.countdown = Object.assign({}, this.state.countdown, partial.countdown);
        if (partial.overlay) next.overlay = Object.assign({}, this.state.overlay, partial.overlay);
        if (partial.chordOverlay) next.chordOverlay = Object.assign({}, this.state.chordOverlay, partial.chordOverlay);
        if (partial.remoteSession) next.remoteSession = Object.assign({}, this.state.remoteSession, partial.remoteSession);
      }
      if (WLS.Storage && WLS.Storage.state) {
        const settings = WLS.Storage.getSettings();
        next.churchName = next.churchName || settings.churchName || 'Grace Sanctuary';
        next.churchLogo = next.churchLogo || settings.logo || 'assets/icons/logo.svg';
      }

      this.state = next;
      this.saveStateToStorage();
      this.postEnvelope({
        type: 'STATE_UPDATE',
        from: this.windowId,
        payload: this.state
      });
      this.sendExternalSocket({ type: 'STATE_UPDATE', payload: this.state });

      // Mirror basic slide state to legacy BroadcastChannel so any legacy popout stays updated too
      if (this.legacyChannel && next.currentSlide) {
        try {
          this.legacyChannel.postMessage({
            slide: next.currentSlide,
            mode: next.screenMode === 'blank' ? 'blackout' : next.screenMode,
            fontZoom: next.fontZoom,
            bgScrim: next.bgScrim,
            showLowerThird: next.showLowerThird,
            lowerThirdText: next.lowerThirdText,
            churchName: next.churchName,
            churchLogo: next.churchLogo
          });
        } catch (_) {}
      }

      this.emitState();
      return this.state;
    },

    publishCountdown(partialCountdown = {}, extra = {}) {
      return this.publishState(
        Object.assign({}, extra, {
          countdown: Object.assign({}, this.state.countdown, partialCountdown)
        })
      );
    },

    setScreenMode(mode) {
      const normalized = mode === 'blackout' ? 'blank' : mode;
      return this.publishState({ screenMode: normalized });
    },

    restoreScreen() {
      const countdown = Object.assign({}, this.state.countdown, { showOnProjector: false });
      return this.publishState({
        screenMode: 'live',
        countdown
      });
    },

    openProjectorWindow() {
      // Ensure operator pushes current active slide before/when opening display
      if (WLS.Presentation && typeof WLS.Presentation.broadcastToPopout === 'function' && WLS.Presentation.slides?.length && !this.state.currentSlide) {
        try { WLS.Presentation.broadcastToPopout(true); } catch (_) {}
      }

      if (this.projectorWindow && !this.projectorWindow.closed) {
        this.projectorWindow.focus();
        this.publishState({});
        this._placeOnExternalScreen(this.projectorWindow, 'Projector');
        return this.projectorWindow;
      }

      // Reuse cached external monitor bounds so window opens directly on Monitor 2
      let extBounds = null;
      try { extBounds = JSON.parse(localStorage.getItem('s2_external_screen_v1') || 'null'); } catch (_) {}
      const feat = extBounds
        ? `popup=yes,left=${Math.round(extBounds.left)},top=${Math.round(extBounds.top)},width=${Math.round(extBounds.width)},height=${Math.round(extBounds.height)},menubar=no,toolbar=no,location=no,status=no,resizable=yes`
        : 'popup=yes,width=1280,height=720,menubar=no,toolbar=no,location=no,status=no,resizable=yes';
      const win = global.open('./projector.html', 'WLS_Projector_Window', feat);
      if (!win) {
        if (WLS.toast) {
          WLS.toast('Pop-up blocked! Allow pop-ups for this site in your browser address bar, then click Projector Display again.', 'warning');
        }
        return null;
      }
      this.projectorWindow = win;
      setTimeout(() => {
        this.saveStateToStorage();
        this.postEnvelope({ type: 'STATE_UPDATE', from: this.windowId, payload: this.state });
        this.emitConnectionStatus();
      }, 250);

      // Automatically move & resize onto connected external monitor if browser exposes Multi-Screen API
      this._placeOnExternalScreen(win, 'Projector');
      return win;
    },

    async _placeOnExternalScreen(win, label = 'Display') {
      try {
        if (typeof global.getScreenDetails === 'function') {
          const details = await global.getScreenDetails();
          const screens = Array.from(details.screens || []);
          const ext = screens.find((s) => !s.isPrimary) || null;
          if (ext && win && !win.closed) {
            const bounds = {
              left: ext.availLeft ?? ext.left ?? 0,
              top: ext.availTop ?? ext.top ?? 0,
              width: ext.availWidth ?? ext.width ?? 1920,
              height: ext.availHeight ?? ext.height ?? 1080
            };
            try { localStorage.setItem('s2_external_screen_v1', JSON.stringify(bounds)); } catch (_) {}
            try {
              win.moveTo(bounds.left, bounds.top);
              win.resizeTo(bounds.width, bounds.height);
            } catch (_) {}
            try {
              // Attempt direct fullscreen on the external screen (Chrome/Edge Multi-Screen API)
              if (win.document && win.document.documentElement && typeof win.document.documentElement.requestFullscreen === 'function') {
                win.document.documentElement.requestFullscreen({ screen: ext }).catch(() => {});
              }
            } catch (_) {}
            WLS.toast(`${label} sent to external monitor (${ext.width}×${ext.height})! Press F if not fullscreen.`, 'success');
            return true;
          } else if (screens.length <= 1) {
            WLS.toast(`Only 1 display detected by browser. Check OS Display Settings (Extend Mode) or drag the ${label} window to your monitor and press F.`, 'info');
            return false;
          }
        }
      } catch (_) {
        // Permission denied or unsupported (Safari/Firefox) — show clear manual drag guide
      }
      WLS.toast(`${label} window opened. Drag it to your connected monitor & press F for Fullscreen.`, 'info');
      return false;
    },

    openStageWindow() {
      if (this.stageWindow && !this.stageWindow.closed) {
        this.stageWindow.focus();
        this.publishState({});
        return this.stageWindow;
      }
      // Open Stage Confidence Monitor in its own dedicated browser TAB
      const win = global.open('./stage.html', 'WLS_Stage_Tab');
      if (!win) {
        if (WLS.toast) {
          WLS.toast('Pop-up blocked! Allow pop-ups or open stage.html manually in a new tab.', 'warning');
        }
        return null;
      }
      this.stageWindow = win;
      setTimeout(() => {
        this.saveStateToStorage();
        this.postEnvelope({ type: 'STATE_UPDATE', from: this.windowId, payload: this.state });
        this.emitConnectionStatus();
      }, 250);
      return win;
    },

    openOverlayWindow() {
      if (this.overlayWindow && !this.overlayWindow.closed) {
        this.overlayWindow.focus();
        this.publishState({});
        return this.overlayWindow;
      }
      const win = global.open('./overlay.html', 'WLS_OBS_Overlay_Tab');
      if (!win) {
        if (WLS.toast) WLS.toast('Pop-up blocked! Open overlay.html manually or copy URL into OBS.', 'warning');
        return null;
      }
      this.overlayWindow = win;
      setTimeout(() => {
        this.saveStateToStorage();
        this.postEnvelope({ type: 'STATE_UPDATE', from: this.windowId, payload: this.state });
        this.emitConnectionStatus();
      }, 250);
      return win;
    },

    openRemoteWindow(pairingCode = '') {
      const suffix = pairingCode ? `?pair=${encodeURIComponent(pairingCode)}` : '';
      const win = global.open(`./remote.html${suffix}`, 'WLS_Remote_Tab');
      if (!win) {
        if (WLS.toast) WLS.toast('Pop-up blocked! Open remote.html manually.', 'warning');
        return null;
      }
      this.remoteWindow = win;
      setTimeout(() => {
        this.saveStateToStorage();
        this.postEnvelope({ type: 'STATE_UPDATE', from: this.windowId, payload: this.state });
        this.emitConnectionStatus();
      }, 250);
      return win;
    },

    /* Honest optional external WebSocket transport adapter — never simulates fake connections */
    connectExternalBackend(wsUrl) {
      this.disconnectExternalBackend();
      if (!wsUrl || !/^wss?:\/\//i.test(wsUrl.trim())) {
        return { ok: false, error: 'Enter a valid ws:// or wss:// WebSocket server URL.' };
      }
      try {
        const ws = new global.WebSocket(wsUrl.trim());
        this.externalWs = ws;
        this.externalWsConnected = false;
        this.publishState({
          remoteSession: Object.assign({}, this.state.remoteSession, {
            externalBackendUrl: wsUrl.trim(),
            externalConnected: false
          })
        });

        ws.addEventListener('open', () => {
          this.externalWsConnected = true;
          this.publishState({
            remoteSession: Object.assign({}, this.state.remoteSession, {
              externalBackendUrl: wsUrl.trim(),
              externalConnected: true
            })
          });
          this.emitConnectionStatus();
        });
        ws.addEventListener('message', (ev) => {
          const msg = safeParse(ev.data);
          if (!msg) return;
          if (msg.type === 'COMMAND' && this.role === 'operator' && msg.cmd) {
            this.emitCommand(msg.cmd);
          } else if (msg.type === 'STATE_UPDATE' && this.role !== 'operator' && msg.payload) {
            this.state = this.normalizeState(msg.payload);
            this.emitState();
          }
        });
        ws.addEventListener('close', () => {
          this.externalWsConnected = false;
          this.publishState({
            remoteSession: Object.assign({}, this.state.remoteSession, { externalConnected: false })
          });
          this.emitConnectionStatus();
        });
        ws.addEventListener('error', () => {
          this.externalWsConnected = false;
          this.emitConnectionStatus();
        });
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err.message || 'WebSocket connection failed' };
      }
    },

    disconnectExternalBackend() {
      if (this.externalWs) {
        try {
          this.externalWs.close();
        } catch (_) {}
      }
      this.externalWs = null;
      this.externalWsConnected = false;
      this.emitConnectionStatus();
    },

    sendExternalSocket(msg) {
      if (this.externalWs && this.externalWs.readyState === 1) {
        try {
          this.externalWs.send(JSON.stringify(msg));
        } catch (_) {}
      }
    },

    forceResync() {
      this.saveStateToStorage();
      this.postEnvelope({
        type: 'STATE_UPDATE',
        from: this.windowId,
        payload: this.state
      });
      this.postEnvelope({ type: 'PING', from: this.windowId, ts: Date.now() });
      this.emitState();
    },

    computeCountdownRemaining
  };

  WLS.LiveSync = LiveSync;
})(window);
