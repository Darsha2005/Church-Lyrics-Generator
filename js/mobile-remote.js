/* ==========================================================================
   Worship Lyrics Studio — Mobile Remote Control & QR Pairing Manager
   Honest same-browser session control + future external WebSocket backend adapter
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});

  function generateCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < 6; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  }

  const MobileRemote = {
    pairingCode: '',

    init() {
      const existing = WLS.LiveSync?.state?.remoteSession?.pairingCode;
      this.pairingCode = existing || generateCode();

      if (WLS.LiveSync) {
        WLS.LiveSync.publishState({
          remoteSession: Object.assign({}, WLS.LiveSync.state.remoteSession, {
            pairingCode: this.pairingCode,
            pairedAt: Date.now()
          })
        });
        WLS.LiveSync.subscribeConnection((status) => this.updateStatusUI(status));
        WLS.LiveSync.subscribe((state) => this.renderSession(state));
      }

      this.bindEvents();
      this.renderQR();
      this.updateStatusUI(WLS.LiveSync?.getConnectionStatus());
    },

    getRemoteUrl() {
      try {
        return new URL(`./remote.html?pair=${encodeURIComponent(this.pairingCode)}`, global.location.href).href;
      } catch (_) {
        return `./remote.html?pair=${encodeURIComponent(this.pairingCode)}`;
      }
    },

    bindEvents() {
      document.getElementById('remRegenerateCodeBtn')?.addEventListener('click', () => {
        this.pairingCode = generateCode();
        WLS.LiveSync?.publishState({
          remoteSession: Object.assign({}, WLS.LiveSync.state.remoteSession, {
            pairingCode: this.pairingCode,
            pairedAt: Date.now()
          })
        });
        this.renderQR();
        WLS.toast(`Generated new pairing code: ${this.pairingCode}`, 'success');
      });

      document.getElementById('remDisconnectBtn')?.addEventListener('click', () => {
        this.pairingCode = generateCode();
        WLS.LiveSync?.disconnectExternalBackend();
        WLS.LiveSync?.publishState({
          remoteSession: Object.assign({}, WLS.LiveSync.state.remoteSession, {
            pairingCode: this.pairingCode,
            pairedAt: 0,
            externalConnected: false
          })
        });
        this.renderQR();
        WLS.toast('Disconnected remote session & rotated pairing code.', 'info');
      });

      document.getElementById('remOpenTabBtn')?.addEventListener('click', () => {
        WLS.LiveSync?.openRemoteWindow(this.pairingCode);
      });

      document.getElementById('remCopyUrlBtn')?.addEventListener('click', () => {
        const url = this.getRemoteUrl();
        if (global.navigator?.clipboard?.writeText) {
          global.navigator.clipboard.writeText(url).then(() => WLS.toast('Copied Remote Control URL!', 'success'));
        }
      });

      document.getElementById('remBackendConnectBtn')?.addEventListener('click', () => {
        const wsUrl = document.getElementById('remBackendWsInput')?.value.trim() || '';
        const res = WLS.LiveSync?.connectExternalBackend(wsUrl);
        if (res && !res.ok) {
          WLS.toast(res.error, 'warning');
        } else {
          WLS.toast('Connecting to WebSocket relay server...', 'info');
        }
      });

      document.getElementById('remBackendDisconnectBtn')?.addEventListener('click', () => {
        WLS.LiveSync?.disconnectExternalBackend();
        WLS.toast('Disconnected external WebSocket adapter.', 'info');
      });
    },

    renderQR() {
      const codeEl = document.getElementById('remPairingCodeBadge');
      const urlEl = document.getElementById('remPairingUrlInput');
      const qrBox = document.getElementById('remQrContainer');
      const url = this.getRemoteUrl();

      if (codeEl) codeEl.textContent = this.pairingCode;
      if (urlEl) urlEl.value = url;

      if (!qrBox) return;
      if (typeof global.qrcode === 'function') {
        try {
          const qr = global.qrcode(0, 'M');
          qr.addData(url);
          qr.make();
          qrBox.innerHTML = qr.createSvgTag({ cellSize: 5, margin: 4 });
          const svg = qrBox.querySelector('svg');
          if (svg) {
            svg.style.width = '180px';
            svg.style.height = '180px';
            svg.style.borderRadius = '12px';
            svg.style.background = '#ffffff';
          }
          return;
        } catch (_) {}
      }

      qrBox.innerHTML = `<div class="p-3 bg-dark rounded border border-secondary-subtle small text-secondary text-center">QR library offline — open URL manually:<br><code class="text-warning">${WLS.escapeHtml(url)}</code></div>`;
    },

    renderSession(state) {
      if (!state) return;
      if (state.remoteSession && state.remoteSession.pairingCode && state.remoteSession.pairingCode !== this.pairingCode) {
        this.pairingCode = state.remoteSession.pairingCode;
        this.renderQR();
      }
    },

    updateStatusUI(status) {
      if (!status) return;
      const localBadge = document.getElementById('remLocalStatusBadge');
      const extBadge = document.getElementById('remExternalStatusBadge');
      if (localBadge) {
        localBadge.className = `badge ${status.remoteConnectedLocal ? 'text-bg-success' : 'text-bg-secondary'}`;
        localBadge.textContent = status.remoteConnectedLocal
          ? 'Local Tab Remote: Connected (Same Browser)'
          : 'Local Tab Remote: Not Open';
      }
      if (extBadge) {
        extBadge.className = `badge ${status.externalBackendConnected ? 'text-bg-success' : 'text-bg-warning text-dark'}`;
        extBadge.textContent = status.externalBackendConnected
          ? 'Cross-Device Backend: Connected'
          : 'Cross-Device Backend: Not Configured (Static GitHub Pages)';
      }
    }
  };

  WLS.MobileRemote = MobileRemote;
})(window);
