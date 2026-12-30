/* ==========================================================================
   SANCTUARY 2.0 — Tamil Bible & NLT Bible Studio
   66-book OT/NT canon with Tamil names, Parallel Comparison, Study Tools,
   Licensed JSON Import & Authorized API Provider Integration Layer.
   Strictly NEVER scrapes or fabricates copyrighted NLT/Bible verses.
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});

  const STORAGE_KEYS = {
    config: 's2_bible_provider_cfg_v1',
    tamilData: 's2_bible_tamil_licensed_v1',
    nltData: 's2_bible_nlt_licensed_v1',
    study: 's2_bible_study_v1',
    plans: 's2_bible_reading_plans_v1'
  };

  // Complete 66-book canon: [id, English name, Tamil name, Testament, chapters]
  const BIBLE_BOOKS = [
    ['GEN', 'Genesis', 'ஆதியாகமம்', 'OT', 50],
    ['EXO', 'Exodus', 'யாத்திராகமம்', 'OT', 40],
    ['LEV', 'Leviticus', 'லேவியராகமம்', 'OT', 27],
    ['NUM', 'Numbers', 'எண்ணாகமம்', 'OT', 36],
    ['DEU', 'Deuteronomy', 'உபாகமம்', 'OT', 34],
    ['JOS', 'Joshua', 'யோசுவா', 'OT', 24],
    ['JDG', 'Judges', 'நியாயாதிபதிகள்', 'OT', 21],
    ['RUT', 'Ruth', 'ரூத்', 'OT', 4],
    ['1SA', '1 Samuel', '1 சாமுவேல்', 'OT', 31],
    ['2SA', '2 Samuel', '2 சாமுவேல்', 'OT', 24],
    ['1KI', '1 Kings', '1 இராஜாக்கள்', 'OT', 22],
    ['2KI', '2 Kings', '2 இராஜாக்கள்', 'OT', 25],
    ['1CH', '1 Chronicles', '1 நாளாகமம்', 'OT', 29],
    ['2CH', '2 Chronicles', '2 நாளாகமம்', 'OT', 36],
    ['EZR', 'Ezra', 'எஸ்றா', 'OT', 10],
    ['NEH', 'Nehemiah', 'நெகேமியா', 'OT', 13],
    ['EST', 'Esther', 'எஸ்தர்', 'OT', 10],
    ['JOB', 'Job', 'யோபு', 'OT', 42],
    ['PSA', 'Psalms', 'சங்கீதம்', 'OT', 150],
    ['PRO', 'Proverbs', 'நீதிமொழிகள்', 'OT', 31],
    ['ECC', 'Ecclesiastes', 'பிரசங்கி', 'OT', 12],
    ['SNG', 'Song of Solomon', 'உன்னதப்பாட்டு', 'OT', 8],
    ['ISA', 'Isaiah', 'ஏசாயா', 'OT', 66],
    ['JER', 'Jeremiah', 'எரேமியா', 'OT', 52],
    ['LAM', 'Lamentations', 'புலம்பல்', 'OT', 5],
    ['EZK', 'Ezekiel', 'எசேக்கியேல்', 'OT', 48],
    ['DAN', 'Daniel', 'தானியேல்', 'OT', 12],
    ['HOS', 'Hosea', 'ஓசியா', 'OT', 14],
    ['JOL', 'Joel', 'யோவேல்', 'OT', 3],
    ['AMO', 'Amos', 'ஆமோஸ்', 'OT', 9],
    ['OBA', 'Obadiah', 'ஒபதியா', 'OT', 1],
    ['JON', 'Jonah', 'யோனா', 'OT', 4],
    ['MIC', 'Micah', 'மீகா', 'OT', 7],
    ['NAM', 'Nahum', 'நாகூம்', 'OT', 3],
    ['HAB', 'Habakkuk', 'ஆபகூக்', 'OT', 3],
    ['ZEP', 'Zephaniah', 'செப்பனியா', 'OT', 3],
    ['HAG', 'Haggai', 'ஆகாய்', 'OT', 2],
    ['ZEC', 'Zechariah', 'சகரியா', 'OT', 14],
    ['MAL', 'Malachi', 'மல்கியா', 'OT', 4],
    ['MAT', 'Matthew', 'மத்தேயு', 'NT', 28],
    ['MRK', 'Mark', 'மாற்கு', 'NT', 16],
    ['LUK', 'Luke', 'லூக்கா', 'NT', 24],
    ['JHN', 'John', 'யோவான்', 'NT', 21],
    ['ACT', 'Acts', 'அப்போஸ்தலர்', 'NT', 28],
    ['ROM', 'Romans', 'ரோமர்', 'NT', 16],
    ['1CO', '1 Corinthians', '1 கொரிந்தியர்', 'NT', 16],
    ['2CO', '2 Corinthians', '2 கொரிந்தியர்', 'NT', 13],
    ['GAL', 'Galatians', 'கலாத்தியர்', 'NT', 6],
    ['EPH', 'Ephesians', 'எபேசியர்', 'NT', 6],
    ['PHP', 'Philippians', 'பிலிப்பியர்', 'NT', 4],
    ['COL', 'Colossians', 'கொலோசெயர்', 'NT', 4],
    ['1TH', '1 Thessalonians', '1 தெசலோனிக்கேயர்', 'NT', 5],
    ['2TH', '2 Thessalonians', '2 தெசலோனிக்கேயர்', 'NT', 3],
    ['1TI', '1 Timothy', '1 தீமோத்தேயு', 'NT', 6],
    ['2TI', '2 Timothy', '2 தீமோத்தேயு', 'NT', 4],
    ['TIT', 'Titus', 'தீத்து', 'NT', 3],
    ['PHM', 'Philemon', 'பிலேமோன்', 'NT', 1],
    ['HEB', 'Hebrews', 'எபிரெயர்', 'NT', 13],
    ['JAS', 'James', 'யாக்கோபு', 'NT', 5],
    ['1PE', '1 Peter', '1 பேதுரு', 'NT', 5],
    ['2PE', '2 Peter', '2 பேதுரு', 'NT', 3],
    ['1JN', '1 John', '1 யோவான்', 'NT', 5],
    ['2JN', '2 John', '2 யோவான்', 'NT', 1],
    ['3JN', '3 John', '3 யோவான்', 'NT', 1],
    ['JUD', 'Jude', 'யூதா', 'NT', 1],
    ['REV', 'Revelation', 'வெளிப்படுத்தின விசேஷம்', 'NT', 22]
  ];

  const DEFAULT_STUDY = {
    bookmarks: [],
    favorites: [],
    highlights: {},
    notes: {},
    history: []
  };

  function readJson(key, fallback) {
    try {
      const val = JSON.parse(localStorage.getItem(key) || 'null');
      return val && typeof val === 'object' ? val : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_) {
      WLS.toast?.('Browser storage limit reached — consider exporting a backup.', 'warning');
      return false;
    }
  }

  const BibleStudio = {
    books: BIBLE_BOOKS,
    mode: 'parallel', // 'tamil' | 'nlt' | 'parallel' | 'study' | 'settings'
    testament: 'ALL',
    bookId: 'PSA',
    chapter: 23,
    selectedVerse: 1,
    tamilFontSize: 20,
    nltFontSize: 18,
    showDiff: false,
    cacheChapters: new Map(),

    init() {
      this.config = Object.assign(
        {
          nltApiUrl: 'https://api.nlt.to/api/passages',
          nltApiKey: '',
          tamilApiUrl: '',
          tamilApiKey: '',
          tamilLabel: 'Licensed Tamil Bible'
        },
        readJson(STORAGE_KEYS.config, {})
      );
      this.tamilLocal = readJson(STORAGE_KEYS.tamilData, { books: {} });
      this.nltLocal = readJson(STORAGE_KEYS.nltData, { books: {} });
      this.study = Object.assign({}, DEFAULT_STUDY, readJson(STORAGE_KEYS.study, {}));
      this.plans = readJson(STORAGE_KEYS.plans, { completed: [] });

      this.bindEvents();
      this.populateBooks();
      this.populateChapters();
      this.loadProviderForm();
      this.render();
    },

    getBookMeta(id) {
      return BIBLE_BOOKS.find((b) => b[0] === id) || BIBLE_BOOKS[18];
    },

    getRefKey(bookId = this.bookId, chapter = this.chapter, verse = this.selectedVerse) {
      return `${bookId}.${chapter}.${verse}`;
    },

    getRefLabel(bookId = this.bookId, chapter = this.chapter, verse = null) {
      const [, en, ta] = this.getBookMeta(bookId);
      return `${en} (${ta}) ${chapter}${verse ? `:${verse}` : ''}`;
    },

    /* -------------------- Provider Layer (Authorized API + Local JSON) -------------------- */
    async getChapterVerses(translation, bookId, chapter) {
      const localStore = translation === 'nlt' ? this.nltLocal : this.tamilLocal;
      const localVerses = localStore?.books?.[bookId]?.[String(chapter)];
      if (localVerses && typeof localVerses === 'object' && Object.keys(localVerses).length) {
        return { ok: true, source: 'licensed-local', verses: localVerses };
      }

      const cacheKey = `${translation}:${bookId}:${chapter}`;
      if (this.cacheChapters.has(cacheKey)) return this.cacheChapters.get(cacheKey);

      const [, enName] = this.getBookMeta(bookId);

      if (translation === 'nlt') {
        if (!this.config.nltApiKey || !this.config.nltApiUrl) {
          return {
            ok: false,
            reason: 'NLT is copyrighted. Configure an authorized NLT API key (api.nlt.to) or import a legally licensed NLT JSON file in Bible Settings.'
          };
        }
        try {
          const url = `${this.config.nltApiUrl}?ref=${encodeURIComponent(`${enName} ${chapter}`)}&version=NLT&key=${encodeURIComponent(this.config.nltApiKey)}`;
          const res = await fetch(url);
          if (!res.ok) return { ok: false, reason: `NLT API returned HTTP ${res.status}. Verify your API key and CORS configuration.` };
          const text = await res.text();
          const parsed = this.parseNltHtmlToVerses(text);
          if (!Object.keys(parsed).length) {
            return { ok: false, reason: 'Connected to NLT API but could not parse verse blocks from response.' };
          }
          const out = { ok: true, source: 'nlt-api', verses: parsed };
          this.cacheChapters.set(cacheKey, out);
          return out;
        } catch (err) {
          return { ok: false, reason: `NLT API request failed (${err.message}). If blocked by browser CORS, use a server proxy or import licensed JSON.` };
        }
      }

      // Tamil Bible authorized endpoint (optional)
      if (!this.config.tamilApiUrl) {
        return {
          ok: false,
          reason: 'No Tamil Bible text is loaded yet. Import a legally available Tamil Bible JSON file or configure an authorized Tamil Bible API endpoint in Bible Settings.'
        };
      }
      try {
        const url = this.config.tamilApiUrl
          .replace('{book}', encodeURIComponent(bookId))
          .replace('{bookName}', encodeURIComponent(enName))
          .replace('{chapter}', encodeURIComponent(chapter));
        const headers = this.config.tamilApiKey ? { Authorization: `Bearer ${this.config.tamilApiKey}` } : {};
        const res = await fetch(url, { headers });
        if (!res.ok) return { ok: false, reason: `Tamil Bible API returned HTTP ${res.status}.` };
        const json = await res.json();
        const verses = json.verses || json.data || {};
        if (typeof verses !== 'object' || !Object.keys(verses).length) {
          return { ok: false, reason: 'Tamil API response did not contain a { verses: { "1": "..." } } map.' };
        }
        const out = { ok: true, source: 'tamil-api', verses };
        this.cacheChapters.set(cacheKey, out);
        return out;
      } catch (err) {
        return { ok: false, reason: `Tamil Bible API error: ${err.message}` };
      }
    },

    parseNltHtmlToVerses(html) {
      const verses = {};
      try {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        doc.querySelectorAll('verse_export').forEach((el) => {
          const ref = el.getAttribute('orig') || '';
          const m = ref.match(/(\d+)$/);
          if (m) verses[m[1]] = el.textContent.replace(/\s+/g, ' ').trim();
        });
      } catch (_) {}
      return verses;
    },

    importLicensedJson(translation, file) {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(reader.result);
          const books = data.books && typeof data.books === 'object' ? data.books : null;
          if (!books) {
            WLS.toast('Invalid JSON format. Expected { "books": { "PSA": { "23": { "1": "..." } } } }', 'danger');
            return;
          }
          if (translation === 'nlt') {
            this.nltLocal = { translation: 'NLT', importedAt: new Date().toISOString(), books: Object.assign({}, this.nltLocal.books, books) };
            writeJson(STORAGE_KEYS.nltData, this.nltLocal);
          } else {
            this.tamilLocal = { translation: 'TAMIL', importedAt: new Date().toISOString(), books: Object.assign({}, this.tamilLocal.books, books) };
            writeJson(STORAGE_KEYS.tamilData, this.tamilLocal);
          }
          this.cacheChapters.clear();
          const bookCount = Object.keys(books).length;
          WLS.toast(`Imported ${bookCount} book(s) into ${translation.toUpperCase()} Bible.`, 'success');
          WLS.SanctuaryStudio?.logActivity(`Imported ${translation.toUpperCase()} Bible`, `${bookCount} book(s)`, 'bi-book-half');
          this.render();
        } catch (err) {
          WLS.toast(`Failed to parse Bible JSON: ${err.message}`, 'danger');
        }
      };
      reader.readAsText(file);
    },

    /* -------------------- Events & UI -------------------- */
    bindEvents() {
      document.querySelectorAll('#bsModeTabs [data-bs-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.mode = btn.dataset.bsMode;
          document.querySelectorAll('#bsModeTabs [data-bs-mode]').forEach((b) => b.classList.toggle('active', b === btn));
          this.render();
        });
      });

      document.getElementById('bsTestamentSelect')?.addEventListener('change', (e) => {
        this.testament = e.target.value;
        this.populateBooks();
        this.populateChapters();
        this.render();
      });

      document.getElementById('bsBookSelect')?.addEventListener('change', (e) => {
        this.bookId = e.target.value;
        this.chapter = 1;
        this.selectedVerse = 1;
        this.populateChapters();
        this.recordHistory();
        this.render();
      });

      document.getElementById('bsChapterSelect')?.addEventListener('change', (e) => {
        this.chapter = Number(e.target.value) || 1;
        this.selectedVerse = 1;
        this.recordHistory();
        this.render();
      });

      document.getElementById('bsPrevChapterBtn')?.addEventListener('click', () => this.stepChapter(-1));
      document.getElementById('bsNextChapterBtn')?.addEventListener('click', () => this.stepChapter(1));

      document.getElementById('bsTamilFontRange')?.addEventListener('input', (e) => {
        this.tamilFontSize = Number(e.target.value) || 20;
        const lbl = document.getElementById('bsTamilFontVal');
        if (lbl) lbl.textContent = `${this.tamilFontSize}px`;
        this.renderReader();
      });
      document.getElementById('bsNltFontRange')?.addEventListener('input', (e) => {
        this.nltFontSize = Number(e.target.value) || 18;
        const lbl = document.getElementById('bsNltFontVal');
        if (lbl) lbl.textContent = `${this.nltFontSize}px`;
        this.renderReader();
      });
      document.getElementById('bsDiffToggleBtn')?.addEventListener('click', (e) => {
        this.showDiff = !this.showDiff;
        e.currentTarget.classList.toggle('active', this.showDiff);
        this.renderReader();
      });

      document.getElementById('bsSearchInput')?.addEventListener('input', (e) => this.renderSearch(e.target.value));
      document.getElementById('bsCopyRefBtn')?.addEventListener('click', () => {
        const ref = this.getRefLabel(this.bookId, this.chapter, this.selectedVerse);
        navigator.clipboard?.writeText(ref).then(() => WLS.toast(`Copied: ${ref}`, 'success'));
      });
      document.getElementById('bsFullscreenBtn')?.addEventListener('click', () => {
        const el = document.getElementById('bsReaderContainer');
        if (!el) return;
        if (document.fullscreenElement) document.exitFullscreen?.();
        else el.requestFullscreen?.().catch(() => WLS.toast('Fullscreen blocked by browser.', 'warning'));
      });

      // Presentation Controls
      document.getElementById('bsProjectTamilBtn')?.addEventListener('click', () => this.projectSelected('tamil'));
      document.getElementById('bsProjectNltBtn')?.addEventListener('click', () => this.projectSelected('nlt'));
      document.getElementById('bsProjectDualBtn')?.addEventListener('click', () => this.projectSelected('dual'));
      document.getElementById('bsPrevVerseProjBtn')?.addEventListener('click', () => this.stepVerse(-1, true));
      document.getElementById('bsNextVerseProjBtn')?.addEventListener('click', () => this.stepVerse(1, true));

      // Study Tools Actions
      document.getElementById('bsBookmarkVerseBtn')?.addEventListener('click', () => this.toggleStudyList('bookmarks'));
      document.getElementById('bsFavVerseBtn')?.addEventListener('click', () => this.toggleStudyList('favorites'));
      document.getElementById('bsHighlightVerseBtn')?.addEventListener('click', () => this.toggleHighlight());
      document.getElementById('bsSaveNoteBtn')?.addEventListener('click', () => this.saveNote());

      // Provider settings
      document.getElementById('bsSaveProvidersBtn')?.addEventListener('click', () => this.saveProviderForm());
      document.getElementById('bsImportTamilInput')?.addEventListener('change', (e) => {
        this.importLicensedJson('tamil', e.target.files?.[0]);
        e.target.value = '';
      });
      document.getElementById('bsImportNltInput')?.addEventListener('change', (e) => {
        this.importLicensedJson('nlt', e.target.files?.[0]);
        e.target.value = '';
      });
      document.getElementById('bsDownloadSampleJsonBtn')?.addEventListener('click', () => {
        const schema = {
          translation: 'TAMIL',
          licenseNote: 'Replace with legally licensed scripture text only.',
          books: {
            PSA: {
              '23': {
                '1': 'Put verified licensed verse 1 text here.',
                '2': 'Put verified licensed verse 2 text here.'
              }
            }
          }
        };
        WLS.downloadFile(JSON.stringify(schema, null, 2), 'sanctuary-bible-import-template.json', 'application/json');
        WLS.toast('Downloaded Bible JSON import template.', 'info');
      });
    },

    populateBooks() {
      const sel = document.getElementById('bsBookSelect');
      if (!sel) return;
      const list = BIBLE_BOOKS.filter((b) => this.testament === 'ALL' || b[3] === this.testament);
      sel.innerHTML = list.map(([id, en, ta]) => `<option value="${id}" ${id === this.bookId ? 'selected' : ''}>${en} — ${ta}</option>`).join('');
      if (!list.some((b) => b[0] === this.bookId) && list[0]) {
        this.bookId = list[0][0];
        this.chapter = 1;
      }
    },

    populateChapters() {
      const sel = document.getElementById('bsChapterSelect');
      if (!sel) return;
      const [, , , , total] = this.getBookMeta(this.bookId);
      let opts = '';
      for (let i = 1; i <= total; i++) {
        opts += `<option value="${i}" ${i === this.chapter ? 'selected' : ''}>Chapter ${i}</option>`;
      }
      sel.innerHTML = opts;
    },

    stepChapter(delta) {
      const idx = BIBLE_BOOKS.findIndex((b) => b[0] === this.bookId);
      let nextCh = this.chapter + delta;
      if (nextCh < 1) {
        if (idx > 0) {
          this.bookId = BIBLE_BOOKS[idx - 1][0];
          this.chapter = BIBLE_BOOKS[idx - 1][4];
        } else return;
      } else if (nextCh > BIBLE_BOOKS[idx][4]) {
        if (idx < BIBLE_BOOKS.length - 1) {
          this.bookId = BIBLE_BOOKS[idx + 1][0];
          this.chapter = 1;
        } else return;
      } else {
        this.chapter = nextCh;
      }
      this.selectedVerse = 1;
      this.populateBooks();
      this.populateChapters();
      this.recordHistory();
      this.render();
    },

    recordHistory() {
      const entry = {
        bookId: this.bookId,
        chapter: this.chapter,
        label: this.getRefLabel(this.bookId, this.chapter),
        at: new Date().toISOString()
      };
      this.study.history = [entry, ...(this.study.history || []).filter((h) => !(h.bookId === entry.bookId && h.chapter === entry.chapter))].slice(0, 25);
      writeJson(STORAGE_KEYS.study, this.study);
    },

    toggleStudyList(listName) {
      const key = this.getRefKey();
      const label = this.getRefLabel(this.bookId, this.chapter, this.selectedVerse);
      const list = this.study[listName] || [];
      const exists = list.findIndex((x) => x.key === key);
      if (exists >= 0) {
        list.splice(exists, 1);
        WLS.toast(`Removed from ${listName}.`, 'info');
      } else {
        list.unshift({ key, bookId: this.bookId, chapter: this.chapter, verse: this.selectedVerse, label, at: new Date().toISOString() });
        WLS.toast(`Added ${label} to ${listName}.`, 'success');
      }
      this.study[listName] = list;
      writeJson(STORAGE_KEYS.study, this.study);
      this.renderStudyPanel();
    },

    toggleHighlight() {
      const key = this.getRefKey();
      if (this.study.highlights[key]) {
        delete this.study.highlights[key];
        WLS.toast('Highlight removed.', 'info');
      } else {
        this.study.highlights[key] = 'violet';
        WLS.toast('Verse highlighted.', 'success');
      }
      writeJson(STORAGE_KEYS.study, this.study);
      this.renderReader();
    },

    saveNote() {
      const key = this.getRefKey();
      const val = document.getElementById('bsNoteInput')?.value.trim() || '';
      if (!val) delete this.study.notes[key];
      else this.study.notes[key] = val;
      writeJson(STORAGE_KEYS.study, this.study);
      WLS.toast(`Saved study note for ${this.getRefLabel(this.bookId, this.chapter, this.selectedVerse)}.`, 'success');
      this.renderStudyPanel();
    },

    loadProviderForm() {
      const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
      setVal('bsNltApiUrlInput', this.config.nltApiUrl);
      setVal('bsNltApiKeyInput', this.config.nltApiKey);
      setVal('bsTamilApiUrlInput', this.config.tamilApiUrl);
      setVal('bsTamilApiKeyInput', this.config.tamilApiKey);
      setVal('bsTamilLabelInput', this.config.tamilLabel);
    },

    saveProviderForm() {
      this.config = {
        nltApiUrl: document.getElementById('bsNltApiUrlInput')?.value.trim() || 'https://api.nlt.to/api/passages',
        nltApiKey: document.getElementById('bsNltApiKeyInput')?.value.trim() || '',
        tamilApiUrl: document.getElementById('bsTamilApiUrlInput')?.value.trim() || '',
        tamilApiKey: document.getElementById('bsTamilApiKeyInput')?.value.trim() || '',
        tamilLabel: document.getElementById('bsTamilLabelInput')?.value.trim() || 'Licensed Tamil Bible'
      };
      writeJson(STORAGE_KEYS.config, this.config);
      this.cacheChapters.clear();
      WLS.toast('Bible provider settings saved.', 'success');
      this.render();
    },

    async render() {
      const isReader = ['parallel', 'tamil', 'nlt'].includes(this.mode);
      document.getElementById('bsReaderPanel')?.classList.toggle('d-none', !isReader);
      document.getElementById('bsStudyPanel')?.classList.toggle('d-none', this.mode !== 'study');
      document.getElementById('bsSettingsPanel')?.classList.toggle('d-none', this.mode !== 'settings');

      const refTitle = document.getElementById('bsCurrentRefHeading');
      if (refTitle) refTitle.textContent = this.getRefLabel(this.bookId, this.chapter);

      const noteBox = document.getElementById('bsNoteInput');
      if (noteBox) noteBox.value = this.study.notes[this.getRefKey()] || '';

      if (isReader) await this.renderReader();
      if (this.mode === 'study') this.renderStudyPanel();
    },

    async renderReader() {
      const container = document.getElementById('bsReaderContainer');
      if (!container) return;

      const [taRes, nltRes] = await Promise.all([
        this.mode === 'nlt' ? Promise.resolve(null) : this.getChapterVerses('tamil', this.bookId, this.chapter),
        this.mode === 'tamil' ? Promise.resolve(null) : this.getChapterVerses('nlt', this.bookId, this.chapter)
      ]);
      this.lastTa = taRes;
      this.lastNlt = nltRes;

      const buildCol = (title, res, langClass, fontSize) => {
        if (!res) return '';
        if (!res.ok) {
          return `
            <div class="wls-card h-100">
              <div class="d-flex align-items-center justify-content-between mb-2">
                <h4 class="h6 fw-bold mb-0">${title}</h4>
                <span class="badge text-bg-warning text-dark">Source Required</span>
              </div>
              <div class="p-3 rounded-3 border border-warning border-opacity-25 bg-black bg-opacity-25 small text-secondary">
                <i class="bi bi-shield-lock text-warning me-2"></i>${WLS.escapeHtml(res.reason)}
                <div class="mt-2">
                  <button class="btn btn-outline-warning btn-sm" type="button" onclick="document.querySelector('[data-bs-mode=settings]')?.click()">Configure Provider / Import JSON</button>
                </div>
              </div>
            </div>`;
        }

        const keys = Object.keys(res.verses).sort((a, b) => Number(a) - Number(b));
        return `
          <div class="wls-card h-100">
            <div class="d-flex align-items-center justify-content-between mb-2">
              <h4 class="h6 fw-bold mb-0">${title}</h4>
              <span class="badge text-bg-success">${res.source === 'licensed-local' ? 'Local Licensed' : 'API Connected'}</span>
            </div>
            <div class="s2-bible-scroll ${langClass}" style="font-size:${fontSize}px;">
              ${keys
                .map((vNum) => {
                  const key = this.getRefKey(this.bookId, this.chapter, vNum);
                  const sel = Number(vNum) === Number(this.selectedVerse);
                  const hl = Boolean(this.study.highlights[key]);
                  const hasNote = Boolean(this.study.notes[key]);
                  return `
                    <div class="s2-bible-verse ${sel ? 'is-selected' : ''} ${hl ? 'is-highlighted' : ''}" data-verse="${vNum}">
                      <span class="s2-verse-num">${vNum}</span>
                      <span>${WLS.escapeHtml(res.verses[vNum])}</span>
                      ${hasNote ? '<i class="bi bi-journal-text text-info ms-1 small" title="Has study note"></i>' : ''}
                    </div>`;
                })
                .join('')}
            </div>
          </div>`;
      };

      if (this.mode === 'parallel') {
        container.innerHTML = `
          <div class="row g-3">
            <div class="col-lg-6">${buildCol(`${WLS.escapeHtml(this.config.tamilLabel)} (Tamil)`, taRes, 's2-tamil', this.tamilFontSize)}</div>
            <div class="col-lg-6">${buildCol('New Living Translation (NLT)', nltRes, '', this.nltFontSize)}</div>
          </div>`;
      } else if (this.mode === 'tamil') {
        container.innerHTML = buildCol(`${WLS.escapeHtml(this.config.tamilLabel)} (Tamil)`, taRes, 's2-tamil', this.tamilFontSize);
      } else {
        container.innerHTML = buildCol('New Living Translation (NLT)', nltRes, '', this.nltFontSize);
      }

      container.querySelectorAll('[data-verse]').forEach((el) => {
        el.addEventListener('click', () => {
          this.selectedVerse = Number(el.dataset.verse) || 1;
          const nb = document.getElementById('bsNoteInput');
          if (nb) nb.value = this.study.notes[this.getRefKey()] || '';
          const rEl = document.getElementById('bsSelectedVersePill');
          if (rEl) rEl.textContent = `Verse ${this.selectedVerse}`;
          container.querySelectorAll('[data-verse]').forEach((x) => {
            x.classList.toggle('is-selected', Number(x.dataset.verse) === this.selectedVerse);
          });
        });
      });

      const rEl = document.getElementById('bsSelectedVersePill');
      if (rEl) rEl.textContent = `Verse ${this.selectedVerse}`;
    },

    renderSearch(query) {
      const box = document.getElementById('bsSearchResults');
      if (!box) return;
      const q = String(query || '').trim().toLowerCase();
      if (!q) { box.innerHTML = ''; return; }
      const hits = [];
      const scan = (store, langLabel) => {
        Object.entries(store?.books || {}).forEach(([bid, chs]) => {
          Object.entries(chs || {}).forEach(([ch, vs]) => {
            Object.entries(vs || {}).forEach(([v, txt]) => {
              if (String(txt).toLowerCase().includes(q) && hits.length < 25) {
                hits.push({ bid, ch: Number(ch), v: Number(v), langLabel, txt: String(txt) });
              }
            });
          });
        });
      };
      scan(this.tamilLocal, 'Tamil');
      scan(this.nltLocal, 'NLT');
      if (!hits.length) {
        box.innerHTML = `<div class="small text-secondary py-2">No matches in locally imported Bible texts. Import licensed JSON to enable instant offline scripture search.</div>`;
        return;
      }
      box.innerHTML = hits
        .map(
          (h) => `
          <div class="wls-list-row mb-1" style="cursor:pointer;" data-jump-bid="${h.bid}" data-jump-ch="${h.ch}" data-jump-v="${h.v}">
            <div class="min-w-0">
              <div class="small fw-semibold text-primary">${WLS.escapeHtml(this.getRefLabel(h.bid, h.ch, h.v))} <span class="badge text-bg-dark ms-1">${h.langLabel}</span></div>
              <div class="small text-light text-truncate">${WLS.escapeHtml(h.txt)}</div>
            </div>
          </div>`
        )
        .join('');
      box.querySelectorAll('[data-jump-bid]').forEach((row) => {
        row.addEventListener('click', () => {
          this.bookId = row.dataset.jumpBid;
          this.chapter = Number(row.dataset.jumpCh);
          this.selectedVerse = Number(row.dataset.jumpV);
          this.populateBooks();
          this.populateChapters();
          this.render();
          box.innerHTML = '';
        });
      });
    },

    renderStudyPanel() {
      const renderList = (id, arr, emptyMsg) => {
        const el = document.getElementById(id);
        if (!el) return;
        if (!arr || !arr.length) { el.innerHTML = `<div class="small text-secondary py-2">${emptyMsg}</div>`; return; }
        el.innerHTML = arr
          .map(
            (item) => `
            <div class="wls-list-row mb-1">
              <div class="min-w-0">
                <div class="small fw-semibold text-light text-truncate">${WLS.escapeHtml(item.label)}</div>
                <div class="text-secondary" style="font-size:0.71rem;">${WLS.formatRelativeTime(item.at)}</div>
              </div>
              <button class="btn btn-outline-primary btn-sm" data-sjump="${item.bookId}|${item.chapter}|${item.verse || 1}" type="button">Open</button>
            </div>`
          )
          .join('');
        el.querySelectorAll('[data-sjump]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const [b, c, v] = btn.dataset.sjump.split('|');
            this.bookId = b;
            this.chapter = Number(c);
            this.selectedVerse = Number(v);
            this.mode = 'parallel';
            document.querySelectorAll('#bsModeTabs [data-bs-mode]').forEach((x) => x.classList.toggle('active', x.dataset.bsMode === 'parallel'));
            this.populateBooks();
            this.populateChapters();
            this.render();
          });
        });
      };
      renderList('bsBookmarksList', this.study.bookmarks, 'No bookmarks saved yet.');
      renderList('bsFavoritesList', this.study.favorites, 'No favourite verses yet.');
      renderList('bsHistoryList', this.study.history, 'No chapters read yet.');

      const notesEl = document.getElementById('bsNotesList');
      if (notesEl) {
        const keys = Object.keys(this.study.notes || {});
        notesEl.innerHTML = keys.length
          ? keys
              .map(
                (k) => `
                <div class="wls-list-row mb-1">
                  <div class="min-w-0">
                    <div class="small fw-bold text-primary">${WLS.escapeHtml(k)}</div>
                    <div class="small text-light">${WLS.escapeHtml(this.study.notes[k])}</div>
                  </div>
                </div>`
              )
              .join('')
          : '<div class="small text-secondary py-2">No personal study notes yet.</div>';
      }

      const planEl = document.getElementById('bsReadingPlanList');
      if (planEl) {
        const milestones = [
          { id: 'nt_gospels', label: 'The Four Gospels (Matthew – John)' },
          { id: 'psalms_1_50', label: 'Psalms 1–50 (Praise & Refuge)' },
          { id: 'proverbs_31', label: 'Proverbs (31 Chapters of Wisdom)' },
          { id: 'nt_epistles', label: 'Pauline Epistles (Romans – Philemon)' },
          { id: 'revelation', label: 'Revelation (Chapters 1–22)' }
        ];
        const done = new Set(this.plans.completed || []);
        planEl.innerHTML = milestones
          .map(
            (m) => `
            <label class="d-flex align-items-center gap-2 small py-1" style="cursor:pointer;">
              <input class="form-check-input mt-0" type="checkbox" data-plan-id="${m.id}" ${done.has(m.id) ? 'checked' : ''}>
              <span class="${done.has(m.id) ? 'text-decoration-line-through text-secondary' : 'text-light'}">${m.label}</span>
            </label>`
          )
          .join('');
        planEl.querySelectorAll('[data-plan-id]').forEach((cb) => {
          cb.addEventListener('change', () => {
            const set = new Set(this.plans.completed || []);
            if (cb.checked) set.add(cb.dataset.planId);
            else set.delete(cb.dataset.planId);
            this.plans.completed = Array.from(set);
            writeJson(STORAGE_KEYS.plans, this.plans);
            this.renderStudyPanel();
          });
        });
      }
    },

    projectSelected(langMode) {
      const ta = this.lastTa?.ok ? this.lastTa.verses[String(this.selectedVerse)] : '';
      const en = this.lastNlt?.ok ? this.lastNlt.verses[String(this.selectedVerse)] : '';
      if ((langMode === 'tamil' && !ta) || (langMode === 'nlt' && !en) || (langMode === 'dual' && !ta && !en)) {
        WLS.toast('No verified verse text is loaded for this reference yet. Configure a provider or import licensed JSON first.', 'warning');
        return;
      }
      const reference = this.getRefLabel(this.bookId, this.chapter, this.selectedVerse);
      const slide = {
        type: 'bible',
        reference,
        tamilText: langMode === 'nlt' ? '' : ta,
        englishText: langMode === 'tamil' ? '' : en,
        text: langMode === 'nlt' ? en : ta
      };
      if (WLS.LiveSync) {
        WLS.LiveSync.publishState({
          contentKind: 'bible',
          screenMode: 'live',
          songTitle: reference,
          sectionLabel: 'SCRIPTURE',
          slideNumber: this.selectedVerse,
          totalSlides: 1,
          currentSlide: slide
        });
        WLS.toast(`Projected ${reference} (${langMode.toUpperCase()})!`, 'success');
        WLS.SanctuaryStudio?.logActivity('Projected Scripture', reference, 'bi-book-half');
      }
    },

    stepVerse(delta, autoProject = false) {
      this.selectedVerse = Math.max(1, this.selectedVerse + delta);
      this.renderReader().then(() => {
        if (autoProject) this.projectSelected('dual');
      });
    }
  };

  WLS.BibleStudio = BibleStudio;
})(window);
