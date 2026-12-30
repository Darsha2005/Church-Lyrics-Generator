/* ==========================================================================
   SANCTUARY 2.0 — Instant Live Prompter (ChurchPrompter-style)
   Blank-line slide splitting • Auto/Manual sizing • Live chord corner badge
   Seasonal color presets • 'D' Default screen toggle • Instant Monitor 2 sync
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});
  const PREFS_KEY = 's2_prompter_prefs_v1';

  const COLOR_PRESETS = [
    { id: 'black', label: 'Pure Black', bg: '#000000', text: '#FFFFFF', cue: '#FACC15' },
    { id: 'midnight_gold', label: 'Midnight Gold', bg: '#080b12', text: '#F4F3EF', cue: '#E6C98E' },
    { id: 'navy', label: 'Deep Navy', bg: '#0B192C', text: '#FFFFFF', cue: '#FDE68A' },
    { id: 'wine', label: 'Royal Wine', bg: '#2B0E1A', text: '#FFF7ED', cue: '#FCD34D' },
    { id: 'emerald', label: 'Emerald', bg: '#08241D', text: '#F0FDF4', cue: '#FDE68A' },
    { id: 'christmas', label: 'Christmas', bg: '#3B0A0A', text: '#FFF7E6', cue: '#E6C98E' },
    { id: 'easter', label: 'Easter', bg: '#1D1333', text: '#F5F3FF', cue: '#E6C98E' }
  ];

  const DEFAULT_SAMPLE = `உன்னதமானவரின்
உயர் மறைவில் வைத்தவரே - 2
இதுவரை என்னை கொண்டுவர
நான் எம்மாத்திரம் - 2

Unnadhamanavarin
Uyar maraivil vaithavare - 2
Idhuvarai ennai konduvara
Naan emmaathiram - 2

தகப்பன் தன் குழந்தைகளை
தூக்கி சுமக்குமாபோல் - 2
வரவர பலக்க செய்தீர்
யேசுரனாய் வளர்த்தீர் - 2`;

  const ChurchPrompter = {
    slides: [],
    currentIndex: -1, // -1 = default standby screen
    screenMode: 'live', // 'live' | 'default' | 'blank' | 'clear'
    prefs: {
      sizeMode: 'auto', // 'auto' | 'manual'
      fontSize: 48,
      align: 'center',
      preset: 'black',
      bgColor: '#000000',
      textColor: '#FFFFFF',
      cueColor: '#FACC15',
      showChord: true,
      chordText: ''
    },

    init() {
      try {
        const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
        if (saved && typeof saved === 'object') this.prefs = Object.assign({}, this.prefs, saved);
      } catch (_) {}

      this.bindEvents();
      this.renderPresets();
      this.populateSongPicker();
      this.applyPrefsToForm();

      const ta = document.getElementById('cpRawInput');
      if (ta && !ta.value.trim()) {
        ta.value = DEFAULT_SAMPLE;
      }
      this.parseSlides(false);
    },

    savePrefs() {
      try { localStorage.setItem(PREFS_KEY, JSON.stringify(this.prefs)); } catch (_) {}
    },

    populateSongPicker() {
      const sel = document.getElementById('cpSongPicker');
      if (!sel || !WLS.Storage) return;
      const songs = WLS.Storage.getSongs();
      sel.innerHTML = `<option value="">— Load song from library —</option>` +
        songs.map((s) => `<option value="${s.id}">${WLS.escapeHtml(s.title)}</option>`).join('');
    },

    applyPrefsToForm() {
      const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
      set('cpSizeModeSelect', this.prefs.sizeMode);
      set('cpFontSizeRange', this.prefs.fontSize);
      set('cpAlignSelect', this.prefs.align);
      set('cpBgColorInput', this.prefs.bgColor);
      set('cpTextColorInput', this.prefs.textColor);
      set('cpChordInput', this.prefs.chordText || '');
      const lbl = document.getElementById('cpFontSizeVal');
      if (lbl) lbl.textContent = `${this.prefs.fontSize}px`;
      const showCb = document.getElementById('cpShowChordCheck');
      if (showCb) showCb.checked = this.prefs.showChord !== false;
      const range = document.getElementById('cpFontSizeRange');
      if (range) range.disabled = this.prefs.sizeMode === 'auto';
    },

    renderPresets() {
      const wrap = document.getElementById('cpColorPresets');
      if (!wrap) return;
      wrap.innerHTML = COLOR_PRESETS.map(
        (p) => `<button type="button" class="btn btn-sm cp-preset-btn ${this.prefs.preset === p.id ? 'border-warning' : 'border-secondary-subtle'}" data-cp-preset="${p.id}" style="background:${p.bg};color:${p.text};border-width:1px;padding:3px 9px;font-size:11px;">${WLS.escapeHtml(p.label)}</button>`
      ).join('');
      wrap.querySelectorAll('[data-cp-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const found = COLOR_PRESETS.find((x) => x.id === btn.dataset.cpPreset);
          if (!found) return;
          this.prefs.preset = found.id;
          this.prefs.bgColor = found.bg;
          this.prefs.textColor = found.text;
          this.prefs.cueColor = found.cue;
          this.savePrefs();
          this.applyPrefsToForm();
          this.renderPresets();
          if (this.currentIndex >= 0) this.pushLive();
          else this.renderPreview();
        });
      });
    },

    bindEvents() {
      document.getElementById('cpRawInput')?.addEventListener('input', () => {
        this.parseSlides(this.currentIndex >= 0 && this.screenMode === 'live');
      });

      document.getElementById('cpSongPicker')?.addEventListener('change', (e) => {
        const song = WLS.Storage?.getSongById(e.target.value);
        if (!song) return;
        const blocks = (song.stanzas || [])
          .map((st) => [st.tamil, st.tanglish].filter((x) => x && x.trim()).join('\n'))
          .filter(Boolean);
        const ta = document.getElementById('cpRawInput');
        if (ta) ta.value = blocks.join('\n\n');
        const chordMeta = WLS.ChordManager?.chordMap?.[song.id] || WLS.ChordManager?.chords?.[song.id];
        if (chordMeta?.key) {
          this.prefs.chordText = chordMeta.key + (chordMeta.capo ? ` (Capo ${chordMeta.capo})` : '');
          this.applyPrefsToForm();
        }
        this.currentIndex = 0;
        this.screenMode = 'live';
        this.parseSlides(true);
      });

      document.getElementById('cpOpenProjectorBtn')?.addEventListener('click', () => {
        if (this.currentIndex < 0 && this.slides.length) this.currentIndex = 0;
        this.screenMode = 'live';
        this.pushLive();
        WLS.LiveSync?.openProjectorWindow();
      });

      document.getElementById('cpPrevBtn')?.addEventListener('click', () => this.step(-1));
      document.getElementById('cpNextBtn')?.addEventListener('click', () => this.step(1));
      document.getElementById('cpDefaultBtn')?.addEventListener('click', () => this.toggleDefaultScreen());
      document.getElementById('cpBlackBtn')?.addEventListener('click', () => this.setMode('blank'));
      document.getElementById('cpClearBtn')?.addEventListener('click', () => this.setMode('clear'));
      document.getElementById('cpLiveBtn')?.addEventListener('click', () => this.setMode('live'));

      document.getElementById('cpSizeModeSelect')?.addEventListener('change', (e) => {
        this.prefs.sizeMode = e.target.value;
        this.savePrefs();
        this.applyPrefsToForm();
        if (this.currentIndex >= 0) this.pushLive();
        else this.renderPreview();
      });
      document.getElementById('cpFontSizeRange')?.addEventListener('input', (e) => {
        this.prefs.fontSize = Number(e.target.value) || 48;
        const lbl = document.getElementById('cpFontSizeVal');
        if (lbl) lbl.textContent = `${this.prefs.fontSize}px`;
        this.savePrefs();
        if (this.currentIndex >= 0) this.pushLive();
        else this.renderPreview();
      });
      document.getElementById('cpAlignSelect')?.addEventListener('change', (e) => {
        this.prefs.align = e.target.value;
        this.savePrefs();
        if (this.currentIndex >= 0) this.pushLive();
        else this.renderPreview();
      });
      document.getElementById('cpBgColorInput')?.addEventListener('input', (e) => {
        this.prefs.preset = 'custom';
        this.prefs.bgColor = e.target.value;
        this.savePrefs();
        this.renderPresets();
        if (this.currentIndex >= 0) this.pushLive();
        else this.renderPreview();
      });
      document.getElementById('cpTextColorInput')?.addEventListener('input', (e) => {
        this.prefs.preset = 'custom';
        this.prefs.textColor = e.target.value;
        this.savePrefs();
        this.renderPresets();
        if (this.currentIndex >= 0) this.pushLive();
        else this.renderPreview();
      });
      document.getElementById('cpChordInput')?.addEventListener('input', (e) => {
        this.prefs.chordText = e.target.value.trim();
        this.savePrefs();
        if (this.currentIndex >= 0) this.pushLive();
        else this.renderPreview();
      });
      document.getElementById('cpShowChordCheck')?.addEventListener('change', (e) => {
        this.prefs.showChord = Boolean(e.target.checked);
        this.savePrefs();
        if (this.currentIndex >= 0) this.pushLive();
        else this.renderPreview();
      });

      // Keyboard navigation when Prompter view is active (never interferes with inputs)
      document.addEventListener('keydown', (e) => {
        const isActive = document.getElementById('view-prompter')?.classList.contains('active');
        if (!isActive) return;
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT') return;
        const k = e.key.toLowerCase();
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ') {
          e.preventDefault();
          this.step(1);
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          this.step(-1);
        } else if (k === 'd') {
          e.preventDefault();
          this.toggleDefaultScreen();
        } else if (k === 'b') {
          e.preventDefault();
          this.setMode('blank');
        } else if (k === 'c') {
          e.preventDefault();
          this.setMode('clear');
        } else if (k === 'r') {
          e.preventDefault();
          this.setMode('live');
        }
      });
    },

    parseSlides(autoPush = false) {
      const raw = (document.getElementById('cpRawInput')?.value || '').replace(/\r\n/g, '\n');
      const blocks = raw
        .split(/\n\s*\n+/)
        .map((b) => b.trim())
        .filter(Boolean);
      this.slides = blocks.map((text, idx) => ({
        index: idx,
        text,
        hasTamil: /[\u0B80-\u0BFF]/.test(text)
      }));
      if (this.currentIndex >= this.slides.length) {
        this.currentIndex = Math.max(-1, this.slides.length - 1);
      }
      this.renderSlideCards();
      this.renderPreview();
      if (autoPush && this.currentIndex >= 0) this.pushLive();
    },

    selectSlide(idx) {
      if (idx < 0 || idx >= this.slides.length) return;
      this.currentIndex = idx;
      this.screenMode = 'live';
      this.renderSlideCards();
      this.pushLive();
    },

    step(delta) {
      if (!this.slides.length) return;
      // ChurchPrompter signature: pressing Next from Default ('D') screen brings back the active/next slide cleanly
      if (this.screenMode === 'default' || this.screenMode === 'blank' || this.screenMode === 'clear') {
        this.screenMode = 'live';
        if (this.currentIndex < 0) this.currentIndex = 0;
        else if (delta > 0 && this.currentIndex < this.slides.length - 1) this.currentIndex += 1;
        this.renderSlideCards();
        this.pushLive();
        return;
      }
      const next = Math.max(0, Math.min(this.slides.length - 1, (this.currentIndex < 0 ? 0 : this.currentIndex + delta)));
      this.selectSlide(next);
    },

    toggleDefaultScreen() {
      this.screenMode = this.screenMode === 'default' ? 'live' : 'default';
      this.pushLive();
    },

    setMode(mode) {
      this.screenMode = mode;
      if (mode === 'live' && this.currentIndex < 0 && this.slides.length) this.currentIndex = 0;
      this.pushLive();
    },

    computeAutoFontSize(text, hasTamil) {
      const lines = String(text || '').split('\n');
      const count = lines.length || 1;
      const longest = lines.reduce((m, l) => Math.max(m, l.length), 0);
      let base = count <= 2 ? 64 : count <= 3 ? 56 : count <= 4 ? 48 : count <= 5 ? 40 : 34;
      if (hasTamil) base -= 4;
      if (longest > 42) base -= 8;
      else if (longest > 30) base -= 4;
      return Math.max(26, Math.min(72, base));
    },

    buildLiveSlidePayload(slideObj) {
      if (!slideObj) return null;
      const size = this.prefs.sizeMode === 'auto'
        ? this.computeAutoFontSize(slideObj.text, slideObj.hasTamil)
        : Number(this.prefs.fontSize || 48);
      return {
        type: 'lyrics',
        text: slideObj.text,
        nextCueText: '',
        bgMode: 'custom-color',
        bgValue: this.prefs.bgColor || '#000000',
        textColor: this.prefs.textColor || '#FFFFFF',
        alignment: this.prefs.align || 'center',
        lineSpacing: 1.48,
        fontWeight: '700',
        textShadow: true,
        tamilFontSize: size,
        tanglishFontSize: size,
        chordCorner: this.prefs.showChord && this.prefs.chordText ? this.prefs.chordText : ''
      };
    },

    pushLive() {
      this.renderPreview();
      if (!WLS.LiveSync) return;
      const settings = WLS.Storage?.getSettings ? WLS.Storage.getSettings() : {};
      const isDefault = this.screenMode === 'default' || this.currentIndex < 0;
      const cur = !isDefault ? this.slides[this.currentIndex] : null;
      const nxt = !isDefault ? this.slides[this.currentIndex + 1] : null;
      const modeOut = isDefault ? 'logo' : this.screenMode;
      const songTitle = document.getElementById('cpSongPicker')?.selectedOptions?.[0]?.value
        ? document.getElementById('cpSongPicker').selectedOptions[0].textContent
        : 'Live Prompter';

      WLS.LiveSync.publishState({
        contentKind: 'lyrics',
        screenMode: modeOut,
        currentSlide: this.buildLiveSlidePayload(cur),
        nextSlide: this.buildLiveSlidePayload(nxt),
        slideNumber: cur ? this.currentIndex + 1 : 0,
        totalSlides: this.slides.length,
        songTitle,
        sectionLabel: cur ? `Slide ${this.currentIndex + 1}` : 'Default',
        deckModeLabel: 'LIVE PROMPTER',
        churchName: settings.churchName || 'Grace Sanctuary',
        churchLogo: settings.logo || 'assets/icons/logo.svg',
        countdown: Object.assign({}, WLS.LiveSync.state?.countdown || {}, { showOnProjector: false })
      });
    },

    renderSlideCards() {
      const box = document.getElementById('cpSlidesList');
      const cnt = document.getElementById('cpSlideCountLabel');
      if (cnt) cnt.textContent = `${this.slides.length} slide${this.slides.length === 1 ? '' : 's'}`;
      if (!box) return;
      if (!this.slides.length) {
        box.innerHTML = `<div class="small text-secondary text-center py-4">Paste lyrics on the left — blank lines create separate slides automatically.</div>`;
        return;
      }
      box.innerHTML = this.slides
        .map((s, idx) => {
          const active = idx === this.currentIndex && this.screenMode === 'live';
          return `
            <button type="button" class="cp-slide-card w-100 text-start ${active ? 'is-live' : ''}" data-cp-idx="${idx}">
              <div class="d-flex align-items-center justify-content-between mb-1">
                <span class="font-monospace small ${active ? 'text-primary fw-bold' : 'text-secondary'}">SLIDE ${idx + 1}</span>
                ${active ? '<span class="badge text-bg-warning text-dark" style="font-size:0.6rem;">LIVE</span>' : ''}
              </div>
              <div class="cp-slide-card-text ${s.hasTamil ? 's2-tamil' : ''}">${WLS.escapeHtml(s.text)}</div>
            </button>`;
        })
        .join('');
      box.querySelectorAll('[data-cp-idx]').forEach((btn) => {
        btn.addEventListener('click', () => this.selectSlide(Number(btn.dataset.cpIdx)));
      });
    },

    renderPreview() {
      const stage = document.getElementById('cpLivePreviewBox');
      const status = document.getElementById('cpStatusBadge');
      if (status) {
        const map = {
          live: ['text-bg-success', `LIVE • ${this.currentIndex + 1}/${this.slides.length}`],
          default: ['text-bg-warning text-dark', 'DEFAULT SCREEN (D)'],
          blank: ['text-bg-danger', 'BLACKOUT (B)'],
          clear: ['text-bg-info text-dark', 'TEXT CLEARED (C)']
        };
        const [cls, label] = map[this.screenMode] || map.live;
        status.className = `badge ${cls}`;
        status.textContent = label;
      }
      if (!stage) return;
      stage.style.background = this.screenMode === 'blank' ? '#000000' : (this.prefs.bgColor || '#000000');
      stage.style.textAlign = this.prefs.align || 'center';

      const cur = this.currentIndex >= 0 ? this.slides[this.currentIndex] : null;
      const chordHtml = this.prefs.showChord && this.prefs.chordText && this.screenMode === 'live'
        ? `<div class="cp-preview-chord">${WLS.escapeHtml(this.prefs.chordText)}</div>`
        : '';

      if (this.screenMode === 'blank') {
        stage.innerHTML = `<div class="small text-secondary font-monospace">BLACKOUT</div>`;
      } else if (this.screenMode === 'clear') {
        stage.innerHTML = '';
      } else if (this.screenMode === 'default' || !cur) {
        const ch = WLS.Storage?.getSettings()?.churchName || 'Grace Sanctuary';
        stage.innerHTML = `<div class="text-center"><div class="fw-bold text-light">${WLS.escapeHtml(ch)}</div><div class="small text-primary" style="letter-spacing:0.15em;font-size:10px;">DEFAULT SCREEN</div></div>`;
      } else {
        const scaled = Math.max(12, Math.round((this.prefs.sizeMode === 'auto' ? this.computeAutoFontSize(cur.text, cur.hasTamil) : this.prefs.fontSize) * 0.34));
        stage.innerHTML = `${chordHtml}<div class="cp-preview-text ${cur.hasTamil ? 's2-tamil' : ''}" style="color:${this.prefs.textColor};font-size:${scaled}px;">${WLS.escapeHtml(cur.text)}</div>`;
      }
    }
  };

  WLS.ChurchPrompter = ChurchPrompter;
})(window);
