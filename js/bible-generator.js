/* ==========================================================================
   Worship Lyrics Studio — Dedicated Bilingual Bible Verse Generator (IndexedDB)
   Strict manual/verified scripture entry — zero auto-invented verses.
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});
  const DB_NAME = 'WLS_BibleVerses_DB';
  const DB_VERSION = 1;
  const STORE_NAME = 'bible_verses';

  const BibleDB = {
    dbPromise: null,

    open() {
      if (this.dbPromise) return this.dbPromise;
      this.dbPromise = new Promise((resolve, reject) => {
        if (!global.indexedDB) {
          reject(new Error('IndexedDB unavailable'));
          return;
        }
        const req = global.indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            store.createIndex('updatedAt', 'updatedAt', { unique: false });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('Failed to open Bible Verses IndexedDB'));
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

  const BibleGenerator = {
    items: [],
    selectedId: null,
    editingId: null,
    searchQuery: '',
    pendingBgImageDataUrl: '',
    alignment: 'center',
    stageObserver: null,

    async init() {
      this.bindEvents();
      this.setupObserver();
      await this.loadFromDB();
    },

    setupObserver() {
      if (typeof ResizeObserver === 'undefined') return;
      this.stageObserver = new ResizeObserver((entries) => {
        entries.forEach((entry) => {
          const content = entry.target.querySelector('.wls-slide-content') || entry.target;
          WLS.Formatter.scaleVirtualSlide(content);
        });
      });
      const stage = document.getElementById('biblePreviewStage');
      if (stage) this.stageObserver.observe(stage);
    },

    bindEvents() {
      document.getElementById('bibleForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        this.saveFromForm();
      });

      document.getElementById('bibleNewBtn')?.addEventListener('click', () => this.resetForm());
      document.getElementById('bibleSearchInput')?.addEventListener('input', (e) => {
        this.searchQuery = e.target.value.trim().toLowerCase();
        this.renderLibrary();
      });

      document.getElementById('bibleAlignGroup')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-align]');
        if (!btn) return;
        this.alignment = btn.dataset.align;
        document.querySelectorAll('#bibleAlignGroup [data-align]').forEach((b) => {
          b.classList.toggle('active', b.dataset.align === this.alignment);
        });
        this.renderPreview();
      });

      document.getElementById('bibleBgSelect')?.addEventListener('change', (e) => {
        const val = e.target.value;
        document.getElementById('bibleCustomBgColorWrap')?.classList.toggle('d-none', val !== 'custom-color');
        document.getElementById('bibleCustomBgImageWrap')?.classList.toggle('d-none', val !== 'custom-image');
        this.renderPreview();
      });

      document.getElementById('bibleBgImageInput')?.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        WLS.readImageFileAsDataUrl(file, (dataUrl) => {
          this.pendingBgImageDataUrl = dataUrl;
          this.renderPreview();
        });
      });

      [
        'bibleReferenceInput',
        'bibleTamilInput',
        'bibleEnglishInput',
        'bibleDisplayMode',
        'bibleTamilFont',
        'bibleEnglishFont',
        'bibleTamilSize',
        'bibleEnglishSize',
        'bibleBgColorInput',
        'bibleAccentColorInput'
      ].forEach((id) => {
        document.getElementById(id)?.addEventListener('input', () => {
          if (id === 'bibleTamilSize') {
            const v = document.getElementById('bibleTamilSizeVal');
            if (v) v.textContent = document.getElementById(id).value;
          }
          if (id === 'bibleEnglishSize') {
            const v = document.getElementById('bibleEnglishSizeVal');
            if (v) v.textContent = document.getElementById(id).value;
          }
          this.renderPreview();
        });
        document.getElementById(id)?.addEventListener('change', () => this.renderPreview());
      });

      document.getElementById('bibleSendLiveBtn')?.addEventListener('click', () => this.sendCurrentToProjector());
      document.getElementById('bibleRestoreLyricsBtn')?.addEventListener('click', () => {
        WLS.LiveSync.restoreScreen();
        WLS.toast('Restored presentation display.', 'info');
      });
      document.getElementById('bibleOpenProjectorBtn')?.addEventListener('click', () => WLS.LiveSync.openProjectorWindow());
    },

    async loadFromDB() {
      try {
        const rows = await BibleDB.getAll();
        this.items = rows.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      } catch (err) {
        console.warn('Bible Verses IndexedDB unavailable:', err);
        this.items = [];
      }

      if (this.items.length && !this.selectedId) {
        this.loadIntoForm(this.items[0]);
      } else {
        this.renderPreview();
      }
      this.renderLibrary();
      this.updateNavBadge();
    },

    updateNavBadge() {
      const badge = document.getElementById('navBibleCount');
      if (badge) badge.textContent = String(this.items.length);
    },

    resolveBgSpec(record) {
      const bgType = record.bgType || '#0b0e14';
      if (bgType === 'custom-image' && record.bgImageDataUrl) {
        return { type: 'image', value: record.bgImageDataUrl };
      }
      if (bgType.startsWith('assets/')) {
        return { type: 'image', value: bgType };
      }
      if (bgType === 'custom-color') {
        return { type: 'color', value: record.bgColor || '#000000' };
      }
      return { type: 'color', value: bgType.startsWith('#') ? bgType : '#0b0e14' };
    },

    getFormRecord() {
      return {
        id: this.editingId || 'preview',
        reference: document.getElementById('bibleReferenceInput')?.value.trim() || '',
        tamilText: document.getElementById('bibleTamilInput')?.value.trim() || '',
        englishText: document.getElementById('bibleEnglishInput')?.value.trim() || '',
        displayMode: document.getElementById('bibleDisplayMode')?.value || 'bilingual',
        tamilFont: document.getElementById('bibleTamilFont')?.value || "'Noto Sans Tamil', 'Latha', sans-serif",
        englishFont: document.getElementById('bibleEnglishFont')?.value || "'Noto Serif', 'Georgia', serif",
        tamilSize: Number(document.getElementById('bibleTamilSize')?.value || 38),
        englishSize: Number(document.getElementById('bibleEnglishSize')?.value || 32),
        alignment: this.alignment || 'center',
        bgType: document.getElementById('bibleBgSelect')?.value || '#0b0e14',
        bgColor: document.getElementById('bibleBgColorInput')?.value || '#090b10',
        bgImageDataUrl: this.pendingBgImageDataUrl || '',
        accentColor: document.getElementById('bibleAccentColorInput')?.value || '#FACC15'
      };
    },

    buildSlideFromRecord(record) {
      const bg = this.resolveBgSpec(record);
      return {
        id: `bible_slide_${record.id}`,
        type: 'bible',
        songTitle: record.reference || 'Scripture Reading',
        sectionLabel: 'Bible Verse',
        reference: record.reference || 'Enter Bible Verse Reference',
        tamilText: record.tamilText || '',
        englishText: record.englishText || '',
        displayMode: record.displayMode || 'bilingual',
        tamilFont: record.tamilFont,
        tamilSize: record.tamilSize || 38,
        englishFont: record.englishFont,
        englishSize: record.englishSize || 32,
        accentColor: record.accentColor || '#FACC15',
        style: {
          bg,
          alignment: record.alignment || 'center',
          textColor: '#FFFFFF',
          textShadow: true
        }
      };
    },

    async saveFromForm() {
      const rec = this.getFormRecord();
      if (!rec.reference) {
        WLS.toast('Enter the Bible verse reference before saving.', 'warning');
        return;
      }
      if (!rec.tamilText && !rec.englishText) {
        WLS.toast('Enter Tamil or English verse text (no text is auto-generated).', 'warning');
        return;
      }

      const record = Object.assign({}, rec, {
        id: this.editingId || WLS.uid('verse'),
        updatedAt: Date.now()
      });

      await BibleDB.put(record);
      this.editingId = record.id;
      this.selectedId = record.id;

      const idx = this.items.findIndex((i) => i.id === record.id);
      if (idx === -1) this.items.unshift(record);
      else this.items[idx] = record;

      this.renderLibrary();
      this.renderPreview();
      this.updateNavBadge();
      WLS.toast(`Saved Bible verse "${record.reference}" to library.`, 'success');
    },

    loadIntoForm(verse) {
      if (!verse) return;
      this.editingId = verse.id;
      this.selectedId = verse.id;
      this.alignment = verse.alignment || 'center';
      this.pendingBgImageDataUrl = verse.bgImageDataUrl || '';

      const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.value = val ?? '';
      };

      setVal('bibleReferenceInput', verse.reference || '');
      setVal('bibleTamilInput', verse.tamilText || '');
      setVal('bibleEnglishInput', verse.englishText || '');
      setVal('bibleDisplayMode', verse.displayMode || 'bilingual');
      setVal('bibleTamilFont', verse.tamilFont || "'Noto Sans Tamil', 'Latha', sans-serif");
      setVal('bibleEnglishFont', verse.englishFont || "'Noto Serif', 'Georgia', serif");
      setVal('bibleTamilSize', verse.tamilSize || 38);
      setVal('bibleEnglishSize', verse.englishSize || 32);
      setVal('bibleBgSelect', verse.bgType || '#0b0e14');
      setVal('bibleBgColorInput', verse.bgColor || '#090b10');
      setVal('bibleAccentColorInput', verse.accentColor || '#FACC15');

      const tv = document.getElementById('bibleTamilSizeVal');
      if (tv) tv.textContent = String(verse.tamilSize || 38);
      const ev = document.getElementById('bibleEnglishSizeVal');
      if (ev) ev.textContent = String(verse.englishSize || 32);

      document.querySelectorAll('#bibleAlignGroup [data-align]').forEach((b) => {
        b.classList.toggle('active', b.dataset.align === this.alignment);
      });
      document.getElementById('bibleCustomBgColorWrap')?.classList.toggle('d-none', verse.bgType !== 'custom-color');
      document.getElementById('bibleCustomBgImageWrap')?.classList.toggle('d-none', verse.bgType !== 'custom-image');

      this.renderLibrary();
      this.renderPreview();
    },

    resetForm() {
      this.editingId = null;
      this.pendingBgImageDataUrl = '';
      ['bibleReferenceInput', 'bibleTamilInput', 'bibleEnglishInput'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      this.alignment = 'center';
      document.querySelectorAll('#bibleAlignGroup [data-align]').forEach((b) => {
        b.classList.toggle('active', b.dataset.align === 'center');
      });
      this.renderPreview();
      document.getElementById('bibleReferenceInput')?.focus();
    },

    async deleteVerse(id) {
      const target = this.items.find((v) => v.id === id);
      if (!target) return;
      await BibleDB.delete(id);
      this.items = this.items.filter((v) => v.id !== id);
      if (this.editingId === id || this.selectedId === id) {
        if (this.items.length) this.loadIntoForm(this.items[0]);
        else {
          this.selectedId = null;
          this.resetForm();
        }
      }
      this.renderLibrary();
      this.updateNavBadge();
      WLS.toast(`Deleted "${target.reference}".`, 'info');
    },

    renderPreview() {
      const container = document.getElementById('biblePreviewContent');
      if (!container) return;
      const rec = this.getFormRecord();
      const slide = this.buildSlideFromRecord(rec);
      WLS.Formatter.renderSlideToContainer(container, slide, 'live', { bgScrim: 0.4 });
    },

    sendVerseToProjector(verse) {
      const rec = verse || this.getFormRecord();
      if (!rec.reference && !rec.tamilText && !rec.englishText) {
        WLS.toast('Enter a Bible reference and verse text before projecting.', 'warning');
        return;
      }
      const slide = this.buildSlideFromRecord(rec);
      const settings = WLS.Storage.getSettings();
      const idx = this.items.findIndex((v) => v.id === rec.id);
      const nextVerse = idx !== -1 && this.items[idx + 1] ? this.buildSlideFromRecord(this.items[idx + 1]) : null;

      WLS.LiveSync.publishState({
        contentKind: 'bible',
        screenMode: 'live',
        currentSlide: slide,
        nextSlide: nextVerse,
        slideNumber: idx !== -1 ? idx + 1 : 1,
        totalSlides: Math.max(1, this.items.length),
        songTitle: rec.reference || 'Scripture Reading',
        sectionLabel: 'Bible Verse',
        upcomingSongTitle: nextVerse ? `Next Verse: ${nextVerse.reference}` : '',
        deckModeLabel: 'Bible Scripture',
        churchName: settings.churchName || 'Grace Sanctuary',
        churchLogo: settings.logo || 'assets/icons/logo.svg',
        countdown: Object.assign({}, WLS.LiveSync.state.countdown, { showOnProjector: false })
      });

      this.selectedId = rec.id;
      this.renderLibrary();
      WLS.toast(`Sent "${rec.reference || 'Bible Verse'}" to Projector.`, 'success');
    },

    sendCurrentToProjector() {
      this.sendVerseToProjector(this.getFormRecord());
    },

    renderLibrary() {
      const listEl = document.getElementById('bibleLibraryContainer');
      const countEl = document.getElementById('bibleLibraryCount');
      if (!listEl) return;

      const filtered = !this.searchQuery
        ? this.items
        : this.items.filter((v) =>
            `${v.reference} ${v.tamilText} ${v.englishText}`.toLowerCase().includes(this.searchQuery)
          );

      if (countEl) countEl.textContent = `${filtered.length} saved`;

      if (!filtered.length) {
        listEl.innerHTML =
          '<div class="text-center text-secondary small py-4">No saved Bible verses yet. Enter a verified reference along with Tamil and/or English text and click <strong>Save Verse</strong>.</div>';
        return;
      }

      listEl.innerHTML = filtered
        .map((v) => {
          const isSelected = v.id === this.selectedId;
          return `
            <div class="wls-ann-list-item ${isSelected ? 'active' : ''}" data-verse-id="${WLS.escapeHtml(v.id)}">
              <div class="d-flex align-items-start justify-content-between gap-2">
                <div class="min-w-0 flex-grow-1">
                  <div class="fw-bold text-warning small text-truncate">${WLS.escapeHtml(v.reference)}</div>
                  ${v.tamilText ? `<div class="small text-light text-truncate mt-1">${WLS.escapeHtml(v.tamilText)}</div>` : ''}
                  ${v.englishText ? `<div class="small text-secondary text-truncate">${WLS.escapeHtml(v.englishText)}</div>` : ''}
                </div>
                <div class="d-flex flex-column gap-1 flex-shrink-0">
                  <button type="button" class="btn btn-warning btn-sm py-0 px-2 fw-semibold bible-project-btn" data-id="${WLS.escapeHtml(v.id)}" title="Send directly to Projector">
                    <i class="bi bi-broadcast"></i> Send Live
                  </button>
                  <div class="btn-group btn-group-sm">
                    <button type="button" class="btn btn-outline-secondary py-0 px-2 bible-edit-btn" data-id="${WLS.escapeHtml(v.id)}" title="Edit">
                      <i class="bi bi-pencil"></i>
                    </button>
                    <button type="button" class="btn btn-outline-danger py-0 px-2 bible-del-btn" data-id="${WLS.escapeHtml(v.id)}" title="Delete">
                      <i class="bi bi-trash"></i>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          `;
        })
        .join('');

      listEl.querySelectorAll('.bible-project-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const item = this.items.find((v) => v.id === btn.dataset.id);
          if (item) {
            this.loadIntoForm(item);
            this.sendVerseToProjector(item);
          }
        });
      });

      listEl.querySelectorAll('.bible-edit-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const item = this.items.find((v) => v.id === btn.dataset.id);
          if (item) this.loadIntoForm(item);
        });
      });

      listEl.querySelectorAll('.bible-del-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.deleteVerse(btn.dataset.id);
        });
      });

      listEl.querySelectorAll('.wls-ann-list-item').forEach((card) => {
        card.addEventListener('click', () => {
          const item = this.items.find((v) => v.id === card.dataset.verseId);
          if (item) this.loadIntoForm(item);
        });
      });
    },

    rescale() {
      WLS.Formatter.scaleVirtualSlide(document.getElementById('biblePreviewContent'));
    }
  };

  WLS.BibleGenerator = BibleGenerator;
})(window);
