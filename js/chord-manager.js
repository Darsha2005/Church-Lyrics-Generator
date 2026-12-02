/* ==========================================================================
   Worship Lyrics Studio — Worship Team Chord Manager (IndexedDB)
   Supports chords above lyrics, accurate chromatic transposition (incl. slash chords)
   and Stage Monitor Lyrics / Chords+Lyrics / Chords-only views without mutating song lyrics.
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});

  const SHARP_SCALE = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const FLAT_SCALE = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const FLAT_KEYS = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm']);

  const ALL_KEYS = [
    'C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B'
  ];

  const NOTE_INDEX = {
    C: 0, 'B#': 0,
    'C#': 1, Db: 1,
    D: 2,
    'D#': 3, Eb: 3,
    E: 4, Fb: 4,
    F: 5, 'E#': 5,
    'F#': 6, Gb: 6,
    G: 7,
    'G#': 8, Ab: 8,
    A: 9,
    'A#': 10, Bb: 10,
    B: 11, Cb: 11
  };

  function transposeNoteToken(note, semitones, useFlat) {
    if (!(note in NOTE_INDEX)) return note;
    const idx = ((NOTE_INDEX[note] + semitones) % 12 + 12) % 12;
    return useFlat ? FLAT_SCALE[idx] : SHARP_SCALE[idx];
  }

  function transposeChordToken(token, semitones, useFlat) {
    const chordRe = /^([A-G][#b]?)(m|maj|min|dim|aug|sus|add)?([0-9]*[#b]?(?:sus[24]?|add[0-9]+|maj[0-9]*|min[0-9]*|dim[0-9]*|aug[0-9]*|m[0-9]*)?)(?:\/([A-G][#b]?))?$/;
    const m = chordRe.exec(token);
    if (!m) return token;
    const root = transposeNoteToken(m[1], semitones, useFlat);
    const qual = m[2] || '';
    const ext = m[3] || '';
    const bass = m[4] ? `/${transposeNoteToken(m[4], semitones, useFlat)}` : '';
    return `${root}${qual}${ext}${bass}`;
  }

  function transposeChordLine(chordLine, semitones, targetKey) {
    if (!semitones || !chordLine) return chordLine || '';
    const useFlat = FLAT_KEYS.has(targetKey || '') || String(targetKey || '').includes('b');
    return String(chordLine).replace(/[A-G][#b]?(?:[a-zA-Z0-9]*)(?:\/[A-G][#b]?)?/g, (match, offset, full) => {
      // Ensure token boundaries (spaces, bars |, brackets, dashes)
      const prev = offset > 0 ? full[offset - 1] : ' ';
      const next = offset + match.length < full.length ? full[offset + match.length] : ' ';
      if (!/[\s|\[\(\-,]/.test(prev) || !/[\s|\]\)\-,]/.test(next)) return match;
      return transposeChordToken(match, semitones, useFlat);
    });
  }

  const ChordManager = {
    chartsBySongId: {},
    selectedSongId: null,

    async init() {
      this.bindEvents();
      await this.loadFromDB();
    },

    bindEvents() {
      document.getElementById('chordSongSelect')?.addEventListener('change', (e) => {
        this.selectedSongId = e.target.value;
        this.loadSongIntoEditor();
      });

      document.getElementById('chordImportSongLyricsBtn')?.addEventListener('click', () => this.importSectionsFromSong());
      document.getElementById('chordAddSectionBtn')?.addEventListener('click', () => this.addCustomSection());
      document.getElementById('chordSaveBtn')?.addEventListener('click', () => this.saveCurrentChart());
      document.getElementById('chordSendStageBtn')?.addEventListener('click', () => this.pushChordsToStage());

      document.getElementById('chordTransposeDownBtn')?.addEventListener('click', () => this.transposeBy(-1));
      document.getElementById('chordTransposeUpBtn')?.addEventListener('click', () => this.transposeBy(1));
      document.getElementById('chordKeySelect')?.addEventListener('change', (e) => this.transposeToKey(e.target.value));

      document.getElementById('chordStageModeSelect')?.addEventListener('change', (e) => {
        this.renderPreview();
        if (WLS.LiveSync) {
          WLS.LiveSync.publishState({
            chordOverlay: Object.assign({}, WLS.LiveSync.state.chordOverlay, {
              showOnStage: e.target.value
            })
          });
        }
      });

      [
        'chordOriginalKeySelect',
        'chordBpmInput',
        'chordTimeSigInput',
        'chordCapoInput',
        'chordCategoryInput',
        'chordArtistInput',
        'chordEnglishLyricsInput',
        'chordProgressionsInput',
        'chordNotesInput'
      ].forEach((id) => {
        document.getElementById(id)?.addEventListener('input', () => this.renderPreview());
        document.getElementById(id)?.addEventListener('change', () => this.renderPreview());
      });
    },

    async loadFromDB() {
      try {
        if (!WLS.AppDB) return;
        const rows = await WLS.AppDB.getAll('chords');
        this.chartsBySongId = {};
        (rows || []).forEach((r) => {
          this.chartsBySongId[r.songId] = r;
        });
      } catch (err) {
        console.warn('ChordManager IndexedDB load failed:', err);
      }

      const songs = WLS.Storage.getSongs();
      if (!this.selectedSongId || !WLS.Storage.getSongById(this.selectedSongId)) {
        this.selectedSongId = songs[0]?.id || null;
      }
      this.render();
    },

    getOrBuildDefaultChart(song) {
      if (!song) return null;
      if (this.chartsBySongId[song.id]) {
        return WLS.clone(this.chartsBySongId[song.id]);
      }
      const sections = (song.stanzas || []).map((st) => {
        const tLines = String(st.tamil || '').split('\n');
        const eLines = String(st.tanglish || '').split('\n');
        const count = Math.max(tLines.length, eLines.length, 1);
        const rows = [];
        for (let i = 0; i < count; i++) {
          rows.push({
            chords: '',
            tamil: tLines[i] || '',
            tanglish: eLines[i] || ''
          });
        }
        return {
          id: WLS.uid('csec'),
          label: st.label || st.type || 'Verse',
          rows,
          notes: ''
        };
      });

      return {
        songId: song.id,
        key: 'G',
        originalKey: 'G',
        bpm: '72',
        timeSig: '4/4',
        capo: 0,
        category: song.category || 'Worship',
        artist: song.author || '',
        englishLyrics: '',
        progressions: 'Intro: G  D/F#  Em7  C\nChorus: G  D  Em7  C',
        instrumentalNotes: '',
        stageMode: 'chords_lyrics',
        sections,
        updatedAt: Date.now()
      };
    },

    currentEditingChart: null,

    loadSongIntoEditor() {
      const song = this.selectedSongId ? WLS.Storage.getSongById(this.selectedSongId) : null;
      if (!song) return;
      this.currentEditingChart = this.getOrBuildDefaultChart(song);

      const setVal = (id, v) => {
        const el = document.getElementById(id);
        if (el) el.value = v ?? '';
      };

      const c = this.currentEditingChart;
      setVal('chordKeySelect', c.key || 'G');
      setVal('chordOriginalKeySelect', c.originalKey || c.key || 'G');
      setVal('chordBpmInput', c.bpm || '72');
      setVal('chordTimeSigInput', c.timeSig || '4/4');
      setVal('chordCapoInput', c.capo ?? 0);
      setVal('chordCategoryInput', c.category || song.category || 'Worship');
      setVal('chordArtistInput', c.artist || song.author || '');
      setVal('chordEnglishLyricsInput', c.englishLyrics || '');
      setVal('chordProgressionsInput', c.progressions || '');
      setVal('chordNotesInput', c.instrumentalNotes || '');
      setVal('chordStageModeSelect', c.stageMode || 'chords_lyrics');

      this.renderSectionsEditor();
      this.renderPreview();
    },

    importSectionsFromSong() {
      const song = this.selectedSongId ? WLS.Storage.getSongById(this.selectedSongId) : null;
      if (!song || !this.currentEditingChart) return;
      this.currentEditingChart.sections = (song.stanzas || []).map((st, sIdx) => {
        const existingSec = this.currentEditingChart.sections?.[sIdx];
        const tLines = String(st.tamil || '').split('\n');
        const eLines = String(st.tanglish || '').split('\n');
        const count = Math.max(tLines.length, eLines.length, 1);
        const rows = [];
        for (let i = 0; i < count; i++) {
          rows.push({
            chords: existingSec?.rows?.[i]?.chords || '',
            tamil: tLines[i] || '',
            tanglish: eLines[i] || ''
          });
        }
        return { id: WLS.uid('csec'), label: st.label || st.type || 'Verse', rows, notes: existingSec?.notes || '' };
      });
      this.renderSectionsEditor();
      this.renderPreview();
      WLS.toast('Synced read-only lyrics lines cleanly from Song Library.', 'info');
    },

    addCustomSection() {
      if (!this.currentEditingChart) return;
      WLS.promptDialog('Add Arrangement Section', 'Section Name (e.g. Intro, Bridge, Outro)', 'Bridge', (name) => {
        this.currentEditingChart.sections.push({
          id: WLS.uid('csec'),
          label: name,
          rows: [{ chords: 'G   D/F#   Em7   C', tamil: '', tanglish: '(Instrumental / Bridge)' }],
          notes: ''
        });
        this.renderSectionsEditor();
        this.renderPreview();
      });
    },

    transposeBy(semitones) {
      if (!this.currentEditingChart) return;
      const curKey = document.getElementById('chordKeySelect')?.value || this.currentEditingChart.key || 'G';
      const curIdx = NOTE_INDEX[curKey] ?? 0;
      const nextIdx = ((curIdx + semitones) % 12 + 12) % 12;
      const useFlat = FLAT_KEYS.has(curKey) || semitones < 0;
      const nextKey = useFlat ? FLAT_SCALE[nextIdx] : SHARP_SCALE[nextIdx];

      this.applySemitoneShift(semitones, nextKey);
      const sel = document.getElementById('chordKeySelect');
      if (sel) sel.value = nextKey;
    },

    transposeToKey(targetKey) {
      if (!this.currentEditingChart || !(targetKey in NOTE_INDEX)) return;
      const curKey = this.currentEditingChart.key || 'G';
      const fromIdx = NOTE_INDEX[curKey] ?? 0;
      const toIdx = NOTE_INDEX[targetKey];
      const delta = ((toIdx - fromIdx) % 12 + 12) % 12;
      if (delta === 0) return;
      this.applySemitoneShift(delta, targetKey);
    },

    applySemitoneShift(semitones, nextKey) {
      const c = this.currentEditingChart;
      if (!c) return;
      c.key = nextKey;
      (c.sections || []).forEach((sec) => {
        (sec.rows || []).forEach((r) => {
          r.chords = transposeChordLine(r.chords, semitones, nextKey);
        });
      });
      const progEl = document.getElementById('chordProgressionsInput');
      if (progEl) {
        progEl.value = progEl.value
          .split('\n')
          .map((line) => transposeChordLine(line, semitones, nextKey))
          .join('\n');
        c.progressions = progEl.value;
      }
      this.renderSectionsEditor();
      this.renderPreview();
      WLS.toast(`Transposed chords to Key of ${nextKey} (lyrics untouched).`, 'success');
    },

    collectFormMetadata() {
      const c = this.currentEditingChart;
      if (!c) return null;
      c.key = document.getElementById('chordKeySelect')?.value || c.key || 'G';
      c.originalKey = document.getElementById('chordOriginalKeySelect')?.value || c.originalKey || c.key;
      c.bpm = document.getElementById('chordBpmInput')?.value.trim() || '';
      c.timeSig = document.getElementById('chordTimeSigInput')?.value.trim() || '4/4';
      c.capo = Number(document.getElementById('chordCapoInput')?.value || 0);
      c.category = document.getElementById('chordCategoryInput')?.value.trim() || 'Worship';
      c.artist = document.getElementById('chordArtistInput')?.value.trim() || '';
      c.englishLyrics = document.getElementById('chordEnglishLyricsInput')?.value || '';
      c.progressions = document.getElementById('chordProgressionsInput')?.value || '';
      c.instrumentalNotes = document.getElementById('chordNotesInput')?.value || '';
      c.stageMode = document.getElementById('chordStageModeSelect')?.value || 'chords_lyrics';
      c.updatedAt = Date.now();
      return c;
    },

    async saveCurrentChart() {
      const c = this.collectFormMetadata();
      if (!c) return;
      this.chartsBySongId[c.songId] = WLS.clone(c);
      if (WLS.AppDB) await WLS.AppDB.put('chords', this.chartsBySongId[c.songId]);
      this.pushChordsToStage(true);
      WLS.toast(`Saved chord chart (${c.key}) to IndexedDB.`, 'success');
    },

    buildChartText(chart, mode = 'chords_lyrics') {
      if (!chart) return '';
      const blocks = [];
      (chart.sections || []).forEach((sec) => {
        const lines = [`[${sec.label}]`];
        (sec.rows || []).forEach((row) => {
          if ((mode === 'chords' || mode === 'chords_lyrics') && row.chords && row.chords.trim()) {
            lines.push(row.chords);
          }
          if (mode === 'lyrics' || mode === 'chords_lyrics') {
            if (row.tamil) lines.push(row.tamil);
            if (row.tanglish) lines.push(row.tanglish);
          }
        });
        if (sec.notes) lines.push(`Note: ${sec.notes}`);
        blocks.push(lines.join('\n'));
      });
      if (chart.progressions && mode !== 'lyrics') {
        blocks.push(`[Chord Sequences]\n${chart.progressions}`);
      }
      if (chart.instrumentalNotes && mode !== 'lyrics') {
        blocks.push(`[Instrumental Notes]\n${chart.instrumentalNotes}`);
      }
      return blocks.join('\n\n');
    },

    pushChordsToStage(silent = false) {
      const c = this.collectFormMetadata();
      if (!c || !WLS.LiveSync) return;
      const chartText = this.buildChartText(c, c.stageMode || 'chords_lyrics');
      WLS.LiveSync.publishState({
        chordOverlay: {
          showOnStage: c.stageMode || 'chords_lyrics',
          key: c.key,
          originalKey: c.originalKey,
          bpm: c.bpm,
          timeSig: c.timeSig,
          capo: c.capo,
          chartText
        }
      });
      if (!silent) WLS.toast(`Sent ${c.key} chord chart to Stage Monitor (${c.stageMode}).`, 'success');
    },

    render() {
      const songs = WLS.Storage.getSongs();
      const sel = document.getElementById('chordSongSelect');
      if (sel) {
        sel.innerHTML = songs
          .map((s) => `<option value="${WLS.escapeHtml(s.id)}" ${s.id === this.selectedSongId ? 'selected' : ''}>${WLS.escapeHtml(s.title)}</option>`)
          .join('');
      }
      ['chordKeySelect', 'chordOriginalKeySelect'].forEach((id) => {
        const kSel = document.getElementById(id);
        if (kSel && !kSel.options.length) {
          kSel.innerHTML = ALL_KEYS.map((k) => `<option value="${k}">${k}</option>`).join('');
        }
      });
      this.loadSongIntoEditor();
    },

    renderSectionsEditor() {
      const box = document.getElementById('chordSectionsEditor');
      const c = this.currentEditingChart;
      if (!box || !c) return;

      box.innerHTML = (c.sections || [])
        .map((sec, sIdx) => {
          const rowsHtml = (sec.rows || [])
            .map((r, rIdx) => `
              <div class="wls-chord-row-edit mb-2 p-2 rounded bg-black border border-secondary-subtle">
                <input type="text" class="form-control form-control-sm font-monospace text-warning bg-dark border-secondary-subtle mb-1 chord-line-inp" data-sec="${sIdx}" data-row="${rIdx}" value="${WLS.escapeHtml(r.chords || '')}" placeholder="Chords above line (e.g. G        D/F#      Em7       C)">
                ${r.tamil ? `<div class="small text-light px-1">${WLS.escapeHtml(r.tamil)}</div>` : ''}
                ${r.tanglish ? `<div class="small text-secondary px-1">${WLS.escapeHtml(r.tanglish)}</div>` : ''}
              </div>
            `)
            .join('');

          return `
            <div class="wls-card mb-2 p-2">
              <div class="d-flex align-items-center justify-content-between mb-2">
                <span class="badge text-bg-warning text-dark">${WLS.escapeHtml(sec.label)}</span>
                <button class="btn btn-outline-danger btn-sm py-0 px-2 chord-del-sec" data-sec="${sIdx}" type="button" title="Remove Section"><i class="bi bi-x-lg"></i></button>
              </div>
              ${rowsHtml}
              <input type="text" class="form-control form-control-sm bg-dark border-secondary-subtle mt-1 chord-sec-notes" data-sec="${sIdx}" value="${WLS.escapeHtml(sec.notes || '')}" placeholder="Section instrumental cue / dynamics...">
            </div>
          `;
        })
        .join('');

      box.querySelectorAll('.chord-line-inp').forEach((inp) => {
        inp.addEventListener('input', () => {
          const s = Number(inp.dataset.sec);
          const r = Number(inp.dataset.row);
          if (c.sections[s] && c.sections[s].rows[r]) {
            c.sections[s].rows[r].chords = inp.value;
            this.renderPreview();
          }
        });
      });

      box.querySelectorAll('.chord-sec-notes').forEach((inp) => {
        inp.addEventListener('input', () => {
          const s = Number(inp.dataset.sec);
          if (c.sections[s]) {
            c.sections[s].notes = inp.value;
            this.renderPreview();
          }
        });
      });

      box.querySelectorAll('.chord-del-sec').forEach((btn) => {
        btn.addEventListener('click', () => {
          c.sections.splice(Number(btn.dataset.sec), 1);
          this.renderSectionsEditor();
          this.renderPreview();
        });
      });
    },

    renderPreview() {
      const pre = document.getElementById('chordPreviewOutput');
      const metaEl = document.getElementById('chordPreviewMeta');
      const c = this.collectFormMetadata();
      if (!pre || !c) return;
      if (metaEl) {
        metaEl.textContent = `Key: ${c.key} (Orig: ${c.originalKey}) • ${c.bpm || '--'} BPM • ${c.timeSig || '4/4'} • Capo ${c.capo || 0}`;
      }
      pre.textContent = this.buildChartText(c, c.stageMode || 'chords_lyrics') || 'Add chords above any lyric line to preview.';
    },

    transposeChordLine
  };

  WLS.ChordManager = ChordManager;
})(window);
