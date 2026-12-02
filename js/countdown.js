/* ==========================================================================
   Worship Lyrics Studio — Five-Minute Pre-Service Countdown System
   Default 05:00 • Synchronized across Operator, Projector & Stage Monitor
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});

  const Countdown = {
    tickTimer: null,
    stageObserver: null,

    init() {
      this.bindEvents();
      this.setupObserver();

      const state = WLS.LiveSync.state;
      this.syncInputsFromState(state.countdown);
      WLS.LiveSync.subscribe((liveState) => this.renderFromLiveState(liveState));

      this.tickTimer = setInterval(() => this.tick(), 200);
      this.renderFromLiveState(state);
    },

    setupObserver() {
      if (typeof ResizeObserver === 'undefined') return;
      this.stageObserver = new ResizeObserver((entries) => {
        entries.forEach((entry) => {
          const content = entry.target.querySelector('.wls-slide-content') || entry.target;
          WLS.Formatter.scaleVirtualSlide(content);
        });
      });
      const stage = document.getElementById('cdPreviewStage');
      if (stage) this.stageObserver.observe(stage);
    },

    bindEvents() {
      document.getElementById('cdStartBtn')?.addEventListener('click', () => this.start());
      document.getElementById('cdPauseBtn')?.addEventListener('click', () => this.pause());
      document.getElementById('cdResumeBtn')?.addEventListener('click', () => this.resume());
      document.getElementById('cdResetBtn')?.addEventListener('click', () => this.reset());

      document.getElementById('cdShowProjectorBtn')?.addEventListener('click', () => {
        const cd = WLS.LiveSync.state.countdown;
        WLS.LiveSync.publishCountdown(
          { showOnProjector: !cd.showOnProjector },
          { screenMode: 'live' }
        );
      });

      document.getElementById('cdExitProjectorBtn')?.addEventListener('click', () => {
        WLS.LiveSync.restoreScreen();
      });

      document.getElementById('cdOpenProjectorBtn')?.addEventListener('click', () => {
        WLS.LiveSync.openProjectorWindow();
      });

      document.getElementById('cdApplyDurationBtn')?.addEventListener('click', () => {
        const mins = Math.max(0, Math.min(180, Number(document.getElementById('cdMinInput')?.value || 0)));
        const secs = Math.max(0, Math.min(59, Number(document.getElementById('cdSecInput')?.value || 0)));
        const total = Math.max(1, mins * 60 + secs);
        this.setDuration(total);
      });

      document.querySelectorAll('.cd-preset-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const secs = Number(btn.dataset.seconds || 300);
          this.setDuration(secs);
        });
      });

      document.getElementById('cdTitleInput')?.addEventListener('input', (e) => {
        WLS.LiveSync.publishCountdown({ title: e.target.value });
      });

      document.getElementById('cdCompletionMsgInput')?.addEventListener('input', (e) => {
        WLS.LiveSync.publishCountdown({ completionMessage: e.target.value });
      });

      document.getElementById('cdVisualAlertCheck')?.addEventListener('change', (e) => {
        WLS.LiveSync.publishCountdown({ visualAlertOnFinish: e.target.checked });
      });

      // Quick Launch Countdown button from Live Control & Presentation Studio
      document.getElementById('liveQuickCountdownBtn')?.addEventListener('click', () => {
        WLS.LiveSync.publishCountdown({ showOnProjector: true }, { screenMode: 'live' });
        if (WLS.LiveSync.state.countdown.status === 'idle') {
          this.start(true);
        }
        WLS.toast('5-Minute Countdown displayed on Projector.', 'info');
      });
    },

    syncInputsFromState(cd) {
      if (!cd) return;
      const mins = Math.floor((cd.durationSeconds || 300) / 60);
      const secs = (cd.durationSeconds || 300) % 60;
      const minEl = document.getElementById('cdMinInput');
      const secEl = document.getElementById('cdSecInput');
      const titleEl = document.getElementById('cdTitleInput');
      const compEl = document.getElementById('cdCompletionMsgInput');
      const alertEl = document.getElementById('cdVisualAlertCheck');

      if (minEl && document.activeElement !== minEl) minEl.value = String(mins);
      if (secEl && document.activeElement !== secEl) secEl.value = String(secs);
      if (titleEl && document.activeElement !== titleEl) titleEl.value = cd.title || 'Worship Service Begins In';
      if (compEl && document.activeElement !== compEl) compEl.value = cd.completionMessage || 'Service Is Beginning • Praise the Lord!';
      if (alertEl) alertEl.checked = cd.visualAlertOnFinish !== false;
    },

    setDuration(totalSeconds) {
      const clamped = Math.max(1, Number(totalSeconds) || 300);
      WLS.LiveSync.publishCountdown({
        durationSeconds: clamped,
        remainingSeconds: clamped,
        status: 'idle',
        endAt: null
      });
      this.syncInputsFromState(WLS.LiveSync.state.countdown);
    },

    start(keepProjectorSetting = false) {
      const cd = WLS.LiveSync.state.countdown;
      const baseRemaining = cd.status === 'completed' || cd.remainingSeconds <= 0
        ? (cd.durationSeconds || 300)
        : (cd.remainingSeconds || cd.durationSeconds || 300);
      const endAt = Date.now() + baseRemaining * 1000;
      const showProj = keepProjectorSetting ? true : cd.showOnProjector;

      WLS.LiveSync.publishCountdown({
        remainingSeconds: baseRemaining,
        status: 'running',
        endAt,
        showOnProjector: showProj
      }, showProj ? { screenMode: 'live' } : {});
    },

    pause() {
      const cd = WLS.LiveSync.state.countdown;
      if (cd.status !== 'running') return;
      const remaining = WLS.LiveSync.computeCountdownRemaining(cd);
      WLS.LiveSync.publishCountdown({
        remainingSeconds: remaining,
        status: remaining === 0 ? 'completed' : 'paused',
        endAt: null
      });
    },

    resume() {
      const cd = WLS.LiveSync.state.countdown;
      if (cd.status !== 'paused') {
        this.start();
        return;
      }
      const rem = Math.max(0, cd.remainingSeconds || 0);
      if (rem === 0) return;
      WLS.LiveSync.publishCountdown({
        status: 'running',
        endAt: Date.now() + rem * 1000
      });
    },

    reset() {
      const cd = WLS.LiveSync.state.countdown;
      const dur = cd.durationSeconds || 300;
      WLS.LiveSync.publishCountdown({
        remainingSeconds: dur,
        status: 'idle',
        endAt: null
      });
    },

    tick() {
      const state = WLS.LiveSync.state;
      const cd = state.countdown;
      if (!cd) return;

      if (cd.status === 'running') {
        const rem = WLS.LiveSync.computeCountdownRemaining(cd);
        if (rem <= 0) {
          WLS.LiveSync.publishCountdown({
            remainingSeconds: 0,
            status: 'completed',
            endAt: null
          });
          if (cd.visualAlertOnFinish !== false) {
            WLS.toast('Pre-service countdown reached 00:00!', 'warning');
          }
          return;
        }
        this.renderFromLiveState(state);
      }
    },

    renderFromLiveState(state) {
      const cd = (state && state.countdown) || {};
      const rem = WLS.LiveSync.computeCountdownRemaining(cd);
      const mins = String(Math.floor(rem / 60)).padStart(2, '0');
      const secs = String(rem % 60).padStart(2, '0');
      const formatted = `${mins}:${secs}`;
      const isComplete = rem === 0 || cd.status === 'completed';

      const readoutEl = document.getElementById('cdBigReadout');
      if (readoutEl) {
        readoutEl.textContent = formatted;
        readoutEl.classList.toggle('text-danger', isComplete);
        readoutEl.classList.toggle('text-warning', !isComplete);
      }

      const statusBadge = document.getElementById('cdStatusBadge');
      if (statusBadge) {
        statusBadge.textContent = isComplete
          ? 'COMPLETED (00:00)'
          : cd.status === 'running'
            ? 'RUNNING'
            : cd.status === 'paused'
              ? 'PAUSED'
              : 'READY';
        statusBadge.className = `badge ${isComplete ? 'text-bg-danger' : cd.status === 'running' ? 'text-bg-success' : cd.status === 'paused' ? 'text-bg-warning text-dark' : 'text-bg-secondary'}`;
      }

      const completeAlert = document.getElementById('cdCompleteAlertBanner');
      if (completeAlert) {
        completeAlert.classList.toggle('d-none', !(isComplete && cd.visualAlertOnFinish !== false));
      }

      const startBtn = document.getElementById('cdStartBtn');
      const pauseBtn = document.getElementById('cdPauseBtn');
      const resumeBtn = document.getElementById('cdResumeBtn');
      if (startBtn) startBtn.classList.toggle('d-none', cd.status === 'running' || cd.status === 'paused');
      if (pauseBtn) pauseBtn.classList.toggle('d-none', cd.status !== 'running');
      if (resumeBtn) resumeBtn.classList.toggle('d-none', cd.status !== 'paused');

      const projBtn = document.getElementById('cdShowProjectorBtn');
      if (projBtn) {
        projBtn.classList.toggle('btn-warning', Boolean(cd.showOnProjector));
        projBtn.classList.toggle('text-dark', Boolean(cd.showOnProjector));
        projBtn.classList.toggle('btn-outline-warning', !cd.showOnProjector);
        projBtn.innerHTML = cd.showOnProjector
          ? '<i class="bi bi-broadcast me-1"></i>Showing on Projector (Click to Hide)'
          : '<i class="bi bi-display me-1"></i>Show Countdown on Projector';
      }

      const previewEl = document.getElementById('cdPreviewContent');
      if (previewEl) {
        WLS.Formatter.renderCountdownToContainer(previewEl, cd, {
          churchName: state.churchName,
          churchLogo: state.churchLogo
        });
      }

      // Live Control inline timer readout
      const chipEl = document.getElementById('liveTimerReadout');
      if (chipEl) chipEl.textContent = formatted;
    },

    rescale() {
      WLS.Formatter.scaleVirtualSlide(document.getElementById('cdPreviewContent'));
    }
  };

  WLS.Countdown = Countdown;
})(window);
