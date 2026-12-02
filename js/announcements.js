/* ==========================================================================
   Worship Lyrics Studio — Church Announcements Manager (IndexedDB)
   Supports Church Events, Service Timings, Offering Info, Special Meetings & Notices
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});
  const DB_NAME = 'WLS_Announcements_DB';
  const DB_VERSION = 1;
  const STORE_NAME = 'announcements';
  const SEEDED_FLAG_KEY = 'wls_announcements_seeded_v1';

  const AnnDB = {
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
        req.onerror = () => reject(req.error || new Error('Failed to open Announcements IndexedDB'));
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

  function createSeedAnnouncements() {
    const now = Date.now();
    return [
      {
        id: 'ann_seed_sunday',
        title: 'Sunday Morning Worship Service',
        category: 'Service Timing',
        dateText: 'Every Sunday',
        timeText: '09:00 AM & 11:00 AM',
        description: 'Join us with your family for praise, Tamil & Tanglish worship, and the Word of God.\nஞாயிறு காலை ஆராதனை — அனைவரையும் அன்புடன் வரவேற்கிறோம்.',
        imageDataUrl: '',
        bgColor: '#111520',
        updatedAt: now
      },
      {
        id: 'ann_seed_fasting',
        title: 'Mid-Week Fasting & Prayer Meeting',
        category: 'Special Meeting',
        dateText: 'Friday',
        timeText: '10:30 AM — Sanctuary Hall',
        description: 'Special intercessory prayer for church families, youth & missions. Come expecting God’s grace.',
        imageDataUrl: '',
        bgColor: '#16111c',
        updatedAt: now - 1000
      }
    ];
  }

  const Announcements = {
    items: [],
    selectedId: null,
    editingId: null,
    filterCategory: 'All',
    pendingImageDataUrl: '',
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
      const stage = document.getElementById('annPreviewStage');
      if (stage) this.stageObserver.observe(stage);
    },

    bindEvents() {
      document.getElementById('annForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        this.saveFromForm();
      });

      document.getElementById('annNewBtn')?.addEventListener('click', () => this.resetForm());
      document.getElementById('annCategoryFilter')?.addEventListener('change', (e) => {
        this.filterCategory = e.target.value;
        this.renderList();
      });

      document.getElementById('annImageInput')?.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        WLS.readImageFileAsDataUrl(file, (dataUrl) => {
          this.pendingImageDataUrl = dataUrl;
          this.updateFormImagePreview();
          this.renderPreview();
        });
      });

      document.getElementById('annRemoveImageBtn')?.addEventListener('click', () => {
        this.pendingImageDataUrl = '';
        const inp = document.getElementById('annImageInput');
        if (inp) inp.value = '';
        this.updateFormImagePreview();
        this.renderPreview();
      });

      ['annTitleInput', 'annCategoryInput', 'annDateInput', 'annTimeInput', 'annDescInput', 'annBgColorInput'].forEach((id) => {
        document.getElementById(id)?.addEventListener('input', () => this.renderPreview());
        document.getElementById(id)?.addEventListener('change', () => this.renderPreview());
      });

      document.getElementById('annSendLiveBtn')?.addEventListener('click', () => this.sendSelectedToProjector());
      document.getElementById('annPrevBtn')?.addEventListener('click', () => this.stepAnnouncement(-1));
      document.getElementById('annNextBtn')?.addEventListener('click', () => this.stepAnnouncement(1));
      document.getElementById('annRestoreLyricsBtn')?.addEventListener('click', () => {
        WLS.LiveSync.restoreScreen();
        WLS.toast('Restored live presentation display.', 'info');
      });
      document.getElementById('annOpenProjectorBtn')?.addEventListener('click', () => WLS.LiveSync.openProjectorWindow());
    },

    async loadFromDB() {
      try {
        let rows = await AnnDB.getAll();
        if (!rows.length && !localStorage.getItem(SEEDED_FLAG_KEY)) {
          const seeds = createSeedAnnouncements();
          for (const s of seeds) {
            await AnnDB.put(s);
          }
          localStorage.setItem(SEEDED_FLAG_KEY, '1');
          rows = seeds;
        }
        this.items = rows.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      } catch (err) {
        console.warn('Announcements IndexedDB unavailable:', err);
        this.items = [];
      }

      if (this.items.length && !this.selectedId) {
        this.loadIntoForm(this.items[0]);
      } else {
        this.renderPreview();
      }
      this.renderList();
      this.updateNavBadge();
    },

    updateNavBadge() {
      const badge = document.getElementById('navAnnouncementCount');
      if (badge) badge.textContent = String(this.items.length);
    },

    getFilteredItems() {
      if (!this.filterCategory || this.filterCategory === 'All') return this.items;
      return this.items.filter((a) => a.category === this.filterCategory);
    },

    getFormRecordPreview() {
      return {
        id: this.editingId || 'preview',
        title: document.getElementById('annTitleInput')?.value.trim() || 'Church Announcement',
        category: document.getElementById('annCategoryInput')?.value || 'Notice',
        dateText: document.getElementById('annDateInput')?.value.trim() || '',
        timeText: document.getElementById('annTimeInput')?.value.trim() || '',
        description: document.getElementById('annDescInput')?.value.trim() || '',
        imageDataUrl: this.pendingImageDataUrl || '',
        bgColor: document.getElementById('annBgColorInput')?.value || '#111520'
      };
    },

    buildSlideFromAnnouncement(ann) {
      const settings = WLS.Storage.getSettings();
      return {
        id: `ann_slide_${ann.id}`,
        type: 'announcement',
        songTitle: ann.title,
        sectionLabel: ann.category || 'Announcement',
        category: ann.category || 'Notice',
        title: ann.title,
        titleText: ann.title,
        dateText: ann.dateText || '',
        timeText: ann.timeText || '',
        description: ann.description || '',
        imageDataUrl: ann.imageDataUrl || '',
        churchName: settings.churchName || 'Grace Sanctuary',
        style: {
          bg: { type: 'color', value: ann.bgColor || '#111520' },
          fontFamily: "'Noto Sans Tamil', 'Inter', sans-serif",
          alignment: 'left',
          textColor: '#FFFFFF'
        }
      };
    },

    async saveFromForm() {
      const title = document.getElementById('annTitleInput')?.value.trim();
      if (!title) {
        WLS.toast('Enter an announcement title.', 'warning');
        return;
      }

      const record = {
        id: this.editingId || WLS.uid('ann'),
        title,
        category: document.getElementById('annCategoryInput')?.value || 'Notice',
        dateText: document.getElementById('annDateInput')?.value.trim() || '',
        timeText: document.getElementById('annTimeInput')?.value.trim() || '',
        description: document.getElementById('annDescInput')?.value.trim() || '',
        imageDataUrl: this.pendingImageDataUrl || '',
        bgColor: document.getElementById('annBgColorInput')?.value || '#111520',
        updatedAt: Date.now()
      };

      await AnnDB.put(record);
      localStorage.setItem(SEEDED_FLAG_KEY, '1');
      this.editingId = record.id;
      this.selectedId = record.id;

      const idx = this.items.findIndex((i) => i.id === record.id);
      if (idx === -1) this.items.unshift(record);
      else this.items[idx] = record;

      this.renderList();
      this.renderPreview();
      this.updateNavBadge();
      WLS.toast(`Saved announcement "${record.title}".`, 'success');
    },

    loadIntoForm(ann) {
      if (!ann) return;
      this.editingId = ann.id;
      this.selectedId = ann.id;
      this.pendingImageDataUrl = ann.imageDataUrl || '';

      const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.value = val ?? '';
      };

      setVal('annTitleInput', ann.title);
      setVal('annCategoryInput', ann.category || 'Church Event');
      setVal('annDateInput', ann.dateText || '');
      setVal('annTimeInput', ann.timeText || '');
      setVal('annDescInput', ann.description || '');
      setVal('annBgColorInput', ann.bgColor || '#111520');

      const fileInp = document.getElementById('annImageInput');
      if (fileInp) fileInp.value = '';
      this.updateFormImagePreview();
      this.renderList();
      this.renderPreview();
    },

    resetForm() {
      this.editingId = null;
      this.pendingImageDataUrl = '';
      ['annTitleInput', 'annDateInput', 'annTimeInput', 'annDescInput'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      const catEl = document.getElementById('annCategoryInput');
      if (catEl) catEl.value = 'Church Event';
      const bgEl = document.getElementById('annBgColorInput');
      if (bgEl) bgEl.value = '#111520';
      const fileInp = document.getElementById('annImageInput');
      if (fileInp) fileInp.value = '';

      this.updateFormImagePreview();
      this.renderPreview();
      document.getElementById('annTitleInput')?.focus();
    },

    async deleteAnnouncement(id) {
      const target = this.items.find((a) => a.id === id);
      if (!target) return;
      await AnnDB.delete(id);
      localStorage.setItem(SEEDED_FLAG_KEY, '1');
      this.items = this.items.filter((a) => a.id !== id);

      if (this.editingId === id || this.selectedId === id) {
        if (this.items.length) {
          this.loadIntoForm(this.items[0]);
        } else {
          this.selectedId = null;
          this.resetForm();
        }
      }
      this.renderList();
      this.updateNavBadge();
      WLS.toast(`Deleted "${target.title}".`, 'info');
    },

    updateFormImagePreview() {
      const box = document.getElementById('annImagePreviewBox');
      const img = document.getElementById('annImagePreviewThumb');
      if (!box || !img) return;
      if (this.pendingImageDataUrl) {
        box.classList.remove('d-none');
        img.src = this.pendingImageDataUrl;
      } else {
        box.classList.add('d-none');
        img.src = '';
      }
    },

    renderPreview() {
      const container = document.getElementById('annPreviewContent');
      if (!container) return;
      const rec = this.getFormRecordPreview();
      const slide = this.buildSlideFromAnnouncement(rec);
      const settings = WLS.Storage.getSettings();
      WLS.Formatter.renderSlideToContainer(container, slide, 'live', {
        churchName: settings.churchName || 'Grace Sanctuary'
      });
    },

    sendAnnouncementToProjector(ann) {
      const record = ann || this.getFormRecordPreview();
      const filtered = this.getFilteredItems();
      const idx = filtered.findIndex((a) => a.id === record.id);
      const slide = this.buildSlideFromAnnouncement(record);
      const nextAnn = idx !== -1 && filtered[idx + 1] ? this.buildSlideFromAnnouncement(filtered[idx + 1]) : null;
      const settings = WLS.Storage.getSettings();

      WLS.LiveSync.publishState({
        contentKind: 'announcement',
        screenMode: 'live',
        currentSlide: slide,
        nextSlide: nextAnn,
        slideNumber: idx !== -1 ? idx + 1 : 1,
        totalSlides: Math.max(1, filtered.length),
        songTitle: `Announcement: ${record.title}`,
        sectionLabel: record.category || 'Notice',
        upcomingSongTitle: nextAnn ? `Next Announcement: ${nextAnn.title}` : '',
        deckModeLabel: 'Announcement Slide',
        churchName: settings.churchName || 'Grace Sanctuary',
        churchLogo: settings.logo || 'assets/icons/logo.svg',
        countdown: Object.assign({}, WLS.LiveSync.state.countdown, { showOnProjector: false })
      });

      this.selectedId = record.id;
      this.renderList();
      WLS.toast(`Projected announcement "${record.title}".`, 'success');
    },

    sendSelectedToProjector() {
      const saved = this.selectedId ? this.items.find((a) => a.id === this.selectedId) : null;
      const rec = this.editingId ? this.getFormRecordPreview() : (saved || this.getFormRecordPreview());
      this.sendAnnouncementToProjector(rec);
    },

    stepAnnouncement(delta) {
      const pool = this.getFilteredItems();
      if (!pool.length) {
        WLS.toast('Save at least one announcement first.', 'warning');
        return;
      }
      let idx = pool.findIndex((a) => a.id === this.selectedId);
      if (idx === -1) idx = 0;
      else idx = (idx + delta + pool.length) % pool.length;

      const target = pool[idx];
      this.loadIntoForm(target);
      this.sendAnnouncementToProjector(target);
    },

    renderList() {
      const listEl = document.getElementById('annListContainer');
      const countEl = document.getElementById('annCountLabel');
      if (!listEl) return;

      const filtered = this.getFilteredItems();
      if (countEl) countEl.textContent = `${filtered.length} saved`;

      if (!filtered.length) {
        listEl.innerHTML = '<div class="text-center text-secondary small py-4">No announcements in this category yet. Create one using the form.</div>';
        return;
      }

      listEl.innerHTML = filtered
        .map((ann) => {
          const isSelected = ann.id === this.selectedId;
          return `
            <div class="wls-ann-list-item ${isSelected ? 'active' : ''}" data-ann-id="${WLS.escapeHtml(ann.id)}">
              <div class="d-flex align-items-start justify-content-between gap-2">
                <div class="min-w-0 flex-grow-1">
                  <div class="d-flex align-items-center gap-2 mb-1">
                    <span class="badge text-bg-warning text-dark" style="font-size:0.65rem;">${WLS.escapeHtml(ann.category || 'Notice')}</span>
                    ${ann.dateText || ann.timeText ? `<span class="small text-secondary text-truncate">${WLS.escapeHtml([ann.dateText, ann.timeText].filter(Boolean).join(' • '))}</span>` : ''}
                  </div>
                  <div class="fw-semibold text-light text-truncate">${WLS.escapeHtml(ann.title)}</div>
                  <div class="small text-secondary text-truncate mt-1">${WLS.escapeHtml(ann.description || '')}</div>
                </div>
                <div class="d-flex flex-column gap-1 flex-shrink-0">
                  <button type="button" class="btn btn-warning btn-sm py-0 px-2 fw-semibold ann-project-btn" data-id="${WLS.escapeHtml(ann.id)}" title="Display immediately on Projector">
                    <i class="bi bi-broadcast"></i> Go Live
                  </button>
                  <div class="btn-group btn-group-sm">
                    <button type="button" class="btn btn-outline-secondary py-0 px-2 ann-edit-btn" data-id="${WLS.escapeHtml(ann.id)}" title="Edit">
                      <i class="bi bi-pencil"></i>
                    </button>
                    <button type="button" class="btn btn-outline-danger py-0 px-2 ann-del-btn" data-id="${WLS.escapeHtml(ann.id)}" title="Delete">
                      <i class="bi bi-trash"></i>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          `;
        })
        .join('');

      listEl.querySelectorAll('.ann-project-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const item = this.items.find((a) => a.id === btn.dataset.id);
          if (item) {
            this.loadIntoForm(item);
            this.sendAnnouncementToProjector(item);
          }
        });
      });

      listEl.querySelectorAll('.ann-edit-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const item = this.items.find((a) => a.id === btn.dataset.id);
          if (item) this.loadIntoForm(item);
        });
      });

      listEl.querySelectorAll('.ann-del-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.deleteAnnouncement(btn.dataset.id);
        });
      });

      listEl.querySelectorAll('.wls-ann-list-item').forEach((card) => {
        card.addEventListener('click', () => {
          const item = this.items.find((a) => a.id === card.dataset.annId);
          if (item) this.loadIntoForm(item);
        });
      });
    },

    rescale() {
      WLS.Formatter.scaleVirtualSlide(document.getElementById('annPreviewContent'));
    }
  };

  WLS.Announcements = Announcements;
})(window);
