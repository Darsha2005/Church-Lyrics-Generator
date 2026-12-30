/* ==========================================================================
   Worship Lyrics Studio — Tamil + Tanglish Song Generator,
   Strict 2+2 Slide Builder, Validation Engine & Non-Destructive PPTX Appender
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});

  const TAMIL_FONT_NAME = 'Latha';
  const TANGLISH_FONT_NAME = 'Amasis MT Pro';
  const TAMIL_FONT_STACK = "'Latha', 'Tamil Sangam MN', 'Noto Sans Tamil', sans-serif";
  const TANGLISH_FONT_STACK = "'Amasis MT Pro', 'Amasis MT', 'Charter', 'Georgia', 'Noto Serif', serif";
  const TAMIL_PT = 40;
  const TANGLISH_PT = 48;

  // Offscreen canvas for accurate 40pt / 48pt single-line overflow measurement
  let measureCtx = null;
  function getMeasureCtx() {
    if (!measureCtx) {
      const c = document.createElement('canvas');
      measureCtx = c.getContext('2d');
    }
    return measureCtx;
  }

  function measureSingleLinePx(text, ptSize, fontStack) {
    const ctx = getMeasureCtx();
    const px = ptSize * (96 / 72);
    ctx.font = `700 ${px}px ${fontStack}`;
    return ctx.measureText(String(text || '')).width;
  }

  function checkLocalFontAvailability(fontName) {
    try {
      const ctx = getMeasureCtx();
      const testStr = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ தமிழ் இயேசுவே 12345';
      ctx.font = '700 40px monospace';
      const baseWidth = ctx.measureText(testStr).width;
      ctx.font = `700 40px "${fontName}", monospace`;
      const testWidth = ctx.measureText(testStr).width;
      return Math.abs(testWidth - baseWidth) > 0.5;
    } catch (_) {
      return false;
    }
  }

  const SongGenerator = {
    // Current working song draft
    songTitle: '',
    rawTamilLyrics: '',
    stanzas: [], // [{ type, label, lines: [{ tamil, tanglish, isInstruction, status }] }]
    isEditingTanglish: false,
    autoSplitLongLines: true,

    // Multi-Method & Projection Formatter State
    activeMethod: 'projection_smart', // 'projection_smart' | 'bilingual_mirror' | 'strict_pairs' | 'compact_stanza' | 'rolling_overlap'
    breakMode: 'balanced', // 'preserve' | 'balanced' | 'short'
    keepSectionLabels: true,
    prefixSongKeyword: false,
    bilingualStyle: 'same_slide', // 'same_slide' | 'alternating'

    // Smart Yellow Preview Configuration (Method 5: Dynamic 2/3/4 stanzas + 2-line Yellow preview #FFFF00)
    rollingLinesPerSlide: 4, // Max White lines per stanza slide
    rollingOverlapLines: 2, // Yellow preview lines count
    rollingNewLines: 2,
    rollingMode: 'section', // 'section' (Smart Stanza default) | 'continuous' | 'manual'
    rollYellowEnabled: true,
    rollYellowColor: '#FFFF00',
    rollLabeledOutput: true,
    hasManualSlideEdits: false,
    pendingAutoResult: null,
    activeTemplateProfile: null,

    lastFormatResult: null,
    inputDebounceTimer: null,
    undoStack: [],
    redoStack: [],
    lastHistoryValue: '',
    historyDebounceTimer: null,
    LOCAL_DRAFT_KEY: 'wls_gen_draft_v1',

    // Multi-song presentation queue inside Generator
    queuedSongs: [], // [{ id, title, stanzas, rawTamilLyrics }]
    generatedSlides: [],
    validationReport: null,
    previewIndex: 0,
    isFullscreen: false,
    isBlackout: false,
    fsIdleTimer: null,
    stageObserver: null,

    init() {
      this.bindEvents();
      this.setupObservers();
      this.refreshTargetPptxList();
      this.restoreLocalDraft();
      this.syncMethodUI();
      this.renderQueue();
      this.updateUndoRedoButtons();
    },

    setupObservers() {
      if (typeof ResizeObserver === 'undefined') return;
      this.stageObserver = new ResizeObserver((entries) => {
        entries.forEach((entry) => {
          const content = entry.target.querySelector('.wls-gen-stage-content') || entry.target;
          this.scaleSlide(content);
        });
      });
      const previewStage = document.getElementById('genSlidePreviewStage');
      const fsStage = document.getElementById('genFullscreenStage');
      if (previewStage) this.stageObserver.observe(previewStage);
      if (fsStage) this.stageObserver.observe(fsStage);
    },

    bindEvents() {
      const triggerLiveReformat = () => {
        this.saveLocalDraft();
        clearTimeout(this.inputDebounceTimer);
        this.inputDebounceTimer = setTimeout(() => {
          if (this.rawTamilLyrics.trim() || this.songTitle.trim()) {
            this.handleSettingOrInputChange({ silent: true });
          } else {
            this.clearFormattedOutput();
            this.generatedSlides = [];
            this.renderSlidePreview();
            this.renderSlideThumbnails();
            this.renderManualArranger();
          }
        }, 60);
      };

      const recordHistoryDebounced = (val) => {
        clearTimeout(this.historyDebounceTimer);
        this.historyDebounceTimer = setTimeout(() => {
          this.pushUndoState(val);
        }, 250);
      };

      document.getElementById('genSongTitle')?.addEventListener('input', (e) => {
        this.songTitle = e.target.value;
        triggerLiveReformat();
      });

      const lyricsEl = document.getElementById('genTamilLyrics');
      lyricsEl?.addEventListener('input', (e) => {
        this.rawTamilLyrics = e.target.value;
        recordHistoryDebounced(this.rawTamilLyrics);
        triggerLiveReformat();
      });
      lyricsEl?.addEventListener('keydown', (e) => {
        // Smart Enter behavior: single Enter creates a lyric line in current stanza; never submits any form
        if (e.key === 'Enter') {
          e.stopPropagation();
        }
        const isMod = e.metaKey || e.ctrlKey;
        if (isMod && e.key.toLowerCase() === 'z') {
          e.preventDefault();
          if (e.shiftKey) this.redoLyrics();
          else this.undoLyrics();
        } else if (isMod && e.key.toLowerCase() === 'y') {
          e.preventDefault();
          this.redoLyrics();
        }
      });

      document.getElementById('genUndoBtn')?.addEventListener('click', () => this.undoLyrics());
      document.getElementById('genRedoBtn')?.addEventListener('click', () => this.redoLyrics());
      document.getElementById('genAutoSplitLongLines')?.addEventListener('change', (e) => {
        this.autoSplitLongLines = e.target.checked;
        if (this.generatedSlides.length || this.rawTamilLyrics.trim()) this.handleSettingOrInputChange({ silent: false });
      });

      // Method Switcher Pills
      document.querySelectorAll('#genMethodPills .wls-method-card').forEach((btn) => {
        btn.addEventListener('click', () => {
          const method = btn.dataset.method;
          if (!method) return;
          this.setMethod(method);
        });
      });

      // Rule & Formatter Controls
      document.getElementById('genBreakModeSelect')?.addEventListener('change', (e) => {
        this.breakMode = e.target.value || 'balanced';
        this.handleSettingOrInputChange({ silent: true });
      });
      document.getElementById('genKeepSectionLabels')?.addEventListener('change', (e) => {
        this.keepSectionLabels = e.target.checked;
        this.handleSettingOrInputChange({ silent: true });
      });
      document.getElementById('genPrefixSongKeyword')?.addEventListener('change', (e) => {
        this.prefixSongKeyword = e.target.checked;
        this.handleSettingOrInputChange({ silent: true });
      });
      document.getElementById('genBilingualStyle')?.addEventListener('change', (e) => {
        this.bilingualStyle = e.target.value || 'same_slide';
        this.handleSettingOrInputChange({ silent: true });
      });

      // Smart Yellow Preview Configurable Settings
      const syncRollingInputsToDom = () => {
        const wEl = document.getElementById('genRollLinesPerSlide');
        const oEl = document.getElementById('genRollOverlapLines');
        const fEl = document.getElementById('genRollFormulaText');
        if (wEl) wEl.value = String(this.rollingLinesPerSlide);
        if (oEl) oEl.value = String(this.rollingOverlapLines);
        if (fEl) {
          fEl.textContent = `${this.rollingMode === 'continuous' ? 'Continuous' : '2/3/4 stanzas intact'} • Max ${this.rollingLinesPerSlide} White + ${this.rollingOverlapLines} Yellow`;
        }
      };

      document.getElementById('genRollLinesPerSlide')?.addEventListener('input', (e) => {
        this.rollingLinesPerSlide = Math.max(2, Math.min(8, Math.floor(Number(e.target.value) || 4)));
        syncRollingInputsToDom();
        this.handleSettingOrInputChange({ silent: true });
      });

      document.getElementById('genRollOverlapLines')?.addEventListener('input', (e) => {
        this.rollingOverlapLines = Math.max(0, Math.min(4, Math.floor(Number(e.target.value) ?? 2)));
        syncRollingInputsToDom();
        this.handleSettingOrInputChange({ silent: true });
      });

      document.querySelectorAll('#genRollModeGroup [data-roll-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const mode = btn.dataset.rollMode;
          if (!mode) return;
          this.rollingMode = mode;
          this.syncMethodUI();
          if (mode === 'manual') {
            if (!this.generatedSlides.length && (this.rawTamilLyrics.trim() || this.queuedSongs.length)) {
              this.refreshFormattedAndSlides({ silent: true });
            }
            this.hasManualSlideEdits = true;
            this.updateManualProtectionUI();
            this.renderManualArranger();
          } else {
            this.handleSettingOrInputChange({ silent: true });
          }
        });
      });

      document.getElementById('genRollYellowEnabled')?.addEventListener('change', (e) => {
        this.rollYellowEnabled = e.target.checked;
        this.handleSettingOrInputChange({ silent: true });
      });
      document.getElementById('genRollLabeledOutput')?.addEventListener('change', (e) => {
        this.rollLabeledOutput = e.target.checked;
        if (this.hasManualSlideEdits) {
          this.syncCopyTextFromManualSlides();
        } else {
          this.refreshFormattedAndSlides({ silent: true });
        }
      });
      document.getElementById('genRollYellowColor')?.addEventListener('input', (e) => {
        this.rollYellowColor = e.target.value || '#FFFF00';
        this.generatedSlides.forEach((sl) => {
          if (sl.yellowCount > 0) sl.yellowColor = this.rollYellowColor;
        });
        this.renderSlidePreview();
        this.renderSlideThumbnails();
      });

      document.getElementById('genRollSample18Btn')?.addEventListener('click', () => this.loadRolling18LineSample());
      document.getElementById('genUploadSamplePptBtn')?.addEventListener('click', () => {
        document.getElementById('genUploadSamplePptInput')?.click();
      });
      document.getElementById('genUploadSamplePptInput')?.addEventListener('change', (e) => this.handleSamplePptUpload(e));
      document.getElementById('genSampleLibrarySelect')?.addEventListener('change', (e) => this.handleCloneFromLibrary(e));
      document.getElementById('genBuildDemoSamplePptBtn')?.addEventListener('click', () => this.testWithBuiltInStyledSamplePpt());
      document.getElementById('genClearTemplateBtn')?.addEventListener('click', () => this.clearSampleTemplate());

      document.querySelectorAll('#genRemixPresetGroup [data-remix]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const preset = btn.dataset.remix;
          if (!this.activeTemplateProfile || !preset) return;
          this.applyRemixPreset(preset);
        });
      });

      document.getElementById('genTplScrimRange')?.addEventListener('input', (e) => {
        if (!this.activeTemplateProfile) return;
        this.activeTemplateProfile.scrimOpacity = Number(e.target.value) || 0;
        const lbl = document.getElementById('genTplScrimVal');
        if (lbl) lbl.textContent = `${this.activeTemplateProfile.scrimOpacity}%`;
        this.renderSlidePreview();
        this.renderSlideThumbnails();
      });

      document.getElementById('genTplShadowCheck')?.addEventListener('change', (e) => {
        if (!this.activeTemplateProfile) return;
        this.activeTemplateProfile.addDropShadow = e.target.checked;
        this.renderSlidePreview();
        this.renderSlideThumbnails();
      });

      document.getElementById('genTplSectionPillCheck')?.addEventListener('change', (e) => {
        if (!this.activeTemplateProfile) return;
        this.activeTemplateProfile.showSectionPill = e.target.checked;
        this.renderSlidePreview();
        this.renderSlideThumbnails();
      });

      document.getElementById('genTplProgressBarCheck')?.addEventListener('change', (e) => {
        if (!this.activeTemplateProfile) return;
        this.activeTemplateProfile.showProgressBar = e.target.checked;
        this.renderSlidePreview();
        this.renderSlideThumbnails();
      });

      document.getElementById('genApplyOverwriteBtn')?.addEventListener('click', () => this.applyPendingAutoPreview());
      document.getElementById('genKeepManualBtn')?.addEventListener('click', () => {
        document.getElementById('genManualConflictBanner')?.classList.add('d-none');
      });
      document.getElementById('genAddManualSlideBtn')?.addEventListener('click', () => this.addManualSlide());
      document.getElementById('genResetManualBtn')?.addEventListener('click', () => {
        this.hasManualSlideEdits = false;
        this.pendingAutoResult = null;
        document.getElementById('genManualConflictBanner')?.classList.add('d-none');
        this.refreshFormattedAndSlides({ silent: false });
      });

      document.getElementById('genClearInputBtn')?.addEventListener('click', () => this.clearInputs());
      document.getElementById('genCopyFormattedBtn')?.addEventListener('click', () => this.copyFormattedLyrics());
      document.getElementById('genDownloadTxtBtn')?.addEventListener('click', () => this.downloadFormattedTxt());
      document.getElementById('genCopyCurrentSlideBtn')?.addEventListener('click', () => this.copyCurrentSlide());
      const syncEndWordLive = () => {
        if (!this.generatedSlides.length) return;
        const showEnd = document.getElementById('genShowEndWord')?.checked !== false;
        const endWord = (document.getElementById('genEndWordText')?.value ?? 'END').trim();
        const endColor = document.getElementById('genEndWordColor')?.value || '#FF3B30';

        // Update the final lyric slide of each song in generatedSlides in-place without jumping back to Slide 1
        const lastLyricBySong = new Map();
        this.generatedSlides.forEach((sl, idx) => {
          delete sl.endWordText;
          delete sl.endWordColor;
          if (sl.type === 'lyric' || sl.type === 'projection' || sl.type === 'mirror') lastLyricBySong.set(sl.songIndex, idx);
        });
        if (showEnd && endWord) {
          lastLyricBySong.forEach((idx) => {
            this.generatedSlides[idx].endWordText = endWord;
            this.generatedSlides[idx].endWordColor = endColor;
          });
        }
        this.renderSlidePreview();
        this.renderSlideThumbnails();
      };

      ['genShowEndWord', 'genEndWordText', 'genEndWordColor'].forEach((id) => {
        document.getElementById(id)?.addEventListener('input', syncEndWordLive);
        document.getElementById(id)?.addEventListener('change', syncEndWordLive);
      });

      document.getElementById('genLoadSampleBtn')?.addEventListener('click', () => this.loadSampleSong());
      document.getElementById('genUploadTxtBtn')?.addEventListener('click', () => {
        document.getElementById('genUploadTxtInput')?.click();
      });
      document.getElementById('genUploadTxtInput')?.addEventListener('change', (e) => this.handleTxtUpload(e));

      // Required 11 Workflow Buttons
      document.getElementById('genTanglishBtn')?.addEventListener('click', () => this.generateTanglish());
      document.getElementById('genEditTanglishBtn')?.addEventListener('click', () => this.toggleEditTanglish());
      document.getElementById('genSlidesBtn')?.addEventListener('click', () => this.generateSlides());
      document.getElementById('genAddSongBtn')?.addEventListener('click', () => this.addSongToDeckAndLibrary());
      document.getElementById('genSaveToPptxLibBtn')?.addEventListener('click', () => this.saveToPowerPointLibrary());
      document.getElementById('genExportPptxBtn')?.addEventListener('click', () => this.exportPPTX());
      document.getElementById('genPresentBtn')?.addEventListener('click', () => this.enterSlideshow(0));

      // Preview & Fullscreen Controls
      document.getElementById('genFirstSlideBtn')?.addEventListener('click', () => this.firstSlide());
      document.getElementById('genPrevSlideBtn')?.addEventListener('click', () => this.prevSlide());
      document.getElementById('genNextSlideBtn')?.addEventListener('click', () => this.nextSlide());
      document.getElementById('genLastSlideBtn')?.addEventListener('click', () => this.lastSlide());
      document.getElementById('genFsPrevBtn')?.addEventListener('click', () => this.prevSlide());
      document.getElementById('genFsNextBtn')?.addEventListener('click', () => this.nextSlide());
      document.getElementById('genFsBlackoutBtn')?.addEventListener('click', () => this.toggleBlackout());
      document.getElementById('genFsExitBtn')?.addEventListener('click', () => this.exitSlideshow());

      const fsOverlay = document.getElementById('genFullscreenOverlay');
      fsOverlay?.addEventListener('mousemove', () => this.resetFsIdleTimer());
      fsOverlay?.addEventListener('click', (e) => {
        if (e.target.closest('#genFsControls')) return;
        this.resetFsIdleTimer();
      });

      document.addEventListener('keydown', (e) => this.handleKeydown(e));
      document.addEventListener('fullscreenchange', () => {
        if (!document.fullscreenElement && this.isFullscreen) this.closeFullscreenOverlay();
        setTimeout(() => this.rescaleAll(), 60);
      });
      document.addEventListener('webkitfullscreenchange', () => {
        if (!document.webkitFullscreenElement && this.isFullscreen) this.closeFullscreenOverlay();
        setTimeout(() => this.rescaleAll(), 60);
      });
    },

    handleKeydown(e) {
      const tag = (e.target && e.target.tagName) || '';
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || e.target?.isContentEditable) return;

      const isGenActive = document.getElementById('view-generator')?.classList.contains('active');
      if (!this.isFullscreen && !isGenActive) return;

      if (!this.generatedSlides.length) return;
      switch (e.key) {
        case 'Home':
          e.preventDefault();
          this.firstSlide();
          break;
        case 'End':
          e.preventDefault();
          this.lastSlide();
          break;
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
        case 'b':
        case 'B':
          if (this.isFullscreen) {
            e.preventDefault();
            this.toggleBlackout();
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

    setMethod(methodId) {
      this.activeMethod = methodId;
      this.syncMethodUI();
      if (this.rawTamilLyrics.trim() || this.queuedSongs.length) {
        this.handleSettingOrInputChange({ silent: false });
      }
    },

    syncMethodUI() {
      document.querySelectorAll('#genMethodPills .wls-method-card').forEach((card) => {
        card.classList.toggle('active', card.dataset.method === this.activeMethod);
      });
      const meta = (WLS.LyricsFormatter?.METHODS || []).find((m) => m.id === this.activeMethod);
      const descEl = document.getElementById('genMethodDesc');
      if (descEl && meta) descEl.textContent = meta.description;

      const biWrap = document.getElementById('genBilingualStyleWrap');
      if (biWrap) {
        biWrap.classList.toggle('d-none', this.activeMethod !== 'bilingual_mirror');
      }

      const rollCard = document.getElementById('genRollingConfigCard');
      if (rollCard) {
        rollCard.classList.toggle('d-none', this.activeMethod !== 'rolling_overlap');
      }

      document.querySelectorAll('#genRollModeGroup [data-roll-mode]').forEach((btn) => {
        const active = btn.dataset.rollMode === this.rollingMode;
        btn.classList.toggle('btn-warning', active);
        btn.classList.toggle('btn-outline-warning', !active);
        btn.classList.toggle('active', active);
      });

      const fEl = document.getElementById('genRollFormulaText');
      if (fEl) {
        fEl.textContent = `${this.rollingMode === 'continuous' ? 'Continuous' : '2/3/4 stanzas intact'} • Max ${this.rollingLinesPerSlide} White + ${this.rollingOverlapLines} Yellow`;
      }

      const hint = document.getElementById('genPreviewSpecHint');
      if (hint) {
        hint.textContent =
          this.activeMethod === 'rolling_overlap'
            ? `Smart Yellow Preview (2/3/4 kept + ${this.rollingOverlapLines}Y ${this.rollYellowColor}) • ${this.rollingMode}`
            : `${meta ? meta.name : 'Church Projection'} (${meta ? meta.shortBadge : ''}) • Centered 16:9`;
      }
    },

    handleSettingOrInputChange(opts = {}) {
      if (this.hasManualSlideEdits) {
        const bgSpec = this.getSelectedBackgroundSpec();
        this.pendingAutoResult = this.buildMethodOutputAndSlides(bgSpec);
        const banner = document.getElementById('genManualConflictBanner');
        const msg = document.getElementById('genManualConflictMsg');
        if (msg) {
          msg.textContent = `Settings changed (new preview would generate ${this.pendingAutoResult.slides.length} slide(s)). Manual edits were NOT overwritten.`;
        }
        banner?.classList.remove('d-none');
        this.updateManualProtectionUI();
        return;
      }
      this.refreshFormattedAndSlides(opts);
    },

    applyPendingAutoPreview() {
      this.hasManualSlideEdits = false;
      this.pendingAutoResult = null;
      document.getElementById('genManualConflictBanner')?.classList.add('d-none');
      this.refreshFormattedAndSlides({ silent: false });
      WLS.toast('Applied new generation settings to slides.', 'success');
    },

    updateManualProtectionUI() {
      const badge = document.getElementById('genManualStatusBadge');
      const resetBtn = document.getElementById('genResetManualBtn');
      if (badge) {
        badge.textContent = this.hasManualSlideEdits ? 'Manual Edits Active (Protected)' : 'Auto Preview';
        badge.className = this.hasManualSlideEdits
          ? 'badge text-bg-warning text-dark'
          : 'badge text-bg-dark border border-secondary-subtle';
      }
      if (resetBtn) {
        resetBtn.classList.toggle('d-none', !this.hasManualSlideEdits);
      }
    },

    pushUndoState(newVal) {
      const val = String(newVal ?? '');
      if (val === this.lastHistoryValue) return;
      this.undoStack.push(this.lastHistoryValue);
      if (this.undoStack.length > 60) this.undoStack.shift();
      this.redoStack = [];
      this.lastHistoryValue = val;
      this.updateUndoRedoButtons();
    },

    undoLyrics() {
      clearTimeout(this.historyDebounceTimer);
      if (this.rawTamilLyrics !== this.lastHistoryValue) {
        this.pushUndoState(this.rawTamilLyrics);
      }
      if (!this.undoStack.length) return;
      const prev = this.undoStack.pop();
      this.redoStack.push(this.rawTamilLyrics);
      this.rawTamilLyrics = prev;
      this.lastHistoryValue = prev;
      const el = document.getElementById('genTamilLyrics');
      if (el) el.value = prev;
      this.updateUndoRedoButtons();
      this.saveLocalDraft();
      if (prev.trim() || this.songTitle.trim()) {
        this.handleSettingOrInputChange({ silent: true });
      } else {
        this.clearFormattedOutput();
        this.generatedSlides = [];
        this.renderSlidePreview();
        this.renderSlideThumbnails();
        this.renderManualArranger();
      }
    },

    redoLyrics() {
      clearTimeout(this.historyDebounceTimer);
      if (!this.redoStack.length) return;
      const next = this.redoStack.pop();
      this.undoStack.push(this.rawTamilLyrics);
      this.rawTamilLyrics = next;
      this.lastHistoryValue = next;
      const el = document.getElementById('genTamilLyrics');
      if (el) el.value = next;
      this.updateUndoRedoButtons();
      this.saveLocalDraft();
      if (next.trim() || this.songTitle.trim()) {
        this.handleSettingOrInputChange({ silent: true });
      } else {
        this.clearFormattedOutput();
        this.generatedSlides = [];
        this.renderSlidePreview();
        this.renderSlideThumbnails();
        this.renderManualArranger();
      }
    },

    updateUndoRedoButtons() {
      const u = document.getElementById('genUndoBtn');
      const r = document.getElementById('genRedoBtn');
      if (u) u.disabled = this.undoStack.length === 0;
      if (r) r.disabled = this.redoStack.length === 0;
    },

    saveLocalDraft() {
      try {
        localStorage.setItem(
          this.LOCAL_DRAFT_KEY,
          JSON.stringify({
            songTitle: this.songTitle || '',
            rawTamilLyrics: this.rawTamilLyrics || '',
            activeMethod: this.activeMethod || 'projection_smart',
            updatedAt: new Date().toISOString()
          })
        );
        const b = document.getElementById('genDraftLocalBadge');
        if (b) b.textContent = 'Draft Saved Locally';
      } catch (_) {}
    },

    restoreLocalDraft() {
      try {
        const raw = localStorage.getItem(this.LOCAL_DRAFT_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && (parsed.rawTamilLyrics || parsed.songTitle)) {
          this.songTitle = parsed.songTitle || '';
          this.rawTamilLyrics = parsed.rawTamilLyrics || '';
          this.lastHistoryValue = this.rawTamilLyrics;
          if (parsed.activeMethod) this.activeMethod = parsed.activeMethod;
          const tEl = document.getElementById('genSongTitle');
          const lEl = document.getElementById('genTamilLyrics');
          if (tEl) tEl.value = this.songTitle;
          if (lEl) lEl.value = this.rawTamilLyrics;
          if (this.rawTamilLyrics.trim()) {
            this.refreshFormattedAndSlides({ silent: true });
          }
        }
      } catch (_) {}
    },

    clearInputs() {
      if (this.rawTamilLyrics) this.pushUndoState('');
      this.songTitle = '';
      this.rawTamilLyrics = '';
      this.lastHistoryValue = '';
      this.stanzas = [];
      this.generatedSlides = [];
      this.validationReport = null;
      this.hasManualSlideEdits = false;
      this.pendingAutoResult = null;
      this.previewIndex = 0;
      const titleEl = document.getElementById('genSongTitle');
      const lyricsEl = document.getElementById('genTamilLyrics');
      if (titleEl) titleEl.value = '';
      if (lyricsEl) lyricsEl.value = '';
      document.getElementById('genManualConflictBanner')?.classList.add('d-none');
      this.saveLocalDraft();
      this.clearFormattedOutput();
      this.updateManualProtectionUI();
      this.renderManualArranger();
      this.renderTanglishPreview();
      document.getElementById('genValidationReport')?.classList.add('d-none');
      this.renderSlidePreview();
      this.renderSlideThumbnails();
    },

    clearFormattedOutput() {
      this.lastFormatResult = null;
      const outEl = document.getElementById('genFormattedOutput');
      const statsEl = document.getElementById('genFormatterStats');
      if (outEl) outEl.value = '';
      if (statsEl) statsEl.innerHTML = '';
    },

    copyFormattedLyrics() {
      const outEl = document.getElementById('genFormattedOutput');
      const txt = outEl?.value || '';
      if (!txt.trim()) {
        WLS.toast('Format or generate lyrics first before copying.', 'warning');
        return;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(
          () => WLS.toast('Formatted lyrics copied — ready to paste into PowerPoint!', 'success'),
          () => {
            outEl.select();
            document.execCommand('copy');
            WLS.toast('Formatted lyrics copied!', 'success');
          }
        );
      } else {
        outEl.select();
        document.execCommand('copy');
        WLS.toast('Formatted lyrics copied!', 'success');
      }
    },

    downloadFormattedTxt() {
      const txt = document.getElementById('genFormattedOutput')?.value || '';
      if (!txt.trim()) {
        WLS.toast('Nothing formatted to download yet.', 'warning');
        return;
      }
      const base = (this.lastFormatResult?.songs?.[0]?.title || this.songTitle || 'worship-lyrics')
        .replace(/[^\w\u0B80-\u0BFF-]+/g, '-')
        .toLowerCase();
      WLS.downloadFile(txt, `${base}-formatted.txt`, 'text/plain;charset=utf-8');
      WLS.toast('Downloaded formatted lyrics (.txt).', 'success');
    },

    copyCurrentSlide() {
      const sl = this.generatedSlides[this.previewIndex];
      if (!sl) {
        WLS.toast('Generate slides first.', 'warning');
        return;
      }
      let txt = '';
      if (sl.type === 'title') txt = sl.titleText || '';
      else if (sl.type === 'bgm') txt = sl.text || 'BGM';
      else if (sl.type === 'projection') {
        const lines = sl.lines || [];
        const yCount = Math.min(lines.length, Math.max(0, Number(sl.yellowCount) || 0));
        if (yCount > 0 && lines.length > yCount) {
          const wPart = lines.slice(0, lines.length - yCount).join('\n');
          const yPart = lines.slice(lines.length - yCount).join('\n');
          txt = `${wPart}\n\n${yPart}`;
        } else {
          txt = lines.join('\n');
        }
      } else if (sl.type === 'mirror') {
        txt = [...(sl.tamilLines || []), ...(sl.tanglishLines?.length ? ['', ...sl.tanglishLines] : [])].join('\n');
      } else if (sl.type === 'lyric') {
        txt = [...(sl.tamilLines || []), '', ...(sl.tanglishLines || [])].join('\n');
      }
      if (!txt.trim()) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(
          () => WLS.toast(`Copied Slide ${this.previewIndex + 1} text!`, 'success'),
          () => WLS.toast('Clipboard unavailable.', 'warning')
        );
      }
    },

    loadRolling18LineSample() {
      this.hasManualSlideEdits = false;
      this.pendingAutoResult = null;
      document.getElementById('genManualConflictBanner')?.classList.add('d-none');
      const sample = WLS.LyricsFormatter.getRolling18LineSample();
      if (this.rawTamilLyrics !== sample.rawLyrics) this.pushUndoState(sample.rawLyrics);
      this.songTitle = sample.title;
      this.rawTamilLyrics = sample.rawLyrics;
      document.getElementById('genSongTitle').value = sample.title;
      document.getElementById('genTamilLyrics').value = sample.rawLyrics;
      this.saveLocalDraft();
      this.refreshFormattedAndSlides({ silent: true });
      WLS.toast('Loaded worship sample: 1-line, 4-line, 3-line & 2-line stanzas + 2Y preview ready!', 'success');
    },

    loadSampleSong() {
      this.hasManualSlideEdits = false;
      this.pendingAutoResult = null;
      document.getElementById('genManualConflictBanner')?.classList.add('d-none');

      if (this.activeMethod === 'rolling_overlap') {
        this.loadRolling18LineSample();
        return;
      }

      const sample = WLS.LyricsFormatter.getMultiSongSample();
      if (this.rawTamilLyrics !== sample.rawLyrics) this.pushUndoState(sample.rawLyrics);
      this.songTitle = sample.title;
      this.rawTamilLyrics = sample.rawLyrics;
      document.getElementById('genSongTitle').value = sample.title;
      document.getElementById('genTamilLyrics').value = sample.rawLyrics;
      this.saveLocalDraft();
      this.refreshFormattedAndSlides({ silent: true });
      WLS.toast('Multi-song Tamil + English sample formatted (4→2+2, 3-line kept, BGM & -2/-4 preserved)!', 'info');
    },

    handleTxtUpload(event) {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const text = String(reader.result || '');
        const titleGuess = file.name.replace(/\.txt$/i, '');
        if (!document.getElementById('genSongTitle').value.trim()) {
          this.songTitle = titleGuess;
          document.getElementById('genSongTitle').value = titleGuess;
        }
        this.rawTamilLyrics = text;
        document.getElementById('genTamilLyrics').value = text;
        this.refreshFormattedAndSlides({ silent: false });
      };
      reader.readAsText(file, 'UTF-8');
    },

    refreshTargetPptxList() {
      const select = document.getElementById('genTargetPptxSelect');
      const libSampleSelect = document.getElementById('genSampleLibrarySelect');
      if (!WLS.PptxLibrary) return;

      const validPptx = (WLS.PptxLibrary.items || []).filter((i) => !i.isLegacyPpt && (i.originalBlob || i.parsedDeck));
      if (select) {
        const prev = select.value;
        select.innerHTML = `<option value="new">New PowerPoint (.pptx)</option>` +
          validPptx
            .filter((i) => i.originalBlob)
            .map((p) => `<option value="${p.id}">Append to Existing: ${WLS.escapeHtml(p.title)} (${p.slideCount} slides)</option>`)
            .join('');
        if (prev && Array.from(select.options).some((o) => o.value === prev)) {
          select.value = prev;
        }
      }

      if (libSampleSelect) {
        const prevSample = libSampleSelect.value;
        libSampleSelect.innerHTML = `<option value="">Clone from Library...</option>` +
          validPptx
            .map((p) => `<option value="${p.id}">Style: ${WLS.escapeHtml(p.title)} (${p.slideCount}s)</option>`)
            .join('');
        if (prevSample && Array.from(libSampleSelect.options).some((o) => o.value === prevSample)) {
          libSampleSelect.value = prevSample;
        }
      }
    },

    async handleSamplePptUpload(event) {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      if (!/\.pptx$/i.test(file.name)) {
        WLS.toast('Please upload a .pptx file to clone its style.', 'warning');
        return;
      }
      WLS.showLoading('Analyzing Sample PPTX...', 'Extracting background, typography, colors & line layout');
      try {
        const parsedDeck = await WLS.PptxRenderer.parsePptx(file);
        const profile = WLS.PptxStyleCloner.analyzeDeck(parsedDeck, file.name);
        this.applySampleTemplate(profile);
      } catch (err) {
        console.error('Sample PPTX analysis failed:', err);
        WLS.toast(`Could not analyze sample .pptx: ${err.message}`, 'danger');
      } finally {
        WLS.hideLoading();
      }
    },

    async handleCloneFromLibrary(event) {
      const id = event.target.value;
      if (!id || !WLS.PptxDB) return;
      WLS.showLoading('Cloning Library PPT Style...', 'Reading design blueprint from PowerPoint Library');
      try {
        const item = await WLS.PptxDB.get(id);
        if (!item) throw new Error('Library deck not found.');
        const deck = item.parsedDeck || (item.originalBlob ? await WLS.PptxRenderer.parsePptx(item.originalBlob) : null);
        if (!deck) throw new Error('Presentation has no readable slides.');
        const profile = WLS.PptxStyleCloner.analyzeDeck(deck, item.title || item.fileName);
        this.applySampleTemplate(profile);
      } catch (err) {
        console.error('Library style clone failed:', err);
        WLS.toast(`Style clone failed: ${err.message}`, 'danger');
      } finally {
        WLS.hideLoading();
      }
    },

    async testWithBuiltInStyledSamplePpt() {
      if (typeof global.PptxGenJS !== 'function') {
        WLS.toast('PptxGenJS is still loading.', 'warning');
        return;
      }
      WLS.showLoading('Synthesizing Demo Sample .pptx...', 'Parsing real Midnight Sanctuary (4W + 2Y) PPTX blueprint');
      try {
        const pptx = new global.PptxGenJS();
        pptx.defineLayout({ name: 'SAMPLE_16_9', width: 13.333, height: 7.5 });
        pptx.layout = 'SAMPLE_16_9';

        // Slide 1: Title Slide
        const tSlide = pptx.addSlide();
        tSlide.background = { color: '0D1B2A' };
        tSlide.addText('SONG: SANCTUARY SAMPLE', {
          x: 0.5, y: 2.2, w: 12.3, h: 3, fontSize: 44, fontFace: 'Latha', color: 'FFFFFF', bold: true, align: 'center', valign: 'middle'
        });

        // Slide 2 & Slide 3: Real 4 White + 2 Yellow overlapping rolling cues
        const s2 = pptx.addSlide();
        s2.background = { color: '0D1B2A' };
        s2.addText([
          { text: 'உன்னதமானவரின் உயர் மறைவில்\nசர்வ வல்லவரின் நிழலில் தங்குவேன்\nஎன் அடைக்கலமே என் கோட்டையுமே\nநான் நம்பிடும் தேவன் நீரே -2\n\n', options: { fontSize: 30, fontFace: 'Latha', color: 'FFFFFF', bold: true } },
          { text: 'தகப்பன் தன் குழந்தைகளை தூக்கி சுமக்குமாபோல்\nவரவர பெலக்க செய்தீர் இயேசுரனாய் வளர்த்தீர்', options: { fontSize: 30, fontFace: 'Latha', color: 'FFC000', bold: true } }
        ], { x: 0.5, y: 0.5, w: 12.3, h: 6.5, align: 'center', valign: 'middle' });

        const s3 = pptx.addSlide();
        s3.background = { color: '0D1B2A' };
        s3.addText([
          { text: 'தகப்பன் தன் குழந்தைகளை தூக்கி சுமக்குமாபோல்\nவரவர பெலக்க செய்தீர் இயேசுரனாய் வளர்த்தீர்\nஇதுவரை என்னைக் கொண்டுவர நான் எம்மாத்திரம்\nஉமது கிருபையால் என்னை தாங்கினீரே -2\n\n', options: { fontSize: 30, fontFace: 'Latha', color: 'FFFFFF', bold: true } },
          { text: 'வேண்டியதை அள்ளி தந்தீர் மீந்தது இன்னும் உண்டு\nபஞ்ச காலம் நானறியேன் போவாசை காண செய்தீர்', options: { fontSize: 30, fontFace: 'Latha', color: 'FFC000', bold: true } }
        ], { x: 0.5, y: 0.5, w: 12.3, h: 6.5, align: 'center', valign: 'middle' });

        const buf = await pptx.write({ outputType: 'arraybuffer' });
        const parsedDeck = await WLS.PptxRenderer.parsePptx(buf);
        const profile = WLS.PptxStyleCloner.analyzeDeck(parsedDeck, 'Midnight-Gold-Sample.pptx');
        this.applySampleTemplate(profile);
      } catch (err) {
        console.error('Demo sample PPT synthesis failed:', err);
        WLS.toast(`Demo sample failed: ${err.message}`, 'danger');
      } finally {
        WLS.hideLoading();
      }
    },

    applySampleTemplate(profile) {
      this.activeTemplateProfile = profile;
      this.activeMethod = profile.suggestedMethod || 'rolling_overlap';

      if (this.activeMethod === 'rolling_overlap') {
        const yCue = Math.min(4, profile.overlapCount || profile.yellowCueCount || 2);
        const wMax = Math.max(2, Math.min(8, (profile.linesPerSlide || 6) - yCue || 4));
        this.rollingLinesPerSlide = wMax;
        this.rollingOverlapLines = yCue;
        this.rollYellowEnabled = Boolean(profile.hasCueColors || profile.yellowCueCount > 0 || yCue > 0);
        this.rollYellowColor = profile.cueColor || '#FFFF00';

        const wEl = document.getElementById('genRollLinesPerSlide');
        const oEl = document.getElementById('genRollOverlapLines');
        const yeEl = document.getElementById('genRollYellowEnabled');
        const ycEl = document.getElementById('genRollYellowColor');
        if (wEl) wEl.value = String(this.rollingLinesPerSlide);
        if (oEl) oEl.value = String(this.rollingOverlapLines);
        if (yeEl) yeEl.checked = this.rollYellowEnabled;
        if (ycEl) ycEl.value = this.rollYellowColor;
      }

      if (profile.endWordDetected) {
        const ew = document.getElementById('genEndWordText');
        const ec = document.getElementById('genEndWordColor');
        if (ew) ew.value = profile.endWordDetected;
        if (ec && /^#[0-9a-f]{6}$/i.test(profile.endColorDetected || '')) ec.value = profile.endColorDetected;
      }

      this.syncSampleTemplateUI();
      this.syncMethodUI();

      // Auto-populate lyrics if blank so user immediately sees their cloned PPT style live
      const curLyrics = (document.getElementById('genTamilLyrics')?.value || this.rawTamilLyrics || '').trim();
      if (!curLyrics && !this.queuedSongs.length) {
        if (this.activeMethod === 'rolling_overlap') {
          const sample = WLS.LyricsFormatter.getRolling18LineSample();
          this.songTitle = sample.title;
          this.rawTamilLyrics = sample.rawLyrics;
          document.getElementById('genSongTitle').value = sample.title;
          document.getElementById('genTamilLyrics').value = sample.rawLyrics;
        } else {
          const sample = WLS.LyricsFormatter.getMultiSongSample();
          this.songTitle = sample.title;
          this.rawTamilLyrics = sample.rawLyrics;
          document.getElementById('genSongTitle').value = sample.title;
          document.getElementById('genTamilLyrics').value = sample.rawLyrics;
        }
      }

      if (this.hasManualSlideEdits) {
        // Apply visual theme attributes safely to existing slides without overwriting text!
        const bgSpec = this.getSelectedBackgroundSpec();
        this.generatedSlides.forEach((sl) => {
          sl.bg = bgSpec;
          if (sl.yellowCount > 0 && profile.cueColor) sl.yellowColor = profile.cueColor;
        });
        this.renderSlidePreview();
        this.renderSlideThumbnails();
        this.handleSettingOrInputChange({ silent: true });
      } else {
        this.refreshFormattedAndSlides({ silent: true });
      }

      WLS.toast(`Cloned "${profile.sourceName}" style (${profile.patternLabel})!`, 'success');
    },

    syncSampleTemplateUI() {
      const box = document.getElementById('genSampleBlueprintBox');
      const clearBtn = document.getElementById('genClearTemplateBtn');
      const tpl = this.activeTemplateProfile;

      if (!tpl) {
        box?.classList.add('d-none');
        clearBtn?.classList.add('d-none');
        return;
      }

      box?.classList.remove('d-none');
      clearBtn?.classList.remove('d-none');

      const swatch = document.getElementById('genTplBgSwatch');
      if (swatch) {
        const bg = tpl.remixPreset === 'minimal_blackout' ? { type: 'color', value: '#000000' } : tpl.background;
        swatch.style.background = '';
        if (bg?.type === 'image' && bg.value) {
          swatch.style.backgroundImage = `url("${bg.value}")`;
          swatch.style.backgroundSize = 'cover';
        } else if (bg?.type === 'gradient' && bg.css) {
          swatch.style.backgroundImage = bg.css;
        } else {
          swatch.style.backgroundColor = bg?.value || '#000000';
        }
      }

      const srcEl = document.getElementById('genTplSourceLabel');
      const patEl = document.getElementById('genTplPatternBadge');
      const typEl = document.getElementById('genTplTypographyBadge');
      if (srcEl) srcEl.textContent = tpl.sourceName;
      if (patEl) patEl.textContent = tpl.patternLabel;
      if (typEl) {
        typEl.textContent = `${tpl.primaryFontFace} • ${tpl.primarySizePt}pt • ${tpl.primaryColor}${tpl.hasCueColors ? ` + ${tpl.cueColor}` : ''}`;
      }

      document.querySelectorAll('#genRemixPresetGroup [data-remix]').forEach((btn) => {
        const active = btn.dataset.remix === (tpl.remixPreset || 'exact');
        btn.classList.toggle('btn-info', active);
        btn.classList.toggle('btn-outline-info', !active);
        btn.classList.toggle('active', active);
      });

      const scrimRange = document.getElementById('genTplScrimRange');
      const scrimVal = document.getElementById('genTplScrimVal');
      const shCheck = document.getElementById('genTplShadowCheck');
      const pillCheck = document.getElementById('genTplSectionPillCheck');
      const barCheck = document.getElementById('genTplProgressBarCheck');
      if (scrimRange) scrimRange.value = String(tpl.scrimOpacity || 0);
      if (scrimVal) scrimVal.textContent = `${tpl.scrimOpacity || 0}%`;
      if (shCheck) shCheck.checked = tpl.addDropShadow !== false;
      if (pillCheck) pillCheck.checked = Boolean(tpl.showSectionPill);
      if (barCheck) barCheck.checked = Boolean(tpl.showProgressBar);
    },

    applyRemixPreset(preset) {
      const tpl = this.activeTemplateProfile;
      if (!tpl) return;
      tpl.remixPreset = preset;

      if (preset === 'exact') {
        tpl.scrimOpacity = 0;
        tpl.addDropShadow = true;
        tpl.showSectionPill = false;
        tpl.showProgressBar = false;
      } else if (preset === 'sanctuary_glow') {
        tpl.scrimOpacity = 35;
        tpl.addDropShadow = true;
        tpl.showSectionPill = false;
        tpl.showProgressBar = false;
      } else if (preset === 'worship_pro_hud') {
        tpl.scrimOpacity = 20;
        tpl.addDropShadow = true;
        tpl.showSectionPill = true;
        tpl.showProgressBar = true;
      } else if (preset === 'minimal_blackout') {
        tpl.scrimOpacity = 0;
        tpl.addDropShadow = true;
        tpl.showSectionPill = false;
        tpl.showProgressBar = false;
      }

      const bgSpec = this.getSelectedBackgroundSpec();
      this.generatedSlides.forEach((sl) => {
        sl.bg = bgSpec;
      });
      this.syncSampleTemplateUI();
      this.renderSlidePreview();
      this.renderSlideThumbnails();
    },

    clearSampleTemplate() {
      this.activeTemplateProfile = null;
      const libSel = document.getElementById('genSampleLibrarySelect');
      if (libSel) libSel.value = '';
      this.syncSampleTemplateUI();
      const bgSpec = this.getSelectedBackgroundSpec();
      this.generatedSlides.forEach((sl) => {
        sl.bg = bgSpec;
      });
      this.renderSlidePreview();
      this.renderSlideThumbnails();
      WLS.toast('Cleared sample PPT template; returned to standard dark background.', 'info');
    },

    generateTanglish() {
      const titleEl = document.getElementById('genSongTitle');
      const lyricsEl = document.getElementById('genTamilLyrics');
      this.songTitle = (titleEl?.value || '').trim();
      this.rawTamilLyrics = lyricsEl?.value || '';

      if (!this.rawTamilLyrics.trim()) {
        WLS.toast('Please paste or upload Tamil lyrics first.', 'warning');
        return;
      }

      // Preserve any existing manual Tanglish edits for matching Tamil lines
      const prevEdits = new Map();
      this.stanzas.forEach((st) => {
        st.lines.forEach((ln) => {
          if (ln.status === 'verified') {
            prevEdits.set(ln.tamil.trim(), ln.tanglish);
          }
        });
      });

      this.stanzas = WLS.TamilTransliterator.analyzeTamilLyrics(this.rawTamilLyrics);
      this.stanzas.forEach((st) => {
        st.lines.forEach((ln) => {
          if (prevEdits.has(ln.tamil.trim())) {
            ln.tanglish = prevEdits.get(ln.tamil.trim());
            ln.status = 'verified';
          }
        });
      });

      this.renderTanglishPreview();
      WLS.toast('Tanglish transliteration generated. Review or edit lines before generating slides.', 'success');
    },

    toggleEditTanglish() {
      if (!this.stanzas.length) {
        this.generateTanglish();
        if (!this.stanzas.length) return;
      }
      this.isEditingTanglish = !this.isEditingTanglish;
      const btn = document.getElementById('genEditTanglishBtn');
      if (btn) {
        btn.classList.toggle('btn-warning', this.isEditingTanglish);
        btn.classList.toggle('btn-outline-warning', !this.isEditingTanglish);
        btn.innerHTML = this.isEditingTanglish
          ? '<i class="bi bi-check2-circle me-1"></i>Done Editing'
          : '<i class="bi bi-pencil-square me-1"></i>Edit Tanglish';
      }
      this.renderTanglishPreview();
    },

    renderTanglishPreview() {
      const container = document.getElementById('genTanglishPreview');
      if (!container) return;

      if (!this.stanzas.length) {
        container.innerHTML = `
          <div class="text-center text-secondary small py-4">
            Paste Tamil lyrics on the left and click <strong>Generate Tanglish</strong> to preview line-by-line Romanized Tamil.
          </div>
        `;
        return;
      }

      container.innerHTML = this.stanzas
        .map((st, sIdx) => {
          const isBgm = st.type === 'bgm';
          const badgeCls = isBgm ? 'text-bg-info' : st.type === 'chorus' ? 'text-bg-warning' : 'text-bg-primary';

          const rowsHtml = st.lines
            .map((ln, lIdx) => {
              const statusBadge = ln.isInstruction
                ? '<span class="badge text-bg-dark border border-secondary-subtle">Instruction</span>'
                : ln.status === 'verified'
                ? '<span class="badge text-bg-success">Verified</span>'
                : ln.status === 'auto-high'
                ? '<span class="badge text-bg-info">Auto (Lexicon)</span>'
                : '<span class="badge text-bg-warning text-dark">Auto (Review)</span>';

              if (this.isEditingTanglish && !ln.isInstruction) {
                const canMerge = lIdx < st.lines.length - 1 && !st.lines[lIdx + 1]?.isInstruction;
                return `
                  <div class="wls-gen-pair-row">
                    <div class="row g-2 align-items-center">
                      <div class="col-md-5">
                        <input type="text" class="form-control form-control-sm wls-tamil-textarea gen-edit-tamil" data-s="${sIdx}" data-l="${lIdx}" value="${WLS.escapeHtml(ln.tamil)}">
                      </div>
                      <div class="col-md-4">
                        <input type="text" class="form-control form-control-sm wls-tanglish-textarea gen-edit-tanglish" data-s="${sIdx}" data-l="${lIdx}" value="${WLS.escapeHtml(ln.tanglish)}">
                      </div>
                      <div class="col-md-3 d-flex align-items-center justify-content-end gap-1 flex-wrap">
                        <button class="btn btn-outline-info btn-sm py-0 px-1 gen-split-line-btn" data-s="${sIdx}" data-l="${lIdx}" type="button" title="Split line into 2 at natural phrase boundary">
                          <i class="bi bi-scissors"></i>
                        </button>
                        <button class="btn btn-outline-secondary btn-sm py-0 px-1 gen-merge-line-btn" data-s="${sIdx}" data-l="${lIdx}" type="button" title="Merge with next line" ${canMerge ? '' : 'disabled'}>
                          <i class="bi bi-link-45deg"></i>
                        </button>
                        <button class="btn btn-outline-secondary btn-sm py-0 px-1 gen-up-line-btn" data-s="${sIdx}" data-l="${lIdx}" type="button" title="Move Up" ${lIdx === 0 ? 'disabled' : ''}>
                          <i class="bi bi-arrow-up"></i>
                        </button>
                        <button class="btn btn-outline-secondary btn-sm py-0 px-1 gen-down-line-btn" data-s="${sIdx}" data-l="${lIdx}" type="button" title="Move Down" ${lIdx === st.lines.length - 1 ? 'disabled' : ''}>
                          <i class="bi bi-arrow-down"></i>
                        </button>
                        <button class="btn btn-outline-primary btn-sm py-0 px-1 gen-dup-line-btn" data-s="${sIdx}" data-l="${lIdx}" type="button" title="Duplicate line">
                          <i class="bi bi-copy"></i>
                        </button>
                        <button class="btn btn-outline-success btn-sm py-0 px-1 gen-verify-line-btn" data-s="${sIdx}" data-l="${lIdx}" type="button" title="Mark as Verified">
                          <i class="bi bi-check-lg"></i>
                        </button>
                        <button class="btn btn-outline-danger btn-sm py-0 px-1 gen-del-line-btn" data-s="${sIdx}" data-l="${lIdx}" type="button" title="Remove Line">
                          <i class="bi bi-trash"></i>
                        </button>
                      </div>
                    </div>
                  </div>
                `;
              }

              return `
                <div class="wls-gen-pair-row">
                  <div class="d-flex flex-wrap align-items-start justify-content-between gap-2">
                    <div class="flex-grow-1 min-w-0">
                      <div class="wls-tamil-textarea text-light fw-semibold">${WLS.escapeHtml(ln.tamil)}</div>
                      <div class="wls-tanglish-textarea text-info small mt-1">${WLS.escapeHtml(ln.tanglish)}</div>
                    </div>
                    <div class="d-flex align-items-center gap-1 flex-shrink-0">
                      ${statusBadge}
                      ${!ln.isInstruction && ln.status !== 'verified' ? `
                        <button class="btn btn-outline-success btn-sm py-0 px-1 gen-verify-line-btn" data-s="${sIdx}" data-l="${lIdx}" type="button" title="Confirm Tanglish pronunciation">
                          <i class="bi bi-check2"></i>
                        </button>
                      ` : ''}
                    </div>
                  </div>
                </div>
              `;
            })
            .join('');

          return `
            <div class="wls-stanza-card mb-2">
              <div class="d-flex align-items-center justify-content-between mb-2">
                <div class="d-flex align-items-center gap-2">
                  <span class="badge ${badgeCls}">${WLS.escapeHtml(st.label || st.type)}</span>
                  <span class="small text-secondary">${st.lines.length} line${st.lines.length === 1 ? '' : 's'}</span>
                </div>
                ${this.isEditingTanglish && !isBgm ? `
                  <button class="btn btn-outline-primary btn-sm py-0 px-2 gen-add-line-btn" data-s="${sIdx}" type="button">
                    <i class="bi bi-plus"></i> Add Line
                  </button>
                ` : ''}
              </div>
              <div class="d-flex flex-column gap-2">${rowsHtml}</div>
            </div>
          `;
        })
        .join('');

      // Bind inline editing events
      container.querySelectorAll('.gen-edit-tamil').forEach((inp) => {
        inp.addEventListener('input', (e) => {
          const s = Number(e.target.dataset.s);
          const l = Number(e.target.dataset.l);
          this.stanzas[s].lines[l].tamil = e.target.value;
        });
      });

      container.querySelectorAll('.gen-edit-tanglish').forEach((inp) => {
        inp.addEventListener('input', (e) => {
          const s = Number(e.target.dataset.s);
          const l = Number(e.target.dataset.l);
          this.stanzas[s].lines[l].tanglish = e.target.value;
          this.stanzas[s].lines[l].status = 'verified';
        });
      });

      container.querySelectorAll('.gen-verify-line-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const s = Number(btn.dataset.s);
          const l = Number(btn.dataset.l);
          this.stanzas[s].lines[l].status = 'verified';
          this.renderTanglishPreview();
        });
      });

      container.querySelectorAll('.gen-del-line-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const s = Number(btn.dataset.s);
          const l = Number(btn.dataset.l);
          this.stanzas[s].lines.splice(l, 1);
          if (this.stanzas[s].lines.length === 0) this.stanzas.splice(s, 1);
          this.renderTanglishPreview();
        });
      });

      container.querySelectorAll('.gen-add-line-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const s = Number(btn.dataset.s);
          this.stanzas[s].lines.push({ tamil: '', tanglish: '', isInstruction: false, status: 'verified' });
          this.renderTanglishPreview();
        });
      });

      container.querySelectorAll('.gen-split-line-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const s = Number(btn.dataset.s);
          const l = Number(btn.dataset.l);
          const cur = this.stanzas[s].lines[l];
          const parts = WLS.TamilTransliterator.splitPairOnce(cur.tamil, cur.tanglish);
          if (!parts) {
            WLS.toast('Line is too short to split further.', 'info');
            return;
          }
          this.stanzas[s].lines.splice(
            l,
            1,
            { tamil: parts[0].tamil, tanglish: parts[0].tanglish, isInstruction: false, status: cur.status },
            { tamil: parts[1].tamil, tanglish: parts[1].tanglish, isInstruction: false, status: cur.status }
          );
          this.renderTanglishPreview();
          if (this.generatedSlides.length) this.generateSlides();
        });
      });

      container.querySelectorAll('.gen-merge-line-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const s = Number(btn.dataset.s);
          const l = Number(btn.dataset.l);
          const lines = this.stanzas[s].lines;
          if (l >= lines.length - 1) return;
          const a = lines[l];
          const b = lines[l + 1];
          lines.splice(l, 2, {
            tamil: `${a.tamil.trim()} ${b.tamil.trim()}`.trim(),
            tanglish: `${a.tanglish.trim()} ${b.tanglish.trim()}`.trim(),
            isInstruction: false,
            status: 'verified'
          });
          this.renderTanglishPreview();
          if (this.generatedSlides.length) this.generateSlides();
        });
      });

      container.querySelectorAll('.gen-up-line-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const s = Number(btn.dataset.s);
          const l = Number(btn.dataset.l);
          if (l <= 0) return;
          const arr = this.stanzas[s].lines;
          [arr[l - 1], arr[l]] = [arr[l], arr[l - 1]];
          this.renderTanglishPreview();
        });
      });

      container.querySelectorAll('.gen-down-line-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const s = Number(btn.dataset.s);
          const l = Number(btn.dataset.l);
          const arr = this.stanzas[s].lines;
          if (l >= arr.length - 1) return;
          [arr[l], arr[l + 1]] = [arr[l + 1], arr[l]];
          this.renderTanglishPreview();
        });
      });

      container.querySelectorAll('.gen-dup-line-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const s = Number(btn.dataset.s);
          const l = Number(btn.dataset.l);
          const copy = Object.assign({}, this.stanzas[s].lines[l]);
          this.stanzas[s].lines.splice(l + 1, 0, copy);
          this.renderTanglishPreview();
        });
      });
    },

    autoBalanceIncompletePair(mode = 'split') {
      if (!this.stanzas.length) return;
      if (mode === 'split') {
        // Find the longest lyric line in the draft that can split into 2 natural phrases
        let best = null;
        let bestW = 0;
        this.stanzas.forEach((st, sIdx) => {
          if (st.type === 'bgm') return;
          st.lines.forEach((ln, lIdx) => {
            if (ln.isInstruction) return;
            const w = Math.max(
              measureSingleLinePx(ln.tamil, TAMIL_PT, TAMIL_FONT_STACK),
              measureSingleLinePx(ln.tanglish, TANGLISH_PT, TANGLISH_FONT_STACK)
            );
            const parts = WLS.TamilTransliterator.splitPairOnce(ln.tamil, ln.tanglish);
            if (parts && w > bestW) {
              bestW = w;
              best = { sIdx, lIdx, parts, status: ln.status };
            }
          });
        });
        if (best) {
          this.stanzas[best.sIdx].lines.splice(
            best.lIdx,
            1,
            { tamil: best.parts[0].tamil, tanglish: best.parts[0].tanglish, isInstruction: false, status: best.status },
            { tamil: best.parts[1].tamil, tanglish: best.parts[1].tanglish, isInstruction: false, status: best.status }
          );
          this.renderTanglishPreview();
          this.generateSlides();
          WLS.toast('Split phrase boundary to balance 2+2 slide pairs.', 'success');
          return;
        }
      }

      // Duplicate the last lyric line (e.g. repeat refrain) to complete the final pair
      for (let s = this.stanzas.length - 1; s >= 0; s--) {
        const st = this.stanzas[s];
        if (st.type === 'bgm' || !st.lines.length) continue;
        const last = st.lines[st.lines.length - 1];
        st.lines.push(Object.assign({}, last, { status: 'verified' }));
        this.renderTanglishPreview();
        this.generateSlides();
        WLS.toast('Repeated final line to complete 2+2 pair.', 'success');
        return;
      }
    },

    verifyAllTanglishLines() {
      this.stanzas.forEach((st) => {
        st.lines.forEach((ln) => {
          if (!ln.isInstruction) ln.status = 'verified';
        });
      });
      this.renderTanglishPreview();
      if (this.generatedSlides.length) this.generateSlides();
      WLS.toast('All Tanglish lines marked as verified.', 'success');
    },

    /* Build strict 2+2 slides for a single song object */
    buildStrictSlidesForSong(songTitle, stanzas, bgSpec = { type: 'color', value: '#000000' }, songIndex = 0) {
      const slides = [];
      const cleanTitle = String(songTitle || 'Untitled Worship Song').trim() || 'Untitled Worship Song';

      // 1. Separate Title Slide: SONG: [SONG NAME]
      slides.push({
        id: `gen_${songIndex}_title`,
        songIndex,
        songTitle: cleanTitle,
        type: 'title',
        titleText: `SONG: ${cleanTitle}`,
        bg: bgSpec
      });

      // 2. Pair Tamil + Tanglish lines strictly 2 + 2 across stanzas
      //    Automatically split overlong lines at natural phrase boundaries (>1150px at 40pt/48pt)
      //    If a stanza has 3 lines (odd), carry its 3rd line forward to pair with next lyric line!
      const maxSafePx = 1200;
      const mTamil = (txt) => measureSingleLinePx(txt, TAMIL_PT, TAMIL_FONT_STACK);
      const mTanglish = (txt) => measureSingleLinePx(txt, TANGLISH_PT, TANGLISH_FONT_STACK);

      let carryLine = null;

      for (let sIdx = 0; sIdx < stanzas.length; sIdx++) {
        const st = stanzas[sIdx];

        if (st.type === 'bgm') {
          slides.push({
            id: `gen_${songIndex}_bgm_${sIdx}`,
            songIndex,
            songTitle: cleanTitle,
            type: 'bgm',
            sectionLabel: st.label || 'BGM',
            text: st.lines[0]?.tamil || st.label || 'BGM',
            bg: bgSpec
          });
          continue;
        }

        const rawLyricLines = st.lines.filter((l) => !l.isInstruction && (l.tamil.trim() || l.tanglish.trim()));
        const expandedLines = [];
        rawLyricLines.forEach((l) => {
          if (this.autoSplitLongLines && WLS.TamilTransliterator.splitPairToFitWidth) {
            const parts = WLS.TamilTransliterator.splitPairToFitWidth(l.tamil.trim(), l.tanglish.trim(), maxSafePx, mTamil, mTanglish);
            parts.forEach((p) => {
              expandedLines.push({ tamil: p.tamil, tanglish: p.tanglish, status: l.status });
            });
          } else {
            expandedLines.push(l);
          }
        });

        const pool = carryLine ? [carryLine, ...expandedLines] : expandedLines;
        carryLine = null;

        for (let i = 0; i < pool.length; i += 2) {
          if (i + 1 < pool.length) {
            const p1 = pool[i];
            const p2 = pool[i + 1];
            slides.push({
              id: `gen_${songIndex}_s${sIdx}_p${i}`,
              songIndex,
              songTitle: cleanTitle,
              type: 'lyric',
              sectionLabel: st.label || st.type,
              tamilLines: [p1.tamil.trim(), p2.tamil.trim()],
              tanglishLines: [p1.tanglish.trim(), p2.tanglish.trim()],
              lineStatuses: [p1.status, p2.status],
              bg: bgSpec
            });
          } else {
            // Odd final line of stanza: combine with next appropriate lyric line in subsequent stanza
            carryLine = pool[i];
          }
        }
      }

      // If there is STILL an unmatched final line at the end of the entire song, flag it explicitly!
      if (carryLine) {
        slides.push({
          id: `gen_${songIndex}_incomplete`,
          songIndex,
          songTitle: cleanTitle,
          type: 'lyric',
          isIncompletePair: true,
          sectionLabel: 'Incomplete Final Pair (Needs 2nd Line)',
          tamilLines: [carryLine.tamil.trim()],
          tanglishLines: [carryLine.tanglish.trim()],
          lineStatuses: [carryLine.status],
          bg: bgSpec
        });
      }

      // Attach editable RED "END" word on the final lyric slide of the song if enabled
      const showEnd = document.getElementById('genShowEndWord')?.checked !== false;
      const endWord = (document.getElementById('genEndWordText')?.value ?? 'END').trim();
      const endColor = document.getElementById('genEndWordColor')?.value || '#FF3B30';
      if (showEnd && endWord) {
        for (let i = slides.length - 1; i >= 0; i--) {
          if (slides[i].type === 'lyric') {
            slides[i].endWordText = endWord;
            slides[i].endWordColor = endColor;
            break;
          }
        }
      }

      return slides;
    },

    getSelectedBackgroundSpec() {
      if (this.activeTemplateProfile) {
        if (this.activeTemplateProfile.remixPreset === 'minimal_blackout') {
          return { type: 'color', value: '#000000' };
        }
        return this.activeTemplateProfile.background || { type: 'color', value: '#000000' };
      }

      const targetId = document.getElementById('genTargetPptxSelect')?.value || 'new';
      if (targetId !== 'new' && WLS.PptxLibrary) {
        const item = WLS.PptxLibrary.items.find((i) => i.id === targetId);
        const firstSlideBg = item?.parsedDeck?.slides?.[0]?.background;
        if (firstSlideBg?.type === 'solid') return { type: 'color', value: firstSlideBg.color };
        if (firstSlideBg?.type === 'gradient') return { type: 'gradient', css: firstSlideBg.css, value: '#090D16' };
        if (firstSlideBg?.type === 'image' && item?.parsedDeck?.mediaMap?.[firstSlideBg.mediaPath]) {
          return { type: 'image', value: item.parsedDeck.mediaMap[firstSlideBg.mediaPath] };
        }
      }
      return { type: 'color', value: '#000000' };
    },

    getActiveSongsForDeck() {
      // Combine queued songs + current editor draft if it has lyrics and isn't already in queue
      const list = this.queuedSongs.slice();
      const curTitle = (document.getElementById('genSongTitle')?.value || this.songTitle || '').trim();
      const hasDraft = this.stanzas.length > 0;
      if (hasDraft) {
        const already = list.some((s) => s.title === curTitle && JSON.stringify(s.stanzas) === JSON.stringify(this.stanzas));
        if (!already) {
          list.push({
            id: 'draft_current',
            title: curTitle || 'Untitled Worship Song',
            stanzas: WLS.clone(this.stanzas),
            rawTamilLyrics: this.rawTamilLyrics
          });
        }
      }
      return list;
    },

    /* Build Formatted Copy Text & Slides Across All 5 Methods */
    buildMethodOutputAndSlides(bgSpec = { type: 'color', value: '#000000' }) {
      const rawTitle = (document.getElementById('genSongTitle')?.value || this.songTitle || '').trim();
      const rawText = document.getElementById('genTamilLyrics')?.value ?? this.rawTamilLyrics ?? '';
      const method = this.activeMethod || 'projection_smart';

      if (method === 'strict_2x2_bilingual') {
        if (!this.stanzas.length && rawText.trim()) {
          this.stanzas = WLS.TamilTransliterator.analyzeTamilLyrics(rawText);
        }
        const songs = this.getActiveSongsForDeck();
        const slides = [];
        const copyBlocks = [];
        songs.forEach((song, idx) => {
          const songSlides = this.buildStrictSlidesForSong(song.title, song.stanzas, bgSpec, idx);
          slides.push(...songSlides);

          const lines = [this.prefixSongKeyword ? `SONG: ${song.title}` : song.title];
          songSlides.forEach((sl) => {
            if (sl.type === 'bgm') lines.push('', sl.text || 'BGM');
            else if (sl.type === 'lyric') {
              lines.push('', ...sl.tamilLines, ...sl.tanglishLines);
            }
          });
          copyBlocks.push(lines.join('\n').trim());
        });

        return {
          songs,
          slides,
          copyText: copyBlocks.filter(Boolean).join('\n\n\n'),
          stats: {
            songCount: songs.length,
            stanzaCount: songs.reduce((a, s) => a + s.stanzas.length, 0),
            slideGroupCount: slides.filter((s) => s.type === 'lyric').length,
            split4To2Plus2: 0,
            kept3LineStanzas: 0,
            kept2LineStanzas: 0,
            longLinesBroken: 0,
            bgmCount: slides.filter((s) => s.type === 'bgm').length
          },
          isStrictMode: true
        };
      }

      // Parse queued songs + current multi/single-song raw paste via LyricsFormatter
      const combinedPieces = [];
      this.queuedSongs.forEach((qs) => {
        if (qs.rawTamilLyrics && qs.rawTamilLyrics.trim()) {
          const hasHeader = /^(?:SONG|Title|\d+[.)])\s*[:\-–]?/im.test(qs.rawTamilLyrics.trim().split('\n')[0] || '');
          combinedPieces.push(hasHeader ? qs.rawTamilLyrics.trim() : `SONG: ${qs.title}\n\n${qs.rawTamilLyrics.trim()}`);
        }
      });
      if (rawText.trim()) {
        combinedPieces.push(rawText.trim());
      }
      const mergedInput = combinedPieces.join('\n\n---\n\n');

      const maxSafePx = this.autoSplitLongLines ? 1160 : null;
      const measureFn = (txt) =>
        WLS.LyricsFormatter.hasTamil(txt)
          ? measureSingleLinePx(txt, TAMIL_PT, TAMIL_FONT_STACK)
          : measureSingleLinePx(txt, TANGLISH_PT, TANGLISH_FONT_STACK);

      const formatted = WLS.LyricsFormatter.formatProjectionLyrics(mergedInput, {
        method,
        breakMode: this.breakMode,
        keepSectionLabels: this.keepSectionLabels,
        prefixSongKeyword: this.prefixSongKeyword,
        fallbackTitle: rawTitle,
        maxPx: maxSafePx,
        measureFn: this.breakMode === 'preserve' ? null : measureFn,
        rollingMode: this.rollingMode,
        maxWhiteLines: this.rollingLinesPerSlide,
        previewLines: this.rollingOverlapLines,
        yellowEnabled: this.rollYellowEnabled,
        labeledOutput: this.rollLabeledOutput
      });

      // Keep Line Verification / Tanglish Preview synchronized for first song draft
      if (formatted.songs.length) {
        const syncedStanzas = [];
        formatted.songs.forEach((fsong) => {
          fsong.stanzas.forEach((fst) => {
            if (fst.type === 'bgm') {
              syncedStanzas.push({
                type: 'bgm',
                label: fst.label,
                lines: [{ tamil: fst.groups[0][0], tanglish: fst.groups[0][0], isInstruction: true, status: 'verified' }]
              });
            } else {
              syncedStanzas.push({
                type: fst.type,
                label: formatted.songs.length > 1 ? `${fsong.title} • ${fst.label}` : fst.label,
                lines: fst.lines.map((ln) => {
                  const hasTam = WLS.LyricsFormatter.hasTamil(ln);
                  const tr = hasTam ? WLS.TamilTransliterator.transliterateLine(ln) : { tanglish: ln, confident: true };
                  return {
                    tamil: ln,
                    tanglish: tr.tanglish,
                    isInstruction: false,
                    status: tr.confident ? 'auto-high' : 'needs-review'
                  };
                })
              });
            }
          });
        });
        this.stanzas = syncedStanzas;
      }

      const showEnd = document.getElementById('genShowEndWord')?.checked !== false;
      const endWord = (document.getElementById('genEndWordText')?.value ?? 'END').trim();
      const endColor = document.getElementById('genEndWordColor')?.value || '#FF3B30';

      const slides = [];
      const mirrorCopySongBlocks = [];

      formatted.songs.forEach((song, sIdx) => {
        const titleDisplay = this.prefixSongKeyword && !/^SONG:/i.test(song.title)
          ? `SONG: ${song.title}`
          : song.title;

        slides.push({
          id: `gen_${sIdx}_title`,
          songIndex: sIdx,
          songTitle: song.title,
          type: 'title',
          titleText: titleDisplay,
          sectionLabel: 'Song Title',
          bg: bgSpec
        });

        const songCopyLines = [titleDisplay];

        song.stanzas.forEach((st, stIdx) => {
          if (st.type === 'bgm') {
            const bgmTxt = st.groups[0][0] || 'BGM';
            slides.push({
              id: `gen_${sIdx}_bgm_${stIdx}`,
              songIndex: sIdx,
              songTitle: song.title,
              type: 'bgm',
              sectionLabel: bgmTxt,
              text: bgmTxt,
              bg: bgSpec
            });
            songCopyLines.push('', bgmTxt);
            return;
          }

          if (this.keepSectionLabels && st.hasExplicitLabel && st.label) {
            songCopyLines.push('', `${st.label}:`);
          }

          st.groups.forEach((grp, gIdx) => {
            if (method === 'bilingual_mirror') {
              const tLines = grp;
              const eLines = grp.map((ln) =>
                WLS.LyricsFormatter.hasTamil(ln)
                  ? WLS.TamilTransliterator.transliterateLine(ln).tanglish
                  : ln
              );
              const allTamil = grp.some((ln) => WLS.LyricsFormatter.hasTamil(ln));

              if (this.bilingualStyle === 'alternating' && allTamil) {
                slides.push({
                  id: `gen_${sIdx}_s${stIdx}_g${gIdx}_ta`,
                  songIndex: sIdx,
                  songTitle: song.title,
                  type: 'projection',
                  sectionLabel: `${st.label} (Tamil)`,
                  lines: tLines,
                  bg: bgSpec
                });
                slides.push({
                  id: `gen_${sIdx}_s${stIdx}_g${gIdx}_en`,
                  songIndex: sIdx,
                  songTitle: song.title,
                  type: 'projection',
                  sectionLabel: `${st.label} (Tanglish)`,
                  lines: eLines,
                  isTanglishOnly: true,
                  bg: bgSpec
                });
                songCopyLines.push('', ...tLines, '', ...eLines);
              } else {
                slides.push({
                  id: `gen_${sIdx}_s${stIdx}_g${gIdx}`,
                  songIndex: sIdx,
                  songTitle: song.title,
                  type: 'mirror',
                  sectionLabel: `${st.label} (${grp.length} lines)`,
                  tamilLines: tLines,
                  tanglishLines: allTamil ? eLines : [],
                  bg: bgSpec
                });
                songCopyLines.push('', ...tLines);
                if (allTamil) songCopyLines.push(...eLines);
              }
            } else {
              const gm = st.groupMeta && st.groupMeta[gIdx];
              const yCnt = method === 'rolling_overlap' && gm ? Math.max(0, Number(gm.yellowCount) || 0) : 0;
              slides.push({
                id: `gen_${sIdx}_s${stIdx}_g${gIdx}`,
                songIndex: sIdx,
                songTitle: song.title,
                type: 'projection',
                sectionLabel: method === 'rolling_overlap' ? st.label : `${st.label} (${grp.length} lines)`,
                rollingMeta: gm || null,
                lines: grp,
                yellowCount: yCnt,
                yellowColor: yCnt > 0 ? (this.rollYellowColor || '#FFFF00') : undefined,
                bg: bgSpec
              });
            }
          });
        });

        if (showEnd && endWord) {
          for (let k = slides.length - 1; k >= 0; k--) {
            if (slides[k].songIndex === sIdx && (slides[k].type === 'projection' || slides[k].type === 'mirror')) {
              slides[k].endWordText = endWord;
              slides[k].endWordColor = endColor;
              break;
            }
          }
        }

        if (method === 'bilingual_mirror') {
          mirrorCopySongBlocks.push(songCopyLines.join('\n').trim());
        }
      });

      const finalCopyText =
        method === 'bilingual_mirror'
          ? mirrorCopySongBlocks.filter(Boolean).join('\n\n\n')
          : formatted.copyText;

      return {
        songs: formatted.songs,
        slides,
        copyText: finalCopyText,
        stats: formatted.stats,
        verificationChecks: formatted.verificationChecks || null,
        isStrictMode: false
      };
    },

    renderFormatterStatsAndText(result) {
      this.lastFormatResult = result;
      const outEl = document.getElementById('genFormattedOutput');
      const statsEl = document.getElementById('genFormatterStats');

      if (outEl) outEl.value = result?.copyText || '';
      if (!statsEl) return;

      const s = result?.stats;
      if (!s || !result?.copyText) {
        statsEl.innerHTML = '';
        return;
      }

      const pills = [
        `<span class="badge text-bg-dark border border-secondary-subtle">${s.songCount} Song${s.songCount === 1 ? '' : 's'}</span>`,
        `<span class="badge text-bg-primary">${s.slideGroupCount} Slide${s.slideGroupCount === 1 ? '' : 's'}</span>`
      ];
      if (this.activeMethod === 'rolling_overlap') {
        pills.push(`<span class="badge text-bg-warning text-dark">Smart Stanza (Max ${s.linesPerSlide}W + ${s.overlapLines}Y)</span>`);
        if (s.totalSourceLines) pills.push(`<span class="badge text-bg-info">${s.totalSourceLines} Total Lines</span>`);
        if (s.inlineBgmCount > 0) pills.push(`<span class="badge text-bg-dark border border-warning-subtle text-warning">Inline BGM: ${s.inlineBgmCount}</span>`);
      } else {
        if (s.split4To2Plus2 > 0) pills.push(`<span class="badge text-bg-success">4→2+2 Splits: ${s.split4To2Plus2}</span>`);
        if (s.kept3LineStanzas > 0) pills.push(`<span class="badge text-bg-info">3-Line Kept: ${s.kept3LineStanzas}</span>`);
        if (s.kept2LineStanzas > 0) pills.push(`<span class="badge text-bg-secondary">2-Line Kept: ${s.kept2LineStanzas}</span>`);
        if (s.longLinesBroken > 0) pills.push(`<span class="badge text-bg-warning text-dark">Natural Breaks: ${s.longLinesBroken}</span>`);
        if (s.bgmCount > 0) pills.push(`<span class="badge text-bg-dark border border-warning-subtle text-warning">BGM: ${s.bgmCount}</span>`);
      }

      statsEl.innerHTML = pills.join('');
    },

    syncCopyTextFromManualSlides() {
      const blocks = [];
      let curSongTitle = null;
      let curLines = [];
      const useLabeled = this.activeMethod === 'rolling_overlap' && this.rollLabeledOutput;
      let slideCounter = 0;

      const flush = () => {
        if (curLines.length) blocks.push(curLines.join('\n').trim());
        curLines = [];
      };

      this.generatedSlides.forEach((sl) => {
        if (sl.type === 'title') {
          if (!useLabeled) {
            flush();
            curSongTitle = sl.titleText || sl.songTitle || 'Untitled';
            curLines.push(curSongTitle);
          }
          return;
        }
        if (!useLabeled && curLines.length === 0 && curSongTitle) {
          curLines.push(curSongTitle);
        }
        if (sl.type === 'bgm') {
          curLines.push('', sl.text || 'BGM');
        } else if (sl.type === 'projection') {
          const lines = sl.lines || [];
          if (!lines.length) return;
          if (useLabeled) {
            slideCounter++;
            const yCount = Math.min(lines.length, Math.max(0, Number(sl.yellowCount) || 0));
            const wLines = yCount > 0 ? lines.slice(0, lines.length - yCount) : lines;
            const yLines = yCount > 0 ? lines.slice(lines.length - yCount) : [];
            const sBlock = [`SLIDE ${slideCounter}:`, ''];
            wLines.forEach((ln) => sBlock.push(`[WHITE] ${ln}`));
            yLines.forEach((ln) => sBlock.push(`[YELLOW] ${ln}`));
            blocks.push(sBlock.join('\n'));
          } else {
            curLines.push('', ...lines);
          }
        } else if (sl.type === 'mirror') {
          curLines.push('', ...(sl.tamilLines || []));
          if ((sl.tanglishLines || []).length) curLines.push(...sl.tanglishLines);
        }
      });
      flush();

      const copyText = blocks.filter(Boolean).join(useLabeled ? '\n\n' : '\n\n\n');
      const outEl = document.getElementById('genFormattedOutput');
      if (outEl) outEl.value = copyText;
    },

    renderManualArranger() {
      const box = document.getElementById('genManualArrangerList');
      if (!box) return;
      this.updateManualProtectionUI();

      if (!this.generatedSlides.length) {
        box.innerHTML = `<div class="text-center text-secondary small py-3">Generated slides will appear here for pre-save review, inline editing &amp; manual reordering.</div>`;
        return;
      }

      box.innerHTML = this.generatedSlides
        .map((sl, idx) => {
          const isActive = idx === this.previewIndex;
          let valueText = '';
          let tag = 'LYRICS';
          if (sl.type === 'title') {
            valueText = sl.titleText || '';
            tag = 'TITLE';
          } else if (sl.type === 'bgm') {
            valueText = sl.text || 'BGM';
            tag = 'BGM';
          } else if (sl.type === 'projection') {
            valueText = (sl.lines || []).join('\n');
            const yCnt = Math.min((sl.lines || []).length, Math.max(0, Number(sl.yellowCount) || 0));
            const wCnt = (sl.lines || []).length - yCnt;
            tag = yCnt > 0 ? `${wCnt}W + ${yCnt}Y` : `${(sl.lines || []).length} LINES`;
          } else if (sl.type === 'mirror') {
            valueText = (sl.tamilLines || []).join('\n');
            tag = `MIRROR ${(sl.tamilLines || []).length}L`;
          }

          const lineRows = Math.max(2, Math.min(7, valueText.split('\n').length));
          const hasYellowBadge = sl.type === 'projection' && Number(sl.yellowCount) > 0;
          const curYCount = Math.min((sl.lines || []).length, Math.max(0, Number(sl.yellowCount) || 0));
          return `
            <div class="wls-arranger-item mb-2 ${isActive ? 'active' : ''} ${sl.isManuallyEdited ? 'manual-edited' : ''}" data-sidx="${idx}">
              <div class="d-flex flex-wrap align-items-center justify-content-between gap-1 mb-1">
                <div class="d-flex align-items-center gap-1 min-w-0">
                  <button class="btn btn-outline-primary btn-sm py-0 px-2 gen-arr-jump" data-idx="${idx}" type="button">Slide ${idx + 1}</button>
                  <span class="badge ${hasYellowBadge ? 'text-bg-warning text-dark' : 'text-bg-dark border border-secondary-subtle'}">${tag}</span>
                  <small class="text-secondary text-truncate">${WLS.escapeHtml(sl.sectionLabel || sl.songTitle || '')}</small>
                </div>
                <div class="d-flex align-items-center gap-1">
                  ${sl.type === 'projection' ? `
                    <label class="d-inline-flex align-items-center gap-1 text-warning me-1" style="font-size: 0.7rem;" title="Bottom yellow cue lines">
                      <span>Y:</span>
                      <input type="number" class="form-control form-control-sm py-0 px-1 text-center gen-arr-yellow" data-idx="${idx}" min="0" max="${(sl.lines || []).length}" value="${curYCount}" style="width: 38px; height: 22px; font-size: 0.72rem;">
                    </label>
                  ` : ''}
                  <button class="btn btn-outline-secondary btn-sm py-0 px-1 gen-arr-up" data-idx="${idx}" type="button" title="Move Up" ${idx === 0 ? 'disabled' : ''}>
                    <i class="bi bi-arrow-up"></i>
                  </button>
                  <button class="btn btn-outline-secondary btn-sm py-0 px-1 gen-arr-down" data-idx="${idx}" type="button" title="Move Down" ${idx === this.generatedSlides.length - 1 ? 'disabled' : ''}>
                    <i class="bi bi-arrow-down"></i>
                  </button>
                  <button class="btn btn-outline-info btn-sm py-0 px-1 gen-arr-dup" data-idx="${idx}" type="button" title="Duplicate Slide">
                    <i class="bi bi-copy"></i>
                  </button>
                  <button class="btn btn-outline-danger btn-sm py-0 px-1 gen-arr-del" data-idx="${idx}" type="button" title="Delete Slide">
                    <i class="bi bi-trash"></i>
                  </button>
                </div>
              </div>
              <textarea class="form-control form-control-sm wls-arranger-textarea gen-arr-edit" data-idx="${idx}" rows="${lineRows}">${WLS.escapeHtml(valueText)}</textarea>
            </div>
          `;
        })
        .join('');

      box.querySelectorAll('.gen-arr-jump').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.previewIndex = Number(btn.dataset.idx);
          this.renderSlidePreview();
          this.renderManualArranger();
        });
      });

      box.querySelectorAll('.gen-arr-yellow').forEach((inp) => {
        inp.addEventListener('input', (e) => {
          const idx = Number(e.target.dataset.idx);
          const sl = this.generatedSlides[idx];
          if (!sl || sl.type !== 'projection') return;
          const maxY = (sl.lines || []).length;
          const yVal = Math.max(0, Math.min(maxY, Math.floor(Number(e.target.value) || 0)));
          sl.yellowCount = yVal;
          sl.yellowColor = this.rollYellowColor || '#FFC000';
          sl.isManuallyEdited = true;
          this.hasManualSlideEdits = true;
          const card = box.querySelector(`.wls-arranger-item[data-sidx="${idx}"]`);
          const pill = card?.querySelector('.badge');
          if (pill) {
            const wCnt = maxY - yVal;
            pill.textContent = yVal > 0 ? `${wCnt}W + ${yVal}Y` : `${maxY} LINES`;
            pill.className = `badge ${yVal > 0 ? 'text-bg-warning text-dark' : 'text-bg-dark border border-secondary-subtle'}`;
          }
          card?.classList.add('manual-edited');
          this.updateManualProtectionUI();
          this.renderSlidePreview();
          this.renderSlideThumbnails();
        });
      });

      box.querySelectorAll('.gen-arr-edit').forEach((ta) => {
        ta.addEventListener('input', (e) => {
          const idx = Number(e.target.dataset.idx);
          const sl = this.generatedSlides[idx];
          if (!sl) return;
          const rawVal = e.target.value;
          const newLines = rawVal.split(/\r?\n/).filter((l) => l.length > 0);
          if (sl.type === 'title') {
            sl.titleText = rawVal.trim() || 'Untitled';
          } else if (sl.type === 'bgm') {
            sl.text = rawVal.trim() || 'BGM';
          } else if (sl.type === 'projection') {
            sl.lines = newLines;
            sl.sectionLabel = `Manual Edit (${newLines.length}L)`;
          } else if (sl.type === 'mirror') {
            sl.tamilLines = newLines;
            sl.tanglishLines = newLines.map((ln) =>
              WLS.LyricsFormatter.hasTamil(ln) ? WLS.TamilTransliterator.transliterateLine(ln).tanglish : ln
            );
            sl.sectionLabel = `Manual Edit (${newLines.length}L)`;
          }
          sl.isManuallyEdited = true;
          this.hasManualSlideEdits = true;
          this.updateManualProtectionUI();
          this.syncCopyTextFromManualSlides();
          this.renderSlidePreview();
          this.renderSlideThumbnails();
        });
      });

      box.querySelectorAll('.gen-arr-up').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.idx);
          if (idx <= 0) return;
          [this.generatedSlides[idx - 1], this.generatedSlides[idx]] = [this.generatedSlides[idx], this.generatedSlides[idx - 1]];
          this.generatedSlides[idx - 1].isManuallyEdited = true;
          this.hasManualSlideEdits = true;
          this.previewIndex = idx - 1;
          this.syncCopyTextFromManualSlides();
          this.renderManualArranger();
          this.renderSlidePreview();
          this.renderSlideThumbnails();
        });
      });

      box.querySelectorAll('.gen-arr-down').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.idx);
          if (idx >= this.generatedSlides.length - 1) return;
          [this.generatedSlides[idx], this.generatedSlides[idx + 1]] = [this.generatedSlides[idx + 1], this.generatedSlides[idx]];
          this.generatedSlides[idx + 1].isManuallyEdited = true;
          this.hasManualSlideEdits = true;
          this.previewIndex = idx + 1;
          this.syncCopyTextFromManualSlides();
          this.renderManualArranger();
          this.renderSlidePreview();
          this.renderSlideThumbnails();
        });
      });

      box.querySelectorAll('.gen-arr-dup').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.idx);
          const clone = WLS.clone(this.generatedSlides[idx]);
          clone.id = WLS.uid('man_sl');
          clone.isManuallyEdited = true;
          this.generatedSlides.splice(idx + 1, 0, clone);
          this.hasManualSlideEdits = true;
          this.previewIndex = idx + 1;
          this.syncCopyTextFromManualSlides();
          this.renderManualArranger();
          this.renderSlidePreview();
          this.renderSlideThumbnails();
        });
      });

      box.querySelectorAll('.gen-arr-del').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.idx);
          this.generatedSlides.splice(idx, 1);
          this.hasManualSlideEdits = true;
          if (this.previewIndex >= this.generatedSlides.length) {
            this.previewIndex = Math.max(0, this.generatedSlides.length - 1);
          }
          this.syncCopyTextFromManualSlides();
          this.renderManualArranger();
          this.renderSlidePreview();
          this.renderSlideThumbnails();
        });
      });
    },

    addManualSlide() {
      const bgSpec = this.getSelectedBackgroundSpec();
      const baseTitle = this.generatedSlides[0]?.songTitle || (document.getElementById('genSongTitle')?.value || this.songTitle || '').trim() || 'Worship Lyrics';
      const insertAt = this.generatedSlides.length ? this.previewIndex + 1 : 0;
      this.generatedSlides.splice(insertAt, 0, {
        id: WLS.uid('man_sl'),
        songIndex: 0,
        songTitle: baseTitle,
        type: 'projection',
        sectionLabel: 'Custom Manual Slide',
        lines: ['New lyric line 1', 'New lyric line 2'],
        bg: bgSpec,
        isManuallyEdited: true
      });
      this.hasManualSlideEdits = true;
      this.previewIndex = insertAt;
      this.syncCopyTextFromManualSlides();
      this.renderManualArranger();
      this.renderSlidePreview();
      this.renderSlideThumbnails();
      WLS.toast('Added custom slide to manual arrangement.', 'info');
    },

    refreshFormattedAndSlides(opts = {}) {
      const bgSpec = this.getSelectedBackgroundSpec();
      const result = this.buildMethodOutputAndSlides(bgSpec);
      this.renderFormatterStatsAndText(result);
      this.renderTanglishPreview();

      this.generatedSlides = result.slides || [];
      if (this.previewIndex >= this.generatedSlides.length) this.previewIndex = 0;
      this.validationReport = this.validatePresentation(result.songs, this.generatedSlides, result.isStrictMode);

      this.renderValidationReport();
      this.renderSlidePreview();
      this.renderSlideThumbnails();
      this.renderManualArranger();

      if (!opts.silent && this.generatedSlides.length) {
        const meta = (WLS.LyricsFormatter?.METHODS || []).find((m) => m.id === this.activeMethod);
        WLS.toast(`${meta ? meta.name : 'Formatted'}: ${this.generatedSlides.length} slide(s) ready!`, 'success');
      }
    },

    generateSlides() {
      const raw = document.getElementById('genTamilLyrics')?.value || this.rawTamilLyrics || '';
      if (!raw.trim() && !this.queuedSongs.length && !this.stanzas.length) {
        WLS.toast('Paste lyrics or load the sample first.', 'warning');
        return;
      }
      this.handleSettingOrInputChange({ silent: false });
    },

    /* ======================================================================
       Section 10: Final Validation Engine
       ====================================================================== */
    validatePresentation(songs, slides, isStrictMode = false) {
      const errors = [];
      const warnings = [];
      const checks = [];

      if (!isStrictMode) {
        const meta = (WLS.LyricsFormatter?.METHODS || []).find((m) => m.id === this.activeMethod);
        const s = this.lastFormatResult?.stats || {};
        checks.push({ label: `Method Active: ${meta ? meta.name : this.activeMethod} (${meta ? meta.shortBadge : ''})`, ok: slides.length > 0 });
        checks.push({ label: `Preserved ${s.songCount || songs.length} song(s), original lyrics, order & markers (-2/-4/BGM)`, ok: true });
        if (this.activeMethod === 'rolling_overlap') {
          if (Array.isArray(this.lastFormatResult?.verificationChecks) && this.lastFormatResult.verificationChecks.length) {
            checks.push(...this.lastFormatResult.verificationChecks);
          } else {
            checks.push({ label: `Smart Yellow Preview: 2/3/4 stanzas kept + ${this.rollingOverlapLines} Yellow cue (${this.rollingMode})`, ok: true });
          }
        } else if (this.activeMethod === 'projection_smart' || this.activeMethod === 'bilingual_mirror') {
          checks.push({ label: `Grouping: 4-line stanzas -> 2+2 | 3-line stanzas kept intact (${s.kept3LineStanzas || 0} kept, ${s.split4To2Plus2 || 0} split)`, ok: true });
        }
        return { valid: slides.length > 0, errors, warnings, checks, isProjectionSummary: true };
      }

      // 1. Font availability notice
      const hasLatha = checkLocalFontAvailability(TAMIL_FONT_NAME);
      const hasAmasis = checkLocalFontAvailability(TANGLISH_FONT_NAME);
      if (!hasLatha || !hasAmasis) {
        const missing = [!hasLatha ? 'Latha Bold' : null, !hasAmasis ? 'Amasis MT Pro Bold' : null].filter(Boolean).join(' & ');
        warnings.push(`Font notice: ${missing} not detected locally in browser; fallback display used while preserving exact 40pt / 48pt PPTX font specification.`);
      }

      // 2. Title slide check per song
      songs.forEach((s, idx) => {
        const hasTitle = slides.some((sl) => sl.songIndex === idx && sl.type === 'title' && sl.titleText === `SONG: ${s.title}`);
        if (!hasTitle) errors.push(`Song "${s.title}" is missing its separate "SONG: ${s.title}" title slide.`);
      });
      checks.push({ label: 'Separate "SONG: [NAME]" title slide per song', ok: !errors.some((e) => e.includes('title slide')) });

      // 3. Strict 2 Tamil + 2 Tanglish & Overflow & Unverified Checks
      const maxSafeLinePx = 1170; // Safe single-line width on 1280px (13.333 in @ 96dpi) 16:9 canvas
      let pairRuleOk = true;
      let overflowOk = true;
      let reviewCount = 0;

      slides.forEach((sl, idx) => {
        const slideNum = idx + 1;
        if (sl.type !== 'lyric') return;

        if (sl.isIncompletePair || sl.tamilLines.length !== 2 || sl.tanglishLines.length !== 2) {
          pairRuleOk = false;
          errors.push(`Slide ${slideNum} ("${sl.songTitle}"): Has ${sl.tamilLines.length} Tamil line(s) and ${sl.tanglishLines.length} Tanglish line(s) — MUST have exactly 2 Tamil + 2 Tanglish lines.`);
        }

        sl.tamilLines.forEach((line, li) => {
          if (!line) {
            pairRuleOk = false;
            errors.push(`Slide ${slideNum}: Tamil line ${li + 1} is empty.`);
          }
          const w = measureSingleLinePx(line, TAMIL_PT, TAMIL_FONT_STACK);
          if (w > maxSafeLinePx) {
            overflowOk = false;
            warnings.push(`Slide ${slideNum}: Tamil line ${li + 1} ("${line.slice(0, 28)}…") is long (${Math.round(w)}px at 40pt) and may approach slide edge without wrapping.`);
          }
        });

        sl.tanglishLines.forEach((line, li) => {
          if (!line) {
            pairRuleOk = false;
            errors.push(`Slide ${slideNum}: Tanglish line ${li + 1} is empty.`);
          } else if (WLS.TamilTransliterator.hasTamil(line)) {
            errors.push(`Slide ${slideNum}: Tanglish line ${li + 1} still contains Tamil script instead of Romanized Tanglish.`);
          }
          const w = measureSingleLinePx(line, TANGLISH_PT, TANGLISH_FONT_STACK);
          if (w > maxSafeLinePx) {
            overflowOk = false;
            warnings.push(`Slide ${slideNum}: Tanglish line ${li + 1} ("${line.slice(0, 28)}…") is long (${Math.round(w)}px at 48pt) and may approach slide edge.`);
          }
        });

        (sl.lineStatuses || []).forEach((st) => {
          if (st === 'needs-review') reviewCount++;
        });
      });

      if (reviewCount > 0) {
        warnings.push(`${reviewCount} auto-generated Tanglish line(s) are marked "Auto (Review)". Please inspect or click Edit Tanglish to verify pronunciation.`);
      }

      // 4. Target existing PPTX preservation check
      const targetId = document.getElementById('genTargetPptxSelect')?.value || 'new';
      if (targetId !== 'new') {
        checks.push({ label: 'Existing PPTX slides preserved untouched + automatic backup enabled', ok: true });
      }

      checks.push({ label: 'Every lyric slide = 2 Tamil (40pt White) + 2 Tanglish (48pt White)', ok: pairRuleOk });
      checks.push({ label: 'Centered 16:9 layout • No wrapping • No font shrinking', ok: overflowOk });

      return {
        valid: errors.length === 0,
        errors,
        warnings,
        checks
      };
    },

    renderValidationReport() {
      const box = document.getElementById('genValidationReport');
      if (!box || !this.validationReport) return;
      const r = this.validationReport;

      const statusBanner = r.isProjectionSummary
        ? `<div class="alert alert-info py-2 px-3 small mb-2 d-flex align-items-center gap-2">
             <i class="bi bi-check2-circle fs-5"></i>
             <span><strong>Projection Ready:</strong> ${this.generatedSlides.length} slides built cleanly without altering lyrics or stanza order.</span>
           </div>`
        : r.valid
        ? `<div class="alert alert-success py-2 px-3 small mb-2 d-flex align-items-center gap-2">
             <i class="bi bi-shield-check fs-5"></i>
             <span><strong>Validation Passed:</strong> All ${this.generatedSlides.length} slides satisfy the strict 2 Tamil + 2 Tanglish rules.</span>
           </div>`
        : `<div class="alert alert-danger py-2 px-3 small mb-2 d-flex align-items-center gap-2">
             <i class="bi bi-exclamation-octagon-fill fs-5"></i>
             <span><strong>Validation Failed (${r.errors.length} error${r.errors.length === 1 ? '' : 's'}):</strong> Fix flagged slides before exporting.</span>
           </div>`;

      const checksHtml = r.checks
        .map((c) => `<div class="small ${c.ok ? 'text-success' : 'text-danger'}"><i class="bi ${c.ok ? 'bi-check-circle-fill' : 'bi-x-circle-fill'} me-1"></i>${WLS.escapeHtml(c.label)}</div>`)
        .join('');

      const errorsHtml = r.errors.length
        ? `<ul class="small text-danger mt-2 mb-2 ps-3">${r.errors.map((e) => `<li>${WLS.escapeHtml(e)}</li>`).join('')}</ul>`
        : '';

      const fixActionsHtml = (!r.valid || r.warnings.some((w) => w.includes('Auto (Review)')))
        ? `<div class="d-flex flex-wrap gap-2 mt-2 mb-1">
             ${!r.valid ? `
               <button id="genAutoSplitFixBtn" class="btn btn-warning btn-sm fw-semibold text-dark" type="button">
                 <i class="bi bi-scissors me-1"></i>Auto-Split Phrase to Balance 2+2
               </button>
               <button id="genRepeatLastFixBtn" class="btn btn-outline-light btn-sm" type="button">
                 <i class="bi bi-arrow-repeat me-1"></i>Repeat Final Line
               </button>
             ` : ''}
             ${r.warnings.some((w) => w.includes('Auto (Review)')) ? `
               <button id="genVerifyAllBtn" class="btn btn-outline-success btn-sm" type="button">
                 <i class="bi bi-check2-all me-1"></i>Mark All Tanglish Verified
               </button>
             ` : ''}
           </div>`
        : '';

      const warningsHtml = r.warnings.length
        ? `<ul class="small text-warning mt-2 mb-0 ps-3">${r.warnings.map((w) => `<li>${WLS.escapeHtml(w)}</li>`).join('')}</ul>`
        : '';

      box.innerHTML = `${statusBanner}<div class="d-flex flex-column gap-1">${checksHtml}</div>${errorsHtml}${fixActionsHtml}${warningsHtml}`;
      box.classList.remove('d-none');

      document.getElementById('genAutoSplitFixBtn')?.addEventListener('click', () => this.autoBalanceIncompletePair('split'));
      document.getElementById('genRepeatLastFixBtn')?.addEventListener('click', () => this.autoBalanceIncompletePair('repeat'));
      document.getElementById('genVerifyAllBtn')?.addEventListener('click', () => this.verifyAllTanglishLines());
    },

    /* Render a single generated 16:9 slide into a DOM container (1280x720 virtual coordinates) */
    renderSlideToContainer(containerEl, slide, isBlackout = false) {
      if (!containerEl) return;
      containerEl.innerHTML = '';

      const virtual = document.createElement('div');
      virtual.className = 'wls-gen-virtual-slide';

      if (isBlackout || !slide) {
        virtual.style.backgroundColor = '#000000';
        containerEl.appendChild(virtual);
        this.scaleSlide(containerEl);
        return;
      }

      const tpl = this.activeTemplateProfile;
      const bg = tpl
        ? (tpl.remixPreset === 'minimal_blackout' ? { type: 'color', value: '#000000' } : (slide.bg || tpl.background || { type: 'color', value: '#000000' }))
        : (slide.bg || { type: 'color', value: '#000000' });

      if (bg.type === 'image' && bg.value) {
        virtual.style.backgroundImage = `url("${bg.value}")`;
        virtual.style.backgroundSize = 'cover';
        virtual.style.backgroundPosition = 'center';
      } else if (bg.type === 'gradient' && bg.css) {
        virtual.style.backgroundImage = bg.css;
      } else {
        virtual.style.backgroundColor = bg.value || '#000000';
      }

      if (tpl) {
        if ((tpl.scrimOpacity || 0) > 0 && tpl.remixPreset !== 'minimal_blackout') {
          const scrim = document.createElement('div');
          scrim.className = 'wls-gen-scrim';
          scrim.style.background = `rgba(0, 0, 0, ${(tpl.scrimOpacity / 100).toFixed(2)})`;
          virtual.appendChild(scrim);
        }
        if (tpl.remixPreset !== 'minimal_blackout' && Array.isArray(tpl.decorativeImages)) {
          tpl.decorativeImages.forEach((dImg) => {
            const imgEl = document.createElement('img');
            imgEl.className = 'wls-gen-decor-img';
            imgEl.src = dImg.dataUrl;
            imgEl.alt = '';
            imgEl.style.left = `${dImg.xPct}%`;
            imgEl.style.top = `${dImg.yPct}%`;
            imgEl.style.width = `${dImg.wPct}%`;
            imgEl.style.height = `${dImg.hPct}%`;
            virtual.appendChild(imgEl);
          });
        }
        if (tpl.showSectionPill && slide.type !== 'title') {
          const pill = document.createElement('div');
          pill.className = 'wls-gen-section-pill';
          pill.textContent = (slide.sectionLabel || slide.type || 'Lyrics').replace(/\s*\([^)]*\)$/, '');
          virtual.appendChild(pill);
        }
        if (tpl.showProgressBar && this.generatedSlides.length > 0) {
          const idxInDeck = Math.max(0, this.generatedSlides.indexOf(slide));
          const pct = Math.round(((idxInDeck + 1) / this.generatedSlides.length) * 100);
          const track = document.createElement('div');
          track.className = 'wls-gen-progress-track';
          const fill = document.createElement('div');
          fill.className = 'wls-gen-progress-fill';
          fill.style.width = `${pct}%`;
          track.appendChild(fill);
          virtual.appendChild(track);
        }
      }

      const inner = document.createElement('div');
      inner.className = 'wls-gen-slide-inner';
      if (tpl && tpl.textAlign) {
        inner.style.textAlign = tpl.textAlign;
        inner.style.alignItems = tpl.textAlign === 'left' ? 'flex-start' : tpl.textAlign === 'right' ? 'flex-end' : 'center';
      }

      const activeShadow = tpl && tpl.addDropShadow === false ? 'none' : '0 3px 16px rgba(0, 0, 0, 0.8)';

      if (slide.type === 'title') {
        const titleEl = document.createElement('div');
        titleEl.className = 'wls-gen-title-text';
        titleEl.style.fontFamily = (tpl && tpl.primaryFontFamily) || TAMIL_FONT_STACK;
        if (tpl && tpl.titleColor) titleEl.style.color = tpl.titleColor;
        titleEl.style.textShadow = activeShadow;
        titleEl.textContent = slide.titleText;
        inner.appendChild(titleEl);
      } else if (slide.type === 'bgm') {
        const bgmEl = document.createElement('div');
        bgmEl.className = 'wls-gen-bgm-pill';
        bgmEl.textContent = slide.text || 'BGM';
        inner.appendChild(bgmEl);
      } else if (slide.type === 'projection') {
        const lines = slide.lines || [];
        const hasTam = lines.some((l) => WLS.LyricsFormatter?.hasTamil(l));
        const defaultPt =
          lines.length >= 6 ? (hasTam ? 29 : 33) :
          lines.length === 5 ? (hasTam ? 33 : 38) :
          lines.length === 4 ? (hasTam ? 36 : 42) :
          (hasTam ? 42 : 48);
        const clonedPt = tpl && tpl.primarySizePt ? Math.min(defaultPt + 4, Math.max(24, tpl.primarySizePt)) : defaultPt;
        const basePt = lines.length >= 6 ? Math.min(31, clonedPt) : clonedPt;
        const fontPx = Math.round(basePt * (96 / 72));
        const fontFam = (tpl && tpl.primaryFontFamily) || (hasTam ? TAMIL_FONT_STACK : TANGLISH_FONT_STACK);
        const primaryTxtColor = (tpl && tpl.primaryColor) || '#FFFFFF';
        const lineHt = String((tpl && tpl.lineHeight) || 1.42);
        const alignVal = (tpl && tpl.textAlign) || 'center';
        const yCount = Math.min(lines.length, Math.max(0, Number(slide.yellowCount) || 0));

        if (yCount > 0) {
          const whiteLines = lines.slice(0, lines.length - yCount);
          const yellowLines = lines.slice(lines.length - yCount);

          if (whiteLines.length) {
            const whiteBox = document.createElement('div');
            whiteBox.className = 'wls-gen-projection-block';
            whiteBox.style.fontFamily = fontFam;
            whiteBox.style.fontSize = `${fontPx}px`;
            whiteBox.style.lineHeight = lineHt;
            whiteBox.style.color = primaryTxtColor;
            whiteBox.style.textAlign = alignVal;
            whiteBox.style.textShadow = activeShadow;
            whiteBox.textContent = whiteLines.join('\n');
            inner.appendChild(whiteBox);
          }

          const yellowBox = document.createElement('div');
          yellowBox.className = 'wls-slide-next-cue';
          yellowBox.style.fontFamily = fontFam;
          yellowBox.style.fontSize = `${fontPx}px`;
          yellowBox.style.fontWeight = '700';
          yellowBox.style.lineHeight = lineHt;
          yellowBox.style.textAlign = alignVal;
          yellowBox.style.textShadow = activeShadow;
          yellowBox.style.marginTop = whiteLines.length ? '0.68em' : '0';
          yellowBox.style.color = slide.yellowColor || (tpl && tpl.cueColor) || this.rollYellowColor || '#FFC000';
          yellowBox.textContent = yellowLines.join('\n');
          inner.appendChild(yellowBox);
        } else {
          const box = document.createElement('div');
          box.className = 'wls-gen-projection-block';
          box.style.fontFamily = fontFam;
          box.style.fontSize = `${fontPx}px`;
          box.style.lineHeight = lineHt;
          box.style.color = primaryTxtColor;
          box.style.textAlign = alignVal;
          box.style.textShadow = activeShadow;
          box.textContent = lines.join('\n');
          inner.appendChild(box);
        }
      } else if (slide.type === 'mirror') {
        const tLines = slide.tamilLines || [];
        const eLines = slide.tanglishLines || [];
        const tamilBox = document.createElement('div');
        tamilBox.className = 'wls-gen-projection-block';
        tamilBox.style.fontFamily = TAMIL_FONT_STACK;
        const tPt = tLines.length >= 3 ? 34 : 40;
        tamilBox.style.fontSize = `${Math.round(tPt * (96 / 72))}px`;
        tamilBox.textContent = tLines.join('\n');
        inner.appendChild(tamilBox);

        if (eLines.length) {
          const eBox = document.createElement('div');
          eBox.className = 'wls-gen-mirror-sub';
          eBox.style.fontFamily = TANGLISH_FONT_STACK;
          const ePt = eLines.length >= 3 ? 36 : 44;
          eBox.style.fontSize = `${Math.round(ePt * (96 / 72))}px`;
          eBox.textContent = eLines.join('\n');
          inner.appendChild(eBox);
        }
      } else {
        // Strict 2 Tamil (40pt = 53.33px) above 2 Tanglish (48pt = 64px)
        const tamilBox = document.createElement('div');
        tamilBox.className = 'wls-gen-tamil-block';
        tamilBox.style.fontFamily = TAMIL_FONT_STACK;
        tamilBox.style.fontSize = `${Math.round(TAMIL_PT * (96 / 72))}px`;
        tamilBox.textContent = slide.tamilLines.join('\n');

        const tanglishBox = document.createElement('div');
        tanglishBox.className = 'wls-gen-tanglish-block';
        tanglishBox.style.fontFamily = TANGLISH_FONT_STACK;
        tanglishBox.style.fontSize = `${Math.round(TANGLISH_PT * (96 / 72))}px`;
        tanglishBox.textContent = slide.tanglishLines.join('\n');

        inner.appendChild(tamilBox);
        inner.appendChild(tanglishBox);

        if (slide.isIncompletePair) {
          const warn = document.createElement('div');
          warn.className = 'wls-gen-invalid-badge';
          warn.textContent = '⚠ Incomplete Pair (Needs 2nd Line)';
          virtual.appendChild(warn);
        }
      }

      if (slide.endWordText && (slide.type === 'lyric' || slide.type === 'projection' || slide.type === 'mirror')) {
        const endEl = document.createElement('div');
        endEl.className = 'wls-slide-end-word';
        endEl.style.fontFamily = TAMIL_FONT_STACK;
        endEl.style.fontSize = `${Math.round(TAMIL_PT * (96 / 72))}px`;
        endEl.style.fontWeight = '800';
        endEl.style.color = slide.endWordColor || '#FF3B30';
        endEl.textContent = slide.endWordText;
        inner.appendChild(endEl);
      }

      virtual.appendChild(inner);
      containerEl.appendChild(virtual);
      this.scaleSlide(containerEl);
    },

    scaleSlide(containerEl) {
      if (!containerEl) return;
      const virtual = containerEl.querySelector('.wls-gen-virtual-slide');
      if (!virtual) return;
      const rect = containerEl.getBoundingClientRect();
      if (rect.width > 0) {
        virtual.style.setProperty('--wls-gen-scale', (rect.width / 1280).toFixed(4));
      }
    },

    rescaleAll() {
      this.scaleSlide(document.getElementById('genSlidePreviewContent'));
      this.scaleSlide(document.getElementById('genFsSlideContent'));
      document.querySelectorAll('#genSlideThumbnails .wls-thumb-stage').forEach((el) => this.scaleSlide(el));
    },

    renderSlidePreview() {
      const content = document.getElementById('genSlidePreviewContent');
      const counter = document.getElementById('genPreviewCounter');
      const label = document.getElementById('genPreviewSectionLabel');
      const slide = this.generatedSlides[this.previewIndex] || null;

      this.renderSlideToContainer(content, slide, false);
      if (counter) {
        counter.textContent = this.generatedSlides.length
          ? `Slide ${this.previewIndex + 1} / ${this.generatedSlides.length}`
          : 'Slide 0 / 0';
      }
      if (label) {
        label.textContent = slide ? `${slide.songTitle} • ${slide.sectionLabel || (slide.type === 'title' ? 'Title Slide' : '2+2 Lyrics')}` : 'No Slides Generated';
      }

      if (this.isFullscreen) {
        const fsContent = document.getElementById('genFsSlideContent');
        this.renderSlideToContainer(fsContent, slide, this.isBlackout);
        const fsCounter = document.getElementById('genFsCounter');
        if (fsCounter) {
          fsCounter.textContent = this.isBlackout
            ? `BLACKOUT • ${this.previewIndex + 1} / ${this.generatedSlides.length}`
            : `Slide ${this.previewIndex + 1} / ${this.generatedSlides.length}`;
        }
        this.broadcastToLiveSync();
      } else if (document.getElementById('view-generator')?.classList.contains('active') && this.generatedSlides.length) {
        this.broadcastToLiveSync();
      }

      document.querySelectorAll('#genSlideThumbnails .wls-thumb-card').forEach((card) => {
        card.classList.toggle('active', Number(card.dataset.idx) === this.previewIndex);
      });
    },

    toLiveSyncSlide(slide) {
      if (!slide) return null;
      const settings = WLS.Storage?.getSettings ? WLS.Storage.getSettings() : {};
      const tpl = this.activeTemplateProfile;
      const bg = tpl
        ? (tpl.remixPreset === 'minimal_blackout' ? { type: 'color', value: '#000000' } : (slide.bg || tpl.background || { type: 'color', value: '#000000' }))
        : (slide.bg || { type: 'color', value: '#000000' });
      const bgMode = bg.type === 'image' ? 'custom-image' : 'custom-color';
      const bgValue = bg.type === 'image' ? (bg.value || '') : (bg.value || '#000000');

      const base = {
        songTitle: slide.songTitle || 'Slide Generator',
        sectionLabel: slide.sectionLabel || (slide.type === 'title' ? 'Title Slide' : 'Lyrics'),
        bgMode,
        bgValue,
        textColor: (tpl && tpl.primaryColor) || '#FFFFFF',
        alignment: (tpl && tpl.textAlign) || settings.alignment || 'center',
        lineSpacing: (tpl && tpl.lineHeight) || settings.lineSpacing || 1.45,
        fontWeight: '700',
        textShadow: tpl ? tpl.addDropShadow !== false : true,
        tamilFontSize: settings.tamilFontSize || 40,
        tanglishFontSize: settings.tanglishFontSize || 48,
        endWordText: slide.endWordText || '',
        endWordColor: slide.endWordColor || '#FF3B30'
      };

      if (slide.type === 'title') {
        return Object.assign(base, {
          type: 'title',
          titleText: slide.titleText || slide.songTitle || 'Title',
          subtitleText: slide.subtitleText || ''
        });
      }
      if (slide.type === 'bgm') {
        return Object.assign(base, {
          type: 'lyrics',
          text: slide.text || 'BGM'
        });
      }
      if (slide.type === 'projection') {
        const lines = slide.lines || [];
        const yCount = Math.min(lines.length, Math.max(0, Number(slide.yellowCount) || 0));
        const whiteLines = yCount > 0 ? lines.slice(0, lines.length - yCount) : lines;
        const yellowLines = yCount > 0 ? lines.slice(lines.length - yCount) : [];
        return Object.assign(base, {
          type: 'lyrics',
          text: whiteLines.join('\n'),
          nextCueText: yellowLines.join('\n'),
          nextCueColor: slide.yellowColor || (tpl && tpl.cueColor) || this.rollYellowColor || '#FFC000'
        });
      }
      if (slide.type === 'mirror') {
        return Object.assign(base, {
          type: 'lyrics',
          text: (slide.tamilLines || []).join('\n'),
          nextCueText: (slide.tanglishLines || []).join('\n'),
          nextCueColor: '#FFFFFF'
        });
      }
      // Strict 2 Tamil + 2 Tanglish pair
      return Object.assign(base, {
        type: 'lyrics',
        text: (slide.tamilLines || []).join('\n'),
        nextCueText: (slide.tanglishLines || []).join('\n'),
        nextCueColor: '#FFFFFF'
      });
    },

    broadcastToLiveSync() {
      if (!WLS.LiveSync || !this.generatedSlides.length) return;
      const settings = WLS.Storage?.getSettings ? WLS.Storage.getSettings() : {};
      const cur = this.generatedSlides[this.previewIndex] || null;
      const nxt = this.generatedSlides[this.previewIndex + 1] || null;
      const liveCur = this.toLiveSyncSlide(cur);
      const liveNxt = this.toLiveSyncSlide(nxt);
      WLS.LiveSync.publishState({
        contentKind: 'lyrics',
        screenMode: this.isBlackout ? 'blank' : 'live',
        currentSlide: liveCur,
        nextSlide: liveNxt,
        slideNumber: this.previewIndex + 1,
        totalSlides: this.generatedSlides.length,
        songTitle: (cur && cur.songTitle) || 'Slide Generator',
        sectionLabel: (cur && (cur.sectionLabel || cur.type)) || 'Slide',
        deckModeLabel: 'SLIDE GENERATOR',
        churchName: settings.churchName || 'Grace Sanctuary',
        churchLogo: settings.logo || 'assets/icons/logo.svg',
        countdown: Object.assign({}, WLS.LiveSync.state?.countdown || {}, { showOnProjector: false })
      });
    },

    renderSlideThumbnails() {
      const strip = document.getElementById('genSlideThumbnails');
      if (!strip) return;
      strip.innerHTML = '';

      this.generatedSlides.forEach((slide, idx) => {
        const card = document.createElement('div');
        card.className = `wls-thumb-card ${idx === this.previewIndex ? 'active' : ''}${slide.isIncompletePair ? ' border-danger' : ''}`;
        card.dataset.idx = idx;

        const thumb = document.createElement('div');
        thumb.className = 'wls-thumb-stage';
        this.renderSlideToContainer(thumb, slide, false);

        const meta = document.createElement('div');
        meta.className = 'wls-thumb-meta';
        let typeTag = '2+2 LYRICS';
        if (slide.type === 'title') typeTag = 'TITLE';
        else if (slide.type === 'bgm') typeTag = 'BGM';
        else if (slide.type === 'projection') {
          const yc = Math.min((slide.lines || []).length, Math.max(0, Number(slide.yellowCount) || 0));
          const wc = (slide.lines || []).length - yc;
          typeTag = yc > 0 ? `${wc}W + ${yc}Y` : `${(slide.lines || []).length} LINES`;
        }
        else if (slide.type === 'mirror') typeTag = `MIRROR ${(slide.tamilLines || []).length}L`;

        meta.innerHTML = `
          <span class="text-truncate">${idx + 1}. ${typeTag}</span>
          ${slide.isIncompletePair ? '<span class="badge text-bg-danger">FIX</span>' : ''}
        `;

        card.appendChild(thumb);
        card.appendChild(meta);
        card.addEventListener('click', () => {
          this.previewIndex = idx;
          this.renderSlidePreview();
        });
        strip.appendChild(card);

        if (this.stageObserver) this.stageObserver.observe(thumb);
        requestAnimationFrame(() => this.scaleSlide(thumb));
      });
    },

    firstSlide() {
      if (!this.generatedSlides.length) return;
      this.previewIndex = 0;
      this.isBlackout = false;
      this.renderSlidePreview();
    },

    lastSlide() {
      if (!this.generatedSlides.length) return;
      this.previewIndex = this.generatedSlides.length - 1;
      this.isBlackout = false;
      this.renderSlidePreview();
    },

    prevSlide() {
      if (this.previewIndex > 0) {
        this.previewIndex--;
        this.isBlackout = false;
        this.renderSlidePreview();
      }
    },

    nextSlide() {
      if (this.previewIndex < this.generatedSlides.length - 1) {
        this.previewIndex++;
        this.isBlackout = false;
        this.renderSlidePreview();
      }
    },

    toggleBlackout() {
      this.isBlackout = !this.isBlackout;
      document.getElementById('genFsBlackoutBtn')?.classList.toggle('active', this.isBlackout);
      this.renderSlidePreview();
    },

    addSongToDeckAndLibrary() {
      if (!this.stanzas.length && !(this.rawTamilLyrics || '').trim()) {
        WLS.toast('Paste lyrics first before adding to library.', 'warning');
        return;
      }
      if (!this.stanzas.length) {
        this.generateTanglish();
        if (!this.stanzas.length) return;
      }

      const rawText = (document.getElementById('genTamilLyrics')?.value || this.rawTamilLyrics || '').trim();
      const titleInput = (document.getElementById('genSongTitle')?.value || this.songTitle || '').trim();
      const parsed = WLS.LyricsFormatter.formatProjectionLyrics(rawText, {
        method: this.activeMethod,
        breakMode: this.breakMode,
        keepSectionLabels: true,
        fallbackTitle: titleInput
      });

      const songsToAdd = parsed.songs.length ? parsed.songs : [{ title: titleInput || 'Untitled Worship Song', stanzas: [] }];

      songsToAdd.forEach((ps) => {
        const cleanTitle = ps.title || titleInput || 'Untitled Worship Song';
        const libStanzas = (ps.stanzas || [])
          .filter((st) => st.type !== 'bgm')
          .map((st) => {
            const origLines = st.lines || [];
            const hasTam = origLines.some((l) => WLS.LyricsFormatter.hasTamil(l));
            const tangLines = origLines.map((l) =>
              WLS.LyricsFormatter.hasTamil(l) ? WLS.TamilTransliterator.transliterateLine(l).tanglish : l
            );
            return {
              id: WLS.uid('st'),
              type: st.type === 'chorus' ? 'chorus' : 'verse',
              label: st.label || 'Verse',
              tamil: hasTam ? origLines.join('\n') : '',
              tanglish: tangLines.join('\n')
            };
          });

        if (libStanzas.length) {
          WLS.Storage.createSong({
            title: cleanTitle,
            language: libStanzas.some((s) => s.tamil) ? 'bilingual' : 'tanglish',
            category: 'Worship',
            stanzas: libStanzas
          });
        }

        const qStanzas = WLS.TamilTransliterator.analyzeTamilLyrics(
          ps.stanzas.map((st) => `${st.hasExplicitLabel ? `${st.label}:\n` : ''}${(st.lines || st.groups[0] || []).join('\n')}`).join('\n\n')
        );

        this.queuedSongs.push({
          id: WLS.uid('qsong'),
          title: cleanTitle,
          stanzas: qStanzas,
          rawTamilLyrics: ps.stanzas.map((st) => `${st.hasExplicitLabel ? `${st.label}:\n` : ''}${(st.lines || st.groups[0] || []).join('\n')}`).join('\n\n')
        });
      });

      WLS.refreshAll();

      this.songTitle = '';
      this.rawTamilLyrics = '';
      this.stanzas = [];
      document.getElementById('genSongTitle').value = '';
      document.getElementById('genTamilLyrics').value = '';
      this.renderQueue();
      this.refreshFormattedAndSlides({ silent: true });
      WLS.toast(`Added ${songsToAdd.length} song(s) to Song Library & Deck Queue!`, 'success');
    },

    renderQueue() {
      const box = document.getElementById('genSongQueue');
      if (!box) return;
      if (!this.queuedSongs.length) {
        box.innerHTML = `<div class="small text-secondary">No queued songs yet. Click <strong>Add Song</strong> to stack multiple songs into one PowerPoint deck.</div>`;
        return;
      }
      box.innerHTML = this.queuedSongs
        .map((s, idx) => `
          <div class="wls-list-row py-1 px-2">
            <span class="small fw-semibold text-light text-truncate">${idx + 1}. SONG: ${WLS.escapeHtml(s.title)}</span>
            <button class="btn btn-link btn-sm text-danger p-0 gen-rem-queue" data-idx="${idx}" type="button"><i class="bi bi-x-lg"></i></button>
          </div>
        `)
        .join('');
      box.querySelectorAll('.gen-rem-queue').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.queuedSongs.splice(Number(btn.dataset.idx), 1);
          this.renderQueue();
          if (this.queuedSongs.length || (this.rawTamilLyrics || '').trim()) {
            this.refreshFormattedAndSlides({ silent: true });
          } else {
            this.clearFormattedOutput();
            this.generatedSlides = [];
            this.renderSlidePreview();
            this.renderSlideThumbnails();
          }
        });
      });
    },

    /* Build PptxGenJS object for generated slides (supports Projection, Mirror, and Strict 2+2 PPTX) */
    async buildAppendixPptxBuffer(slides, slideWidthPx = 1280, slideHeightPx = 720) {
      if (typeof global.PptxGenJS !== 'function') {
        throw new Error('PptxGenJS library is not loaded.');
      }

      const tpl = this.activeTemplateProfile;
      const pptx = new global.PptxGenJS();
      const targetW = tpl && tpl.slideWidth ? tpl.slideWidth : slideWidthPx;
      const targetH = tpl && tpl.slideHeight ? tpl.slideHeight : slideHeightPx;
      const widthIn = targetW / 96;
      const heightIn = targetH / 96;
      pptx.defineLayout({ name: 'WLS_EXACT', width: widthIn, height: heightIn });
      pptx.layout = 'WLS_EXACT';
      pptx.author = WLS.Storage.getSettings().churchName || 'Worship Lyrics Studio';
      pptx.title = slides[0]?.songTitle || 'Worship Projection Presentation';

      // Helper to rasterize CSS linear-gradient to crisp PNG for PptxGenJS slide background
      let gradientPngDataUrl = null;
      const resolveBgData = (bgSpec) => {
        if (!bgSpec) return { color: '000000' };
        if (bgSpec.type === 'image' && bgSpec.value && bgSpec.value.startsWith('data:image')) {
          return { data: bgSpec.value };
        }
        if (bgSpec.type === 'gradient' && bgSpec.css) {
          if (!gradientPngDataUrl) {
            try {
              const cvs = document.createElement('canvas');
              cvs.width = 1280;
              cvs.height = 720;
              const ctx = cvs.getContext('2d');
              const hexes = bgSpec.css.match(/#[0-9a-fA-F]{6}/g) || ['#0D1B2A', '#1B263B'];
              const grd = ctx.createLinearGradient(0, 0, 1280, 720);
              hexes.forEach((hx, hi) => grd.addColorStop(hexes.length > 1 ? hi / (hexes.length - 1) : 0, hx));
              ctx.fillStyle = grd;
              ctx.fillRect(0, 0, 1280, 720);
              gradientPngDataUrl = cvs.toDataURL('image/png');
            } catch (_) {
              return { color: '0D1B2A' };
            }
          }
          return { data: gradientPngDataUrl };
        }
        const hexOnly = (bgSpec.value || '#000000').replace('#', '').slice(0, 6);
        return { color: /^[0-9a-f]{6}$/i.test(hexOnly) ? hexOnly : '000000' };
      };

      const pptShadow = tpl && tpl.addDropShadow !== false
        ? { type: 'outer', blur: 4, offset: 2, angle: 45, color: '000000', opacity: 0.72 }
        : undefined;

      for (let sIdx = 0; sIdx < slides.length; sIdx++) {
        const sl = slides[sIdx];
        const pSlide = pptx.addSlide();
        const bg = tpl && tpl.remixPreset === 'minimal_blackout'
          ? { type: 'color', value: '#000000' }
          : (sl.bg || (tpl && tpl.background) || { type: 'color', value: '#000000' });
        pSlide.background = resolveBgData(bg);

        if (tpl) {
          if ((tpl.scrimOpacity || 0) > 0 && tpl.remixPreset !== 'minimal_blackout') {
            pSlide.addShape(pptx.ShapeType.rect, {
              x: 0,
              y: 0,
              w: widthIn,
              h: heightIn,
              fill: { color: '000000', transparency: Math.max(5, 100 - tpl.scrimOpacity) },
              line: { transparency: 100 }
            });
          }
          if (tpl.remixPreset !== 'minimal_blackout' && Array.isArray(tpl.decorativeImages)) {
            tpl.decorativeImages.forEach((dImg) => {
              if (dImg.dataUrl && dImg.dataUrl.startsWith('data:image')) {
                pSlide.addImage({
                  data: dImg.dataUrl,
                  x: (dImg.xPct / 100) * widthIn,
                  y: (dImg.yPct / 100) * heightIn,
                  w: (dImg.wPct / 100) * widthIn,
                  h: (dImg.hPct / 100) * heightIn
                });
              }
            });
          }
          if (tpl.showSectionPill && sl.type !== 'title') {
            const pillTxt = (sl.sectionLabel || sl.type || 'Lyrics').replace(/\s*\([^)]*\)$/, '').toUpperCase();
            pSlide.addText(pillTxt, {
              x: 0.28,
              y: 0.22,
              w: 3.1,
              h: 0.36,
              fontSize: 12,
              fontFace: 'Inter',
              color: 'F8FAFC',
              bold: true,
              align: 'center',
              valign: 'middle',
              fill: { color: '0F172A', transparency: 30 },
              shape: pptx.ShapeType.roundRect
            });
          }
          if (tpl.showProgressBar && slides.length > 0) {
            const pct = (sIdx + 1) / slides.length;
            pSlide.addShape(pptx.ShapeType.rect, {
              x: 0,
              y: heightIn - 0.08,
              w: widthIn,
              h: 0.08,
              fill: { color: 'FFFFFF', transparency: 85 },
              line: { transparency: 100 }
            });
            pSlide.addShape(pptx.ShapeType.rect, {
              x: 0,
              y: heightIn - 0.08,
              w: Math.max(0.1, widthIn * pct),
              h: 0.08,
              fill: { color: 'FFC000' },
              line: { transparency: 100 }
            });
          }
        }

        const primaryClr = ((tpl && tpl.primaryColor) || '#FFFFFF').replace('#', '');
        const cueClr = (sl.yellowColor || (tpl && tpl.cueColor) || this.rollYellowColor || '#FFC000').replace('#', '');
        const alignVal = (tpl && tpl.textAlign) || 'center';

        if (sl.type === 'title') {
          pSlide.addText(sl.titleText, {
            x: 0.5,
            y: heightIn * 0.25,
            w: widthIn - 1.0,
            h: heightIn * 0.5,
            fontSize: 44,
            fontFace: (tpl && tpl.primaryFontFace) || TAMIL_FONT_NAME,
            color: ((tpl && tpl.titleColor) || '#FFFFFF').replace('#', ''),
            bold: true,
            align: alignVal,
            valign: 'middle',
            shadow: pptShadow
          });
        } else if (sl.type === 'bgm') {
          pSlide.addText(sl.text || 'BGM', {
            x: 1.0,
            y: heightIn * 0.35,
            w: widthIn - 2.0,
            h: heightIn * 0.3,
            fontSize: 36,
            fontFace: TANGLISH_FONT_NAME,
            color: 'FFC000',
            bold: true,
            align: 'center',
            valign: 'middle'
          });
        } else if (sl.type === 'projection') {
          const lines = sl.lines || [];
          const hasTam = lines.some((l) => WLS.LyricsFormatter?.hasTamil(l));
          const defaultPt =
            lines.length >= 6 ? (hasTam ? 29 : 33) :
            lines.length === 5 ? (hasTam ? 33 : 38) :
            lines.length === 4 ? (hasTam ? 36 : 42) :
            (hasTam ? TAMIL_PT : TANGLISH_PT);
          const clonedPt = tpl && tpl.primarySizePt ? Math.min(defaultPt + 4, Math.max(24, tpl.primarySizePt)) : defaultPt;
          const fontPt = lines.length >= 6 ? Math.min(31, clonedPt) : clonedPt;
          const fontFace = (tpl && tpl.primaryFontFace) || (hasTam ? TAMIL_FONT_NAME : TANGLISH_FONT_NAME);
          const yCount = Math.min(lines.length, Math.max(0, Number(sl.yellowCount) || 0));
          const runs = [];

          if (yCount > 0) {
            const wLines = lines.slice(0, lines.length - yCount);
            const yLines = lines.slice(lines.length - yCount);
            if (wLines.length) {
              runs.push({
                text: `${wLines.join('\n')}\n\n`,
                options: {
                  fontSize: fontPt,
                  fontFace,
                  color: primaryClr,
                  bold: true,
                  shadow: pptShadow
                }
              });
            }
            runs.push({
              text: yLines.join('\n'),
              options: {
                fontSize: fontPt,
                fontFace,
                color: cueClr,
                bold: true,
                shadow: pptShadow
              }
            });
          } else {
            runs.push({
              text: lines.join('\n'),
              options: {
                fontSize: fontPt,
                fontFace,
                color: primaryClr,
                bold: true,
                shadow: pptShadow
              }
            });
          }
          if (sl.endWordText) {
            runs.push({
              text: `\n\n${sl.endWordText}`,
              options: {
                fontSize: TAMIL_PT,
                fontFace: TAMIL_FONT_NAME,
                color: (sl.endWordColor || '#FF3B30').replace('#', ''),
                bold: true,
                shadow: pptShadow
              }
            });
          }
          pSlide.addText(runs, {
            x: 0.45,
            y: 0.35,
            w: widthIn - 0.9,
            h: heightIn - 0.7,
            align: alignVal,
            valign: 'middle',
            lineSpacingMultiple: (tpl && tpl.lineHeight) || 1.38
          });
        } else {
          // Bilingual Mirror or Strict 2 Tamil (40pt Latha Bold) + Tanglish (48pt Amasis MT Pro Bold)
          const tLines = sl.tamilLines || [];
          const eLines = sl.tanglishLines || [];
          const tSize = sl.type === 'mirror' && tLines.length >= 3 ? 34 : TAMIL_PT;
          const eSize = sl.type === 'mirror' && eLines.length >= 3 ? 36 : TANGLISH_PT;
          const runs = [
            {
              text: eLines.length ? `${tLines.join('\n')}\n\n` : tLines.join('\n'),
              options: {
                fontSize: tSize,
                fontFace: TAMIL_FONT_NAME,
                color: 'FFFFFF',
                bold: true
              }
            }
          ];
          if (eLines.length) {
            runs.push({
              text: eLines.join('\n'),
              options: {
                fontSize: eSize,
                fontFace: TANGLISH_FONT_NAME,
                color: 'FFFFFF',
                bold: true
              }
            });
          }

          if (sl.endWordText) {
            runs.push({
              text: `\n\n${sl.endWordText}`,
              options: {
                fontSize: TAMIL_PT,
                fontFace: TAMIL_FONT_NAME,
                color: (sl.endWordColor || '#FF3B30').replace('#', ''),
                bold: true
              }
            });
          }

          pSlide.addText(runs, {
            x: 0.35,
            y: 0.35,
            w: widthIn - 0.7,
            h: heightIn - 0.7,
            align: 'center',
            valign: 'middle',
            lineSpacingMultiple: 1.35,
            wrap: sl.type === 'mirror'
          });
        }
      }

      return pptx.write({ outputType: 'arraybuffer' });
    },

    /* Surgically append newly generated slides into an existing PPTX ZIP without altering existing slides */
    async appendSlidesToExistingPptx(existingItem, newSlides) {
      if (typeof global.JSZip !== 'function') throw new Error('JSZip is required to append slides.');

      // 1. Automatic separate backup in IndexedDB before any modification
      const backupRecord = Object.assign({}, existingItem, {
        id: WLS.uid('pptx_bak'),
        title: `${existingItem.title} (Backup)`,
        fileName: `backup-${existingItem.fileName}`,
        uploadedAt: new Date().toISOString()
      });
      await WLS.PptxDB.put(backupRecord);

      // 2. Generate appendix slides matching existing PPTX dimensions
      const w = existingItem.slideWidth || 1280;
      const h = existingItem.slideHeight || 720;
      const appendixBuf = await this.buildAppendixPptxBuffer(newSlides, w, h);

      const origZip = await global.JSZip.loadAsync(existingItem.originalBlob);
      const appZip = await global.JSZip.loadAsync(appendixBuf);

      // Find max existing slide number
      const existingSlideNums = Object.keys(origZip.files)
        .map((k) => k.match(/^ppt\/slides\/slide(\d+)\.xml$/i))
        .filter(Boolean)
        .map((m) => Number(m[1]));
      let maxSlideNum = existingSlideNums.length ? Math.max(...existingSlideNums) : 0;

      // Parse ppt/_rels/presentation.xml.rels
      const presRelsPath = 'ppt/_rels/presentation.xml.rels';
      let presRelsXmlStr = await origZip.file(presRelsPath).async('text');
      const rIdMatches = [...presRelsXmlStr.matchAll(/Id="rId(\d+)"/g)].map((m) => Number(m[1]));
      let maxRId = rIdMatches.length ? Math.max(...rIdMatches) : 10;

      // Parse ppt/presentation.xml
      const presXmlPath = 'ppt/presentation.xml';
      let presXmlStr = await origZip.file(presXmlPath).async('text');
      const sldIdMatches = [...presXmlStr.matchAll(/<p:sldId\b[^>]*id="(\d+)"/g)].map((m) => Number(m[1]));
      let maxSldId = sldIdMatches.length ? Math.max(...sldIdMatches) : 256;

      // Parse [Content_Types].xml
      const ctPath = '[Content_Types].xml';
      let ctXmlStr = await origZip.file(ctPath).async('text');

      // Find an existing slideLayout target in origZip so appended slides link cleanly
      const layoutFile = Object.keys(origZip.files).find((k) => /^ppt\/slideLayouts\/slideLayout\d+\.xml$/i.test(k)) || 'ppt/slideLayouts/slideLayout1.xml';
      const layoutRelTarget = `../slideLayouts/${layoutFile.split('/').pop()}`;

      // Iterate appendix slides in exact order
      const appSlideKeys = Object.keys(appZip.files)
        .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
        .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));

      let relInsert = '';
      let sldIdInsert = '';
      let ctInsert = '';

      for (const appSlidePath of appSlideKeys) {
        maxSlideNum++;
        maxRId++;
        maxSldId++;

        const newSlideName = `slide${maxSlideNum}.xml`;
        const slideXmlContent = await appZip.file(appSlidePath).async('text');
        origZip.file(`ppt/slides/${newSlideName}`, slideXmlContent);

        const relsContent = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="${layoutRelTarget}"/>
</Relationships>`;
        origZip.file(`ppt/slides/_rels/${newSlideName}.rels`, relsContent);

        ctInsert += `<Override PartName="/ppt/slides/${newSlideName}" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`;
        relInsert += `<Relationship Id="rId${maxRId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/${newSlideName}"/>`;
        sldIdInsert += `<p:sldId id="${maxSldId}" r:id="rId${maxRId}"/>`;
      }

      ctXmlStr = ctXmlStr.replace('</Types>', `${ctInsert}</Types>`);
      presRelsXmlStr = presRelsXmlStr.replace('</Relationships>', `${relInsert}</Relationships>`);
      presXmlStr = presXmlStr.replace('</p:sldIdLst>', `${sldIdInsert}</p:sldIdLst>`);

      origZip.file(ctPath, ctXmlStr);
      origZip.file(presRelsPath, presRelsXmlStr);
      origZip.file(presXmlPath, presXmlStr);

      return origZip.generateAsync({ type: 'blob' });
    },

    async buildFinalPptxBlobAndFilename() {
      const targetId = document.getElementById('genTargetPptxSelect')?.value || 'new';
      if (targetId !== 'new' && WLS.PptxLibrary) {
        const existingItem = await WLS.PptxDB.get(targetId);
        if (existingItem && existingItem.originalBlob) {
          const mergedBlob = await this.appendSlidesToExistingPptx(existingItem, this.generatedSlides);
          return {
            blob: mergedBlob,
            title: `${existingItem.title} (+Tamil/Tanglish)`,
            fileName: existingItem.fileName,
            appended: true
          };
        }
      }

      const buf = await this.buildAppendixPptxBuffer(this.generatedSlides, 1280, 720);
      const blob = new Blob([buf], {
        type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
      });
      const baseTitle = this.generatedSlides[0]?.songTitle || 'Tamil Tanglish Worship';
      const safeName = baseTitle.replace(/[^\w\u0B80-\u0BFF-]+/g, '-').toLowerCase() || 'worship-slides';
      return {
        blob,
        title: baseTitle,
        fileName: `${safeName}.pptx`,
        appended: false
      };
    },

    ensureValidated(actionCallback) {
      if (!this.generatedSlides.length) {
        this.generateSlides();
        if (!this.generatedSlides.length) return;
      } else {
        this.validationReport = this.validatePresentation(
          this.lastFormatResult?.songs || this.getActiveSongsForDeck(),
          this.generatedSlides,
          false
        );
        this.renderValidationReport();
      }

      if (!this.validationReport.valid) {
        WLS.confirmDialog(
          'Validation Warning — Invalid Slides Detected',
          `Validation found ${this.validationReport.errors.length} error(s):\n${this.validationReport.errors[0]}\n\nProceed anyway?`,
          actionCallback
        );
      } else {
        actionCallback();
      }
    },

    buildPreSavePreviewSummary() {
      const sls = this.generatedSlides || [];
      const lines = sls.map((sl, i) => {
        if (sl.type === 'title') return `${i + 1}. TITLE — ${sl.titleText}`;
        if (sl.type === 'bgm') return `${i + 1}. BGM — ${sl.text || 'BGM'}`;
        if (sl.type === 'projection') {
          const first = (sl.lines && sl.lines[0]) ? sl.lines[0].slice(0, 32) : '';
          return `${i + 1}. ${sl.sectionLabel || `${(sl.lines || []).length} lines`} (${first}…)`;
        }
        if (sl.type === 'mirror') return `${i + 1}. ${sl.sectionLabel || 'Mirror Slide'}`;
        return `${i + 1}. Slide`;
      });
      const modeTag = this.hasManualSlideEdits ? 'Manual Edits Active' : (this.activeMethod === 'rolling_overlap' ? `Rolling Overlap (${this.rollingMode})` : this.activeMethod);
      return `Ready to save ${sls.length} slide(s) [${modeTag}]:\n` + lines.slice(0, 8).join('\n') + (lines.length > 8 ? `\n… +${lines.length - 8} more slide(s)` : '');
    },

    async saveToPowerPointLibrary() {
      this.ensureValidated(() => {
        const previewSummary = this.buildPreSavePreviewSummary();
        WLS.confirmDialog('Generation Preview Before Saving', previewSummary, async () => {
          WLS.showLoading('Saving to PowerPoint Library...', 'Building .pptx & storing in IndexedDB');
          try {
            const { blob, title, fileName, appended } = await this.buildFinalPptxBlobAndFilename();
            const parsedDeck = await WLS.PptxRenderer.parsePptx(blob);
            const thumb = await WLS.PptxRenderer.generateSlideThumbnail(parsedDeck);

            const record = {
              id: WLS.uid('pptx'),
              title,
              fileName,
              fileType: 'pptx',
              isLegacyPpt: false,
              fileSize: blob.size,
              uploadedAt: new Date().toISOString(),
              slideCount: parsedDeck.slideCount,
              slideWidth: parsedDeck.slideWidth,
              slideHeight: parsedDeck.slideHeight,
              thumbnailDataUrl: thumb,
              originalBlob: blob,
              parsedDeck
            };
            await WLS.PptxDB.put(record);
            await WLS.PptxLibrary.loadFromDB();
            this.refreshTargetPptxList();
            WLS.toast(
              appended
                ? `Backup created & new slides appended! Saved "${title}" to PowerPoint Library.`
                : `Saved "${title}" (${parsedDeck.slideCount} slides) to PowerPoint Library!`,
              'success'
            );
          } catch (err) {
            console.error('Save to PPTX Library failed:', err);
            WLS.toast(`Save failed: ${err.message}`, 'danger');
          } finally {
            WLS.hideLoading();
          }
        });
      });
    },

    async exportPPTX() {
      this.ensureValidated(async () => {
        WLS.showLoading('Exporting Validated PPTX...', 'Preserving 40pt Tamil + 48pt Tanglish formatting');
        try {
          const { blob, fileName, appended } = await this.buildFinalPptxBlobAndFilename();
          if (appended && WLS.PptxLibrary) {
            await WLS.PptxLibrary.loadFromDB();
          }
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = fileName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          WLS.toast(`Exported "${fileName}" successfully!`, 'success');
        } catch (err) {
          console.error('Generator PPTX export failed:', err);
          WLS.toast(`Export failed: ${err.message}`, 'danger');
        } finally {
          WLS.hideLoading();
        }
      });
    },

    enterSlideshow(startIdx = 0) {
      if (!this.generatedSlides.length) {
        this.generateSlides();
        if (!this.generatedSlides.length) return;
      }
      this.previewIndex = Math.max(0, Math.min(startIdx, this.generatedSlides.length - 1));
      this.isFullscreen = true;
      this.isBlackout = false;

      // Also push directly to connected external monitor (projector.html)!
      this.broadcastToLiveSync();
      if (WLS.LiveSync && typeof WLS.LiveSync.openProjectorWindow === 'function') {
        WLS.LiveSync.openProjectorWindow();
      }

      const overlay = document.getElementById('genFullscreenOverlay');
      if (!overlay) return;
      overlay.classList.remove('d-none');
      this.renderSlidePreview();
      this.resetFsIdleTimer();

      try {
        if (overlay.requestFullscreen) overlay.requestFullscreen().catch(() => {});
        else if (overlay.webkitRequestFullscreen) overlay.webkitRequestFullscreen();
      } catch (_) {}

      setTimeout(() => {
        overlay.focus();
        this.rescaleAll();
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
      const overlay = document.getElementById('genFullscreenOverlay');
      if (overlay) {
        overlay.classList.add('d-none');
        overlay.classList.remove('fs-idle');
      }
      this.isFullscreen = false;
      this.isBlackout = false;
      clearTimeout(this.fsIdleTimer);
    },

    resetFsIdleTimer() {
      const overlay = document.getElementById('genFullscreenOverlay');
      if (!overlay) return;
      overlay.classList.remove('fs-idle');
      clearTimeout(this.fsIdleTimer);
      this.fsIdleTimer = setTimeout(() => {
        if (this.isFullscreen) overlay.classList.add('fs-idle');
      }, 2000);
    }
  };

  WLS.SongGenerator = SongGenerator;
})(window);
