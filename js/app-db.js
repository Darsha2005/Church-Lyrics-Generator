/* ==========================================================================
   Worship Lyrics Studio — Master IndexedDB Layer
   Stores Service Plans, Service Templates, Song Chords, Motion Backgrounds & Layouts
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});
  const DB_NAME = 'WLS_Master_DB';
  const DB_VERSION = 1;

  const STORES = {
    service_plans: 'id',
    service_templates: 'id',
    chords: 'songId',
    backgrounds: 'id',
    custom_layouts: 'id'
  };

  function formatBytes(bytes) {
    const n = Number(bytes) || 0;
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  }

  const AppDB = {
    dbPromise: null,
    objectUrlCache: new Map(),

    open() {
      if (this.dbPromise) return this.dbPromise;
      this.dbPromise = new Promise((resolve, reject) => {
        if (!global.indexedDB) {
          reject(new Error('IndexedDB is unavailable in this browser.'));
          return;
        }
        const req = global.indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          Object.entries(STORES).forEach(([name, keyPath]) => {
            if (!db.objectStoreNames.contains(name)) {
              db.createObjectStore(name, { keyPath });
            }
          });
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('Failed to open WLS_Master_DB'));
      });
      return this.dbPromise;
    },

    async getAll(storeName) {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
    },

    async get(storeName, key) {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    },

    async put(storeName, record) {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        const req = tx.objectStore(storeName).put(record);
        req.onsuccess = () => resolve(record);
        req.onerror = () => reject(req.error);
      });
    },

    async delete(storeName, key) {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        const req = tx.objectStore(storeName).delete(key);
        req.onsuccess = () => resolve(true);
        req.onerror = () => reject(req.error);
      });
    },

    async clear(storeName) {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        const req = tx.objectStore(storeName).clear();
        req.onsuccess = () => resolve(true);
        req.onerror = () => reject(req.error);
      });
    },

    async estimateStorage() {
      try {
        if (global.navigator && global.navigator.storage && global.navigator.storage.estimate) {
          const est = await global.navigator.storage.estimate();
          const usage = Number(est.usage || 0);
          const quota = Number(est.quota || 0);
          const percent = quota > 0 ? Math.min(100, Math.round((usage / quota) * 100)) : 0;
          return {
            usageBytes: usage,
            quotaBytes: quota,
            usageText: formatBytes(usage),
            quotaText: quota ? formatBytes(quota) : 'Browser Managed',
            percent
          };
        }
      } catch (_) {}
      return { usageBytes: 0, quotaBytes: 0, usageText: 'Unknown', quotaText: 'Unknown', percent: 0 };
    },

    getBlobObjectUrl(bgRecord) {
      if (!bgRecord) return '';
      if (bgRecord.dataUrl) return bgRecord.dataUrl;
      if (bgRecord.src && !bgRecord.blob) return bgRecord.src;
      if (bgRecord.blob && typeof global.URL !== 'undefined' && global.URL.createObjectURL) {
        if (this.objectUrlCache.has(bgRecord.id)) {
          return this.objectUrlCache.get(bgRecord.id);
        }
        const url = global.URL.createObjectURL(bgRecord.blob);
        this.objectUrlCache.set(bgRecord.id, url);
        return url;
      }
      return '';
    },

    revokeObjectUrl(id) {
      if (this.objectUrlCache.has(id)) {
        try {
          global.URL.revokeObjectURL(this.objectUrlCache.get(id));
        } catch (_) {}
        this.objectUrlCache.delete(id);
      }
    },

    async exportMasterSnapshot() {
      const [servicePlans, serviceTemplates, chords, backgrounds, customLayouts] = await Promise.all([
        this.getAll('service_plans').catch(() => []),
        this.getAll('service_templates').catch(() => []),
        this.getAll('chords').catch(() => []),
        this.getAll('backgrounds').catch(() => []),
        this.getAll('custom_layouts').catch(() => [])
      ]);

      // Export background metadata + small inline dataUrls safely; skip huge binary Blobs in JSON
      const safeBackgrounds = backgrounds.map((bg) => {
        const clone = Object.assign({}, bg);
        if (clone.blob) {
          clone.blobOmittedFromJson = true;
          delete clone.blob;
        }
        return clone;
      });

      return {
        servicePlans,
        serviceTemplates,
        chords,
        backgrounds: safeBackgrounds,
        customLayouts,
        announcements: WLS.Announcements?.items || [],
        bibleVerses: WLS.BibleGenerator?.items || []
      };
    },

    async importMasterSnapshot(bundle) {
      if (!bundle || typeof bundle !== 'object') return;
      if (Array.isArray(bundle.servicePlans)) {
        for (const p of bundle.servicePlans) await this.put('service_plans', p);
      }
      if (Array.isArray(bundle.serviceTemplates)) {
        for (const t of bundle.serviceTemplates) await this.put('service_templates', t);
      }
      if (Array.isArray(bundle.chords)) {
        for (const c of bundle.chords) await this.put('chords', c);
      }
      if (Array.isArray(bundle.backgrounds)) {
        for (const b of bundle.backgrounds) {
          if (!b.blobOmittedFromJson || b.dataUrl || b.src) {
            await this.put('backgrounds', b);
          }
        }
      }
      if (Array.isArray(bundle.customLayouts)) {
        for (const l of bundle.customLayouts) await this.put('custom_layouts', l);
      }
    },

    formatBytes
  };

  WLS.AppDB = AppDB;
})(window);
