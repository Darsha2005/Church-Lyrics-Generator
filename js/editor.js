/* ==========================================================================
   Worship Lyrics Studio — Lyrics Editor & Live 16:9 Preview Module
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});

  const Editor = {
    currentSongId: null,
    trackTab: 'both', // 'both' | 'tamil' | 'tanglish'
    previewLang: 'tamil', // 'tamil' | 'tanglish'
    previewSlideIndex: 0,
    saveTimer: null,
    undoStack: [],
    redoStack: [],
    isRestoringHistory: false,

    init() {
      const state = WLS.Storage.state;
      this.currentSongId = state.activeSongId || (state.songs[0] && state.songs[0].id) || null;
      this.bindEvents();
      this.setupPreviewObserver();
      this.render();
    },

    setupPreviewObserver() {
      const box = document.getElementById('editorLivePreviewBox');
      if (!box || typeof ResizeObserver === 'undefined') return;
      const ro = new ResizeObserver(() => {
        WLS.Formatter.scaleVirtualSlide(document.getElementById('editorLivePreviewContent'));
      });
      ro.observe(box);
    },

    bindEvents() {
      const songSelect = document.getElementById('editorSongSelect');
      const newSongBtn = document.getElementById('editorNewSongBtn');
      const addToProjBtn = document.getElementById('editorAddToProjectBtn');
      const presentSongBtn = document.getElementById('editorPresentSongBtn');

      songSelect?.addEventListener('change', (e) => {
        this.loadSong(e.target.value);
      });

      newSongBtn?.addEventListener('click', () => WLS.Songs.handleNewSong());

      addToProjBtn?.addEventListener('click', () => {
        const proj = WLS.Storage.getActiveProject();
        const song = this.getCurrentSong();
        if (!proj || !song) return;
        if (!proj.songIds.includes(song.id)) {
          proj.songIds.push(song.id);
          WLS.Storage.updateProject(proj.id, { songIds: proj.songIds });
          WLS.refreshAll();
          WLS.toast(`Added "${song.title}" to "${proj.name}".`, 'success');
        } else {
          WLS.toast(`"${song.title}" is already in "${proj.name}".`, 'info');
        }
      });

      presentSongBtn?.addEventListener('click', () => {
        const proj = WLS.Storage.getActiveProject();
        const song = this.getCurrentSong();
        if (!proj || !song) return;
        if (!proj.songIds.includes(song.id)) {
          proj.songIds.push(song.id);
          WLS.Storage.updateProject(proj.id, { songIds: proj.songIds });
        }
        WLS.refreshAll();
        WLS.Presentation.jumpToSong(song.id);
        WLS.navigateTo('presentation');
      });

      // Metadata inputs
      document.getElementById('editorSongTitle')?.addEventListener('input', (e) => {
        this.patchCurrentSong({ title: e.target.value }, true);
      });
      document.getElementById('editorSongLanguage')?.addEventListener('change', (e) => {
        this.patchCurrentSong({ language: e.target.value });
      });
      document.getElementById('editorSongCategory')?.addEventListener('change', (e) => {
        this.patchCurrentSong({ category: e.target.value });
      });
      document.getElementById('editorSongAuthor')?.addEventListener('input', (e) => {
        this.patchCurrentSong({ author: e.target.value }, true);
      });
      document.getElementById('editorAutoRepeatChorus')?.addEventListener('change', (e) => {
        this.patchCurrentSong({ autoRepeatChorus: e.target.checked });
      });

      // Track tabs
      document.getElementById('editorTrackTabs')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-track]');
        if (!btn) return;
        document.querySelectorAll('#editorTrackTabs [data-track]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.trackTab = btn.dataset.track;
        this.renderStanzas();
      });

      // Add Stanza & Pro Editing Toolbar buttons
      document.getElementById('addVerseBtn')?.addEventListener('click', () => this.addStanza('verse'));
      document.getElementById('addChorusBtn')?.addEventListener('click', () => this.addStanza('chorus'));
      document.getElementById('addBridgeBtn')?.addEventListener('click', () => this.addStanza('bridge'));
      document.getElementById('repeatChorusBtn')?.addEventListener('click', () => this.repeatChorus());
      document.getElementById('editorAutoTanglishBtn')?.addEventListener('click', () => this.autoTransliterateSong());
      document.getElementById('editorSplitLongLinesBtn')?.addEventListener('click', () => this.splitLongLinesInSong());
      document.getElementById('editorCleanLyricsBtn')?.addEventListener('click', () => this.cleanSongLyrics());

      // Undo / Redo / Find & Replace / Bulk Paste / 2+2 Generator
      document.getElementById('editorUndoBtn')?.addEventListener('click', () => this.undo());
      document.getElementById('editorRedoBtn')?.addEventListener('click', () => this.redo());
      document.getElementById('editorFindReplaceToggleBtn')?.addEventListener('click', () => {
        const bar = document.getElementById('editorFindReplaceBar');
        bar?.classList.toggle('d-none');
        if (!bar?.classList.contains('d-none')) document.getElementById('editorFindInput')?.focus();
      });
      document.getElementById('editorFindCloseBtn')?.addEventListener('click', () => {
        document.getElementById('editorFindReplaceBar')?.classList.add('d-none');
      });
      document.getElementById('editorReplaceAllBtn')?.addEventListener('click', () => this.replaceAllInSong());

      document.getElementById('editorBulkPasteBtn')?.addEventListener('click', () => {
        const modalEl = document.getElementById('bulkPasteModal');
        if (modalEl && global.bootstrap) {
          document.getElementById('bulkPasteTextarea').value = '';
          global.bootstrap.Modal.getOrCreateInstance(modalEl).show();
        }
      });
      document.getElementById('bulkPasteForm')?.addEventListener('submit', (e) => this.handleBulkPasteSubmit(e));

      document.getElementById('editorSendToGenBtn')?.addEventListener('click', () => this.sendCurrentSongToGenerator());

      // Keyboard Undo/Redo while Editor is active
      document.addEventListener('keydown', (e) => {
        if (!document.getElementById('view-editor')?.classList.contains('active')) return;
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !['INPUT', 'TEXTAREA'].includes(e.target?.tagName)) {
          e.preventDefault();
          if (e.shiftKey) this.redo();
          else this.undo();
        }
      });

      // Preview language switcher & slide navigation
      document.getElementById('editorPreviewLangGroup')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-preview-lang]');
        if (!btn) return;
        document.querySelectorAll('#editorPreviewLangGroup [data-preview-lang]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.previewLang = btn.dataset.previewLang;
        this.previewSlideIndex = 0;
        this.renderPreview();
      });

      document.getElementById('editorPrevSlideBtn')?.addEventListener('click', () => {
        if (this.previewSlideIndex > 0) {
          this.previewSlideIndex--;
          this.renderPreview();
        }
      });

      document.getElementById('editorNextSlideBtn')?.addEventListener('click', () => {
        const slides = this.getPreviewSlides();
        if (this.previewSlideIndex < slides.length - 1) {
          this.previewSlideIndex++;
          this.renderPreview();
        }
      });

      // Formatting Inspector
      // Professional style presets: built-in looks plus user-saved formatting profiles.
      const builtInStyles = {
        classic: { textColor: '#FFFFFF', bgMode: 'black', bgValue: '#000000', tamilFontSize: 40, tanglishFontSize: 48, lineSpacing: 1.5, letterSpacing: 0, fontWeight: '700', alignment: 'center', valign: 'center', textShadow: true },
        gold: { textColor: '#F3D97E', bgMode: 'assets/images/bg-champagne-mist.svg', bgValue: 'assets/images/bg-champagne-mist.svg', tamilFontSize: 42, tanglishFontSize: 48, lineSpacing: 1.55, letterSpacing: 0.3, fontWeight: '700', alignment: 'center', valign: 'center', textShadow: true },
        calm: { textColor: '#FFF7E6', bgMode: 'assets/images/bg-midnight-aurora.svg', bgValue: 'assets/images/bg-midnight-aurora.svg', tamilFontSize: 40, tanglishFontSize: 46, lineSpacing: 1.6, letterSpacing: 0, fontWeight: '700', alignment: 'center', valign: 'center', textShadow: true },
        modern: { textColor: '#FFFFFF', bgMode: 'assets/images/bg-charcoal-silk.svg', bgValue: 'assets/images/bg-charcoal-silk.svg', tamilFontSize: 42, tanglishFontSize: 46, lineSpacing: 1.45, letterSpacing: 0.2, fontWeight: '700', alignment: 'center', valign: 'center', textShadow: true },
        royal: { textColor: '#F5F3FF', bgMode: 'assets/images/bg-royal-violet.svg', bgValue: 'assets/images/bg-royal-violet.svg', tamilFontSize: 42, tanglishFontSize: 48, lineSpacing: 1.5, letterSpacing: 0.25, fontWeight: '700', alignment: 'center', valign: 'center', textShadow: true }
      };
      document.querySelectorAll('#fmtQuickPresets [data-style-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const style = builtInStyles[btn.dataset.stylePreset];
          if (!style) return;
          this.patchFormatting(style);
          this.renderFormattingControls();
          this.renderPreview();
          WLS.toast(`${btn.textContent.trim()} style applied.`, 'success');
        });
      });
      const presetStorageKey = 'wls_editor_style_presets_v1';
      const readStylePresets = () => { try { const value = JSON.parse(localStorage.getItem(presetStorageKey) || '{}'); return value && typeof value === 'object' && !Array.isArray(value) ? value : {}; } catch (_) { return {}; } };
      const refreshStylePresetSelect = () => {
        const select = document.getElementById('fmtSavedPresetSelect');
        if (!select) return;
        const presets = readStylePresets();
        const current = select.value;
        select.innerHTML = '<option value="">My saved presets</option>' + Object.keys(presets).sort().map((name) => `<option value="${WLS.escapeHtml(name)}">${WLS.escapeHtml(name)}</option>`).join('');
        if (presets[current]) select.value = current;
      };
      refreshStylePresetSelect();
      document.getElementById('fmtSavePresetBtn')?.addEventListener('click', () => {
        WLS.promptDialog('Save Style Preset', 'Preset Name (e.g. Sunday Gold)', '', (raw) => {
          const key = raw.trim().slice(0, 40);
          if (!key) return;
          const presets = readStylePresets();
          presets[key] = WLS.clone(this.getCurrentSong()?.formatting || {});
          try {
            localStorage.setItem(presetStorageKey, JSON.stringify(presets));
            refreshStylePresetSelect();
            const sel = document.getElementById('fmtSavedPresetSelect');
            if (sel) sel.value = key;
            WLS.toast(`Saved preset "${key}".`, 'success');
            WLS.SanctuaryStudio?.logActivity('Saved Style Preset', key, 'bi-palette2');
          } catch (_) {
            WLS.toast('Could not save preset. Browser storage may be full.', 'danger');
          }
        });
      });
      document.getElementById('fmtRenamePresetBtn')?.addEventListener('click', () => {
        const select = document.getElementById('fmtSavedPresetSelect');
        const oldName = select?.value;
        if (!oldName) { WLS.toast('Select a saved preset first.', 'info'); return; }
        WLS.promptDialog('Rename Style Preset', 'New Preset Name', oldName, (raw) => {
          const newName = raw.trim().slice(0, 40);
          if (!newName || newName === oldName) return;
          const presets = readStylePresets();
          if (!presets[oldName]) return;
          presets[newName] = presets[oldName];
          delete presets[oldName];
          localStorage.setItem(presetStorageKey, JSON.stringify(presets));
          refreshStylePresetSelect();
          select.value = newName;
          WLS.toast(`Renamed preset to "${newName}".`, 'success');
        });
      });
      document.getElementById('fmtSavedPresetSelect')?.addEventListener('change', (e) => {
        const preset = readStylePresets()[e.target.value];
        if (!preset) return;
        this.patchFormatting(preset); this.renderFormattingControls(); this.renderPreview();
        WLS.toast('Saved style loaded.', 'success');
      });
      document.getElementById('fmtDeletePresetBtn')?.addEventListener('click', () => {
        const select = document.getElementById('fmtSavedPresetSelect');
        const name = select?.value;
        if (!name) { WLS.toast('Select a saved preset first.', 'info'); return; }
        WLS.confirmDialog('Delete Style Preset', `Delete saved preset "${name}"?`, () => {
          const presets = readStylePresets();
          delete presets[name];
          localStorage.setItem(presetStorageKey, JSON.stringify(presets));
          refreshStylePresetSelect();
          WLS.toast(`Deleted preset "${name}".`, 'info');
        });
      });

      document.getElementById('fmtTamilFont')?.addEventListener('change', (e) => {
        this.patchFormatting({ tamilFont: e.target.value });
      });

      document.getElementById('fmtTanglishFont')?.addEventListener('change', (e) => {
        this.patchFormatting({ tanglishFont: e.target.value });
      });

      document.getElementById('fmtTamilFontSize')?.addEventListener('input', (e) => {
        const val = Number(e.target.value);
        document.getElementById('fmtTamilSizeVal').textContent = val;
        const numeric = document.getElementById('fmtTamilFontSizeNumber');
        if (numeric) numeric.value = val;
        this.patchFormatting({ tamilFontSize: val });
      });

      document.getElementById('fmtTanglishFontSize')?.addEventListener('input', (e) => {
        const val = Number(e.target.value);
        document.getElementById('fmtTanglishSizeVal').textContent = val;
        const numeric = document.getElementById('fmtTanglishFontSizeNumber');
        if (numeric) numeric.value = val;
        this.patchFormatting({ tanglishFontSize: val });
      });
      // Numeric font-size fields stay in sync with the sliders.
      document.getElementById('fmtTamilFontSizeNumber')?.addEventListener('input', (e) => {
        const val = Math.min(72, Math.max(24, Number(e.target.value) || 40));
        document.getElementById('fmtTamilFontSize').value = val;
        document.getElementById('fmtTamilSizeVal').textContent = val;
        this.patchFormatting({ tamilFontSize: val });
      });
      document.getElementById('fmtTanglishFontSizeNumber')?.addEventListener('input', (e) => {
        const val = Math.min(76, Math.max(24, Number(e.target.value) || 48));
        document.getElementById('fmtTanglishFontSize').value = val;
        document.getElementById('fmtTanglishSizeVal').textContent = val;
        this.patchFormatting({ tanglishFontSize: val });
      });

      document.getElementById('fmtLineHeight')?.addEventListener('input', (e) => {
        const val = Number(e.target.value);
        document.getElementById('fmtLineHeightVal').textContent = val.toFixed(1);
        this.patchFormatting({ lineSpacing: val });
      });

      document.getElementById('fmtLetterSpacing')?.addEventListener('input', (e) => {
        const val = Number(e.target.value);
        document.getElementById('fmtLetterSpacingVal').textContent = val;
        this.patchFormatting({ letterSpacing: val });
      });

      document.getElementById('fmtBoldBtn')?.addEventListener('click', (e) => {
        const btn = e.currentTarget;
        const isBold = btn.classList.toggle('active');
        btn.innerHTML = isBold ? '<i class="bi bi-type-bold"></i> Bold' : '<i class="bi bi-type"></i> Normal';
        this.patchFormatting({ fontWeight: isBold ? '700' : '400' });
      });

      document.getElementById('fmtAlignGroup')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-align]');
        if (!btn) return;
        document.querySelectorAll('#fmtAlignGroup [data-align]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.patchFormatting({ alignment: btn.dataset.align });
      });

      document.getElementById('fmtValignGroup')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-valign]');
        if (!btn) return;
        document.querySelectorAll('#fmtValignGroup [data-valign]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.patchFormatting({ valign: btn.dataset.valign });
      });

      document.getElementById('fmtShadowBtn')?.addEventListener('click', (e) => {
        const btn = e.currentTarget;
        const active = btn.classList.toggle('active');
        this.patchFormatting({ textShadow: active });
      });

      document.getElementById('fmtTextTransform')?.addEventListener('change', (e) => {
        this.patchFormatting({ textTransform: e.target.value });
      });

      document.getElementById('fmtSlideLayoutMode')?.addEventListener('change', (e) => {
        this.patchFormatting({ slideLayoutMode: e.target.value });
        this.renderStanzas();
      });

      document.getElementById('fmtNextCueColor')?.addEventListener('input', (e) => {
        this.patchFormatting({ nextCueColor: e.target.value });
      });

      document.getElementById('fmtShowEndWord')?.addEventListener('change', (e) => {
        this.patchFormatting({ showEndWord: e.target.checked });
      });

      document.getElementById('fmtEndWordText')?.addEventListener('input', (e) => {
        this.patchFormatting({ endWordText: e.target.value });
      });

      document.getElementById('fmtEndWordColor')?.addEventListener('input', (e) => {
        this.patchFormatting({ endWordColor: e.target.value });
      });

      document.getElementById('fmtNumberVerses')?.addEventListener('change', (e) => {
        this.patchFormatting({ numberVerses: e.target.checked });
      });

      document.getElementById('fmtTextColor')?.addEventListener('input', (e) => {
        this.patchFormatting({ textColor: e.target.value });
      });

      document.querySelectorAll('.fmt-color-swatch').forEach((btn) => {
        btn.addEventListener('click', () => {
          const color = btn.dataset.color;
          const picker = document.getElementById('fmtTextColor');
          if (picker) picker.value = color;
          this.patchFormatting({ textColor: color });
        });
      });

      document.getElementById('fmtBgPreset')?.addEventListener('change', (e) => {
        const val = e.target.value;
        document.getElementById('fmtCustomColorWrap')?.classList.toggle('d-none', val !== 'custom-color');
        document.getElementById('fmtCustomImageWrap')?.classList.toggle('d-none', val !== 'custom-image');
        if (val === 'custom-color') {
          this.patchFormatting({ bgMode: 'custom-color', bgValue: document.getElementById('fmtBgColor')?.value || '#000000' });
        } else if (val === 'custom-image') {
          const song = this.getCurrentSong();
          this.patchFormatting({ bgMode: 'custom-image', bgValue: song?.formatting?.bgValue || '' });
        } else if (val.startsWith('assets/')) {
          this.patchFormatting({ bgMode: val, bgValue: val });
        } else {
          this.patchFormatting({ bgMode: val, bgValue: '#000000' });
        }
      });

      document.getElementById('fmtBgColor')?.addEventListener('input', (e) => {
        this.patchFormatting({ bgMode: 'custom-color', bgValue: e.target.value });
      });
      document.querySelectorAll('#fmtBgColorSwatches [data-bg-color]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const color = btn.dataset.bgColor;
          const picker = document.getElementById('fmtBgColor');
          const preset = document.getElementById('fmtBgPreset');
          if (picker) picker.value = color;
          if (preset) preset.value = 'custom-color';
          document.getElementById('fmtCustomColorWrap')?.classList.remove('d-none');
          this.patchFormatting({ bgMode: 'custom-color', bgValue: color });
        });
      });

      document.getElementById('fmtBgImageInput')?.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        WLS.readImageFileAsDataUrl(file, (dataUrl) => {
          this.patchFormatting({ bgMode: 'custom-image', bgValue: dataUrl });
          WLS.toast('Custom slide background applied.', 'success');
        });
      });

      document.getElementById('editorResetStyleBtn')?.addEventListener('click', () => {
        const settings = WLS.Storage.getSettings();
        this.patchFormatting({
          tamilFont: '',
          tanglishFont: '',
          tamilFontSize: settings.tamilFontSize,
          tanglishFontSize: settings.tanglishFontSize,
          lineSpacing: settings.lineSpacing,
          letterSpacing: 0,
          fontWeight: settings.fontWeight,
          alignment: settings.alignment,
          valign: 'center',
          textShadow: true,
          textTransform: 'none',
          textColor: settings.textColor,
          nextCueColor: settings.nextCueColor || '#FFC000',
          slideLayoutMode: settings.slideLayoutMode || 'cue',
          numberVerses: settings.numberVerses !== false,
          bgMode: 'black',
          bgValue: '#000000'
        });
        this.renderFormattingControls();
        this.renderStanzas();
        WLS.toast('Formatting reset to worship studio standards.', 'info');
      });
    },

    getCurrentSong() {
      const songs = WLS.Storage.getSongs();
      if (!songs.length) return null;
      let song = songs.find((s) => s.id === this.currentSongId);
      if (!song) {
        song = songs[0];
        this.currentSongId = song.id;
      }
      return song;
    },

    loadSong(songId) {
      this.currentSongId = songId;
      WLS.Storage.state.activeSongId = songId;
      WLS.Storage.saveNow();
      this.previewSlideIndex = 0;
      this.undoStack = [];
      this.redoStack = [];
      this.updateUndoRedoButtons();

      const song = this.getCurrentSong();
      if (song) {
        if (song.language === 'tanglish') this.previewLang = 'tanglish';
        else this.previewLang = 'tamil';
      }
      this.render();
    },

    updateUndoRedoButtons() {
      const u = document.getElementById('editorUndoBtn');
      const r = document.getElementById('editorRedoBtn');
      if (u) u.disabled = this.undoStack.length === 0;
      if (r) r.disabled = this.redoStack.length === 0;
    },

    undo() {
      const song = this.getCurrentSong();
      if (!song || !this.undoStack.length) return;
      this.redoStack.push(WLS.clone(song));
      const prev = this.undoStack.pop();
      this.isRestoringHistory = true;
      WLS.Storage.updateSong(song.id, prev);
      this.isRestoringHistory = false;
      this.updateUndoRedoButtons();
      this.render();
      WLS.toast('Undid last change.', 'info');
    },

    redo() {
      const song = this.getCurrentSong();
      if (!song || !this.redoStack.length) return;
      this.undoStack.push(WLS.clone(song));
      const next = this.redoStack.pop();
      this.isRestoringHistory = true;
      WLS.Storage.updateSong(song.id, next);
      this.isRestoringHistory = false;
      this.updateUndoRedoButtons();
      this.render();
      WLS.toast('Redid change.', 'info');
    },

    patchCurrentSong(patch, debounce = false) {
      const song = this.getCurrentSong();
      if (!song) return;
      if (!this.isRestoringHistory) {
        this.undoStack.push(WLS.clone(song));
        if (this.undoStack.length > 30) this.undoStack.shift();
        this.redoStack = [];
        this.updateUndoRedoButtons();
      }
      this.setSavingState(true);

      const apply = () => {
        WLS.Storage.updateSong(song.id, patch);
        this.setSavingState(false);
        this.renderPreview();
        this.populateSongSelector();
        if (WLS.Dashboard) WLS.Dashboard.render();
        if (WLS.Songs) WLS.Songs.render();
        if (WLS.Presentation) WLS.Presentation.render();
      };

      if (debounce) {
        clearTimeout(this.saveTimer);
        this.saveTimer = setTimeout(apply, 220);
      } else {
        apply();
      }
    },

    autoTransliterateSong() {
      const song = this.getCurrentSong();
      if (!song || !WLS.TamilTransliterator) return;
      const next = WLS.clone(song.stanzas || []).map((st) => {
        const lines = (st.tamil || '').split(/\r?\n/);
        st.tanglish = lines.map((l) => WLS.TamilTransliterator.transliterateLine(l).tanglish).join('\n');
        return st;
      });
      this.patchCurrentSong({ stanzas: next });
      this.renderStanzas();
      WLS.toast('Auto-generated Tanglish for all stanzas!', 'success');
    },

    splitLongLinesInSong() {
      const song = this.getCurrentSong();
      if (!song || !WLS.TamilTransliterator) return;
      const next = WLS.clone(song.stanzas || []).map((st) => {
        const tLines = (st.tamil || '').split(/\r?\n/);
        const eLines = (st.tanglish || '').split(/\r?\n/);
        const newT = [];
        const newE = [];
        const len = Math.max(tLines.length, eLines.length);
        for (let i = 0; i < len; i++) {
          const tl = (tLines[i] || '').trim();
          const el = (eLines[i] || '').trim();
          if (tl.length > 38 || el.length > 38) {
            const split = WLS.TamilTransliterator.splitPairOnce(tl, el);
            if (split) {
              newT.push(split[0].tamil, split[1].tamil);
              newE.push(split[0].tanglish, split[1].tanglish);
              continue;
            }
          }
          if (tl || el) {
            newT.push(tl);
            newE.push(el);
          }
        }
        st.tamil = newT.join('\n');
        st.tanglish = newE.join('\n');
        return st;
      });
      this.patchCurrentSong({ stanzas: next });
      this.renderStanzas();
      WLS.toast('Split long lines at natural phrase boundaries.', 'success');
    },

    cleanSongLyrics() {
      const song = this.getCurrentSong();
      if (!song) return;
      const cleanBlock = (txt) =>
        String(txt || '')
          .split(/\r?\n/)
          .map((l) => l.replace(/\s+/g, ' ').trim())
          .filter(Boolean)
          .join('\n');
      const next = WLS.clone(song.stanzas || []).map((st) => {
        st.tamil = cleanBlock(st.tamil);
        st.tanglish = cleanBlock(st.tanglish);
        return st;
      });
      this.patchCurrentSong({ stanzas: next });
      this.renderStanzas();
      WLS.toast('Cleaned extra spaces and blank lines.', 'info');
    },

    replaceAllInSong() {
      const song = this.getCurrentSong();
      const findStr = document.getElementById('editorFindInput')?.value || '';
      const replaceStr = document.getElementById('editorReplaceInput')?.value || '';
      if (!song || !findStr) {
        WLS.toast('Enter text to find.', 'warning');
        return;
      }
      let count = 0;
      const next = WLS.clone(song.stanzas || []).map((st) => {
        if (st.tamil && st.tamil.includes(findStr)) {
          count += st.tamil.split(findStr).length - 1;
          st.tamil = st.tamil.split(findStr).join(replaceStr);
        }
        if (st.tanglish && st.tanglish.includes(findStr)) {
          count += st.tanglish.split(findStr).length - 1;
          st.tanglish = st.tanglish.split(findStr).join(replaceStr);
        }
        return st;
      });
      if (count === 0) {
        WLS.toast(`No matches found for "${findStr}".`, 'info');
        return;
      }
      this.patchCurrentSong({ stanzas: next });
      this.renderStanzas();
      WLS.toast(`Replaced ${count} occurrence${count === 1 ? '' : 's'}.`, 'success');
    },

    handleBulkPasteSubmit(e) {
      e.preventDefault();
      const song = this.getCurrentSong();
      const raw = document.getElementById('bulkPasteTextarea')?.value || '';
      const track = document.getElementById('bulkPasteTrack')?.value || 'tamil';
      const mode = document.getElementById('bulkPasteMode')?.value || 'replace';
      const autoTanglish = document.getElementById('bulkPasteAutoTanglish')?.checked;
      if (!song || !raw.trim()) return;

      const parsed = WLS.TamilTransliterator.analyzeTamilLyrics(raw).filter((s) => s.type !== 'bgm');
      const newStanzas = parsed.map((st, idx) => {
        const joined = st.lines.map((l) => l.tamil).join('\n');
        const tanglish = track === 'tamil' && autoTanglish
          ? st.lines.map((l) => l.tanglish).join('\n')
          : track === 'tanglish'
          ? joined
          : '';
        return {
          id: WLS.uid('st'),
          type: st.type === 'chorus' ? 'chorus' : st.type === 'bridge' ? 'bridge' : 'verse',
          label: st.label || `Stanza ${idx + 1}`,
          tamil: track === 'tamil' ? joined : '',
          tanglish
        };
      });

      if (!newStanzas.length) {
        WLS.toast('No lyric stanzas detected in pasted text.', 'warning');
        return;
      }

      const finalStanzas = mode === 'append' ? [...WLS.clone(song.stanzas || []), ...newStanzas] : newStanzas;
      this.patchCurrentSong({ stanzas: finalStanzas });
      this.renderStanzas();

      const modalEl = document.getElementById('bulkPasteModal');
      if (modalEl && global.bootstrap) global.bootstrap.Modal.getOrCreateInstance(modalEl).hide();
      WLS.toast(`Imported ${newStanzas.length} stanza${newStanzas.length === 1 ? '' : 's'} into Lyrics Editor!`, 'success');
    },

    sendCurrentSongToGenerator() {
      const song = this.getCurrentSong();
      if (!song || !WLS.SongGenerator) return;
      const rawLines = [];
      (song.stanzas || []).forEach((st) => {
        if (st.label) rawLines.push(`${st.label}:`);
        if (st.tamil && st.tamil.trim()) rawLines.push(st.tamil.trim());
        rawLines.push('');
      });
      document.getElementById('genSongTitle').value = song.title || '';
      document.getElementById('genTamilLyrics').value = rawLines.join('\n').trim();
      WLS.SongGenerator.songTitle = song.title || '';
      WLS.SongGenerator.rawTamilLyrics = rawLines.join('\n').trim();
      WLS.SongGenerator.generateTanglish();
      WLS.navigateTo('generator');
      WLS.toast(`Loaded "${song.title}" into 2+2 Tamil + Tanglish Generator.`, 'info');
    },

    patchFormatting(fmtPatch) {
      const song = this.getCurrentSong();
      if (!song) return;
      const nextFmt = Object.assign({}, song.formatting || {}, fmtPatch);
      this.patchCurrentSong({ formatting: nextFmt });
    },

    setSavingState(saving) {
      const badge = document.getElementById('editorSaveIndicator');
      if (!badge) return;
      if (saving) {
        badge.className = 'small text-warning';
        badge.innerHTML = '<i class="bi bi-arrow-repeat me-1"></i>Saving...';
      } else {
        badge.className = 'small text-success';
        badge.innerHTML = '<i class="bi bi-check2-circle me-1"></i>Auto-saved';
      }
      if (typeof WLS.markSaving === 'function' && saving) WLS.markSaving();
      if (typeof WLS.markSaved === 'function' && !saving) WLS.markSaved();
    },

    addStanza(type) {
      const song = this.getCurrentSong();
      if (!song) return;
      const stanzas = WLS.clone(song.stanzas || []);
      const countOfType = stanzas.filter((s) => s.type === type).length + 1;
      const labelMap = {
        verse: `Verse ${countOfType}`,
        chorus: countOfType > 1 ? `Chorus ${countOfType}` : 'Chorus',
        'pre-chorus': 'Pre-Chorus',
        bridge: countOfType > 1 ? `Bridge ${countOfType}` : 'Bridge',
        ending: 'Ending'
      };
      stanzas.push({
        id: WLS.uid('st'),
        type,
        label: labelMap[type] || 'Verse',
        tamil: '',
        tanglish: ''
      });
      this.patchCurrentSong({ stanzas });
      this.renderStanzas();
    },

    repeatChorus() {
      const song = this.getCurrentSong();
      if (!song) return;
      const chorus = (song.stanzas || []).find((s) => s.type === 'chorus');
      if (!chorus) {
        WLS.toast('Add a Chorus stanza first before repeating it.', 'warning');
        return;
      }
      const stanzas = WLS.clone(song.stanzas || []);
      stanzas.push({
        id: WLS.uid('st'),
        type: 'chorus',
        label: 'Chorus (Repeat)',
        tamil: chorus.tamil,
        tanglish: chorus.tanglish
      });
      this.patchCurrentSong({ stanzas });
      this.renderStanzas();
      WLS.toast('Chorus repetition added.', 'success');
    },

    populateSongSelector() {
      const select = document.getElementById('editorSongSelect');
      if (!select) return;
      const songs = WLS.Storage.getSongs();
      const curId = this.currentSongId;
      select.innerHTML = songs
        .map((s) => `<option value="${s.id}" ${s.id === curId ? 'selected' : ''}>${WLS.escapeHtml(s.title)}</option>`)
        .join('');
    },

    render() {
      this.populateSongSelector();
      const song = this.getCurrentSong();
      if (!song) return;

      document.getElementById('editorSongTitle').value = song.title || '';
      document.getElementById('editorSongLanguage').value = song.language || 'bilingual';
      document.getElementById('editorSongCategory').value = song.category || 'Worship';
      document.getElementById('editorSongAuthor').value = song.author || '';
      document.getElementById('editorAutoRepeatChorus').checked = Boolean(song.autoRepeatChorus);

      document.querySelectorAll('#editorPreviewLangGroup [data-preview-lang]').forEach((b) => {
        b.classList.toggle('active', b.dataset.previewLang === this.previewLang);
      });

      this.renderStanzas();
      this.renderFormattingControls();
      this.renderPreview();
    },

    renderFormattingControls() {
      const song = this.getCurrentSong();
      const settings = WLS.Storage.getSettings();
      if (!song) return;
      const fmt = song.formatting || {};

      const tamilSize = Number(fmt.tamilFontSize || settings.tamilFontSize || 40);
      const tanglishSize = Number(fmt.tanglishFontSize || settings.tanglishFontSize || 48);
      const lineSpacing = Number(fmt.lineSpacing || settings.lineSpacing || 1.5);
      const isBold = (fmt.fontWeight || '700') === '700';
      const align = fmt.alignment || 'center';
      const textColor = fmt.textColor || '#FFFFFF';
      const bgMode = fmt.bgMode || 'black';

      document.getElementById('fmtTamilFontSize').value = tamilSize;
      document.getElementById('fmtTamilSizeVal').textContent = tamilSize;
      const tamilNumber = document.getElementById('fmtTamilFontSizeNumber');
      if (tamilNumber) tamilNumber.value = tamilSize;
      document.getElementById('fmtTanglishFontSize').value = tanglishSize;
      document.getElementById('fmtTanglishSizeVal').textContent = tanglishSize;
      const tanglishNumber = document.getElementById('fmtTanglishFontSizeNumber');
      if (tanglishNumber) tanglishNumber.value = tanglishSize;
      document.getElementById('fmtLineHeight').value = lineSpacing;
      document.getElementById('fmtLineHeightVal').textContent = lineSpacing.toFixed(1);

      const boldBtn = document.getElementById('fmtBoldBtn');
      boldBtn.classList.toggle('active', isBold);
      boldBtn.innerHTML = isBold ? '<i class="bi bi-type-bold"></i> Bold' : '<i class="bi bi-type"></i> Normal';

      document.querySelectorAll('#fmtAlignGroup [data-align]').forEach((b) => {
        b.classList.toggle('active', b.dataset.align === align);
      });

      document.getElementById('fmtTextColor').value = textColor;
      const tamilFontSel = document.getElementById('fmtTamilFont');
      if (tamilFontSel) tamilFontSel.value = fmt.tamilFont || '';
      const tanglishFontSel = document.getElementById('fmtTanglishFont');
      if (tanglishFontSel) tanglishFontSel.value = fmt.tanglishFont || '';
      const letterSp = Number(fmt.letterSpacing || 0);
      const letterInp = document.getElementById('fmtLetterSpacing');
      if (letterInp) letterInp.value = letterSp;
      const letterVal = document.getElementById('fmtLetterSpacingVal');
      if (letterVal) letterVal.textContent = letterSp;

      const valign = fmt.valign || 'center';
      document.querySelectorAll('#fmtValignGroup [data-valign]').forEach((b) => {
        b.classList.toggle('active', b.dataset.valign === valign);
      });
      document.getElementById('fmtShadowBtn')?.classList.toggle('active', fmt.textShadow !== false);
      const tfSel = document.getElementById('fmtTextTransform');
      if (tfSel) tfSel.value = fmt.textTransform || 'none';

      const layoutSel = document.getElementById('fmtSlideLayoutMode');
      if (layoutSel) layoutSel.value = fmt.slideLayoutMode || settings.slideLayoutMode || 'cue';
      const cuePicker = document.getElementById('fmtNextCueColor');
      if (cuePicker) cuePicker.value = fmt.nextCueColor || settings.nextCueColor || '#FFC000';
      const showEndCheck = document.getElementById('fmtShowEndWord');
      if (showEndCheck) showEndCheck.checked = fmt.showEndWord !== undefined ? Boolean(fmt.showEndWord) : (settings.showEndWord !== false);
      const endWordInp = document.getElementById('fmtEndWordText');
      if (endWordInp) endWordInp.value = fmt.endWordText !== undefined ? fmt.endWordText : (settings.endWordText || 'END');
      const endWordCol = document.getElementById('fmtEndWordColor');
      if (endWordCol) endWordCol.value = fmt.endWordColor || settings.endWordColor || '#FF3B30';
      const numCheck = document.getElementById('fmtNumberVerses');
      if (numCheck) numCheck.checked = fmt.numberVerses !== undefined ? Boolean(fmt.numberVerses) : Boolean(settings.numberVerses);

      const bgSelect = document.getElementById('fmtBgPreset');
      const knownOptions = Array.from(bgSelect.options).map((o) => o.value);
      bgSelect.value = knownOptions.includes(bgMode) ? bgMode : 'black';
      document.getElementById('fmtCustomColorWrap')?.classList.toggle('d-none', bgMode !== 'custom-color');
      document.getElementById('fmtCustomImageWrap')?.classList.toggle('d-none', bgMode !== 'custom-image');
      if (bgMode === 'custom-color') {
        document.getElementById('fmtBgColor').value = fmt.bgValue || '#000000';
      }
    },

    renderStanzas() {
      const container = document.getElementById('stanzasContainer');
      const song = this.getCurrentSong();
      if (!container || !song) return;

      const stanzas = song.stanzas || [];
      const showTamil = this.trackTab === 'both' || this.trackTab === 'tamil';
      const showTanglish = this.trackTab === 'both' || this.trackTab === 'tanglish';
      const colClass = this.trackTab === 'both' ? 'col-md-6' : 'col-12';

      const layoutMode = (song.formatting && song.formatting.slideLayoutMode) || WLS.Storage.getSettings().slideLayoutMode || 'cue';

      container.innerHTML = stanzas
        .map((st, idx) => {
          const typeClass = st.type === 'chorus' ? 'is-chorus' : st.type === 'bridge' ? 'is-bridge' : 'is-verse';
          const divisionInfo = WLS.Formatter.describeDivision(st.tamil || st.tanglish, layoutMode);

          return `
            <div class="wls-stanza-card ${typeClass}" data-stanza-index="${idx}">
              <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                <div class="d-flex align-items-center gap-2">
                  <select class="form-select form-select-sm stanza-type-select" data-idx="${idx}" style="width: 125px;">
                    <option value="verse" ${st.type === 'verse' ? 'selected' : ''}>Verse</option>
                    <option value="chorus" ${st.type === 'chorus' ? 'selected' : ''}>Chorus</option>
                    <option value="pre-chorus" ${st.type === 'pre-chorus' ? 'selected' : ''}>Pre-Chorus</option>
                    <option value="bridge" ${st.type === 'bridge' ? 'selected' : ''}>Bridge</option>
                    <option value="ending" ${st.type === 'ending' ? 'selected' : ''}>Ending</option>
                  </select>
                  <input type="text" class="form-control form-control-sm stanza-label-input" data-idx="${idx}" value="${WLS.escapeHtml(st.label || '')}" placeholder="Label" style="width: 145px;">
                  <span class="badge text-bg-dark border border-secondary-subtle stanza-split-badge" data-idx="${idx}">${divisionInfo}</span>
                </div>
                <div class="d-flex align-items-center gap-1 flex-wrap">
                  <button class="btn btn-outline-primary btn-sm stanza-translit-btn" data-idx="${idx}" type="button" title="Generate Tanglish from Tamil for this stanza">
                    <i class="bi bi-translate"></i>
                  </button>
                  <button class="btn btn-outline-info btn-sm stanza-split-stanza-btn" data-idx="${idx}" type="button" title="Split stanza into two stanzas">
                    <i class="bi bi-layout-split"></i>
                  </button>
                  <button class="btn btn-outline-secondary btn-sm stanza-merge-btn" data-idx="${idx}" type="button" title="Merge with next stanza" ${idx === stanzas.length - 1 ? 'disabled' : ''}>
                    <i class="bi bi-link-45deg"></i>
                  </button>
                  <button class="btn btn-outline-secondary btn-sm stanza-up-btn" data-idx="${idx}" type="button" title="Move Up" ${idx === 0 ? 'disabled' : ''}>
                    <i class="bi bi-arrow-up"></i>
                  </button>
                  <button class="btn btn-outline-secondary btn-sm stanza-down-btn" data-idx="${idx}" type="button" title="Move Down" ${idx === stanzas.length - 1 ? 'disabled' : ''}>
                    <i class="bi bi-arrow-down"></i>
                  </button>
                  <button class="btn btn-outline-secondary btn-sm stanza-dup-btn" data-idx="${idx}" type="button" title="Duplicate Stanza">
                    <i class="bi bi-copy"></i>
                  </button>
                  <button class="btn btn-outline-danger btn-sm stanza-del-btn" data-idx="${idx}" type="button" title="Delete Stanza" ${stanzas.length <= 1 ? 'disabled' : ''}>
                    <i class="bi bi-trash"></i>
                  </button>
                </div>
              </div>

              <div class="row g-2">
                ${showTamil ? `
                  <div class="${colClass}">
                    <label class="form-label small text-secondary mb-1">Tamil Unicode Lyrics</label>
                    <textarea class="form-control wls-tamil-textarea stanza-tamil-input" data-idx="${idx}" rows="5" placeholder="தமிழ் பாடல் வரிகளை இங்கே தட்டச்சு செய்யவும்...">${WLS.escapeHtml(st.tamil || '')}</textarea>
                  </div>
                ` : ''}
                ${showTanglish ? `
                  <div class="${colClass}">
                    <label class="form-label small text-secondary mb-1">Tanglish Lyrics</label>
                    <textarea class="form-control wls-tanglish-textarea stanza-tanglish-input" data-idx="${idx}" rows="5" placeholder="Type Tanglish lyrics line by line...">${WLS.escapeHtml(st.tanglish || '')}</textarea>
                  </div>
                ` : ''}
              </div>
            </div>
          `;
        })
        .join('');

      // Attach listeners
      container.querySelectorAll('.stanza-type-select').forEach((el) => {
        el.addEventListener('change', (e) => {
          const idx = Number(e.target.dataset.idx);
          const next = WLS.clone(song.stanzas);
          next[idx].type = e.target.value;
          this.patchCurrentSong({ stanzas: next });
          this.renderStanzas();
        });
      });

      container.querySelectorAll('.stanza-label-input').forEach((el) => {
        el.addEventListener('input', (e) => {
          const idx = Number(e.target.dataset.idx);
          const next = WLS.clone(this.getCurrentSong().stanzas);
          next[idx].label = e.target.value;
          this.patchCurrentSong({ stanzas: next }, true);
        });
      });

      container.querySelectorAll('.stanza-tamil-input').forEach((el) => {
        el.addEventListener('input', (e) => {
          const idx = Number(e.target.dataset.idx);
          const curSong = this.getCurrentSong();
          const next = WLS.clone(curSong.stanzas);
          next[idx].tamil = e.target.value;
          const mode = (curSong.formatting && curSong.formatting.slideLayoutMode) || WLS.Storage.getSettings().slideLayoutMode || 'cue';
          const badge = container.querySelector(`.stanza-split-badge[data-idx="${idx}"]`);
          if (badge) badge.textContent = WLS.Formatter.describeDivision(e.target.value || next[idx].tanglish, mode);
          this.patchCurrentSong({ stanzas: next }, true);
        });
      });

      container.querySelectorAll('.stanza-tanglish-input').forEach((el) => {
        el.addEventListener('input', (e) => {
          const idx = Number(e.target.dataset.idx);
          const curSong = this.getCurrentSong();
          const next = WLS.clone(curSong.stanzas);
          next[idx].tanglish = e.target.value;
          const mode = (curSong.formatting && curSong.formatting.slideLayoutMode) || WLS.Storage.getSettings().slideLayoutMode || 'cue';
          const badge = container.querySelector(`.stanza-split-badge[data-idx="${idx}"]`);
          if (badge) badge.textContent = WLS.Formatter.describeDivision(next[idx].tamil || e.target.value, mode);
          this.patchCurrentSong({ stanzas: next }, true);
        });
      });

      container.querySelectorAll('.stanza-translit-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.idx);
          const next = WLS.clone(this.getCurrentSong().stanzas);
          const lines = (next[idx].tamil || '').split(/\r?\n/);
          next[idx].tanglish = lines.map((l) => WLS.TamilTransliterator.transliterateLine(l).tanglish).join('\n');
          this.patchCurrentSong({ stanzas: next });
          this.renderStanzas();
          WLS.toast(`Generated Tanglish for "${next[idx].label || 'stanza'}".`, 'success');
        });
      });

      container.querySelectorAll('.stanza-split-stanza-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.idx);
          const next = WLS.clone(this.getCurrentSong().stanzas);
          const cur = next[idx];
          const tLines = (cur.tamil || '').split(/\r?\n/).filter((l) => l.trim());
          const eLines = (cur.tanglish || '').split(/\r?\n/).filter((l) => l.trim());
          const maxL = Math.max(tLines.length, eLines.length);
          if (maxL < 2) {
            WLS.toast('Need at least 2 lines to split stanza.', 'info');
            return;
          }
          const mid = Math.ceil(maxL / 2);
          cur.tamil = tLines.slice(0, mid).join('\n');
          cur.tanglish = eLines.slice(0, mid).join('\n');
          const part2 = {
            id: WLS.uid('st'),
            type: cur.type,
            label: `${cur.label || 'Stanza'} (Part 2)`,
            tamil: tLines.slice(mid).join('\n'),
            tanglish: eLines.slice(mid).join('\n')
          };
          next.splice(idx + 1, 0, part2);
          this.patchCurrentSong({ stanzas: next });
          this.renderStanzas();
          WLS.toast('Stanza split into two.', 'success');
        });
      });

      container.querySelectorAll('.stanza-merge-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.idx);
          const next = WLS.clone(this.getCurrentSong().stanzas);
          if (idx >= next.length - 1) return;
          const a = next[idx];
          const b = next[idx + 1];
          a.tamil = [a.tamil, b.tamil].filter((x) => x && x.trim()).join('\n');
          a.tanglish = [a.tanglish, b.tanglish].filter((x) => x && x.trim()).join('\n');
          next.splice(idx + 1, 1);
          this.patchCurrentSong({ stanzas: next });
          this.renderStanzas();
          WLS.toast('Merged with next stanza.', 'info');
        });
      });

      container.querySelectorAll('.stanza-up-btn').forEach((btn) => {
        btn.addEventListener('click', () => this.moveStanza(Number(btn.dataset.idx), -1));
      });
      container.querySelectorAll('.stanza-down-btn').forEach((btn) => {
        btn.addEventListener('click', () => this.moveStanza(Number(btn.dataset.idx), 1));
      });
      container.querySelectorAll('.stanza-dup-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.idx);
          const next = WLS.clone(this.getCurrentSong().stanzas);
          const copy = Object.assign({}, next[idx], { id: WLS.uid('st'), label: `${next[idx].label} (Copy)` });
          next.splice(idx + 1, 0, copy);
          this.patchCurrentSong({ stanzas: next });
          this.renderStanzas();
        });
      });
      container.querySelectorAll('.stanza-del-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.idx);
          const next = WLS.clone(this.getCurrentSong().stanzas);
          if (next.length <= 1) return;
          next.splice(idx, 1);
          this.patchCurrentSong({ stanzas: next });
          this.renderStanzas();
        });
      });
    },

    moveStanza(idx, dir) {
      const song = this.getCurrentSong();
      if (!song) return;
      const next = WLS.clone(song.stanzas);
      const target = idx + dir;
      if (target < 0 || target >= next.length) return;
      [next[idx], next[target]] = [next[target], next[idx]];
      this.patchCurrentSong({ stanzas: next });
      this.renderStanzas();
    },

    getPreviewSlides() {
      const song = this.getCurrentSong();
      if (!song) return [];
      return WLS.Formatter.buildSongSlides(song, WLS.Storage.getSettings(), this.previewLang);
    },

    renderPreview() {
      const contentEl = document.getElementById('editorLivePreviewContent');
      const badgeEl = document.getElementById('editorPreviewSlideBadge');
      const secEl = document.getElementById('editorPreviewSectionLabel');
      if (!contentEl) return;

      const slides = this.getPreviewSlides();
      if (this.previewSlideIndex >= slides.length) {
        this.previewSlideIndex = Math.max(0, slides.length - 1);
      }

      const slide = slides[this.previewSlideIndex] || null;
      WLS.Formatter.renderSlideToContainer(contentEl, slide, false);

      if (badgeEl) {
        badgeEl.textContent = slides.length ? `Slide ${this.previewSlideIndex + 1} / ${slides.length}` : 'Slide 0 / 0';
      }
      if (secEl) {
        secEl.textContent = slide ? `${slide.sectionLabel} • ${slide.track.toUpperCase()}` : 'Empty';
      }
    }
  };

  WLS.Editor = Editor;
})(window);
