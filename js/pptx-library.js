/* ==========================================================================
   Worship Lyrics Studio — PowerPoint Library, IndexedDB & Slideshow Module
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});
  const DB_NAME = 'WLS_PowerPoint_DB';
  const DB_VERSION = 1;
  const STORE_NAME = 'presentations';

  function formatBytes(bytes) {
    const n = Number(bytes) || 0;
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  }

  function stripExtension(name) {
    return String(name || 'Untitled Presentation').replace(/\.(pptx|ppt)$/i, '');
  }

  /* -------------------- IndexedDB Wrapper -------------------- */
  const PptxDB = {
    dbPromise: null,

    open() {
      if (this.dbPromise) return this.dbPromise;
      this.dbPromise = new Promise((resolve, reject) => {
        if (!global.indexedDB) {
          reject(new Error('IndexedDB is not supported in this browser.'));
          return;
        }
        const req = global.indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            store.createIndex('uploadedAt', 'uploadedAt', { unique: false });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB.'));
      });
      return this.dbPromise;
    },

    async getAll() {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
    },

    async get(id) {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    },

    async put(record) {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const req = tx.objectStore(STORE_NAME).put(record);
        req.onsuccess = () => resolve(record);
        req.onerror = () => reject(req.error);
      });
    },

    async delete(id) {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const req = tx.objectStore(STORE_NAME).delete(id);
        req.onsuccess = () => resolve(true);
        req.onerror = () => reject(req.error);
      });
    }
  };

  /* -------------------- PowerPoint Library Controller -------------------- */
  const PptxLibrary = {
    items: [],
    searchQuery: '',
    sortBy: 'newest',
    activeItemId: null,
    activeSlideIndex: 0,
    isFullscreen: false,
    isBlackout: false,
    fsIdleTimer: null,
    stageObserver: null,
    replacingId: null,

    async init() {
      this.bindEvents();
      this.setupStageObservers();
      await this.loadFromDB();
    },

    setupStageObservers() {
      if (typeof ResizeObserver === 'undefined') return;
      this.stageObserver = new ResizeObserver((entries) => {
        entries.forEach((entry) => {
          const item = this.getActiveItem();
          const w = item?.parsedDeck?.slideWidth || 1280;
          const content = entry.target.querySelector('.wls-pptx-stage-content') || entry.target;
          WLS.PptxRenderer.scaleSlide(content, w);
        });
      });

      const detailStage = document.getElementById('pptxDetailStage');
      const fsStage = document.getElementById('pptxFullscreenStage');
      if (detailStage) this.stageObserver.observe(detailStage);
      if (fsStage) this.stageObserver.observe(fsStage);
    },

    bindEvents() {
      const importBtn = document.getElementById('pptxImportBtn');
      const fileInput = document.getElementById('pptxFileInput');
      const replaceInput = document.getElementById('pptxReplaceInput');
      const dropZone = document.getElementById('pptxDropZone');
      const searchInput = document.getElementById('pptxSearchInput');
      const sortSelect = document.getElementById('pptxSortSelect');

      importBtn?.addEventListener('click', () => fileInput?.click());
      dropZone?.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        fileInput?.click();
      });

      fileInput?.addEventListener('change', (e) => {
        if (e.target.files?.length) {
          this.handleFiles(e.target.files);
          e.target.value = '';
        }
      });

      replaceInput?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (file && this.replacingId) {
          await this.handleFiles([file], this.replacingId);
          this.replacingId = null;
        }
      });

      // Drag and drop
      if (dropZone) {
        ['dragenter', 'dragover'].forEach((evt) => {
          dropZone.addEventListener(evt, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropZone.classList.add('drag-over');
          });
        });
        ['dragleave', 'drop'].forEach((evt) => {
          dropZone.addEventListener(evt, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropZone.classList.remove('drag-over');
          });
        });
        dropZone.addEventListener('drop', (e) => {
          const files = e.dataTransfer?.files;
          if (files?.length) this.handleFiles(files);
        });
      }

      searchInput?.addEventListener('input', (e) => {
        this.searchQuery = e.target.value.trim().toLowerCase();
        this.renderLibrary();
      });

      sortSelect?.addEventListener('change', (e) => {
        this.sortBy = e.target.value;
        this.renderLibrary();
      });

      // Detail Viewer Controls
      document.getElementById('pptxBackToLibraryBtn')?.addEventListener('click', () => this.closeDetail());
      document.getElementById('pptxDetailPrevBtn')?.addEventListener('click', () => this.prevSlide());
      document.getElementById('pptxDetailNextBtn')?.addEventListener('click', () => this.nextSlide());
      document.getElementById('pptxDetailPresentBtn')?.addEventListener('click', () => {
        if (this.activeItemId) this.enterSlideshow(this.activeItemId, this.activeSlideIndex);
      });
      document.getElementById('pptxDetailDownloadBtn')?.addEventListener('click', () => {
        if (this.activeItemId) this.downloadOriginal(this.activeItemId);
      });
      document.getElementById('pptxDetailRenameBtn')?.addEventListener('click', () => {
        if (this.activeItemId) this.promptRename(this.activeItemId);
      });

      // Fullscreen Slideshow Controls
      document.getElementById('pptxFsPrevBtn')?.addEventListener('click', () => this.prevSlide());
      document.getElementById('pptxFsNextBtn')?.addEventListener('click', () => this.nextSlide());
      document.getElementById('pptxFsBlackoutBtn')?.addEventListener('click', () => this.toggleBlackout());
      document.getElementById('pptxFsExitBtn')?.addEventListener('click', () => this.exitSlideshow());

      const fsOverlay = document.getElementById('pptxFullscreenOverlay');
      fsOverlay?.addEventListener('mousemove', () => this.resetFsIdleTimer());
      fsOverlay?.addEventListener('click', (e) => {
        if (e.target.closest('#pptxFsControls')) return;
        this.resetFsIdleTimer();
      });

      document.addEventListener('keydown', (e) => this.handleKeydown(e));
      document.addEventListener('fullscreenchange', () => {
        if (!document.fullscreenElement && this.isFullscreen) {
          this.closeFullscreenOverlay();
        }
        setTimeout(() => this.rescaleVisibleStages(), 60);
      });
      document.addEventListener('webkitfullscreenchange', () => {
        if (!document.webkitFullscreenElement && this.isFullscreen) {
          this.closeFullscreenOverlay();
        }
        setTimeout(() => this.rescaleVisibleStages(), 60);
      });
    },

    handleKeydown(e) {
      const tag = (e.target && e.target.tagName) || '';
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || e.target?.isContentEditable) return;

      const isPptxDetail =
        document.getElementById('view-pptx')?.classList.contains('active') &&
        !document.getElementById('pptxDetailPanel')?.classList.contains('d-none');

      if (!this.isFullscreen && !isPptxDetail) return;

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
        case 'End': {
          e.preventDefault();
          const item = this.getActiveItem();
          if (item?.parsedDeck?.slideCount) this.goToSlide(item.parsedDeck.slideCount - 1);
          break;
        }
        case 'b':
        case 'B':
          e.preventDefault();
          this.toggleBlackout();
          break;
        case 'f':
        case 'F':
          if (isPptxDetail && !this.isFullscreen) {
            e.preventDefault();
            this.enterSlideshow(this.activeItemId, this.activeSlideIndex);
          }
          break;
        case 'Escape':
          if (this.isFullscreen) {
            e.preventDefault();
            this.exitSlideshow();
          }
          break;
      }
    },

    async loadFromDB() {
      try {
        this.items = await PptxDB.getAll();
        // Auto-upgrade any previously cached PPTX records to the latest PptxRenderer parserVersion
        if (WLS.PptxRenderer && typeof global.JSZip === 'function') {
          for (let i = 0; i < this.items.length; i++) {
            const item = this.items[i];
            if (!item.isLegacyPpt && item.originalBlob && item.parsedDeck?.parserVersion !== WLS.PptxRenderer.PARSER_VERSION) {
              try {
                const upgradedDeck = await WLS.PptxRenderer.parsePptx(item.originalBlob);
                const upgradedThumb = await WLS.PptxRenderer.generateSlideThumbnail(upgradedDeck);
                item.parsedDeck = upgradedDeck;
                item.slideCount = upgradedDeck.slideCount;
                item.slideWidth = upgradedDeck.slideWidth;
                item.slideHeight = upgradedDeck.slideHeight;
                item.thumbnailDataUrl = upgradedThumb;
                await PptxDB.put(item);
              } catch (e) {
                console.warn('Could not upgrade cached PPTX:', item.fileName, e);
              }
            }
          }
        }
      } catch (err) {
        console.error('IndexedDB load error:', err);
        this.items = [];
        WLS.toast('Could not access IndexedDB storage.', 'danger');
      }
      this.updateNavBadge();
      this.renderLibrary();
      if (WLS.SongGenerator) WLS.SongGenerator.refreshTargetPptxList();
      if (this.activeItemId && !document.getElementById('pptxDetailPanel')?.classList.contains('d-none')) {
        this.openPresentation(this.activeItemId);
      }
    },

    updateNavBadge() {
      const badge = document.getElementById('navPptxCount');
      if (badge) badge.textContent = this.items.length;
    },

    setUploadProgress(visible, percent = 0, label = '', detail = '') {
      const wrap = document.getElementById('pptxUploadProgressWrap');
      const bar = document.getElementById('pptxUploadProgressBar');
      const lbl = document.getElementById('pptxUploadStatusLabel');
      const det = document.getElementById('pptxUploadStatusDetail');
      if (!wrap) return;
      wrap.classList.toggle('d-none', !visible);
      if (bar) {
        bar.style.width = `${percent}%`;
        bar.setAttribute('aria-valuenow', String(percent));
      }
      if (lbl) lbl.textContent = label;
      if (det) det.textContent = detail;
    },

    async detectFileFormat(file) {
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      if (!['pptx', 'ppt'].includes(ext)) {
        return { valid: false, reason: 'Unsupported file format. Please upload .pptx or .ppt files.' };
      }
      const headerBuf = await file.slice(0, 8).arrayBuffer();
      const bytes = new Uint8Array(headerBuf);
      // ZIP magic: 50 4B 03 04
      const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
      // OLE2 legacy .ppt magic: D0 CF 11 E0 A1 B1 1A E1
      const isOle2 = bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0;

      if (isZip) return { valid: true, kind: 'pptx' };
      if (isOle2 || ext === 'ppt') return { valid: true, kind: 'legacy-ppt' };
      return { valid: false, reason: 'File does not appear to be a valid PowerPoint (.pptx / .ppt) file.' };
    },

    async handleFiles(fileList, replaceTargetId = null) {
      const files = Array.from(fileList || []);
      if (!files.length) return;

      let importedCount = 0;
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const basePct = Math.round((i / files.length) * 100);
        this.setUploadProgress(true, Math.max(5, basePct), `Importing ${file.name} (${i + 1}/${files.length})`, 'Validating format...');

        const check = await this.detectFileFormat(file);
        if (!check.valid) {
          WLS.toast(`${file.name}: ${check.reason}`, 'danger');
          continue;
        }

        try {
          if (check.kind === 'pptx') {
            const parsedDeck = await WLS.PptxRenderer.parsePptx(file, (pct, msg) => {
              const overall = Math.round(((i + pct / 100) / files.length) * 100);
              this.setUploadProgress(true, overall, `Importing ${file.name} (${i + 1}/${files.length})`, msg);
            });

            this.setUploadProgress(true, 92, `Saving ${file.name} to IndexedDB...`, 'Generating thumbnail & storing original file');
            const thumb = await WLS.PptxRenderer.generateSlideThumbnail(parsedDeck);

            const record = {
              id: replaceTargetId || WLS.uid('pptx'),
              title: stripExtension(file.name),
              fileName: file.name,
              fileType: 'pptx',
              isLegacyPpt: false,
              fileSize: file.size,
              uploadedAt: new Date().toISOString(),
              slideCount: parsedDeck.slideCount,
              slideWidth: parsedDeck.slideWidth,
              slideHeight: parsedDeck.slideHeight,
              thumbnailDataUrl: thumb,
              originalBlob: file,
              parsedDeck
            };

            await PptxDB.put(record);
            importedCount++;
          } else {
            // Legacy binary .ppt file — preserve original in IndexedDB and provide conversion workflow
            const record = {
              id: replaceTargetId || WLS.uid('ppt'),
              title: stripExtension(file.name),
              fileName: file.name,
              fileType: 'ppt',
              isLegacyPpt: true,
              fileSize: file.size,
              uploadedAt: new Date().toISOString(),
              slideCount: 0,
              slideWidth: 1280,
              slideHeight: 720,
              thumbnailDataUrl: '',
              originalBlob: file,
              parsedDeck: null
            };
            await PptxDB.put(record);
            importedCount++;
            WLS.toast(
              `"${file.name}" saved as legacy .ppt. Convert to .pptx in Keynote or PowerPoint for full browser slide rendering.`,
              'warning'
            );
          }
        } catch (err) {
          console.error('PPTX import failed:', err);
          WLS.toast(`Failed to import ${file.name}: ${err.message}`, 'danger');
        }
      }

      this.setUploadProgress(true, 100, 'Import complete', `${importedCount} presentation${importedCount === 1 ? '' : 's'} saved to IndexedDB`);
      setTimeout(() => this.setUploadProgress(false), 1200);

      await this.loadFromDB();
      if (replaceTargetId && this.activeItemId === replaceTargetId) {
        this.openPresentation(replaceTargetId);
      }
      if (importedCount > 0) {
        WLS.toast(`Saved ${importedCount} PowerPoint file${importedCount === 1 ? '' : 's'} to PowerPoint Library.`, 'success');
      }
    },

    getFilteredItems() {
      const q = this.searchQuery;
      const list = this.items.filter((item) => {
        if (!q) return true;
        return (
          (item.title || '').toLowerCase().includes(q) ||
          (item.fileName || '').toLowerCase().includes(q)
        );
      });

      list.sort((a, b) => {
        if (this.sortBy === 'title') return (a.title || '').localeCompare(b.title || '');
        if (this.sortBy === 'slides') return (b.slideCount || 0) - (a.slideCount || 0);
        if (this.sortBy === 'size') return (b.fileSize || 0) - (a.fileSize || 0);
        return new Date(b.uploadedAt) - new Date(a.uploadedAt);
      });
      return list;
    },

    renderLibrary() {
      const grid = document.getElementById('pptxCardsGrid');
      const countLbl = document.getElementById('pptxCountLabel');
      if (!grid) return;

      const items = this.getFilteredItems();
      if (countLbl) {
        countLbl.textContent = `${items.length} of ${this.items.length} presentation${this.items.length === 1 ? '' : 's'} stored locally in IndexedDB`;
      }

      if (!items.length) {
        grid.innerHTML = `
          <div class="col-12">
            <div class="wls-card text-center py-5">
              <i class="bi bi-file-earmark-slides fs-1 text-secondary d-block mb-2"></i>
              <h4 class="h6 fw-semibold">${this.items.length ? 'No presentations match your search' : 'Your PowerPoint Library is empty'}</h4>
              <p class="small text-secondary mb-3">
                Drag and drop <code>.pptx</code> or <code>.ppt</code> files above, or click <strong>Import PowerPoint</strong> to save decks directly in your browser.
              </p>
            </div>
          </div>
        `;
        return;
      }

      grid.innerHTML = '';
      items.forEach((item) => {
        const col = document.createElement('div');
        col.className = 'col-md-6 col-xl-4';

        const uploadDate = new Date(item.uploadedAt).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
          year: 'numeric'
        });

        col.innerHTML = `
          <div class="wls-pptx-card" data-pptx-id="${item.id}">
            <div class="wls-pptx-thumb-wrap">
              ${item.thumbnailDataUrl
                ? `<img src="${item.thumbnailDataUrl}" alt="${WLS.escapeHtml(item.title)}" class="wls-pptx-thumb-img">`
                : `<div class="wls-pptx-thumb-placeholder">
                     <i class="bi bi-file-earmark-slides-fill fs-1 ${item.isLegacyPpt ? 'text-warning' : 'text-primary'}"></i>
                     <span class="small text-secondary mt-1">${item.isLegacyPpt ? 'Legacy .ppt (Conversion Needed)' : `${item.slideCount} Slides`}</span>
                   </div>`
              }
              <span class="wls-pptx-slide-pill">
                ${item.isLegacyPpt ? 'Legacy .PPT' : `${item.slideCount} Slide${item.slideCount === 1 ? '' : 's'}`}
              </span>
            </div>

            <div class="p-3 d-flex flex-column flex-grow-1">
              <div class="min-w-0 mb-2">
                <h3 class="h6 fw-bold mb-1 text-truncate text-light" title="${WLS.escapeHtml(item.title)}">${WLS.escapeHtml(item.title)}</h3>
                <div class="small text-secondary text-truncate" title="${WLS.escapeHtml(item.fileName)}">
                  ${WLS.escapeHtml(item.fileName)}
                </div>
              </div>

              <div class="d-flex flex-wrap gap-2 small text-secondary mb-3">
                <span><i class="bi bi-hdd me-1"></i>${formatBytes(item.fileSize)}</span>
                <span>•</span>
                <span><i class="bi bi-calendar3 me-1"></i>${uploadDate}</span>
              </div>

              <div class="d-flex flex-wrap align-items-center justify-content-between gap-1 mt-auto pt-2 border-top border-secondary-subtle">
                <div class="d-flex gap-1">
                  <button class="btn btn-outline-light btn-sm pptx-open-btn" data-id="${item.id}" type="button">
                    <i class="bi bi-eye me-1"></i>Open
                  </button>
                  <button class="btn btn-primary btn-sm pptx-present-btn" data-id="${item.id}" type="button" ${item.isLegacyPpt ? 'disabled title="Convert .ppt to .pptx first"' : ''}>
                    <i class="bi bi-play-fill me-1"></i>Present
                  </button>
                </div>
                <div class="d-flex gap-1">
                  <button class="btn btn-outline-info btn-sm pptx-download-btn" data-id="${item.id}" type="button" title="Download Original">
                    <i class="bi bi-download"></i>
                  </button>
                  <button class="btn btn-outline-secondary btn-sm pptx-rename-btn" data-id="${item.id}" type="button" title="Rename">
                    <i class="bi bi-pencil"></i>
                  </button>
                  <button class="btn btn-outline-danger btn-sm pptx-delete-btn" data-id="${item.id}" type="button" title="Delete">
                    <i class="bi bi-trash"></i>
                  </button>
                </div>
              </div>
            </div>
          </div>
        `;

        // Click card thumbnail/body (excluding buttons) to open
        col.querySelector('.wls-pptx-thumb-wrap')?.addEventListener('click', () => this.openPresentation(item.id));
        col.querySelector('.pptx-open-btn')?.addEventListener('click', () => this.openPresentation(item.id));
        col.querySelector('.pptx-present-btn')?.addEventListener('click', () => this.enterSlideshow(item.id, 0));
        col.querySelector('.pptx-download-btn')?.addEventListener('click', () => this.downloadOriginal(item.id));
        col.querySelector('.pptx-rename-btn')?.addEventListener('click', () => this.promptRename(item.id));
        col.querySelector('.pptx-delete-btn')?.addEventListener('click', () => this.confirmDelete(item.id));

        grid.appendChild(col);
      });
    },

    getActiveItem() {
      return this.items.find((i) => i.id === this.activeItemId) || null;
    },

    openPresentation(id) {
      const item = this.items.find((i) => i.id === id);
      if (!item) return;

      this.activeItemId = id;
      this.activeSlideIndex = 0;

      document.getElementById('pptxLibraryPanel')?.classList.add('d-none');
      document.getElementById('pptxDetailPanel')?.classList.remove('d-none');

      document.getElementById('pptxDetailTitle').textContent = item.title;
      document.getElementById('pptxDetailMeta').textContent =
        `${item.fileName} • ${formatBytes(item.fileSize)} • ${item.isLegacyPpt ? 'Legacy .ppt' : `${item.slideCount} slides`}`;

      const legacyNotice = document.getElementById('pptxLegacyNotice');
      const viewerWorkspace = document.getElementById('pptxDetailWorkspace');
      const presentBtn = document.getElementById('pptxDetailPresentBtn');

      if (item.isLegacyPpt || !item.parsedDeck) {
        legacyNotice?.classList.remove('d-none');
        viewerWorkspace?.classList.add('d-none');
        if (presentBtn) presentBtn.disabled = true;

        const replaceBtn = document.getElementById('pptxReplaceWithPptxBtn');
        if (replaceBtn) {
          replaceBtn.onclick = () => {
            this.replacingId = item.id;
            document.getElementById('pptxReplaceInput')?.click();
          };
        }
        return;
      }

      legacyNotice?.classList.add('d-none');
      viewerWorkspace?.classList.remove('d-none');
      if (presentBtn) presentBtn.disabled = false;

      // Apply exact slide aspect ratio to detail stage
      const stage = document.getElementById('pptxDetailStage');
      if (stage) {
        stage.style.aspectRatio = `${item.parsedDeck.slideWidth} / ${item.parsedDeck.slideHeight}`;
      }

      this.renderDetailThumbnails();
      this.renderDetailStage();
    },

    closeDetail() {
      document.getElementById('pptxDetailPanel')?.classList.add('d-none');
      document.getElementById('pptxLibraryPanel')?.classList.remove('d-none');
    },

    renderDetailThumbnails() {
      const container = document.getElementById('pptxDetailThumbnails');
      const item = this.getActiveItem();
      if (!container || !item?.parsedDeck) return;

      const deck = item.parsedDeck;
      container.innerHTML = '';

      deck.slides.forEach((_, idx) => {
        const card = document.createElement('div');
        card.className = `wls-thumb-card ${idx === this.activeSlideIndex ? 'active' : ''}`;
        card.dataset.pptxSlideIdx = idx;

        const thumbStage = document.createElement('div');
        thumbStage.className = 'wls-thumb-stage';
        thumbStage.style.aspectRatio = `${deck.slideWidth} / ${deck.slideHeight}`;
        WLS.PptxRenderer.renderSlideToContainer(thumbStage, deck, idx, false);

        const meta = document.createElement('div');
        meta.className = 'wls-thumb-meta';
        meta.innerHTML = `<span>Slide ${idx + 1}</span><span>${idx + 1} / ${deck.slideCount}</span>`;

        card.appendChild(thumbStage);
        card.appendChild(meta);
        card.addEventListener('click', () => this.goToSlide(idx));
        container.appendChild(card);

        if (this.stageObserver) this.stageObserver.observe(thumbStage);
        requestAnimationFrame(() => WLS.PptxRenderer.scaleSlide(thumbStage, deck.slideWidth));
      });
    },

    renderDetailStage() {
      const item = this.getActiveItem();
      if (!item?.parsedDeck) return;
      const deck = item.parsedDeck;

      const stageContent = document.getElementById('pptxDetailStageContent');
      WLS.PptxRenderer.renderSlideToContainer(stageContent, deck, this.activeSlideIndex, false);

      const counter = document.getElementById('pptxDetailCounter');
      if (counter) {
        counter.textContent = `Slide ${this.activeSlideIndex + 1} / ${deck.slideCount}`;
      }

      if (this.isFullscreen) {
        const fsContent = document.getElementById('pptxFsSlideContent');
        WLS.PptxRenderer.renderSlideToContainer(fsContent, deck, this.activeSlideIndex, this.isBlackout);
        const fsCounter = document.getElementById('pptxFsCounter');
        if (fsCounter) {
          fsCounter.textContent = this.isBlackout
            ? `BLACKOUT • ${this.activeSlideIndex + 1} / ${deck.slideCount}`
            : `Slide ${this.activeSlideIndex + 1} / ${deck.slideCount}`;
        }
      }

      document.querySelectorAll('#pptxDetailThumbnails .wls-thumb-card').forEach((c) => {
        const active = Number(c.dataset.pptxSlideIdx) === this.activeSlideIndex;
        c.classList.toggle('active', active);
        if (active) c.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
      });
    },

    goToSlide(idx) {
      const item = this.getActiveItem();
      if (!item?.parsedDeck) return;
      const max = item.parsedDeck.slideCount - 1;
      this.activeSlideIndex = Math.max(0, Math.min(idx, max));
      this.isBlackout = false;
      this.renderDetailStage();
    },

    nextSlide() {
      const item = this.getActiveItem();
      if (!item?.parsedDeck) return;
      if (this.activeSlideIndex < item.parsedDeck.slideCount - 1) {
        this.activeSlideIndex++;
        this.isBlackout = false;
        this.renderDetailStage();
      }
    },

    prevSlide() {
      if (this.activeSlideIndex > 0) {
        this.activeSlideIndex--;
        this.isBlackout = false;
        this.renderDetailStage();
      }
    },

    toggleBlackout() {
      this.isBlackout = !this.isBlackout;
      const btn = document.getElementById('pptxFsBlackoutBtn');
      btn?.classList.toggle('active', this.isBlackout);
      this.renderDetailStage();
    },

    enterSlideshow(id, startIndex = 0) {
      const item = this.items.find((i) => i.id === id);
      if (!item || !item.parsedDeck || !item.parsedDeck.slideCount) {
        WLS.toast('This presentation has no renderable slides.', 'warning');
        return;
      }

      this.activeItemId = id;
      this.activeSlideIndex = Math.max(0, Math.min(startIndex, item.parsedDeck.slideCount - 1));
      this.isBlackout = false;
      this.isFullscreen = true;

      const overlay = document.getElementById('pptxFullscreenOverlay');
      const fsStage = document.getElementById('pptxFullscreenStage');
      if (!overlay || !fsStage) return;

      const w = item.parsedDeck.slideWidth || 1280;
      const h = item.parsedDeck.slideHeight || 720;
      fsStage.style.width = `min(100vw, calc(100vh * ${w} / ${h}))`;
      fsStage.style.height = `min(100vh, calc(100vw * ${h} / ${w}))`;

      overlay.classList.remove('d-none');
      this.renderDetailStage();
      this.resetFsIdleTimer();

      try {
        if (overlay.requestFullscreen) overlay.requestFullscreen().catch(() => {});
        else if (overlay.webkitRequestFullscreen) overlay.webkitRequestFullscreen();
      } catch (_) {}

      setTimeout(() => {
        overlay.focus();
        this.rescaleVisibleStages();
      }, 60);
    },

    exitSlideshow() {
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
      const overlay = document.getElementById('pptxFullscreenOverlay');
      if (overlay) {
        overlay.classList.add('d-none');
        overlay.classList.remove('fs-idle');
      }
      this.isFullscreen = false;
      this.isBlackout = false;
      clearTimeout(this.fsIdleTimer);
    },

    resetFsIdleTimer() {
      const overlay = document.getElementById('pptxFullscreenOverlay');
      if (!overlay) return;
      overlay.classList.remove('fs-idle');
      clearTimeout(this.fsIdleTimer);
      this.fsIdleTimer = setTimeout(() => {
        if (this.isFullscreen) overlay.classList.add('fs-idle');
      }, 2000);
    },

    rescaleVisibleStages() {
      const item = this.getActiveItem();
      const w = item?.parsedDeck?.slideWidth || 1280;
      WLS.PptxRenderer.scaleSlide(document.getElementById('pptxDetailStageContent'), w);
      WLS.PptxRenderer.scaleSlide(document.getElementById('pptxFsSlideContent'), w);
      document.querySelectorAll('#pptxDetailThumbnails .wls-thumb-stage').forEach((el) => {
        WLS.PptxRenderer.scaleSlide(el, w);
      });
    },

    async downloadOriginal(id) {
      const item = (await PptxDB.get(id)) || this.items.find((i) => i.id === id);
      if (!item || !item.originalBlob) {
        WLS.toast('Original PowerPoint file is unavailable.', 'danger');
        return;
      }
      const url = URL.createObjectURL(item.originalBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = item.fileName || `${item.title}.${item.fileType || 'pptx'}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      WLS.toast(`Downloading "${a.download}"...`, 'success');
    },

    promptRename(id) {
      const item = this.items.find((i) => i.id === id);
      if (!item) return;
      WLS.promptDialog('Rename PowerPoint', 'Presentation Name', item.title, async (newTitle) => {
        const fresh = await PptxDB.get(id);
        if (!fresh) return;
        fresh.title = newTitle;
        await PptxDB.put(fresh);
        await this.loadFromDB();
        if (this.activeItemId === id) {
          document.getElementById('pptxDetailTitle').textContent = newTitle;
        }
        WLS.toast(`Renamed to "${newTitle}".`, 'success');
      });
    },

    confirmDelete(id) {
      const item = this.items.find((i) => i.id === id);
      if (!item) return;
      WLS.confirmDialog(
        'Delete PowerPoint Presentation',
        `Permanently delete "${item.title}" (${item.fileName}) from local browser storage?`,
        async () => {
          await PptxDB.delete(id);
          if (this.activeItemId === id) {
            this.activeItemId = null;
            this.closeDetail();
          }
          await this.loadFromDB();
          WLS.toast('PowerPoint deleted from library.', 'warning');
        }
      );
    }
  };

  WLS.PptxDB = PptxDB;
  WLS.PptxLibrary = PptxLibrary;
})(window);
