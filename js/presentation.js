/* ==========================================================================
   Worship Lyrics Studio — Presentation Studio, Fullscreen, PDF & PPTX Export
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});

  const Presentation = {
    slides: [],
    currentIndex: 0,
    stageMode: 'live', // 'live' | 'blackout' | 'clear' | 'logo'
    isFullscreen: false,
    transition: 'fade',
    fontZoom: 1,
    bgScrim: 0.35,
    showLowerThird: false,
    lowerThirdText: '',
    slideFilterQuery: '',
    gridSize: 'normal',
    timerRunning: false,
    timerSeconds: 0,
    timerInterval: null,
    clockInterval: null,
    syncChannel: null,
    popoutWindow: null,
    fsIdleTimer: null,
    stageObserver: null,

    init() {
      if (typeof global.BroadcastChannel === 'function') {
        this.syncChannel = new global.BroadcastChannel('wls_stage_sync');
      }
      this.bindEvents();
      this.setupStageObservers();
      this.startClock();
      this.render();
    },

    setupStageObservers() {
      if (typeof ResizeObserver === 'undefined') return;
      this.stageObserver = new ResizeObserver((entries) => {
        entries.forEach((entry) => {
          const content = entry.target.querySelector('.wls-slide-content') || entry.target;
          WLS.Formatter.scaleVirtualSlide(content);
        });
      });

      const studioStage = document.getElementById('studioSlideStage');
      const nextStage = document.getElementById('studioNextSlideStage');
      const fsStage = document.getElementById('fullscreenStage');
      if (studioStage) this.stageObserver.observe(studioStage);
      if (nextStage) this.stageObserver.observe(nextStage);
      if (fsStage) this.stageObserver.observe(fsStage);
    },

    startClock() {
      const updateClock = () => {
        const el = document.getElementById('studioLiveClock');
        if (el) el.textContent = new Date().toLocaleTimeString([], { hour12: false });
      };
      updateClock();
      this.clockInterval = setInterval(updateClock, 1000);
    },

    toggleServiceTimer() {
      this.timerRunning = !this.timerRunning;
      const btn = document.getElementById('studioTimerToggleBtn');
      if (btn) btn.innerHTML = this.timerRunning ? '<i class="bi bi-pause-fill"></i>' : '<i class="bi bi-play-fill"></i>';
      if (this.timerRunning) {
        this.timerInterval = setInterval(() => {
          this.timerSeconds++;
          this.updateTimerDisplay();
        }, 1000);
      } else {
        clearInterval(this.timerInterval);
      }
    },

    resetServiceTimer() {
      this.timerRunning = false;
      clearInterval(this.timerInterval);
      this.timerSeconds = 0;
      const btn = document.getElementById('studioTimerToggleBtn');
      if (btn) btn.innerHTML = '<i class="bi bi-play-fill"></i>';
      this.updateTimerDisplay();
    },

    updateTimerDisplay() {
      const el = document.getElementById('studioTimerDisplay');
      if (!el) return;
      const mins = String(Math.floor(this.timerSeconds / 60)).padStart(2, '0');
      const secs = String(this.timerSeconds % 60).padStart(2, '0');
      el.textContent = `${mins}:${secs}`;
    },

    bindEvents() {
      document.getElementById('studioProjectSelect')?.addEventListener('change', (e) => {
        WLS.Storage.setActiveProject(e.target.value);
        this.currentIndex = 0;
        WLS.refreshAll();
      });

      document.getElementById('studioLangMode')?.addEventListener('change', (e) => {
        const proj = WLS.Storage.getActiveProject();
        if (!proj) return;
        WLS.Storage.updateProject(proj.id, { languageMode: e.target.value });
        this.currentIndex = 0;
        this.render();
      });

      document.getElementById('studioLayoutOverride')?.addEventListener('change', (e) => {
        const proj = WLS.Storage.getActiveProject();
        if (!proj) return;
        WLS.Storage.updateProject(proj.id, { layoutOverride: e.target.value });
        this.currentIndex = 0;
        this.render();
      });

      document.getElementById('studioBgOverride')?.addEventListener('change', (e) => {
        const proj = WLS.Storage.getActiveProject();
        if (!proj) return;
        const val = e.target.value;
        const colorEl = document.getElementById('studioCustomBgColor');
        const uploadBtn = document.getElementById('studioUploadBgBtn');

        colorEl?.classList.toggle('d-none', val !== 'custom');
        uploadBtn?.classList.toggle('d-none', val !== 'custom');

        if (val === 'black' || val === 'song') {
          WLS.Storage.updateProject(proj.id, { bgOverrideMode: val, bgOverrideValue: '#000000' });
        } else if (val.startsWith('assets/')) {
          WLS.Storage.updateProject(proj.id, { bgOverrideMode: 'preset', bgOverrideValue: val });
        } else if (val === 'custom') {
          WLS.Storage.updateProject(proj.id, {
            bgOverrideMode: 'custom-color',
            bgOverrideValue: colorEl?.value || '#090D16'
          });
        }
        this.render();
      });

      document.getElementById('studioCustomBgColor')?.addEventListener('input', (e) => {
        const proj = WLS.Storage.getActiveProject();
        if (!proj) return;
        WLS.Storage.updateProject(proj.id, { bgOverrideMode: 'custom-color', bgOverrideValue: e.target.value });
        this.render();
      });

      document.getElementById('studioUploadBgBtn')?.addEventListener('click', () => {
        document.getElementById('studioUploadBgInput')?.click();
      });

      document.getElementById('studioUploadBgInput')?.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        const proj = WLS.Storage.getActiveProject();
        if (!file || !proj) return;
        WLS.readImageFileAsDataUrl(file, (dataUrl) => {
          WLS.Storage.updateProject(proj.id, { bgOverrideMode: 'custom-image', bgOverrideValue: dataUrl });
          this.render();
          WLS.toast('Custom presentation background applied.', 'success');
        });
      });

      // Broadcast Clock & Timer
      document.getElementById('studioTimerToggleBtn')?.addEventListener('click', () => this.toggleServiceTimer());
      document.getElementById('studioTimerResetBtn')?.addEventListener('click', () => this.resetServiceTimer());

      // Stage Modes & Effects
      document.getElementById('studioModeLiveBtn')?.addEventListener('click', () => this.setStageMode('live'));
      document.getElementById('studioBlackoutBtn')?.addEventListener('click', () => this.toggleStageMode('blackout'));
      document.getElementById('studioClearTextBtn')?.addEventListener('click', () => this.toggleStageMode('clear'));
      document.getElementById('studioLogoModeBtn')?.addEventListener('click', () => this.toggleStageMode('logo'));

      document.getElementById('studioTransitionSelect')?.addEventListener('change', (e) => {
        this.transition = e.target.value;
      });

      document.getElementById('studioZoomDownBtn')?.addEventListener('click', () => this.adjustZoom(-0.1));
      document.getElementById('studioZoomResetBtn')?.addEventListener('click', () => {
        this.fontZoom = 1;
        this.updateZoomLabel();
        this.renderStageAndCounter();
      });
      document.getElementById('studioZoomUpBtn')?.addEventListener('click', () => this.adjustZoom(0.1));

      document.getElementById('studioBgScrimRange')?.addEventListener('input', (e) => {
        const pct = Number(e.target.value);
        this.bgScrim = pct / 100;
        const lbl = document.getElementById('studioBgScrimVal');
        if (lbl) lbl.textContent = pct;
        this.renderStageAndCounter();
      });

      document.getElementById('studioAlertInput')?.addEventListener('input', (e) => {
        this.lowerThirdText = e.target.value;
        if (this.showLowerThird) this.renderStageAndCounter();
      });
      document.getElementById('studioAlertToggleBtn')?.addEventListener('click', () => this.toggleLowerThird());

      // Up Next clickable advance
      document.getElementById('studioNextSlideStage')?.addEventListener('click', () => this.nextSlide());

      // Slide Filter & Grid Size
      document.getElementById('studioSlideFilterInput')?.addEventListener('input', (e) => {
        this.slideFilterQuery = e.target.value.trim().toLowerCase();
        this.renderFilmstrip();
      });
      document.getElementById('studioGridSizeGroup')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-size]');
        if (!btn) return;
        document.querySelectorAll('#studioGridSizeGroup [data-size]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.gridSize = btn.dataset.size;
        const strip = document.getElementById('slideFilmstrip');
        if (strip) {
          strip.classList.remove('size-compact', 'size-large');
          if (this.gridSize === 'compact') strip.classList.add('size-compact');
          if (this.gridSize === 'large') strip.classList.add('size-large');
          requestAnimationFrame(() => this.rescaleAllStages());
        }
      });

      // Transport Controls
      document.getElementById('studioFirstBtn')?.addEventListener('click', () => this.goToSlide(0));
      document.getElementById('studioPrevBtn')?.addEventListener('click', () => this.prevSlide());
      document.getElementById('studioNextBtn')?.addEventListener('click', () => this.nextSlide());
      document.getElementById('studioPopoutBtn')?.addEventListener('click', () => this.openPopoutStage());
      document.getElementById('studioStageWindowBtn')?.addEventListener('click', () => {
        if (WLS.LiveSync) WLS.LiveSync.openStageWindow();
      });
      document.getElementById('enterFullscreenBtn')?.addEventListener('click', () => this.enterFullscreen());

      // Fullscreen Controls
      document.getElementById('fsPrevBtn')?.addEventListener('click', () => this.prevSlide());
      document.getElementById('fsNextBtn')?.addEventListener('click', () => this.nextSlide());
      document.getElementById('fsBlackoutBtn')?.addEventListener('click', () => this.toggleStageMode('blackout'));
      document.getElementById('fsClearBtn')?.addEventListener('click', () => this.toggleStageMode('clear'));
      document.getElementById('fsLogoBtn')?.addEventListener('click', () => this.toggleStageMode('logo'));
      document.getElementById('fsExitBtn')?.addEventListener('click', () => this.exitFullscreen());

      const fsOverlay = document.getElementById('fullscreenOverlay');
      fsOverlay?.addEventListener('mousemove', () => this.resetFsIdleTimer());
      fsOverlay?.addEventListener('click', (e) => {
        if (e.target.closest('#fullscreenControls')) return;
        this.resetFsIdleTimer();
      });

      // Add Song Modal
      document.getElementById('studioAddSongBtn')?.addEventListener('click', () => this.openAddSongModal());
      document.getElementById('modalSongSearch')?.addEventListener('input', () => this.renderAddSongModalList());

      // Exports
      document.getElementById('exportPdfBtn')?.addEventListener('click', () => this.exportPDF());
      document.getElementById('exportPptxBtn')?.addEventListener('click', () => this.exportPPTX());

      // Keyboard Navigation
      document.addEventListener('keydown', (e) => this.handleKeydown(e));

      document.addEventListener('fullscreenchange', () => {
        if (!document.fullscreenElement && this.isFullscreen) {
          this.closeFullscreenOverlay();
        }
        setTimeout(() => this.rescaleAllStages(), 60);
      });
      document.addEventListener('webkitfullscreenchange', () => {
        if (!document.webkitFullscreenElement && this.isFullscreen) {
          this.closeFullscreenOverlay();
        }
        setTimeout(() => this.rescaleAllStages(), 60);
      });
    },

    handleKeydown(e) {
      const tag = (e.target && e.target.tagName) || '';
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || e.target?.isContentEditable) return;

      const isStudioActive = document.getElementById('view-presentation')?.classList.contains('active');
      if (!this.isFullscreen && !isStudioActive) return;

      switch (e.key) {
        case 'ArrowRight':
        case 'ArrowDown':
        case 'PageDown':
        case ' ':
          e.preventDefault();
          this.nextSlide();
          break;
        case 'ArrowLeft':
        case 'ArrowUp':
        case 'PageUp':
          e.preventDefault();
          this.prevSlide();
          break;
        case 'Home':
          e.preventDefault();
          this.goToSlide(0);
          break;
        case 'End':
          e.preventDefault();
          if (this.slides.length) this.goToSlide(this.slides.length - 1);
          break;
        case 'b':
        case 'B':
          e.preventDefault();
          this.toggleStageMode('blackout');
          break;
        case 'c':
        case 'C':
          e.preventDefault();
          this.toggleStageMode('clear');
          break;
        case 'l':
        case 'L':
          e.preventDefault();
          this.toggleStageMode('logo');
          break;
        case 'm':
        case 'M':
          e.preventDefault();
          this.toggleLowerThird();
          break;
        case 'f':
        case 'F':
          e.preventDefault();
          if (this.isFullscreen) this.exitFullscreen();
          else this.enterFullscreen();
          break;
        case 'Escape':
          if (this.isFullscreen) {
            e.preventDefault();
            this.exitFullscreen();
          }
          break;
      }
    },

    adjustZoom(delta) {
      this.fontZoom = Math.max(0.7, Math.min(1.4, Number((this.fontZoom + delta).toFixed(2))));
      this.updateZoomLabel();
      this.renderStageAndCounter();
    },

    updateZoomLabel() {
      const lbl = document.getElementById('studioZoomLabel');
      if (lbl) lbl.textContent = `${Math.round(this.fontZoom * 100)}%`;
    },

    setStageMode(mode) {
      this.stageMode = mode;
      this.renderStageAndCounter(true);
    },

    toggleStageMode(mode) {
      this.stageMode = this.stageMode === mode ? 'live' : mode;
      this.renderStageAndCounter(true);
    },

    toggleLowerThird() {
      const inp = document.getElementById('studioAlertInput');
      if (inp) this.lowerThirdText = inp.value.trim();
      if (!this.showLowerThird && !this.lowerThirdText) {
        this.lowerThirdText = WLS.Storage.getSettings().churchName || 'Welcome to Worship';
        if (inp) inp.value = this.lowerThirdText;
      }
      this.showLowerThird = !this.showLowerThird;
      this.renderStageAndCounter();
    },

    jumpToSong(songId) {
      this.buildDeck();
      const idx = this.slides.findIndex((s) => s.songId === songId);
      if (idx !== -1) {
        this.currentIndex = idx;
      }
      this.stageMode = 'live';
      this.renderStageAndCounter(true);
    },

    buildDeck() {
      const proj = WLS.Storage.getActiveProject();
      this.slides = WLS.Formatter.buildProjectSlides(proj, WLS.Storage.state);
      if (this.currentIndex >= this.slides.length) {
        this.currentIndex = Math.max(0, this.slides.length - 1);
      }
    },

    goToSlide(index) {
      if (!this.slides.length) return;
      this.currentIndex = Math.max(0, Math.min(index, this.slides.length - 1));
      this.stageMode = 'live';
      this.renderStageAndCounter(true);
      this.highlightActiveThumb();
    },

    nextSlide() {
      if (!this.slides.length) return;
      if (this.currentIndex < this.slides.length - 1) {
        this.currentIndex++;
        this.stageMode = 'live';
        this.renderStageAndCounter(true);
        this.highlightActiveThumb();
      }
    },

    prevSlide() {
      if (!this.slides.length) return;
      if (this.currentIndex > 0) {
        this.currentIndex--;
        this.stageMode = 'live';
        this.renderStageAndCounter(true);
        this.highlightActiveThumb();
      }
    },

    enterFullscreen() {
      this.buildDeck();
      if (!this.slides.length) {
        WLS.toast('Add at least one song to the presentation before going fullscreen.', 'warning');
        return;
      }
      const overlay = document.getElementById('fullscreenOverlay');
      if (!overlay) return;
      overlay.classList.remove('d-none');
      this.isFullscreen = true;
      this.renderStageAndCounter();
      this.resetFsIdleTimer();

      try {
        if (overlay.requestFullscreen) {
          overlay.requestFullscreen().catch(() => {});
        } else if (overlay.webkitRequestFullscreen) {
          overlay.webkitRequestFullscreen();
        }
      } catch (_) {}
      setTimeout(() => {
        overlay.focus();
        WLS.Formatter.scaleVirtualSlide(document.getElementById('fullscreenSlideContent'));
      }, 60);
    },

    exitFullscreen() {
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        }
      } catch (_) {}
      this.closeFullscreenOverlay();
    },

    closeFullscreenOverlay() {
      const overlay = document.getElementById('fullscreenOverlay');
      if (overlay) {
        overlay.classList.add('d-none');
        overlay.classList.remove('fs-idle');
      }
      this.isFullscreen = false;
      clearTimeout(this.fsIdleTimer);
    },

    resetFsIdleTimer() {
      const overlay = document.getElementById('fullscreenOverlay');
      if (!overlay) return;
      overlay.classList.remove('fs-idle');
      clearTimeout(this.fsIdleTimer);
      this.fsIdleTimer = setTimeout(() => {
        if (this.isFullscreen) overlay.classList.add('fs-idle');
      }, 2200);
    },

    rescaleAllStages() {
      WLS.Formatter.scaleVirtualSlide(document.getElementById('studioSlideContent'));
      WLS.Formatter.scaleVirtualSlide(document.getElementById('studioNextSlideContent'));
      WLS.Formatter.scaleVirtualSlide(document.getElementById('fullscreenSlideContent'));
      document.querySelectorAll('.wls-thumb-stage').forEach((el) => {
        WLS.Formatter.scaleVirtualSlide(el);
      });
    },

    openPopoutStage() {
      if (WLS.LiveSync) {
        this.broadcastToPopout(true);
        const win = WLS.LiveSync.openProjectorWindow();
        if (win) {
          this.popoutWindow = win;
          WLS.toast('Audience Projector opened in a separate tab! Press F inside it for fullscreen.', 'success');
        }
        return;
      }
    },

    broadcastToPopout(forceSync = false) {
      const settings = WLS.Storage.getSettings();
      const slide = this.slides[this.currentIndex] || null;
      const nextSlide = this.slides[this.currentIndex + 1] || null;
      const isStudioOrFs =
        forceSync ||
        this.isFullscreen ||
        document.getElementById('view-presentation')?.classList.contains('active');

      if (WLS.LiveSync && isStudioOrFs) {
        const nextSongSlide = this.slides.slice(this.currentIndex + 1).find((s) => slide && s.songId !== slide.songId);
        WLS.LiveSync.publishState({
          contentKind: 'lyrics',
          screenMode: this.stageMode === 'blackout' ? 'blank' : this.stageMode,
          currentSlide: slide,
          nextSlide,
          slideNumber: this.slides.length ? this.currentIndex + 1 : 0,
          totalSlides: this.slides.length,
          songTitle: slide ? slide.songTitle : 'Empty Setlist',
          sectionLabel: slide ? (slide.sectionLabel || 'Slide') : '',
          upcomingSongTitle: nextSongSlide ? nextSongSlide.songTitle : '',
          deckModeLabel: slide ? (slide.track || '').toUpperCase() : 'LIVE',
          fontZoom: this.fontZoom,
          bgScrim: this.bgScrim,
          showLowerThird: this.showLowerThird,
          lowerThirdText: this.lowerThirdText,
          churchName: settings.churchName || 'Grace Sanctuary',
          churchLogo: settings.logo || 'assets/icons/logo.svg',
          countdown: Object.assign({}, WLS.LiveSync.state.countdown, { showOnProjector: false })
        });
      }

      if (!this.syncChannel) return;
      this.syncChannel.postMessage({
        slide,
        mode: this.stageMode,
        fontZoom: this.fontZoom,
        bgScrim: this.bgScrim,
        showLowerThird: this.showLowerThird,
        lowerThirdText: this.lowerThirdText,
        churchName: settings.churchName || 'Grace Sanctuary',
        churchLogo: settings.logo || 'assets/icons/logo.svg'
      });
    },

    render() {
      const proj = WLS.Storage.getActiveProject();
      const projSelect = document.getElementById('studioProjectSelect');
      if (projSelect) {
        projSelect.innerHTML = WLS.Storage.getProjects()
          .map((p) => `<option value="${p.id}" ${proj && p.id === proj.id ? 'selected' : ''}>${WLS.escapeHtml(p.name)}</option>`)
          .join('');
      }

      if (proj) {
        const langSel = document.getElementById('studioLangMode');
        if (langSel) langSel.value = proj.languageMode || 'tamil';
        const layoutSel = document.getElementById('studioLayoutOverride');
        if (layoutSel) layoutSel.value = proj.layoutOverride || 'song';

        const bgSel = document.getElementById('studioBgOverride');
        const colorEl = document.getElementById('studioCustomBgColor');
        const uploadBtn = document.getElementById('studioUploadBgBtn');
        if (bgSel) {
          if (proj.bgOverrideMode === 'preset') bgSel.value = proj.bgOverrideValue;
          else if (proj.bgOverrideMode === 'custom-color' || proj.bgOverrideMode === 'custom-image') bgSel.value = 'custom';
          else bgSel.value = proj.bgOverrideMode || 'black';

          const isCustom = bgSel.value === 'custom';
          colorEl?.classList.toggle('d-none', !isCustom);
          uploadBtn?.classList.toggle('d-none', !isCustom);
          if (proj.bgOverrideMode === 'custom-color' && colorEl) {
            colorEl.value = proj.bgOverrideValue || '#090D16';
          }
        }
      }

      this.buildDeck();
      this.renderSetlist();
      this.renderStageAndCounter();
      this.renderFilmstrip();
    },

    renderSetlist() {
      const container = document.getElementById('setlistContainer');
      const proj = WLS.Storage.getActiveProject();
      if (!container || !proj) return;

      const songIds = proj.songIds || [];
      if (songIds.length === 0) {
        container.innerHTML = `
          <div class="text-center py-4 px-2 text-secondary small">
            <i class="bi bi-music-note fs-3 d-block mb-2"></i>
            No songs in this presentation yet. Click <strong>Add Song</strong> above to build your service setlist.
          </div>
        `;
        return;
      }

      const currentSlide = this.slides[this.currentIndex];
      container.innerHTML = songIds
        .map((sid, idx) => {
          const song = WLS.Storage.getSongById(sid);
          if (!song) return '';
          const songSlideCount = this.slides.filter((s) => s.songId === sid).length;
          const isCurrent = currentSlide && currentSlide.songId === sid;
          return `
            <div class="wls-setlist-item ${isCurrent ? 'active' : ''}" data-song-id="${sid}">
              <div class="d-flex align-items-start justify-content-between gap-2">
                <div class="min-w-0">
                  <div class="fw-semibold small text-truncate text-light">${idx + 1}. ${WLS.escapeHtml(song.title)}</div>
                  <div class="text-secondary" style="font-size: 0.72rem;">${songSlideCount} slides • ${song.language}</div>
                </div>
                <div class="d-flex align-items-center gap-1 flex-shrink-0">
                  <button class="btn btn-link btn-sm text-secondary p-0 px-1 setlist-up-btn" data-idx="${idx}" type="button" title="Move Up" ${idx === 0 ? 'disabled' : ''}>
                    <i class="bi bi-chevron-up"></i>
                  </button>
                  <button class="btn btn-link btn-sm text-secondary p-0 px-1 setlist-down-btn" data-idx="${idx}" type="button" title="Move Down" ${idx === songIds.length - 1 ? 'disabled' : ''}>
                    <i class="bi bi-chevron-down"></i>
                  </button>
                  <button class="btn btn-link btn-sm text-danger p-0 px-1 setlist-rem-btn" data-idx="${idx}" type="button" title="Remove">
                    <i class="bi bi-x-lg"></i>
                  </button>
                </div>
              </div>
            </div>
          `;
        })
        .join('');

      container.querySelectorAll('.wls-setlist-item').forEach((item) => {
        item.addEventListener('click', (e) => {
          if (e.target.closest('button')) return;
          this.jumpToSong(item.dataset.songId);
          this.highlightActiveThumb();
        });
      });

      container.querySelectorAll('.setlist-up-btn').forEach((btn) => {
        btn.addEventListener('click', () => this.moveSetlistSong(Number(btn.dataset.idx), -1));
      });
      container.querySelectorAll('.setlist-down-btn').forEach((btn) => {
        btn.addEventListener('click', () => this.moveSetlistSong(Number(btn.dataset.idx), 1));
      });
      container.querySelectorAll('.setlist-rem-btn').forEach((btn) => {
        btn.addEventListener('click', () => this.removeSetlistSong(Number(btn.dataset.idx)));
      });
    },

    moveSetlistSong(idx, dir) {
      const proj = WLS.Storage.getActiveProject();
      if (!proj) return;
      const list = proj.songIds.slice();
      const target = idx + dir;
      if (target < 0 || target >= list.length) return;
      [list[idx], list[target]] = [list[target], list[idx]];
      WLS.Storage.updateProject(proj.id, { songIds: list });
      WLS.refreshAll();
    },

    removeSetlistSong(idx) {
      const proj = WLS.Storage.getActiveProject();
      if (!proj) return;
      const list = proj.songIds.slice();
      list.splice(idx, 1);
      WLS.Storage.updateProject(proj.id, { songIds: list });
      WLS.refreshAll();
    },

    applyTransition(el) {
      if (!el || this.transition === 'cut') return;
      el.classList.remove('wls-trans-fade', 'wls-trans-slide');
      void el.offsetWidth;
      el.classList.add(this.transition === 'slide' ? 'wls-trans-slide' : 'wls-trans-fade');
    },

    renderStageAndCounter(animate = false) {
      const slide = this.slides[this.currentIndex] || null;
      const nextSlide = this.slides[this.currentIndex + 1] || null;
      const settings = WLS.Storage.getSettings();
      const opts = {
        fontZoom: this.fontZoom,
        bgScrim: this.bgScrim,
        churchName: settings.churchName || 'Grace Sanctuary',
        churchLogo: settings.logo || 'assets/icons/logo.svg'
      };

      const stageContent = document.getElementById('studioSlideContent');
      const nextContent = document.getElementById('studioNextSlideContent');
      const fsContent = document.getElementById('fullscreenSlideContent');

      WLS.Formatter.renderSlideToContainer(stageContent, slide, this.stageMode, opts);
      WLS.Formatter.renderSlideToContainer(nextContent, nextSlide, 'live', { fontZoom: 1, bgScrim: this.bgScrim });
      if (animate) this.applyTransition(stageContent);

      if (this.isFullscreen) {
        WLS.Formatter.renderSlideToContainer(fsContent, slide, this.stageMode, opts);
        if (animate) this.applyTransition(fsContent);
      }

      // Lower-Third Sanctuary Banner
      const studioBanner = document.getElementById('studioLowerThirdBanner');
      const fsBanner = document.getElementById('fsLowerThirdBanner');
      const bannerVisible = this.showLowerThird && Boolean(this.lowerThirdText) && this.stageMode !== 'blackout';
      if (studioBanner) {
        studioBanner.classList.toggle('d-none', !bannerVisible);
        studioBanner.textContent = this.lowerThirdText || '';
      }
      if (fsBanner) {
        fsBanner.classList.toggle('d-none', !bannerVisible);
        fsBanner.textContent = this.lowerThirdText || '';
      }
      const alertBtn = document.getElementById('studioAlertToggleBtn');
      if (alertBtn) {
        alertBtn.textContent = this.showLowerThird ? 'Hide' : 'Show';
        alertBtn.classList.toggle('btn-primary', this.showLowerThird);
        alertBtn.classList.toggle('btn-outline-primary', !this.showLowerThird);
      }

      const total = this.slides.length;
      const curNum = total ? this.currentIndex + 1 : 0;
      const modePrefix = this.stageMode !== 'live' ? `${this.stageMode.toUpperCase()} • ` : '';
      const counterText = `${modePrefix}Slide ${curNum} / ${total}`;

      const studioCounter = document.getElementById('studioSlideCounter');
      const fsCounter = document.getElementById('fsCounter');
      const songBadge = document.getElementById('studioCurrentSongBadge');
      const secBadge = document.getElementById('studioCurrentSectionBadge');
      const onAirBadge = document.getElementById('studioOnAirBadge');
      const progressBar = document.getElementById('studioDeckProgressBar');

      if (studioCounter) studioCounter.textContent = counterText;
      if (fsCounter) fsCounter.textContent = counterText;
      if (songBadge) songBadge.textContent = slide ? slide.songTitle : 'Empty Setlist';
      if (secBadge) secBadge.textContent = slide ? `${slide.sectionLabel} • ${slide.track.toUpperCase()}` : 'Add songs to begin';
      if (progressBar) {
        progressBar.style.width = total ? `${Math.round((curNum / total) * 100)}%` : '0%';
      }

      if (onAirBadge) {
        onAirBadge.className = `wls-onair-pill ${this.stageMode}`;
        onAirBadge.textContent = this.stageMode === 'live' ? 'ON AIR' : this.stageMode.toUpperCase();
      }

      // Up Next metadata
      const nextSlideLbl = document.getElementById('studioNextSlideLabel');
      const nextSongLbl = document.getElementById('studioNextSongLabel');
      if (nextSlideLbl) {
        const nextLine = nextSlide ? String(nextSlide.text || nextSlide.titleText || '').split('\n')[0] : '';
        nextSlideLbl.textContent = nextSlide ? `${nextSlide.sectionLabel || 'Slide'} — ${nextLine}` : 'End of Presentation';
      }
      if (nextSongLbl) {
        const nextSongSlide = this.slides.slice(this.currentIndex + 1).find((s) => slide && s.songId !== slide.songId);
        nextSongLbl.textContent = nextSongSlide ? nextSongSlide.songTitle : 'Final Song in Setlist';
      }

      // Active state on Stage Command buttons
      document.getElementById('studioModeLiveBtn')?.classList.toggle('active', this.stageMode === 'live');
      document.getElementById('studioBlackoutBtn')?.classList.toggle('active', this.stageMode === 'blackout');
      document.getElementById('studioClearTextBtn')?.classList.toggle('active', this.stageMode === 'clear');
      document.getElementById('studioLogoModeBtn')?.classList.toggle('active', this.stageMode === 'logo');
      document.getElementById('fsBlackoutBtn')?.classList.toggle('active', this.stageMode === 'blackout');
      document.getElementById('fsClearBtn')?.classList.toggle('active', this.stageMode === 'clear');
      document.getElementById('fsLogoBtn')?.classList.toggle('active', this.stageMode === 'logo');

      document.querySelectorAll('.wls-setlist-item').forEach((el) => {
        el.classList.toggle('active', Boolean(slide && el.dataset.songId === slide.songId));
      });

      this.broadcastToPopout();
    },

    renderFilmstrip() {
      const strip = document.getElementById('slideFilmstrip');
      const countEl = document.getElementById('filmstripTotalCount');
      if (!strip) return;

      const q = this.slideFilterQuery;
      const filtered = this.slides
        .map((slide, idx) => ({ slide, idx }))
        .filter(({ slide }) => {
          if (!q) return true;
          return (
            (slide.text || '').toLowerCase().includes(q) ||
            (slide.nextCueText || '').toLowerCase().includes(q) ||
            (slide.sectionLabel || '').toLowerCase().includes(q) ||
            (slide.songTitle || '').toLowerCase().includes(q)
          );
        });

      if (countEl) countEl.textContent = this.slides.length;

      if (!filtered.length) {
        strip.innerHTML = `<div class="text-secondary small py-3">${this.slides.length ? 'No slides match your filter.' : 'No slides generated yet.'}</div>`;
        return;
      }

      strip.innerHTML = '';
      filtered.forEach(({ slide, idx }) => {
        const card = document.createElement('div');
        card.className = `wls-thumb-card ${idx === this.currentIndex ? 'active' : ''}`;
        card.dataset.slideIdx = idx;

        const thumbStage = document.createElement('div');
        thumbStage.className = 'wls-thumb-stage';
        WLS.Formatter.renderSlideToContainer(thumbStage, slide, 'live', { bgScrim: this.bgScrim });

        const meta = document.createElement('div');
        meta.className = 'wls-thumb-meta';
        meta.innerHTML = `
          <span class="text-truncate me-2">${idx + 1}. ${WLS.escapeHtml(slide.sectionLabel)}</span>
          <span class="badge text-bg-dark border border-secondary-subtle">${slide.type === 'title' ? 'TITLE' : slide.track.toUpperCase()}</span>
        `;

        card.appendChild(thumbStage);
        card.appendChild(meta);
        card.addEventListener('click', () => this.goToSlide(idx));
        strip.appendChild(card);

        if (this.stageObserver) {
          this.stageObserver.observe(thumbStage);
        }
        requestAnimationFrame(() => WLS.Formatter.scaleVirtualSlide(thumbStage));
      });
    },

    highlightActiveThumb() {
      document.querySelectorAll('.wls-thumb-card').forEach((card) => {
        const idx = Number(card.dataset.slideIdx);
        const active = idx === this.currentIndex;
        card.classList.toggle('active', active);
        if (active) {
          card.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
        }
      });
    },

    openAddSongModal() {
      this.renderAddSongModalList();
      const modalEl = document.getElementById('addSongToProjectModal');
      if (modalEl && global.bootstrap) {
        global.bootstrap.Modal.getOrCreateInstance(modalEl).show();
      }
    },

    renderAddSongModalList() {
      const listEl = document.getElementById('modalSongsList');
      const searchEl = document.getElementById('modalSongSearch');
      const proj = WLS.Storage.getActiveProject();
      if (!listEl || !proj) return;

      const q = (searchEl?.value || '').trim().toLowerCase();
      const songs = WLS.Storage.getSongs().filter((s) => !q || s.title.toLowerCase().includes(q));

      listEl.innerHTML = songs
        .map((song) => {
          const inSetlist = proj.songIds.includes(song.id);
          return `
            <div class="wls-list-row">
              <div class="min-w-0">
                <div class="fw-semibold small text-truncate">${WLS.escapeHtml(song.title)}</div>
                <div class="small text-secondary">${song.language} • ${song.stanzas.length} stanzas</div>
              </div>
              <button class="btn btn-sm ${inSetlist ? 'btn-outline-success' : 'btn-primary'} modal-add-song-btn" data-id="${song.id}" type="button">
                ${inSetlist ? '<i class="bi bi-plus"></i> Add Again' : '<i class="bi bi-plus-lg"></i> Add'}
              </button>
            </div>
          `;
        })
        .join('');

      listEl.querySelectorAll('.modal-add-song-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const curProj = WLS.Storage.getActiveProject();
          if (!curProj) return;
          curProj.songIds.push(btn.dataset.id);
          WLS.Storage.updateProject(curProj.id, { songIds: curProj.songIds });
          WLS.refreshAll();
          this.renderAddSongModalList();
          WLS.toast('Song added to presentation setlist.', 'success');
        });
      });
    },

    /* ======================================================================
       Canvas Slide Renderer (Used for pixel-perfect Tamil Unicode PDF Export)
       ====================================================================== */
    async loadImage(src) {
      return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });
    },

    wrapCanvasLines(ctx, text, maxWidth) {
      const paragraphs = String(text || '').split('\n');
      const wrapped = [];
      paragraphs.forEach((para) => {
        const words = para.split(/\s+/).filter(Boolean);
        if (!words.length) {
          wrapped.push('');
          return;
        }
        let line = words[0];
        for (let i = 1; i < words.length; i++) {
          const test = `${line} ${words[i]}`;
          if (ctx.measureText(test).width <= maxWidth) {
            line = test;
          } else {
            wrapped.push(line);
            line = words[i];
          }
        }
        wrapped.push(line);
      });
      return wrapped;
    },

    async renderSlideToDataUrl(slide, width = 1280, height = 720) {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      const scale = width / 1280;

      const style = slide.style || {};
      const bg = style.bg || { type: 'color', value: '#000000' };

      // Background
      ctx.fillStyle = bg.type === 'color' ? (bg.value || '#000000') : '#05070e';
      ctx.fillRect(0, 0, width, height);

      if (bg.type === 'image' && bg.value) {
        const img = await this.loadImage(bg.value);
        if (img) {
          const imgRatio = img.width / img.height;
          const canvasRatio = width / height;
          let dw = width, dh = height, dx = 0, dy = 0;
          if (imgRatio > canvasRatio) {
            dh = height;
            dw = height * imgRatio;
            dx = (width - dw) / 2;
          } else {
            dw = width;
            dh = width / imgRatio;
            dy = (height - dh) / 2;
          }
          ctx.drawImage(img, dx, dy, dw, dh);
          ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
          ctx.fillRect(0, 0, width, height);
        }
      }

      const align = style.alignment || 'center';
      const padX = 84 * scale;
      const maxTextWidth = width - padX * 2;
      const x = align === 'left' ? padX : align === 'right' ? width - padX : width / 2;

      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.fillStyle = style.textColor || '#FFFFFF';
      ctx.shadowColor = 'rgba(0,0,0,0.75)';
      ctx.shadowBlur = 14 * scale;
      ctx.shadowOffsetY = 3 * scale;

      if (slide.type === 'title') {
        const titleSize = Math.round(60 * scale);
        const fontFam = style.fontFamily || 'Inter, sans-serif';
        ctx.font = `800 ${titleSize}px ${fontFam}`;
        const lines = this.wrapCanvasLines(ctx, slide.titleText, maxTextWidth);
        const lineH = titleSize * 1.3;
        const totalH = lines.length * lineH;
        let y = height / 2 - totalH / 2 + lineH / 2;

        if (slide.churchTag) {
          ctx.save();
          ctx.font = `600 ${Math.round(20 * scale)}px Inter, sans-serif`;
          ctx.globalAlpha = 0.65;
          ctx.fillText(slide.churchTag.toUpperCase(), x, y - lineH * 0.9);
          ctx.restore();
        }

        lines.forEach((l) => {
          ctx.fillText(l, x, y);
          y += lineH;
        });

        if (slide.subtitleText) {
          ctx.save();
          ctx.font = `500 ${Math.round(25 * scale)}px Inter, sans-serif`;
          ctx.globalAlpha = 0.78;
          ctx.fillText(slide.subtitleText, x, y + 14 * scale);
          ctx.restore();
        }
      } else {
        const fontSize = Math.round((style.fontSize || 40) * scale);
        const weight = style.fontWeight || '700';
        const fontFam = style.fontFamily || 'Noto Sans Tamil, sans-serif';
        const lineSpacing = Number(style.lineSpacing || 1.5);
        ctx.font = `${weight} ${fontSize}px ${fontFam}`;

        const mainLines = this.wrapCanvasLines(ctx, slide.text, maxTextWidth);
        const cueLines = slide.nextCueText ? this.wrapCanvasLines(ctx, slide.nextCueText, maxTextWidth) : [];
        const endLines = slide.endWordText ? [slide.endWordText] : [];
        const lineH = fontSize * lineSpacing;
        const cueGap = cueLines.length ? fontSize * 0.95 : 0;
        const endGap = endLines.length ? fontSize * 0.85 : 0;
        const totalH = (mainLines.length + cueLines.length + endLines.length) * lineH + cueGap + endGap;
        let y = height / 2 - totalH / 2 + lineH / 2;

        ctx.fillStyle = style.textColor || '#FFFFFF';
        mainLines.forEach((l) => {
          ctx.fillText(l, x, y);
          y += lineH;
        });

        if (cueLines.length) {
          y += cueGap;
          ctx.fillStyle = slide.type === 'lyric2x2' ? (slide.tanglishStyle?.textColor || '#FFFFFF') : (style.nextCueColor || '#FFC000');
          cueLines.forEach((l) => {
            ctx.fillText(l, x, y);
            y += lineH;
          });
        }

        if (endLines.length) {
          y += endGap;
          ctx.fillStyle = slide.endWordColor || '#FF3B30';
          ctx.font = `800 ${fontSize}px ${fontFam}`;
          ctx.fillText(endLines[0], x, y);
        }
      }

      return canvas.toDataURL('image/jpeg', 0.92);
    },

    async exportPDF() {
      this.buildDeck();
      if (!this.slides.length) {
        WLS.toast('No slides to export. Add songs to your presentation first.', 'warning');
        return;
      }
      if (!global.jspdf || !global.jspdf.jsPDF) {
        WLS.toast('PDF library failed to load. Check internet connection or print via browser.', 'danger');
        return;
      }

      const proj = WLS.Storage.getActiveProject();
      const settings = WLS.Storage.getSettings();
      const [resW, resH] = (settings.resolution || '1920x1080').split('x').map(Number);
      const exportW = Math.min(resW || 1280, 1920);
      const exportH = Math.min(resH || 720, 1080);

      WLS.showLoading('Exporting 16:9 Presentation PDF...', `Rendering ${this.slides.length} slides with Tamil Unicode`);

      try {
        if (document.fonts && document.fonts.ready) {
          await document.fonts.ready;
        }
        const { jsPDF } = global.jspdf;
        const pdf = new jsPDF({
          orientation: 'landscape',
          unit: 'px',
          format: [exportW, exportH],
          compress: true
        });

        for (let i = 0; i < this.slides.length; i++) {
          if (i > 0) pdf.addPage([exportW, exportH], 'landscape');
          const dataUrl = await this.renderSlideToDataUrl(this.slides[i], exportW, exportH);
          pdf.addImage(dataUrl, 'JPEG', 0, 0, exportW, exportH);
        }

        const safeName = (proj?.name || 'worship-presentation').replace(/[^a-z0-9-_]+/gi, '-').toLowerCase();
        pdf.save(`${safeName}.pdf`);
        WLS.toast(`Exported ${this.slides.length}-slide PDF successfully!`, 'success');
      } catch (err) {
        console.error('PDF export error:', err);
        WLS.toast(`PDF export failed: ${err.message}`, 'danger');
      } finally {
        WLS.hideLoading();
      }
    },

    async exportPPTX() {
      this.buildDeck();
      if (!this.slides.length) {
        WLS.toast('No slides to export. Add songs to your presentation first.', 'warning');
        return;
      }
      if (typeof global.PptxGenJS !== 'function') {
        WLS.toast('PowerPoint export library failed to load. Check internet connection.', 'danger');
        return;
      }

      const proj = WLS.Storage.getActiveProject();
      WLS.showLoading('Generating PowerPoint (.pptx)...', `Building ${this.slides.length} widescreen 16:9 slides`);

      try {
        const pptx = new global.PptxGenJS();
        pptx.layout = 'LAYOUT_16x9';
        pptx.author = WLS.Storage.getSettings().churchName || 'Worship Lyrics Studio';
        pptx.title = proj?.name || 'Worship Presentation';

        for (const slideData of this.slides) {
          const pSlide = pptx.addSlide();
          const style = slideData.style || {};
          const bg = style.bg || { type: 'color', value: '#000000' };

          if (bg.type === 'color') {
            pSlide.background = { color: (bg.value || '#000000').replace('#', '') };
          } else if (bg.type === 'image' && bg.value) {
            if (bg.value.startsWith('data:image')) {
              pSlide.background = { data: bg.value };
            } else {
              // Convert SVG/asset background to raster JPEG for universal PowerPoint compatibility
              const bgCanvas = document.createElement('canvas');
              bgCanvas.width = 1280;
              bgCanvas.height = 720;
              const bctx = bgCanvas.getContext('2d');
              bctx.fillStyle = '#05070e';
              bctx.fillRect(0, 0, 1280, 720);
              const img = await this.loadImage(bg.value);
              if (img) bctx.drawImage(img, 0, 0, 1280, 720);
              pSlide.background = { data: bgCanvas.toDataURL('image/jpeg', 0.9) };
            }
          }

          const fontFace = slideData.track === 'tamil' ? 'Latha' : 'Amasis MT Pro';
          const textColor = (style.textColor || '#FFFFFF').replace('#', '');
          const align = style.alignment || 'center';
          const isBold = (style.fontWeight || '700') === '700';

          if (slideData.type === 'title') {
            if (slideData.churchTag) {
              pSlide.addText(slideData.churchTag.toUpperCase(), {
                x: 0.8,
                y: 1.5,
                w: 8.4,
                h: 0.5,
                fontSize: 14,
                fontFace: 'Inter',
                color: textColor,
                align,
                bold: true
              });
            }
            pSlide.addText(slideData.titleText, {
              x: 0.7,
              y: 2.1,
              w: 8.6,
              h: 1.8,
              fontSize: 38,
              fontFace,
              color: textColor,
              align,
              bold: true,
              valign: 'middle'
            });
            if (slideData.subtitleText) {
              pSlide.addText(slideData.subtitleText, {
                x: 0.8,
                y: 4.0,
                w: 8.4,
                h: 0.5,
                fontSize: 18,
                fontFace: 'Inter',
                color: textColor,
                align
              });
            }
          } else {
            const ptSize = Math.round((style.fontSize || 40) * 0.72);
            const cueColor = (style.nextCueColor || '#FFC000').replace('#', '');
            const lineMultiple = Number(style.lineSpacing || 1.5);

            if (slideData.nextCueText || slideData.endWordText) {
              const runs = [
                {
                  text: `${slideData.text || ''}`,
                  options: {
                    fontSize: ptSize,
                    fontFace,
                    color: textColor,
                    bold: isBold
                  }
                }
              ];
              if (slideData.nextCueText) {
                runs.push({
                  text: `\n\n${slideData.nextCueText}`,
                  options: {
                    fontSize: ptSize,
                    fontFace: slideData.type === 'lyric2x2' ? 'Amasis MT Pro' : fontFace,
                    color: slideData.type === 'lyric2x2' ? textColor : cueColor,
                    bold: isBold
                  }
                });
              }
              if (slideData.endWordText) {
                const endCol = (slideData.endWordColor || '#FF3B30').replace('#', '');
                runs.push({
                  text: `\n\n${slideData.endWordText}`,
                  options: {
                    fontSize: ptSize,
                    fontFace,
                    color: endCol,
                    bold: true
                  }
                });
              }
              pSlide.addText(runs, {
                x: 0.55,
                y: 0.35,
                w: 8.9,
                h: 4.925,
                align,
                valign: 'middle',
                lineSpacingMultiple: lineMultiple
              });
            } else {
              pSlide.addText(slideData.text || '', {
                x: 0.65,
                y: 0.5,
                w: 8.7,
                h: 4.625,
                fontSize: ptSize,
                fontFace,
                color: textColor,
                align,
                valign: 'middle',
                bold: isBold,
                lineSpacingMultiple: lineMultiple
              });
            }
          }
        }

        const safeName = (proj?.name || 'worship-presentation').replace(/[^a-z0-9-_]+/gi, '-').toLowerCase();
        await pptx.writeFile({ fileName: `${safeName}.pptx` });
        WLS.toast(`Exported PowerPoint (.pptx) with ${this.slides.length} slides!`, 'success');
      } catch (err) {
        console.error('PPTX export error:', err);
        WLS.toast(`PPTX export failed: ${err.message}`, 'danger');
      } finally {
        WLS.hideLoading();
      }
    }
  };

  WLS.Presentation = Presentation;
})(window);
