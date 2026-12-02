/* ==========================================================================
   Worship Lyrics Studio — Live Lyrics Operator Control & Dual Screen Sync
   Controls Projector & Stage Confidence Monitor windows in real time.
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});

  const LiveControl = {
    sourceFilter: 'all', // 'all' | 'setlist'
    searchQuery: '',
    langMode: 'both', // 'tamil' | 'tanglish' | 'both'
    layoutMode: 'song', // 'song' | 'cue' | 'pair2x2' | 'split'
    autoLiveOnSongClick: true,
    selectedSongId: null,
    selectedSongSlides: [],
    liveSongId: null,
    liveSlideIndex: 0,
    liveDeckSlides: [],
    activeService: null,
    serviceQueue: [],
    serviceQueueIndex: -1,
    stageObserver: null,

    init() {
      this.bindEvents();
      this.setupStageObserver();

      const songs = WLS.Storage.getSongs();
      if (songs.length && !this.selectedSongId) {
        this.selectedSongId = songs[0].id;
      }

      if (WLS.LiveSync) {
        WLS.LiveSync.subscribe((state) => this.handleLiveStateUpdate(state));
        WLS.LiveSync.subscribeConnection((status) => this.updateConnectionUI(status));
        if (WLS.LiveSync.onCommand) {
          WLS.LiveSync.onCommand((cmd) => this.handleRemoteCommand(cmd));
        }
      }

      this.render();
    },

    handleRemoteCommand(cmd) {
      if (!cmd || !cmd.action) return;
      switch (cmd.action) {
        case 'nextSlide':
          this.nextSlide();
          break;
        case 'prevSlide':
          this.prevSlide();
          break;
        case 'nextSong':
          this.nextSong();
          break;
        case 'prevSong':
          this.prevSong();
          break;
        case 'selectSong':
          if (cmd.songId) this.goLiveAt(cmd.songId, Number(cmd.slideIndex || 0));
          break;
        case 'blank':
          this.setScreenMode('blank');
          break;
        case 'clear':
          this.setScreenMode('clear');
          break;
        case 'restore':
          this.restoreScreen();
          break;
        case 'prevServiceItem':
          this.stepServiceItem(-1);
          break;
        case 'nextServiceItem':
          this.stepServiceItem(1);
          break;
        case 'countdownStart':
          WLS.Countdown?.start(true);
          break;
        case 'countdownPause':
          WLS.Countdown?.pause();
          break;
        case 'countdownReset':
          WLS.Countdown?.reset();
          break;
      }
    },

    setupStageObserver() {
      if (typeof ResizeObserver === 'undefined') return;
      this.stageObserver = new ResizeObserver((entries) => {
        entries.forEach((entry) => {
          const content = entry.target.querySelector('.wls-slide-content') || entry.target;
          WLS.Formatter.scaleVirtualSlide(content);
        });
      });

      [
        'liveProjectorPreviewStage',
        'dualProjectorPreviewStage'
      ].forEach((id) => {
        const el = document.getElementById(id);
        if (el) this.stageObserver.observe(el);
      });
    },

    bindEvents() {
      document.getElementById('liveSourceTabs')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-source]');
        if (!btn) return;
        this.sourceFilter = btn.dataset.source;
        document.querySelectorAll('#liveSourceTabs [data-source]').forEach((b) => {
          b.classList.toggle('active', b.dataset.source === this.sourceFilter);
        });
        this.renderSongsList();
      });

      document.getElementById('liveSongSearch')?.addEventListener('input', (e) => {
        this.searchQuery = e.target.value.trim().toLowerCase();
        this.renderSongsList();
      });

      document.getElementById('liveLangMode')?.addEventListener('change', (e) => {
        this.langMode = e.target.value;
        this.renderSlidesGrid();
        if (this.liveSongId === this.selectedSongId) {
          this.liveDeckSlides = this.buildSlidesForSong(this.selectedSongId);
        }
      });

      document.getElementById('liveLayoutMode')?.addEventListener('change', (e) => {
        this.layoutMode = e.target.value;
        this.renderSlidesGrid();
        if (this.liveSongId === this.selectedSongId) {
          this.liveDeckSlides = this.buildSlidesForSong(this.selectedSongId);
        }
      });

      document.getElementById('liveAutoSwitchCheck')?.addEventListener('change', (e) => {
        this.autoLiveOnSongClick = e.target.checked;
      });

      document.getElementById('livePrevSongBtn')?.addEventListener('click', () => this.prevSong());
      document.getElementById('liveNextSongBtn')?.addEventListener('click', () => this.nextSong());
      document.getElementById('livePrevSlideBtn')?.addEventListener('click', () => this.prevSlide());
      document.getElementById('liveNextSlideBtn')?.addEventListener('click', () => this.nextSlide());
      document.getElementById('liveBlankBtn')?.addEventListener('click', () => this.setScreenMode('blank'));
      document.getElementById('liveClearBtn')?.addEventListener('click', () => this.setScreenMode('clear'));
      document.getElementById('liveRestoreBtn')?.addEventListener('click', () => this.restoreScreen());
      document.getElementById('liveLogoScreenBtn')?.addEventListener('click', () => this.setScreenMode('logo'));

      document.getElementById('liveOpenProjectorBtn')?.addEventListener('click', () => WLS.LiveSync.openProjectorWindow());
      document.getElementById('liveOpenStageBtn')?.addEventListener('click', () => WLS.LiveSync.openStageWindow());
      document.getElementById('liveWarnOpenProjectorBtn')?.addEventListener('click', () => WLS.LiveSync.openProjectorWindow());
      document.getElementById('liveWarnOpenStageBtn')?.addEventListener('click', () => WLS.LiveSync.openStageWindow());
      document.getElementById('liveResyncBtn')?.addEventListener('click', () => {
        WLS.LiveSync.forceResync();
        WLS.toast('Synchronized live state to connected displays.', 'info');
      });

      // Dual Screen View Controls
      document.getElementById('dualOpenProjectorBtn')?.addEventListener('click', () => WLS.LiveSync.openProjectorWindow());
      document.getElementById('dualOpenStageBtn')?.addEventListener('click', () => WLS.LiveSync.openStageWindow());
      document.getElementById('dualOpenBothBtn')?.addEventListener('click', () => {
        WLS.LiveSync.openProjectorWindow();
        setTimeout(() => WLS.LiveSync.openStageWindow(), 180);
      });
      document.getElementById('dualResyncBtn')?.addEventListener('click', () => {
        WLS.LiveSync.forceResync();
        WLS.toast('Display state broadcast sent to all windows.', 'success');
      });
      document.getElementById('dualBlankBtn')?.addEventListener('click', () => this.setScreenMode('blank'));
      document.getElementById('dualClearBtn')?.addEventListener('click', () => this.setScreenMode('clear'));
      document.getElementById('dualRestoreBtn')?.addEventListener('click', () => this.restoreScreen());
      document.getElementById('dualSongSelect')?.addEventListener('change', (e) => {
        if (e.target.value) this.goLiveAt(e.target.value, 0);
      });
      document.getElementById('dualPrevSongBtn')?.addEventListener('click', () => this.prevSong());
      document.getElementById('dualNextSongBtn')?.addEventListener('click', () => this.nextSong());
      document.getElementById('dualPrevSlideBtn')?.addEventListener('click', () => this.prevSlide());
      document.getElementById('dualNextSlideBtn')?.addEventListener('click', () => this.nextSlide());

      document.addEventListener('keydown', (e) => this.handleKeydown(e));
    },

    handleKeydown(e) {
      const tag = (e.target && e.target.tagName) || '';
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || e.target?.isContentEditable) return;

      const isActive =
        document.getElementById('view-live-control')?.classList.contains('active') ||
        document.getElementById('view-dual-screen')?.classList.contains('active');
      if (!isActive) return;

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
          this.goLiveAt(this.selectedSongId, 0);
          break;
        case 'End':
          e.preventDefault();
          if (this.selectedSongSlides.length) {
            this.goLiveAt(this.selectedSongId, this.selectedSongSlides.length - 1);
          }
          break;
        case 'b':
        case 'B':
          e.preventDefault();
          this.setScreenMode(WLS.LiveSync.state.screenMode === 'blank' ? 'live' : 'blank');
          break;
        case 'c':
        case 'C':
          e.preventDefault();
          this.setScreenMode(WLS.LiveSync.state.screenMode === 'clear' ? 'live' : 'clear');
          break;
        case 'r':
        case 'R':
          e.preventDefault();
          this.restoreScreen();
          break;
      }
    },

    getFilteredSongs() {
      const allSongs = WLS.Storage.getSongs();
      const activeProj = WLS.Storage.getActiveProject();
      let pool = allSongs;

      if (this.sourceFilter === 'setlist' && activeProj && Array.isArray(activeProj.songIds)) {
        const ordered = [];
        activeProj.songIds.forEach((id) => {
          const s = allSongs.find((song) => song.id === id);
          if (s) ordered.push(s);
        });
        pool = ordered;
      }

      if (!this.searchQuery) return pool;
      return pool.filter((s) => {
        const title = (s.title || '').toLowerCase();
        const cat = (s.category || '').toLowerCase();
        const lyrics = (s.stanzas || []).map((st) => `${st.tamil || ''} ${st.tanglish || ''}`).join(' ').toLowerCase();
        return title.includes(this.searchQuery) || cat.includes(this.searchQuery) || lyrics.includes(this.searchQuery);
      });
    },

    buildSlidesForSong(songId) {
      const song = WLS.Storage.getSongById(songId);
      if (!song) return [];
      const settings = WLS.Storage.getSettings();
      const activeProj = WLS.Storage.getActiveProject();
      const effectiveSong = this.layoutMode && this.layoutMode !== 'song'
        ? Object.assign({}, song, {
            formatting: Object.assign({}, song.formatting || {}, { slideLayoutMode: this.layoutMode })
          })
        : song;
      const override = activeProj
        ? { mode: activeProj.bgOverrideMode || 'black', value: activeProj.bgOverrideValue || '#000000' }
        : null;
      return WLS.Formatter.buildSongSlides(effectiveSong, settings, this.langMode, override);
    },

    getUpcomingSongTitle(currentSongId) {
      const orderedSongs = this.getFilteredSongs();
      const idx = orderedSongs.findIndex((s) => s.id === currentSongId);
      if (idx !== -1 && orderedSongs[idx + 1]) {
        return orderedSongs[idx + 1].title;
      }
      const activeProj = WLS.Storage.getActiveProject();
      if (activeProj && Array.isArray(activeProj.songIds)) {
        const pIdx = activeProj.songIds.indexOf(currentSongId);
        if (pIdx !== -1 && activeProj.songIds[pIdx + 1]) {
          const nextSong = WLS.Storage.getSongById(activeProj.songIds[pIdx + 1]);
          if (nextSong) return nextSong.title;
        }
      }
      return '';
    },

    selectSong(songId, sendFirstSlide = false) {
      this.selectedSongId = songId;
      this.renderSongsList();
      this.renderSlidesGrid();
      if (sendFirstSlide && this.selectedSongSlides.length) {
        this.goLiveAt(songId, 0);
      }
    },

    goLiveAt(songId, slideIndex) {
      const targetSongId = songId || this.selectedSongId;
      if (!targetSongId) return;
      const slides = this.buildSlidesForSong(targetSongId);
      if (!slides.length) return;

      const idx = Math.max(0, Math.min(slideIndex, slides.length - 1));
      this.selectedSongId = targetSongId;
      this.selectedSongSlides = slides;
      this.liveSongId = targetSongId;
      this.liveDeckSlides = slides;
      this.liveSlideIndex = idx;

      const cur = slides[idx];
      const prev = idx > 0 ? slides[idx - 1] : null;
      const next = slides[idx + 1] || null;
      const song = WLS.Storage.getSongById(targetSongId);
      const upcomingSongTitle = this.getUpcomingSongTitle(targetSongId);
      const settings = WLS.Storage.getSettings();

      const assignedBg = WLS.BackgroundStudio?.getBackgroundForSong
        ? WLS.BackgroundStudio.getBackgroundForSong(targetSongId)
        : null;
      const bgPayload = assignedBg
        ? WLS.BackgroundStudio.toSyncPayload(assignedBg)
        : WLS.LiveSync.state.currentBackground;

      const chart = WLS.ChordManager?.chartsBySongId?.[targetSongId] || null;
      const chordOverlay = chart
        ? {
            showOnStage: chart.stageMode || 'chords_lyrics',
            key: chart.key || '',
            originalKey: chart.originalKey || '',
            bpm: chart.bpm || '',
            timeSig: chart.timeSig || '',
            capo: chart.capo || 0,
            chartText: WLS.ChordManager.buildChartText(chart, chart.stageMode || 'chords_lyrics')
          }
        : {
            showOnStage: 'lyrics',
            key: '',
            originalKey: '',
            bpm: '',
            timeSig: '',
            capo: 0,
            chartText: ''
          };

      WLS.LiveSync.publishState({
        contentKind: 'lyrics',
        screenMode: 'live',
        currentSongId: targetSongId,
        previousSlide: prev,
        currentSlide: cur,
        nextSlide: next,
        slideNumber: idx + 1,
        totalSlides: slides.length,
        songTitle: song ? song.title : (cur.songTitle || 'Worship Song'),
        sectionLabel: cur.sectionLabel || (cur.type === 'title' ? 'Title Slide' : 'Lyrics'),
        upcomingSongTitle,
        deckModeLabel: this.langMode === 'both' ? 'Tamil + Tanglish' : (this.langMode === 'tanglish' ? 'Tanglish' : 'Tamil'),
        currentBackground: bgPayload || null,
        chordOverlay,
        churchName: settings.churchName || 'Grace Sanctuary',
        churchLogo: settings.logo || 'assets/icons/logo.svg',
        countdown: Object.assign({}, WLS.LiveSync.state.countdown, { showOnProjector: false })
      });

      this.renderSongsList();
      this.highlightLiveSlideCard();
    },

    startServiceSession(servicePlan, queue) {
      this.activeService = servicePlan || null;
      this.serviceQueue = Array.isArray(queue) ? queue : [];
      this.serviceQueueIndex = 0;
      if (this.serviceQueue.length) {
        this.goServiceQueueAt(0);
      }
      this.renderServiceSessionBanner();
    },

    exitServiceSession() {
      this.activeService = null;
      this.serviceQueue = [];
      this.serviceQueueIndex = -1;
      WLS.LiveSync.publishState({
        currentService: null,
        serviceItems: [],
        currentServiceItemIndex: -1
      });
      this.renderServiceSessionBanner();
    },

    goServiceQueueAt(idx) {
      if (!this.serviceQueue.length) return;
      const clamped = Math.max(0, Math.min(idx, this.serviceQueue.length - 1));
      this.serviceQueueIndex = clamped;
      const entry = this.serviceQueue[clamped];
      const prevEntry = clamped > 0 ? this.serviceQueue[clamped - 1] : null;
      const nextEntry = this.serviceQueue[clamped + 1] || null;
      const settings = WLS.Storage.getSettings();

      const nextDiffItem = this.serviceQueue.slice(clamped + 1).find((q) => q.serviceItemIndex !== entry.serviceItemIndex);

      if (entry.itemType === 'countdown') {
        const dur = Number(entry.durationSeconds || 300);
        WLS.LiveSync.publishState({
          contentKind: 'countdown',
          screenMode: 'live',
          currentService: {
            id: this.activeService?.id,
            title: this.activeService?.title,
            category: this.activeService?.category
          },
          serviceItems: (this.activeService?.items || []).map((it) => ({ id: it.id, itemType: it.itemType, title: it.title })),
          currentServiceItemIndex: entry.serviceItemIndex,
          previousSlide: prevEntry ? prevEntry.slide : null,
          currentSlide: entry.slide,
          nextSlide: nextEntry ? nextEntry.slide : null,
          slideNumber: clamped + 1,
          totalSlides: this.serviceQueue.length,
          songTitle: entry.songTitle || entry.serviceItemTitle,
          sectionLabel: 'Pre-Service Countdown',
          upcomingSongTitle: nextDiffItem ? nextDiffItem.serviceItemTitle : 'End of Service',
          countdown: Object.assign({}, WLS.LiveSync.state.countdown, {
            durationSeconds: dur,
            remainingSeconds: dur,
            status: 'running',
            endAt: Date.now() + dur * 1000,
            showOnProjector: true
          })
        });
      } else {
        if (entry.songId) {
          this.liveSongId = entry.songId;
          this.selectedSongId = entry.songId;
          this.renderSongsList();
          this.renderSlidesGrid();
        }
        const chart = entry.songId ? WLS.ChordManager?.chartsBySongId?.[entry.songId] : null;
        const bgForSong = entry.songId && WLS.BackgroundStudio?.getBackgroundForSong
          ? WLS.BackgroundStudio.getBackgroundForSong(entry.songId)
          : null;

        WLS.LiveSync.publishState({
          contentKind: entry.itemType === 'bible' ? 'bible' : entry.itemType === 'announcement' ? 'announcement' : entry.itemType === 'sermon' ? 'sermon' : 'lyrics',
          screenMode: 'live',
          currentService: {
            id: this.activeService?.id,
            title: this.activeService?.title,
            category: this.activeService?.category
          },
          serviceItems: (this.activeService?.items || []).map((it) => ({ id: it.id, itemType: it.itemType, title: it.title })),
          currentServiceItemIndex: entry.serviceItemIndex,
          currentSongId: entry.songId || null,
          previousSlide: prevEntry ? prevEntry.slide : null,
          currentSlide: entry.slide,
          nextSlide: nextEntry ? nextEntry.slide : null,
          slideNumber: clamped + 1,
          totalSlides: this.serviceQueue.length,
          songTitle: entry.songTitle || entry.serviceItemTitle,
          sectionLabel: (entry.slide && entry.slide.sectionLabel) || entry.itemType.toUpperCase(),
          upcomingSongTitle: nextDiffItem ? nextDiffItem.serviceItemTitle : 'End of Service',
          deckModeLabel: `Service • ${this.activeService?.title || ''}`,
          currentBackground: (entry.slide && entry.slide.motionBg) || (bgForSong ? WLS.BackgroundStudio.toSyncPayload(bgForSong) : WLS.LiveSync.state.currentBackground),
          chordOverlay: chart
            ? {
                showOnStage: chart.stageMode || 'chords_lyrics',
                key: chart.key || '',
                originalKey: chart.originalKey || '',
                bpm: chart.bpm || '',
                timeSig: chart.timeSig || '',
                capo: chart.capo || 0,
                chartText: WLS.ChordManager.buildChartText(chart, chart.stageMode || 'chords_lyrics')
              }
            : { showOnStage: 'lyrics', key: '', chartText: '' },
          churchName: settings.churchName || 'Grace Sanctuary',
          churchLogo: settings.logo || 'assets/icons/logo.svg',
          countdown: Object.assign({}, WLS.LiveSync.state.countdown, { showOnProjector: false })
        });
      }
      this.renderServiceSessionBanner();
    },

    stepServiceItem(delta) {
      if (!this.serviceQueue.length) {
        if (delta > 0) this.nextSong();
        else this.prevSong();
        return;
      }
      const curItemIdx = this.serviceQueue[this.serviceQueueIndex]?.serviceItemIndex ?? 0;
      const targetItemIdx = curItemIdx + delta;
      const foundPos = this.serviceQueue.findIndex((q) => q.serviceItemIndex === targetItemIdx);
      if (foundPos !== -1) {
        this.goServiceQueueAt(foundPos);
      }
    },

    renderServiceSessionBanner() {
      const el = document.getElementById('liveServiceQueueBanner');
      if (!el) return;
      if (!this.activeService || !this.serviceQueue.length) {
        el.classList.add('d-none');
        return;
      }
      el.classList.remove('d-none');
      const cur = this.serviceQueue[this.serviceQueueIndex];
      const titleEl = document.getElementById('liveServiceBannerTitle');
      const itemEl = document.getElementById('liveServiceBannerItem');
      if (titleEl) titleEl.textContent = `${this.activeService.title} (${this.serviceQueueIndex + 1}/${this.serviceQueue.length})`;
      if (itemEl && cur) itemEl.textContent = `Item ${(cur.serviceItemIndex || 0) + 1}: ${cur.serviceItemTitle}`;
    },

    nextSlide() {
      if (this.serviceQueue.length && this.serviceQueueIndex >= 0) {
        if (this.serviceQueueIndex < this.serviceQueue.length - 1) {
          this.goServiceQueueAt(this.serviceQueueIndex + 1);
        }
        return;
      }
      if (!this.liveDeckSlides.length) {
        if (this.selectedSongSlides.length) {
          this.goLiveAt(this.selectedSongId, 0);
        }
        return;
      }
      if (this.liveSlideIndex < this.liveDeckSlides.length - 1) {
        this.goLiveAt(this.liveSongId, this.liveSlideIndex + 1);
      } else {
        this.nextSong();
      }
    },

    prevSlide() {
      if (this.serviceQueue.length && this.serviceQueueIndex > 0) {
        this.goServiceQueueAt(this.serviceQueueIndex - 1);
        return;
      }
      if (!this.liveDeckSlides.length) {
        if (this.selectedSongSlides.length) {
          this.goLiveAt(this.selectedSongId, 0);
        }
        return;
      }
      if (this.liveSlideIndex > 0) {
        this.goLiveAt(this.liveSongId, this.liveSlideIndex - 1);
      } else {
        const songs = this.getFilteredSongs();
        const curId = this.liveSongId || this.selectedSongId;
        const curPos = songs.findIndex((s) => s.id === curId);
        if (curPos > 0) {
          const prevSong = songs[curPos - 1];
          const prevSlides = this.buildSlidesForSong(prevSong.id);
          if (prevSlides.length) {
            this.goLiveAt(prevSong.id, prevSlides.length - 1);
          }
        }
      }
    },

    nextSong() {
      const songs = this.getFilteredSongs();
      if (!songs.length) return;
      const curId = this.liveSongId || this.selectedSongId;
      const curPos = songs.findIndex((s) => s.id === curId);
      const nextPos = curPos !== -1 && curPos < songs.length - 1 ? curPos + 1 : 0;
      this.goLiveAt(songs[nextPos].id, 0);
    },

    prevSong() {
      const songs = this.getFilteredSongs();
      if (!songs.length) return;
      const curId = this.liveSongId || this.selectedSongId;
      const curPos = songs.findIndex((s) => s.id === curId);
      const prevPos = curPos > 0 ? curPos - 1 : songs.length - 1;
      this.goLiveAt(songs[prevPos].id, 0);
    },

    setScreenMode(mode) {
      if (!WLS.LiveSync.state.currentSlide && this.selectedSongSlides.length && mode === 'live') {
        this.goLiveAt(this.selectedSongId, 0);
        return;
      }
      WLS.LiveSync.setScreenMode(mode);
    },

    restoreScreen() {
      if (!WLS.LiveSync.state.currentSlide && this.selectedSongSlides.length) {
        this.goLiveAt(this.selectedSongId, 0);
        return;
      }
      WLS.LiveSync.restoreScreen();
    },

    render() {
      const songs = WLS.Storage.getSongs();
      if (!this.selectedSongId || !WLS.Storage.getSongById(this.selectedSongId)) {
        this.selectedSongId = songs[0]?.id || null;
      }
      this.renderSongsList();
      this.renderSlidesGrid();
      this.handleLiveStateUpdate(WLS.LiveSync.state);
      this.updateConnectionUI(WLS.LiveSync.getConnectionStatus());
    },

    renderSongsList() {
      const container = document.getElementById('liveSongsList');
      const countBadge = document.getElementById('liveSongPoolCount');
      if (!container) return;

      const songs = this.getFilteredSongs();
      if (countBadge) countBadge.textContent = String(songs.length);

      if (!songs.length) {
        container.innerHTML = '<div class="text-center text-secondary small py-4">No matching songs found.</div>';
        return;
      }

      container.innerHTML = songs
        .map((song) => {
          const isSelected = song.id === this.selectedSongId;
          const isLive = song.id === this.liveSongId;
          const slidesCount = this.buildSlidesForSong(song.id).length;
          return `
            <div class="wls-live-song-row ${isSelected ? 'selected' : ''} ${isLive ? 'is-live' : ''}" data-song-id="${WLS.escapeHtml(song.id)}" role="button" tabindex="0">
              <div class="d-flex align-items-center justify-content-between gap-2">
                <div class="fw-semibold text-light text-truncate small">${WLS.escapeHtml(song.title)}</div>
                <div class="d-flex align-items-center gap-1 flex-shrink-0">
                  ${isLive ? '<span class="badge text-bg-warning text-dark" style="font-size:0.65rem;">LIVE</span>' : ''}
                  <button type="button" class="btn btn-outline-warning btn-sm py-0 px-2 live-song-play-btn" data-song-id="${WLS.escapeHtml(song.id)}" title="Switch Live Stage & Projector to this song" style="font-size:0.7rem;">
                    <i class="bi bi-play-fill"></i>
                  </button>
                </div>
              </div>
              <div class="d-flex align-items-center justify-content-between mt-1" style="font-size:0.72rem;">
                <span class="text-secondary text-truncate">${WLS.escapeHtml(song.category || 'Worship')}</span>
                <span class="text-secondary font-monospace">${slidesCount} slides</span>
              </div>
            </div>
          `;
        })
        .join('');

      this.populateDualSongSelect(songs);

      container.querySelectorAll('.wls-live-song-row').forEach((row) => {
        row.addEventListener('click', (e) => {
          if (e.target.closest('.live-song-play-btn')) return;
          this.selectSong(row.dataset.songId, this.autoLiveOnSongClick);
        });
        row.addEventListener('dblclick', () => {
          this.selectSong(row.dataset.songId, true);
        });
      });

      container.querySelectorAll('.live-song-play-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.goLiveAt(btn.dataset.songId, 0);
        });
      });
    },

    populateDualSongSelect(songsList) {
      const sel = document.getElementById('dualSongSelect');
      if (!sel) return;
      const songs = songsList || this.getFilteredSongs();
      const activeId = this.liveSongId || this.selectedSongId || '';
      sel.innerHTML = songs.length
        ? songs
            .map((s) => `<option value="${WLS.escapeHtml(s.id)}" ${s.id === activeId ? 'selected' : ''}>${WLS.escapeHtml(s.title)}</option>`)
            .join('')
        : '<option value="">No songs available</option>';
    },

    renderSlidesGrid() {
      const grid = document.getElementById('liveSlidesGrid');
      const headerTitle = document.getElementById('liveSelectedSongTitle');
      const goLiveSongBtn = document.getElementById('liveSendSelectedSongBtn');
      if (!grid) return;

      const song = this.selectedSongId ? WLS.Storage.getSongById(this.selectedSongId) : null;
      if (!song) {
        if (headerTitle) headerTitle.textContent = 'Select a song from the left list';
        grid.innerHTML = '<div class="text-center text-secondary py-5">Choose any song to view and project its slides.</div>';
        return;
      }

      this.selectedSongSlides = this.buildSlidesForSong(song.id);
      if (headerTitle) headerTitle.textContent = `${song.title} (${this.selectedSongSlides.length} slides)`;

      if (goLiveSongBtn) {
        goLiveSongBtn.onclick = () => this.goLiveAt(song.id, 0);
      }

      grid.innerHTML = this.selectedSongSlides
        .map((slide, idx) => {
          const isCurrentLive =
            WLS.LiveSync.state.contentKind === 'lyrics' &&
            this.liveSongId === song.id &&
            this.liveSlideIndex === idx;
          const lines = slide.type === 'title' ? (slide.titleText || song.title) : (slide.text || '');
          const cue = slide.nextCueText || '';
          return `
            <button type="button" class="wls-live-slide-tile ${isCurrentLive ? 'active-live' : ''}" data-slide-idx="${idx}">
              <div class="d-flex align-items-center justify-content-between mb-2">
                <span class="badge ${isCurrentLive ? 'text-bg-warning text-dark' : 'text-bg-dark border border-secondary-subtle'} font-monospace">#${idx + 1}</span>
                <span class="small text-secondary text-truncate ms-2">${WLS.escapeHtml(slide.sectionLabel || (slide.type === 'title' ? 'Title' : 'Slide'))}</span>
              </div>
              <div class="wls-live-tile-text">${WLS.escapeHtml(lines)}</div>
              ${cue ? `<div class="wls-live-tile-cue">${WLS.escapeHtml(cue)}</div>` : ''}
            </button>
          `;
        })
        .join('');

      grid.querySelectorAll('.wls-live-slide-tile').forEach((tile) => {
        tile.addEventListener('click', () => {
          const idx = Number(tile.dataset.slideIdx || 0);
          this.goLiveAt(song.id, idx);
        });
      });
    },

    highlightLiveSlideCard() {
      document.querySelectorAll('#liveSlidesGrid .wls-live-slide-tile').forEach((tile) => {
        const idx = Number(tile.dataset.slideIdx);
        const isLive =
          WLS.LiveSync.state.contentKind === 'lyrics' &&
          this.liveSongId === this.selectedSongId &&
          idx === this.liveSlideIndex;
        tile.classList.toggle('active-live', isLive);
      });
    },

    handleLiveStateUpdate(state) {
      if (!state) return;

      // Update Live Control header telemetry
      const songTitleEl = document.getElementById('liveCurrentSongTitle');
      const counterEl = document.getElementById('liveCurrentSlideCounter');
      const modeBadgeEl = document.getElementById('liveCurrentModeBadge');

      if (songTitleEl) songTitleEl.textContent = state.songTitle || 'No Song Selected';
      if (counterEl) {
        counterEl.textContent = state.totalSlides
          ? `Slide ${state.slideNumber || 0} / ${state.totalSlides}`
          : (state.contentKind === 'announcement' ? 'Announcement Live' : state.contentKind === 'bible' ? 'Scripture Live' : 'Ready');
      }

      const cdShowing = state.screenMode === 'live' && ((state.countdown && state.countdown.showOnProjector) || state.contentKind === 'countdown');
      if (modeBadgeEl) {
        if (state.screenMode === 'blank' || state.screenMode === 'blackout') {
          modeBadgeEl.className = 'badge text-bg-danger';
          modeBadgeEl.textContent = 'BLANK SCREEN';
        } else if (state.screenMode === 'clear') {
          modeBadgeEl.className = 'badge text-bg-info';
          modeBadgeEl.textContent = 'CLEARED';
        } else if (state.screenMode === 'logo') {
          modeBadgeEl.className = 'badge text-bg-secondary';
          modeBadgeEl.textContent = 'LOGO';
        } else if (cdShowing) {
          modeBadgeEl.className = 'badge text-bg-warning text-dark';
          modeBadgeEl.textContent = 'COUNTDOWN';
        } else {
          modeBadgeEl.className = 'badge text-bg-success';
          modeBadgeEl.textContent = 'ON AIR • LIVE';
        }
      }

      // Highlight buttons
      document.getElementById('liveBlankBtn')?.classList.toggle('active', state.screenMode === 'blank' || state.screenMode === 'blackout');
      document.getElementById('liveClearBtn')?.classList.toggle('active', state.screenMode === 'clear');
      document.getElementById('liveLogoScreenBtn')?.classList.toggle('active', state.screenMode === 'logo');

      // Render Operator 16:9 Projector Output Preview (both Live Control & Dual Screen)
      ['liveProjectorPreviewContent', 'dualProjectorPreviewContent'].forEach((elId) => {
        const el = document.getElementById(elId);
        if (!el) return;
        let motionBg = state.currentBackground || null;
        if (motionBg && motionBg.id && !motionBg.src && !motionBg.dataUrl && WLS.BackgroundStudio) {
          const foundBg = WLS.BackgroundStudio.items.find((b) => b.id === motionBg.id);
          if (foundBg) {
            const url = foundBg.isBuiltIn ? foundBg.src : WLS.AppDB?.getBlobObjectUrl(foundBg);
            motionBg = Object.assign({}, motionBg, { dataUrl: url, src: url });
          }
        }
        if (cdShowing) {
          WLS.Formatter.renderCountdownToContainer(el, state.countdown, {
            churchName: state.churchName,
            churchLogo: state.churchLogo
          });
        } else {
          WLS.Formatter.renderSlideToContainer(el, state.currentSlide, state.screenMode || 'live', {
            fontZoom: state.fontZoom || 1,
            bgScrim: state.bgScrim !== undefined ? state.bgScrim : 0.35,
            churchName: state.churchName,
            churchLogo: state.churchLogo,
            motionBg
          });
        }
      });

      // Render Operator Stage Monitor Confidence Mirrors
      const curText = this.formatPreviewSummary(state.currentSlide);
      const nextText = this.formatPreviewSummary(state.nextSlide);
      const setText = (id, val) => {
        const node = document.getElementById(id);
        if (node) node.textContent = val;
      };

      setText('liveStageMirrorCurrent', curText || 'Select a slide to go live');
      setText('liveStageMirrorNext', nextText || 'End of deck');
      setText('liveStageMirrorUpcoming', state.upcomingSongTitle || 'End of Service Setlist');

      setText('dualStageSongTitle', state.songTitle || 'No Song Selected');
      setText('dualStageSlideCounter', state.totalSlides ? `SLIDE ${state.slideNumber} / ${state.totalSlides}` : 'LIVE');
      setText('dualStageCurrentText', curText || 'Waiting for operator slide...');
      setText('dualStageNextText', nextText || 'End of current song / deck');
      setText('dualStageUpcomingText', state.upcomingSongTitle || 'End of Service Setlist');

      this.highlightLiveSlideCard();
    },

    formatPreviewSummary(slide) {
      if (!slide) return '';
      if (slide.type === 'title') return slide.titleText || slide.songTitle || '';
      if (slide.type === 'announcement') return `${slide.titleText || slide.title || ''}\n${slide.description || ''}`.trim();
      if (slide.type === 'bible') return `${slide.reference || ''}\n${slide.tamilText || ''}\n${slide.englishText || ''}`.trim();
      return [slide.text, slide.nextCueText].filter(Boolean).join('\n');
    },

    updateConnectionUI(status) {
      const setBadge = (id, connected, label) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.className = `badge ${connected ? 'text-bg-success' : 'text-bg-secondary'}`;
        el.innerHTML = `<i class="bi ${connected ? 'bi-broadcast' : 'bi-plug'} me-1"></i>${label}: ${connected ? 'Connected' : 'Not Connected'}`;
      };

      setBadge('liveProjConnBadge', status.projectorConnected, 'Projector');
      setBadge('liveStageConnBadge', status.stageConnected, 'Stage Monitor');
      setBadge('dualProjConnBadge', status.projectorConnected, 'Projector Window');
      setBadge('dualStageConnBadge', status.stageConnected, 'Stage Monitor Window');
      setBadge('studioProjConnBadge', status.projectorConnected, 'Projector');
      setBadge('studioStageConnBadge', status.stageConnected, 'Stage');

      const warnBanner = document.getElementById('liveConnWarningBanner');
      if (warnBanner) {
        const missingProj = !status.projectorConnected;
        const missingStage = !status.stageConnected;
        warnBanner.classList.toggle('d-none', !missingProj && !missingStage);
        const msgEl = document.getElementById('liveConnWarningText');
        if (msgEl) {
          if (missingProj && missingStage) {
            msgEl.textContent = 'Projector Display and Stage Confidence Monitor windows are not connected yet.';
          } else if (missingProj) {
            msgEl.textContent = 'Projector Display window is not connected.';
          } else if (missingStage) {
            msgEl.textContent = 'Stage Confidence Monitor window is not connected.';
          }
        }
      }

      const dualWarn = document.getElementById('dualConnAlert');
      if (dualWarn) {
        const bothConnected = status.projectorConnected && status.stageConnected;
        dualWarn.className = `alert ${bothConnected ? 'alert-success' : 'alert-warning'} d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3 py-2 px-3 small`;
        const text = document.getElementById('dualConnAlertText');
        if (text) {
          if (bothConnected) {
            text.textContent = 'Both Projector Display and Stage Confidence Monitor are connected and synchronized via BroadcastChannel + localStorage.';
          } else {
            text.textContent = !status.projectorConnected && !status.stageConnected
              ? 'Neither Projector nor Stage window is currently open. Launch either window below to begin dual-screen worship projection.'
              : (!status.projectorConnected ? 'Projector Display window is disconnected. Click Open Projector Display.' : 'Stage Monitor window is disconnected. Click Open Stage Monitor.');
          }
        }
      }
    },

    rescaleAll() {
      WLS.Formatter.scaleVirtualSlide(document.getElementById('liveProjectorPreviewContent'));
      WLS.Formatter.scaleVirtualSlide(document.getElementById('dualProjectorPreviewContent'));
    }
  };

  WLS.LiveControl = LiveControl;
})(window);
