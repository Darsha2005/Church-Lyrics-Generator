/* ==========================================================================
   Worship Lyrics Studio — Motion Background Studio (IndexedDB)
   Supports JPG, PNG, WEBP, MP4 & WebM backgrounds + per-song & live assignment
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});

  const BUILTIN_PRESETS = [
    {
      id: 'bg_builtin_aurora',
      name: 'Midnight Aurora',
      category: 'Worship',
      mediaType: 'image',
      src: 'assets/images/bg-midnight-aurora.svg',
      isBuiltIn: true,
      brightness: 100,
      contrast: 100,
      blur: 0,
      opacity: 100,
      darkOverlay: 30,
      gradientOverlay: 'vignette',
      textShadow: true,
      alignment: 'center',
      position: 'center',
      scaling: 'cover'
    },
    {
      id: 'bg_builtin_warm',
      name: 'Warm Sanctuary',
      category: 'Praise',
      mediaType: 'image',
      src: 'assets/images/bg-warm-sanctuary.svg',
      isBuiltIn: true,
      brightness: 100,
      contrast: 100,
      blur: 0,
      opacity: 100,
      darkOverlay: 30,
      gradientOverlay: 'gold',
      textShadow: true,
      alignment: 'center',
      position: 'center',
      scaling: 'cover'
    },
    {
      id: 'bg_builtin_cosmos',
      name: 'Deep Cosmos',
      category: 'Prayer',
      mediaType: 'image',
      src: 'assets/images/bg-deep-cosmos.svg',
      isBuiltIn: true,
      brightness: 100,
      contrast: 100,
      blur: 0,
      opacity: 100,
      darkOverlay: 35,
      gradientOverlay: 'obsidian',
      textShadow: true,
      alignment: 'center',
      position: 'center',
      scaling: 'cover'
    },
    {
      id: 'bg_builtin_emerald',
      name: 'Emerald Grace',
      category: 'General',
      mediaType: 'image',
      src: 'assets/images/bg-emerald-grace.svg',
      isBuiltIn: true,
      brightness: 100,
      contrast: 100,
      blur: 0,
      opacity: 100,
      darkOverlay: 30,
      gradientOverlay: 'vignette',
      textShadow: true,
      alignment: 'center',
      position: 'center',
      scaling: 'cover'
    },
    {
      id: 'bg_builtin_royal_violet',
      name: 'Royal Violet',
      category: 'Worship',
      mediaType: 'image',
      src: 'assets/images/bg-royal-violet.svg',
      isBuiltIn: true,
      brightness: 100,
      contrast: 102,
      blur: 0,
      opacity: 100,
      darkOverlay: 28,
      gradientOverlay: 'vignette',
      textShadow: true,
      alignment: 'center',
      position: 'center',
      scaling: 'cover'
    },
    {
      id: 'bg_builtin_champagne',
      name: 'Champagne Mist',
      category: 'Praise',
      mediaType: 'image',
      src: 'assets/images/bg-champagne-mist.svg',
      isBuiltIn: true,
      brightness: 100,
      contrast: 102,
      blur: 0,
      opacity: 100,
      darkOverlay: 30,
      gradientOverlay: 'gold',
      textShadow: true,
      alignment: 'center',
      position: 'center',
      scaling: 'cover'
    },
    {
      id: 'bg_builtin_charcoal_silk',
      name: 'Charcoal Silk',
      category: 'Sermon',
      mediaType: 'image',
      src: 'assets/images/bg-charcoal-silk.svg',
      isBuiltIn: true,
      brightness: 100,
      contrast: 100,
      blur: 0,
      opacity: 100,
      darkOverlay: 25,
      gradientOverlay: 'obsidian',
      textShadow: true,
      alignment: 'center',
      position: 'center',
      scaling: 'cover'
    }
  ];

  const DEFAULT_BG_ID_KEY = 'wls_default_motion_bg_id';
  const SONG_BG_MAP_KEY = 'wls_song_motion_bg_map';

  const BackgroundStudio = {
    items: [],
    selectedBgId: 'bg_builtin_aurora',
    categoryFilter: 'All',
    defaultBgId: '',
    songBgMap: {},
    stageObserver: null,

    async init() {
      this.loadMappings();
      this.bindEvents();
      this.setupObserver();
      await this.loadFromDB();
    },

    loadMappings() {
      this.defaultBgId = localStorage.getItem(DEFAULT_BG_ID_KEY) || '';
      try {
        this.songBgMap = JSON.parse(localStorage.getItem(SONG_BG_MAP_KEY) || '{}') || {};
      } catch (_) {
        this.songBgMap = {};
      }
    },

    setupObserver() {
      if (typeof ResizeObserver === 'undefined') return;
      this.stageObserver = new ResizeObserver((entries) => {
        entries.forEach((entry) => {
          const content = entry.target.querySelector('.wls-slide-content') || entry.target;
          WLS.Formatter.scaleVirtualSlide(content);
        });
      });
      const st = document.getElementById('bgStudioPreviewStage');
      if (st) this.stageObserver.observe(st);
    },

    bindEvents() {
      document.getElementById('bgUploadInput')?.addEventListener('change', (e) => {
        this.handleFilesUpload(e.target.files);
        e.target.value = '';
      });

      document.getElementById('bgCategoryFilter')?.addEventListener('change', (e) => {
        this.categoryFilter = e.target.value;
        this.renderGrid();
      });

      [
        'bgCustomBrightness',
        'bgCustomContrast',
        'bgCustomBlur',
        'bgCustomOpacity',
        'bgCustomDarkOverlay',
        'bgCustomGradient',
        'bgCustomAlign',
        'bgCustomPosition',
        'bgCustomScaling',
        'bgCustomShadowCheck'
      ].forEach((id) => {
        document.getElementById(id)?.addEventListener('input', () => this.updateSelectedVisualProps());
        document.getElementById(id)?.addEventListener('change', () => this.updateSelectedVisualProps());
      });

      document.getElementById('bgSaveCustomizationBtn')?.addEventListener('click', () => this.persistSelectedBg());
      document.getElementById('bgSetDefaultBtn')?.addEventListener('click', () => this.setDefaultBg());
      document.getElementById('bgAssignSongBtn')?.addEventListener('click', () => this.assignToSelectedSong());
      document.getElementById('bgApplyLiveBtn')?.addEventListener('click', () => this.applyToLiveProjector());
      document.getElementById('bgClearLiveBtn')?.addEventListener('click', () => this.clearLiveBackground());
      document.getElementById('bgRenameBtn')?.addEventListener('click', () => this.renameSelectedBg());
      document.getElementById('bgDeleteBtn')?.addEventListener('click', () => this.deleteSelectedBg());
    },

    async loadFromDB() {
      let userItems = [];
      try {
        if (WLS.AppDB) {
          userItems = await WLS.AppDB.getAll('backgrounds');
        }
      } catch (err) {
        console.warn('BackgroundStudio IndexedDB load failed:', err);
      }

      this.items = [...BUILTIN_PRESETS, ...(userItems || [])];
      if (!this.items.some((i) => i.id === this.selectedBgId)) {
        this.selectedBgId = this.items[0]?.id || null;
      }

      await this.updateStorageMeter();
      this.render();
    },

    async updateStorageMeter() {
      const meterEl = document.getElementById('bgStorageQuotaText');
      if (!meterEl || !WLS.AppDB) return;
      const est = await WLS.AppDB.estimateStorage();
      meterEl.textContent = `IndexedDB Usage: ${est.usageText} / ${est.quotaText}`;
    },

    async handleFilesUpload(fileList) {
      if (!fileList || !fileList.length) return;
      const category = document.getElementById('bgUploadCategory')?.value || 'Custom';

      for (const file of Array.from(fileList)) {
        const mime = (file.type || '').toLowerCase();
        const isVideo = mime.startsWith('video/') || /\.(mp4|webm)$/i.test(file.name);
        const isImage = mime.startsWith('image/') || /\.(jpg|jpeg|png|webp)$/i.test(file.name);
        if (!isVideo && !isImage) {
          WLS.toast(`Unsupported file type "${file.name}". Use JPG, PNG, WEBP, MP4, or WebM.`, 'warning');
          continue;
        }
        if (file.size > 35 * 1024 * 1024) {
          WLS.toast(`"${file.name}" is large (${WLS.AppDB.formatBytes(file.size)}). Browser IndexedDB quota may limit large videos.`, 'warning');
        }

        const rec = {
          id: WLS.uid('mbg'),
          name: file.name.replace(/\.[^.]+$/, ''),
          category,
          mediaType: isVideo ? 'video' : 'image',
          mimeType: file.type || (isVideo ? 'video/mp4' : 'image/png'),
          sizeBytes: file.size,
          blob: file,
          isBuiltIn: false,
          brightness: 100,
          contrast: 100,
          blur: 0,
          opacity: 100,
          darkOverlay: 35,
          gradientOverlay: 'vignette',
          textShadow: true,
          alignment: 'center',
          position: 'center',
          scaling: 'cover',
          createdAt: Date.now()
        };

        try {
          if (WLS.AppDB) await WLS.AppDB.put('backgrounds', rec);
          this.items.push(rec);
          this.selectedBgId = rec.id;
        } catch (err) {
          WLS.toast(`Could not save "${file.name}" (storage limit reached).`, 'danger');
        }
      }

      await this.updateStorageMeter();
      this.render();
      WLS.toast('Uploaded media background to IndexedDB library.', 'success');
    },

    getSelectedBg() {
      return this.items.find((i) => i.id === this.selectedBgId) || this.items[0] || null;
    },

    getBackgroundForSong(songId) {
      const assignedId = songId && this.songBgMap[songId];
      if (assignedId) {
        const found = this.items.find((i) => i.id === assignedId);
        if (found) return found;
      }
      if (this.defaultBgId) {
        const def = this.items.find((i) => i.id === this.defaultBgId);
        if (def) return def;
      }
      return null;
    },

    toSyncPayload(bg) {
      if (!bg) return null;
      const src = bg.isBuiltIn ? bg.src : (bg.src || '');
      return {
        id: bg.id,
        name: bg.name,
        mediaType: bg.mediaType,
        src,
        brightness: bg.brightness ?? 100,
        contrast: bg.contrast ?? 100,
        blur: bg.blur ?? 0,
        opacity: bg.opacity ?? 100,
        darkOverlay: bg.darkOverlay ?? 35,
        gradientOverlay: bg.gradientOverlay || 'none',
        textShadow: bg.textShadow !== false,
        alignment: bg.alignment || 'center',
        position: bg.position || 'center',
        scaling: bg.scaling || 'cover'
      };
    },

    updateSelectedVisualProps() {
      const bg = this.getSelectedBg();
      if (!bg) return;

      bg.brightness = Number(document.getElementById('bgCustomBrightness')?.value ?? 100);
      bg.contrast = Number(document.getElementById('bgCustomContrast')?.value ?? 100);
      bg.blur = Number(document.getElementById('bgCustomBlur')?.value ?? 0);
      bg.opacity = Number(document.getElementById('bgCustomOpacity')?.value ?? 100);
      bg.darkOverlay = Number(document.getElementById('bgCustomDarkOverlay')?.value ?? 35);
      bg.gradientOverlay = document.getElementById('bgCustomGradient')?.value || 'none';
      bg.alignment = document.getElementById('bgCustomAlign')?.value || 'center';
      bg.position = document.getElementById('bgCustomPosition')?.value || 'center';
      bg.scaling = document.getElementById('bgCustomScaling')?.value || 'cover';
      bg.textShadow = Boolean(document.getElementById('bgCustomShadowCheck')?.checked);

      this.syncSliderLabels(bg);
      this.renderLivePreview();
    },

    syncSliderLabels(bg) {
      if (!bg) return;
      const setLbl = (id, text) => {
        const el = document.getElementById(id);
        if (el) el.textContent = text;
      };
      setLbl('bgBrightnessVal', `${bg.brightness ?? 100}%`);
      setLbl('bgContrastVal', `${bg.contrast ?? 100}%`);
      setLbl('bgBlurVal', `${bg.blur ?? 0}px`);
      setLbl('bgOpacityVal', `${bg.opacity ?? 100}%`);
      setLbl('bgOverlayVal', `${bg.darkOverlay ?? 35}%`);
    },

    syncCustomizationInputs(bg) {
      if (!bg) return;
      const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.value = val;
      };
      setVal('bgCustomBrightness', bg.brightness ?? 100);
      setVal('bgCustomContrast', bg.contrast ?? 100);
      setVal('bgCustomBlur', bg.blur ?? 0);
      setVal('bgCustomOpacity', bg.opacity ?? 100);
      setVal('bgCustomDarkOverlay', bg.darkOverlay ?? 35);
      setVal('bgCustomGradient', bg.gradientOverlay || 'none');
      setVal('bgCustomAlign', bg.alignment || 'center');
      setVal('bgCustomPosition', bg.position || 'center');
      setVal('bgCustomScaling', bg.scaling || 'cover');
      const sh = document.getElementById('bgCustomShadowCheck');
      if (sh) sh.checked = bg.textShadow !== false;
      this.syncSliderLabels(bg);
    },

    async persistSelectedBg() {
      const bg = this.getSelectedBg();
      if (!bg) return;
      if (!bg.isBuiltIn && WLS.AppDB) {
        await WLS.AppDB.put('backgrounds', bg);
      }
      if (WLS.LiveSync?.state?.currentBackground?.id === bg.id) {
        this.applyToLiveProjector();
      }
      WLS.toast(`Saved visual settings for "${bg.name}".`, 'success');
    },

    setDefaultBg() {
      const bg = this.getSelectedBg();
      if (!bg) return;
      this.defaultBgId = bg.id;
      localStorage.setItem(DEFAULT_BG_ID_KEY, bg.id);
      this.renderGrid();
      WLS.toast(`Set "${bg.name}" as default motion background.`, 'success');
    },

    assignToSelectedSong() {
      const bg = this.getSelectedBg();
      const songId = document.getElementById('bgAssignSongSelect')?.value;
      if (!bg || !songId) return;
      this.songBgMap[songId] = bg.id;
      localStorage.setItem(SONG_BG_MAP_KEY, JSON.stringify(this.songBgMap));
      const song = WLS.Storage.getSongById(songId);
      WLS.toast(`Assigned "${bg.name}" to song "${song?.title || songId}".`, 'success');
    },

    applyToLiveProjector() {
      const bg = this.getSelectedBg();
      if (!bg || !WLS.LiveSync) return;
      WLS.LiveSync.publishState({
        currentBackground: this.toSyncPayload(bg)
      });
      WLS.toast(`Applied "${bg.name}" live to Projector.`, 'success');
    },

    clearLiveBackground() {
      if (!WLS.LiveSync) return;
      WLS.LiveSync.publishState({ currentBackground: null });
      WLS.toast('Cleared active motion background override.', 'info');
    },

    async renameSelectedBg() {
      const bg = this.getSelectedBg();
      if (!bg || bg.isBuiltIn) {
        WLS.toast('Built-in presets cannot be renamed.', 'info');
        return;
      }
      WLS.promptDialog('Rename Background', 'New Background Name', bg.name, async (name) => {
        bg.name = name;
        if (WLS.AppDB) await WLS.AppDB.put('backgrounds', bg);
        this.renderGrid();
      });
    },

    async deleteSelectedBg() {
      const bg = this.getSelectedBg();
      if (!bg || bg.isBuiltIn) {
        WLS.toast('Built-in presets cannot be deleted.', 'info');
        return;
      }
      WLS.confirmDialog('Delete Background', `Delete "${bg.name}" from IndexedDB?`, async () => {
        if (WLS.AppDB) {
          WLS.AppDB.revokeObjectUrl(bg.id);
          await WLS.AppDB.delete('backgrounds', bg.id);
        }
        this.items = this.items.filter((i) => i.id !== bg.id);
        this.selectedBgId = this.items[0]?.id || null;
        await this.updateStorageMeter();
        this.render();
      });
    },

    render() {
      const songSel = document.getElementById('bgAssignSongSelect');
      if (songSel) {
        songSel.innerHTML = WLS.Storage.getSongs()
          .map((s) => `<option value="${WLS.escapeHtml(s.id)}">${WLS.escapeHtml(s.title)}</option>`)
          .join('');
      }
      this.syncCustomizationInputs(this.getSelectedBg());
      this.renderGrid();
      this.renderLivePreview();
    },

    renderGrid() {
      const grid = document.getElementById('bgStudioGrid');
      const countBadge = document.getElementById('navBgCount');
      if (countBadge) countBadge.textContent = String(this.items.length);
      if (!grid) return;

      const filtered = this.categoryFilter === 'All'
        ? this.items
        : this.items.filter((i) => i.category === this.categoryFilter);

      grid.innerHTML = filtered
        .map((bg) => {
          const active = bg.id === this.selectedBgId;
          const isDef = bg.id === this.defaultBgId;
          const mediaSrc = bg.isBuiltIn ? bg.src : (WLS.AppDB ? WLS.AppDB.getBlobObjectUrl(bg) : '');
          const thumbHtml = bg.mediaType === 'video'
            ? `<video src="${WLS.escapeHtml(mediaSrc)}" muted loop playsinline class="wls-bg-thumb-media"></video>`
            : `<img src="${WLS.escapeHtml(mediaSrc)}" alt="${WLS.escapeHtml(bg.name)}" class="wls-bg-thumb-media" loading="lazy">`;

          return `
            <div class="wls-bg-card ${active ? 'active' : ''}" data-bg-id="${WLS.escapeHtml(bg.id)}" role="button">
              <div class="wls-bg-thumb-box wls-aspect-16-9">
                ${thumbHtml}
                <span class="badge ${bg.mediaType === 'video' ? 'text-bg-danger' : 'text-bg-dark'} wls-bg-type-pill">
                  ${bg.mediaType === 'video' ? '<i class="bi bi-camera-video-fill me-1"></i>Video' : 'Image'}
                </span>
                ${isDef ? '<span class="badge text-bg-warning text-dark wls-bg-def-pill">Default</span>' : ''}
              </div>
              <div class="p-2">
                <div class="fw-semibold small text-light text-truncate">${WLS.escapeHtml(bg.name)}</div>
                <div class="small text-secondary" style="font-size:0.72rem;">${WLS.escapeHtml(bg.category || 'General')}</div>
              </div>
            </div>
          `;
        })
        .join('');

      grid.querySelectorAll('[data-bg-id]').forEach((card) => {
        card.addEventListener('click', () => {
          this.selectedBgId = card.dataset.bgId;
          this.syncCustomizationInputs(this.getSelectedBg());
          this.renderGrid();
          this.renderLivePreview();
        });
      });
    },

    renderLivePreview() {
      const container = document.getElementById('bgStudioPreviewContent');
      const bg = this.getSelectedBg();
      if (!container || !bg) return;

      const mediaUrl = bg.isBuiltIn ? bg.src : (WLS.AppDB ? WLS.AppDB.getBlobObjectUrl(bg) : '');
      const payload = Object.assign(this.toSyncPayload(bg), { dataUrl: mediaUrl, src: mediaUrl });

      const sampleSlide = {
        id: 'bg_preview_slide',
        type: 'lyric',
        songTitle: 'Worship Preview',
        sectionLabel: 'Chorus',
        text: 'உன்னதமானவரின் உயர் மறைவில்\nசர்வ வல்லவரின் நிழலில் தங்குவேன்',
        nextCueText: 'என் அடைக்கலமே என் கோட்டையுமே',
        style: {
          fontFamily: "'Noto Sans Tamil', 'Latha', sans-serif",
          fontSize: 40,
          lineSpacing: 1.5,
          textColor: '#FFFFFF',
          nextCueColor: '#FACC15',
          textShadow: bg.textShadow !== false,
          alignment: bg.alignment || 'center',
          valign: bg.position || 'center'
        }
      };

      WLS.Formatter.renderSlideToContainer(container, sampleSlide, 'live', {
        motionBg: payload
      });
    }
  };

  WLS.BackgroundStudio = BackgroundStudio;
})(window);
