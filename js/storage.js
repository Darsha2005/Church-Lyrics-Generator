/* ==========================================================================
   Worship Lyrics Studio — Storage, State & Slide Division Engine
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});
  const STORAGE_KEY = 'wls_studio_state_v1';

  const DEFAULT_SETTINGS = {
    churchName: 'Grace Sanctuary',
    logo: '',
    resolution: '1920x1080',
    showChurchOnTitle: true,
    includeTitleSlide: true,
    slideLayoutMode: 'cue', // 'cue' (White stanza + Gold 2-line Next Cue) | 'split' (2+2 / 3 / 3+2)
    numberVerses: true,
    nextCueColor: '#FFC000',
    showEndWord: true,
    endWordText: 'END',
    endWordColor: '#FF3B30',
    tamilFont: "'Latha', 'Tamil Sangam MN', 'Noto Sans Tamil', sans-serif",
    tamilFontSize: 40,
    tanglishFont: "'Amasis MT Pro', 'Amasis MT', 'Charter', 'Georgia', 'Noto Serif', serif",
    tanglishFontSize: 48,
    alignment: 'center',
    lineSpacing: 1.5,
    fontWeight: '700',
    textColor: '#FFFFFF',
    defaultBgType: 'black',
    defaultBgValue: '#000000'
  };

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createSeedSongs() {
    const now = new Date();
    const minsAgo = (m) => new Date(now.getTime() - m * 60000).toISOString();

    return [
      {
        id: 'song_seed_0',
        title: 'Unnadhamanavarin — உன்னதமானவரின்',
        author: 'Tamil Christian Worship',
        language: 'bilingual',
        category: 'Worship',
        autoRepeatChorus: true,
        updatedAt: minsAgo(2),
        formatting: {
          tamilFontSize: 40,
          tanglishFontSize: 48,
          lineSpacing: 1.5,
          fontWeight: '700',
          alignment: 'center',
          textColor: '#FFFFFF',
          nextCueColor: '#FFC000',
          slideLayoutMode: 'cue',
          numberVerses: true,
          bgMode: 'black',
          bgValue: '#000000'
        },
        stanzas: [
          {
            id: 'st_0_1',
            type: 'chorus',
            label: 'Chorus',
            tamil: 'உன்னதமானவரின்\nஉயர் மறைவில் வைத்தவரே - 2\nஇதுவரை என்னை கொண்டுவர\nநான் எம்மாத்திரம் - 2',
            tanglish: 'Unnadhamanavarin\nUyar maraivil vaithavare - 2\nIdhuvarai ennai konduvara\nNaan emmaathiram - 2'
          },
          {
            id: 'st_0_2',
            type: 'verse',
            label: 'Verse 1',
            tamil: 'தகப்பன் தன் குழந்தைகளை\nதூக்கி சுமக்குமாபோல் -2\nவரவர பலக்க செய்தீர்\nயேசுரனாய் வளர்த்தீர் -2',
            tanglish: 'Thagappan than kuzhandhaigalai\nThookki sumakkumaapol -2\nVaravara balakka seidheer\nYesuvinai valartheer -2'
          },
          {
            id: 'st_0_3',
            type: 'verse',
            label: 'Verse 2',
            tamil: 'வேண்டியதை அள்ளி தந்தீர்\nமீந்தது இன்னும் உண்டு -2\nபஞ்ச காலம் நானறியேன்\nபோவாசை கான செய்தீர் -2',
            tanglish: 'Vendiyadhai alli thandheer\nMeendhadhu innum undu -2\nPancha kaalam naanariyen\nPovaasai kaana seidheer -2'
          }
        ]
      },
      {
        id: 'song_seed_1',
        title: 'Ennai Kaakum Deivame — என்னைக் காக்கும் தெய்வமே',
        author: 'Traditional Tamil Worship',
        language: 'bilingual',
        category: 'Worship',
        autoRepeatChorus: false,
        updatedAt: minsAgo(15),
        formatting: {
          tamilFontSize: 40,
          tanglishFontSize: 48,
          lineSpacing: 1.5,
          fontWeight: '700',
          alignment: 'center',
          textColor: '#FFFFFF',
          bgMode: 'black',
          bgValue: '#000000'
        },
        stanzas: [
          {
            id: 'st_1_1',
            type: 'chorus',
            label: 'Chorus',
            tamil: 'என்னைக் காக்கும் தெய்வமே\nஎன்றும் வாழும் இயேசுவே\nஉம்மைப் பாடிப் போற்றுவேன்\nஉயிருள்ள நாளெல்லாம்',
            tanglish: 'Ennai kaakum Deivame\nEndrum vaazhum Yesuve\nUmmai paadi potruven\nUyirulla naalellaam'
          },
          {
            id: 'st_1_2',
            type: 'verse',
            label: 'Verse 1',
            tamil: 'கண்ணின் மணிபோல் காத்தீரே\nகரம்பிடித்து நடத்தினீரே\nதாயைப் போல தேற்றினீரே\nதந்தை போல சுமந்தீரே\nஉம் அன்பிற்கு ஈடேதுமில்லை',
            tanglish: 'Kannin manipol kaatheere\nKarampidithu nadathineere\nThaayai pola thetrineere\nThanthai pola sumantheere\nUm anbirku eedethumillai'
          },
          {
            id: 'st_1_3',
            type: 'chorus',
            label: 'Chorus (Repeat)',
            tamil: 'என்னைக் காக்கும் தெய்வமே\nஎன்றும் வாழும் இயேசுவே\nஉம்மைப் பாடிப் போற்றுவேன்\nஉயிருள்ள நாளெல்லாம்',
            tanglish: 'Ennai kaakum Deivame\nEndrum vaazhum Yesuve\nUmmai paadi potruven\nUyirulla naalellaam'
          },
          {
            id: 'st_1_4',
            type: 'verse',
            label: 'Verse 2',
            tamil: 'இருளின் பள்ளத்தாக்கினிலே\nஒளியாய் வந்து தோன்றினீரே\nஎன்றென்றும் உம்மையே நம்புவேன்',
            tanglish: 'Irulin pallathakkinile\nOliyaai vanthu thondrineere\nEndrendrum ummaiye nambuven'
          }
        ]
      },
      {
        id: 'song_seed_2',
        title: 'Aaradhanai Nayagare — ஆராதனை நாயகரே',
        author: 'Sanctuary Praise',
        language: 'bilingual',
        category: 'Praise',
        autoRepeatChorus: true,
        updatedAt: minsAgo(45),
        formatting: {
          tamilFontSize: 40,
          tanglishFontSize: 48,
          lineSpacing: 1.5,
          fontWeight: '700',
          alignment: 'center',
          textColor: '#FFFFFF',
          bgMode: 'black',
          bgValue: '#000000'
        },
        stanzas: [
          {
            id: 'st_2_1',
            type: 'chorus',
            label: 'Chorus',
            tamil: 'ஆராதனை ஆராதனை\nஆண்டவரே உமக்கு ஆராதனை\nதுதியும் கனமும் மகிமையுமே\nதூயவரே உமக்கே சொந்தம்',
            tanglish: 'Aaradhanai Aaradhanai\nAandavare umakku aaradhanai\nThuthiyum kanamum magimaiyume\nThooyavare umakke sontham'
          },
          {
            id: 'st_2_2',
            type: 'verse',
            label: 'Verse 1',
            tamil: 'வானமும் பூமியும் படைத்தவரே\nவல்லமை நிறைந்த ராஜாவே\nஉம் நாமம் உயர்த்திப் பாடுகிறோம்',
            tanglish: 'Vaanamum boomiyum padaithavare\nVallamai niraintha Raajaave\nUm naamam uyarthi paadugirom'
          },
          {
            id: 'st_2_3',
            type: 'verse',
            label: 'Verse 2',
            tamil: 'கிருபையும் இரக்கமும் நிறைந்தவரே\nதலைமுறை தோறும் காப்பவரே\nநன்றியோடு உம்மைத் துதிக்கிறோம்\nஎங்கள் ஜீவன் உள்ளவரை',
            tanglish: 'Kirubaiyum irakkamum nirainthavare\nThalaimurai thorum kaappavare\nNandriyodu ummai thuthikkirom\nEngal jeevan ullavarai'
          }
        ]
      },
      {
        id: 'song_seed_3',
        title: 'Kirubaiyin Vasal — கிருபையின் வாசல்',
        author: 'Grace Choir',
        language: 'bilingual',
        category: 'Opening',
        autoRepeatChorus: false,
        updatedAt: minsAgo(120),
        formatting: {
          tamilFontSize: 40,
          tanglishFontSize: 48,
          lineSpacing: 1.5,
          fontWeight: '700',
          alignment: 'center',
          textColor: '#FFFFFF',
          bgMode: 'black',
          bgValue: '#000000'
        },
        stanzas: [
          {
            id: 'st_3_1',
            type: 'verse',
            label: 'Verse 1',
            tamil: 'கிருபையின் வாசல் திறந்ததே\nகர்த்தரின் பிரசன்னம் இறங்குதே\nஆவியானவர் அசைவாடுகிறாரே',
            tanglish: 'Kirubaiyin vaasal thiranthathe\nKartharin prasannam iranguthe\nAaviyaanavar asaivaadugiraare'
          },
          {
            id: 'st_3_2',
            type: 'chorus',
            label: 'Chorus',
            tamil: 'பரிசுத்தரே பரிசுத்தரே\nபரலோக தேவனே பரிசுத்தரே\nஉம் மகிமையால் எங்களை நிரப்பிடுமே\nஉம் சமுகத்தில் மகிழ்ந்திடுவோம்',
            tanglish: 'Parisuthare Parisuthare\nParaloga Devane Parisuthare\nUm magimaiyaal engalai nirappidume\nUm samugathil magizhnthiduvom'
          }
        ]
      },
      {
        id: 'song_seed_4',
        title: 'Yesuvin Naamam — இயேசுவின் நாமம்',
        author: 'Hymns Collection',
        language: 'tamil',
        category: 'Communion',
        autoRepeatChorus: true,
        updatedAt: minsAgo(260),
        formatting: {
          tamilFontSize: 40,
          tanglishFontSize: 48,
          lineSpacing: 1.5,
          fontWeight: '700',
          alignment: 'center',
          textColor: '#FFFFFF',
          bgMode: 'black',
          bgValue: '#000000'
        },
        stanzas: [
          {
            id: 'st_4_1',
            type: 'chorus',
            label: 'Chorus',
            tamil: 'இயேசுவின் நாமம் இனிமையான நாமம்\nபாவத்தைப் போக்கும் பரிசுத்த நாமம்\nஅடைக்கலம் தரும் அற்புத நாமம்',
            tanglish: ''
          },
          {
            id: 'st_4_2',
            type: 'verse',
            label: 'Verse 1',
            tamil: 'கல்வாரி மலையில் ஜீவன் தந்தாரே\nகண்ணீர் யாவையும் துடைத்திட்டாரே\nநித்திய ஜீவனை ஈந்திட்டாரே\nநன்றி பலிகள் செலுத்திடுவோம்',
            tanglish: ''
          }
        ]
      },
      {
        id: 'song_seed_5',
        title: 'Ummai Nambiyirukkindren',
        author: 'Youth Worship Team',
        language: 'tanglish',
        category: 'Thanksgiving',
        autoRepeatChorus: false,
        updatedAt: minsAgo(400),
        formatting: {
          tamilFontSize: 40,
          tanglishFontSize: 48,
          lineSpacing: 1.5,
          fontWeight: '700',
          alignment: 'center',
          textColor: '#FFFFFF',
          bgMode: 'black',
          bgValue: '#000000'
        },
        stanzas: [
          {
            id: 'st_5_1',
            type: 'verse',
            label: 'Verse 1',
            tamil: '',
            tanglish: 'Ummai nambiyirukkindren Yesuve\nEn belanum kedagamum neere\nKaalai thorum um kirubai pudhithaanadhe\nEndrum ummaiye aaraadhippen'
          },
          {
            id: 'st_5_2',
            type: 'chorus',
            label: 'Chorus',
            tamil: '',
            tanglish: 'Hallelujah Hallelujah\nUm anbu endrum maaradhadhu\nHallelujah Hallelujah\nUm vaarthai endrum nilaiththirukkum'
          }
        ]
      }
    ];
  }

  function createDefaultState() {
    const songs = createSeedSongs();
    const now = new Date().toISOString();
    const projects = [
      {
        id: 'proj_sunday_morning',
        name: 'Sunday Morning Worship',
        songIds: ['song_seed_0', 'song_seed_3', 'song_seed_2', 'song_seed_1'],
        languageMode: 'tamil',
        bgOverrideMode: 'black',
        bgOverrideValue: '#000000',
        updatedAt: now
      },
      {
        id: 'proj_evening_prayer',
        name: 'Evening Prayer & Praise',
        songIds: ['song_seed_5', 'song_seed_4'],
        languageMode: 'both',
        bgOverrideMode: 'preset',
        bgOverrideValue: 'assets/images/bg-midnight-aurora.svg',
        updatedAt: new Date(Date.now() - 86400000).toISOString()
      }
    ];

    return {
      version: 2,
      settings: clone(DEFAULT_SETTINGS),
      songs,
      projects,
      activeProjectId: projects[0].id,
      activeSongId: songs[0].id
    };
  }

  // Normalize song object safely
  function normalizeSong(raw) {
    const base = {
      id: raw.id || uid('song'),
      title: String(raw.title || 'Untitled Song').trim() || 'Untitled Song',
      author: String(raw.author || ''),
      language: ['tamil', 'tanglish', 'bilingual'].includes(raw.language) ? raw.language : 'bilingual',
      category: raw.category || 'Worship',
      favorite: Boolean(raw.favorite),
      tags: Array.isArray(raw.tags) ? raw.tags.map((t) => String(t).trim()).filter(Boolean) : [],
      autoRepeatChorus: Boolean(raw.autoRepeatChorus),
      updatedAt: raw.updatedAt || new Date().toISOString(),
      formatting: Object.assign(
        {
          tamilFontSize: DEFAULT_SETTINGS.tamilFontSize,
          tanglishFontSize: DEFAULT_SETTINGS.tanglishFontSize,
          lineSpacing: DEFAULT_SETTINGS.lineSpacing,
          fontWeight: '700',
          alignment: 'center',
          textColor: '#FFFFFF',
          nextCueColor: DEFAULT_SETTINGS.nextCueColor,
          showEndWord: DEFAULT_SETTINGS.showEndWord,
          endWordText: DEFAULT_SETTINGS.endWordText,
          endWordColor: DEFAULT_SETTINGS.endWordColor,
          slideLayoutMode: DEFAULT_SETTINGS.slideLayoutMode,
          numberVerses: DEFAULT_SETTINGS.numberVerses,
          bgMode: 'black',
          bgValue: '#000000'
        },
        raw.formatting || {}
      ),
      stanzas: Array.isArray(raw.stanzas) && raw.stanzas.length
        ? raw.stanzas.map((st, idx) => ({
            id: st.id || uid('st'),
            type: st.type || 'verse',
            label: st.label || `Verse ${idx + 1}`,
            tamil: String(st.tamil || ''),
            tanglish: String(st.tanglish || '')
          }))
        : [
            {
              id: uid('st'),
              type: 'verse',
              label: 'Verse 1',
              tamil: '',
              tanglish: ''
            }
          ]
    };
    return base;
  }

  // Storage Manager
  const Storage = {
    state: null,

    init() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          this.state = this.migrateAndValidate(parsed);
        } else {
          this.state = createDefaultState();
          this.saveNow();
        }
      } catch (err) {
        console.warn('LocalStorage read failed, initializing fresh state:', err);
        this.state = createDefaultState();
      }
      return this.state;
    },

    migrateAndValidate(parsed) {
      const defaults = createDefaultState();
      const settings = Object.assign({}, DEFAULT_SETTINGS, parsed.settings || {});
      let songs = Array.isArray(parsed.songs) && parsed.songs.length
        ? parsed.songs.map(normalizeSong)
        : defaults.songs;
      let projects = Array.isArray(parsed.projects) && parsed.projects.length
        ? parsed.projects.map((p) => ({
            id: p.id || uid('proj'),
            name: String(p.name || 'Untitled Project'),
            songIds: Array.isArray(p.songIds) ? p.songIds : [],
            languageMode: ['tamil', 'tanglish', 'both'].includes(p.languageMode) ? p.languageMode : 'tamil',
            bgOverrideMode: p.bgOverrideMode || 'black',
            bgOverrideValue: p.bgOverrideValue || '#000000',
            updatedAt: p.updatedAt || new Date().toISOString()
          }))
        : defaults.projects;

      // Upgrade v1 -> v2 smoothly by adding the sample Cue-format song without overwriting user edits
      if ((parsed.version || 1) < 2 && !songs.some((s) => s.id === 'song_seed_0')) {
        const seed0 = defaults.songs.find((s) => s.id === 'song_seed_0');
        if (seed0) {
          songs.unshift(seed0);
          const sunday = projects.find((p) => p.id === 'proj_sunday_morning');
          if (sunday && !sunday.songIds.includes('song_seed_0')) {
            sunday.songIds.unshift('song_seed_0');
          }
        }
      }

      const activeProjectId = projects.some((p) => p.id === parsed.activeProjectId)
        ? parsed.activeProjectId
        : projects[0].id;
      const activeSongId = songs.some((s) => s.id === parsed.activeSongId)
        ? parsed.activeSongId
        : songs[0].id;

      return {
        version: 2,
        settings,
        songs,
        projects,
        activeProjectId,
        activeSongId
      };
    },

    saveNow() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
        if (typeof WLS.markSaved === 'function') WLS.markSaved();
        return true;
      } catch (err) {
        console.error('LocalStorage save failed:', err);
        if (typeof WLS.toast === 'function') {
          WLS.toast('Storage quota exceeded. Consider exporting a backup or using smaller images.', 'danger');
        }
        return false;
      }
    },

    getSettings() {
      return this.state.settings;
    },

    updateSettings(patch) {
      this.state.settings = Object.assign({}, this.state.settings, patch);
      this.saveNow();
      return this.state.settings;
    },

    resetSettings() {
      this.state.settings = clone(DEFAULT_SETTINGS);
      this.saveNow();
      return this.state.settings;
    },

    getSongs() {
      return this.state.songs;
    },

    getSongById(id) {
      return this.state.songs.find((s) => s.id === id) || null;
    },

    createSong(partial = {}) {
      const settings = this.getSettings();
      const newSong = normalizeSong(
        Object.assign(
          {
            id: uid('song'),
            title: 'New Worship Song',
            language: 'bilingual',
            category: 'Worship',
            autoRepeatChorus: false,
            updatedAt: new Date().toISOString(),
            formatting: {
              tamilFontSize: settings.tamilFontSize,
              tanglishFontSize: settings.tanglishFontSize,
              lineSpacing: settings.lineSpacing,
              fontWeight: settings.fontWeight,
              alignment: settings.alignment,
              textColor: settings.textColor,
              bgMode: settings.defaultBgType,
              bgValue: settings.defaultBgValue
            }
          },
          partial
        )
      );
      this.state.songs.unshift(newSong);
      this.state.activeSongId = newSong.id;
      this.saveNow();
      return newSong;
    },

    updateSong(id, updater) {
      const idx = this.state.songs.findIndex((s) => s.id === id);
      if (idx === -1) return null;
      const current = this.state.songs[idx];
      const next = typeof updater === 'function' ? updater(clone(current)) : Object.assign({}, current, updater);
      next.updatedAt = new Date().toISOString();
      this.state.songs[idx] = normalizeSong(next);
      this.saveNow();
      return this.state.songs[idx];
    },

    duplicateSong(id) {
      const orig = this.getSongById(id);
      if (!orig) return null;
      const copy = clone(orig);
      copy.id = uid('song');
      copy.title = `${orig.title} (Copy)`;
      copy.updatedAt = new Date().toISOString();
      copy.stanzas = copy.stanzas.map((st) => Object.assign({}, st, { id: uid('st') }));
      this.state.songs.unshift(copy);
      this.saveNow();
      return copy;
    },

    deleteSong(id) {
      this.state.songs = this.state.songs.filter((s) => s.id !== id);
      this.state.projects.forEach((p) => {
        p.songIds = p.songIds.filter((sid) => sid !== id);
      });
      if (this.state.activeSongId === id) {
        this.state.activeSongId = this.state.songs[0] ? this.state.songs[0].id : null;
      }
      this.saveNow();
    },

    getProjects() {
      return this.state.projects;
    },

    getProjectById(id) {
      return this.state.projects.find((p) => p.id === id) || null;
    },

    getActiveProject() {
      return this.getProjectById(this.state.activeProjectId) || this.state.projects[0] || null;
    },

    setActiveProject(id) {
      if (this.getProjectById(id)) {
        this.state.activeProjectId = id;
        this.saveNow();
      }
    },

    createProject(name) {
      const proj = {
        id: uid('proj'),
        name: String(name || 'New Presentation').trim() || 'New Presentation',
        songIds: [],
        languageMode: 'tamil',
        bgOverrideMode: 'black',
        bgOverrideValue: '#000000',
        updatedAt: new Date().toISOString()
      };
      this.state.projects.unshift(proj);
      this.state.activeProjectId = proj.id;
      this.saveNow();
      return proj;
    },

    updateProject(id, patch) {
      const proj = this.getProjectById(id);
      if (!proj) return null;
      Object.assign(proj, patch, { updatedAt: new Date().toISOString() });
      this.saveNow();
      return proj;
    },

    duplicateProject(id) {
      const orig = this.getProjectById(id);
      if (!orig) return null;
      const copy = clone(orig);
      copy.id = uid('proj');
      copy.name = `${orig.name} (Copy)`;
      copy.updatedAt = new Date().toISOString();
      this.state.projects.unshift(copy);
      this.saveNow();
      return copy;
    },

    deleteProject(id) {
      if (this.state.projects.length <= 1) {
        return false;
      }
      this.state.projects = this.state.projects.filter((p) => p.id !== id);
      if (this.state.activeProjectId === id) {
        this.state.activeProjectId = this.state.projects[0].id;
      }
      this.saveNow();
      return true;
    },

    exportFullBackup() {
      return JSON.stringify(
        {
          app: 'Worship Lyrics Studio',
          exportedAt: new Date().toISOString(),
          data: this.state
        },
        null,
        2
      );
    },

    importFullBackup(jsonObj) {
      const payload = jsonObj && jsonObj.data ? jsonObj.data : jsonObj;
      if (!payload || (!Array.isArray(payload.songs) && !Array.isArray(payload.projects))) {
        throw new Error('Invalid Worship Lyrics Studio backup file.');
      }
      this.state = this.migrateAndValidate(payload);
      this.saveNow();
      return this.state;
    }
  };

  /* ========================================================================
     Slide Division & Formatting Engine (WLS.Formatter)
     Rules:
       - Tamil: Latha Bold, 40px, Center alignment
       - Tanglish: Amasis MT Pro Bold (fallback), 48px, Center alignment
       - Line spacing: 1.5
       - 4-line stanza -> 2 + 2
       - 3-line stanza -> 3
       - 5-line stanza -> 3 + 2
       - Never cut a lyric line in the middle
       - Preserve chorus repetitions
       - Keep song title separate from lyrics
     ======================================================================== */
  const Formatter = {
    splitLinesIntoSlideChunks(rawText) {
      const lines = String(rawText || '')
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0);

      if (lines.length === 0) return [];
      if (lines.length <= 3) return [lines];
      if (lines.length === 4) return [lines.slice(0, 2), lines.slice(2, 4)];
      if (lines.length === 5) return [lines.slice(0, 3), lines.slice(3, 5)];

      // For stanzas > 5 lines, partition cleanly into groups of 3 and 2 without 1-line orphans
      const chunks = [];
      let remaining = lines.slice();
      while (remaining.length > 0) {
        if (remaining.length === 4) {
          chunks.push(remaining.slice(0, 2), remaining.slice(2, 4));
          break;
        }
        if (remaining.length === 5) {
          chunks.push(remaining.slice(0, 3), remaining.slice(3, 5));
          break;
        }
        if (remaining.length <= 3) {
          chunks.push(remaining);
          break;
        }
        chunks.push(remaining.slice(0, 3));
        remaining = remaining.slice(3);
      }
      return chunks;
    },

    describeDivision(rawText, layoutMode = 'cue') {
      const chunks = layoutMode === 'cue'
        ? this.splitCueChunks(rawText)
        : this.splitLinesIntoSlideChunks(rawText);
      if (chunks.length === 0) return '0 lines';
      const total = chunks.reduce((sum, c) => sum + c.length, 0);
      if (chunks.length === 1) {
        return layoutMode === 'cue'
          ? `${total} line${total > 1 ? 's' : ''} + 2-line cue`
          : `${total} line${total > 1 ? 's' : ''} → 1 slide`;
      }
      return `${total} lines → ${chunks.map((c) => c.length).join('+')} (${chunks.length} slides)`;
    },

    expandStanzasWithChorus(song) {
      const stanzas = song.stanzas || [];
      if (!song.autoRepeatChorus) return stanzas;

      const primaryChorus = stanzas.find((s) => s.type === 'chorus');
      if (!primaryChorus) return stanzas;

      const expanded = [];
      for (let i = 0; i < stanzas.length; i++) {
        const cur = stanzas[i];
        expanded.push(cur);
        const next = stanzas[i + 1];
        if (cur.type === 'verse' && (!next || next.type !== 'chorus')) {
          expanded.push({
            id: `${primaryChorus.id}_rep_${i}`,
            type: 'chorus',
            label: `${primaryChorus.label || 'Chorus'} (Repeat)`,
            tamil: primaryChorus.tamil,
            tanglish: primaryChorus.tanglish
          });
        }
      }
      return expanded;
    },

    resolveBackground(song, settings, projectOverride = null) {
      // Project override takes precedence when in Presentation Studio
      if (projectOverride && projectOverride.mode && projectOverride.mode !== 'song') {
        if (projectOverride.mode === 'black') {
          return { type: 'color', value: '#000000' };
        }
        if (projectOverride.mode === 'preset' || projectOverride.mode === 'custom-image') {
          return { type: 'image', value: projectOverride.value };
        }
        if (projectOverride.mode === 'custom-color') {
          return { type: 'color', value: projectOverride.value || '#000000' };
        }
      }

      const fmt = song.formatting || {};
      const bgMode = fmt.bgMode || 'black';

      if (bgMode === 'black') return { type: 'color', value: '#000000' };
      if (bgMode === 'custom-color') return { type: 'color', value: fmt.bgValue || '#000000' };
      if (bgMode === 'custom-image' || (typeof bgMode === 'string' && bgMode.startsWith('assets/'))) {
        return { type: 'image', value: bgMode.startsWith('assets/') ? bgMode : fmt.bgValue };
      }
      if (bgMode === 'church') {
        if (settings.defaultBgType === 'black') return { type: 'color', value: '#000000' };
        if (settings.defaultBgType === 'custom-color') return { type: 'color', value: settings.defaultBgValue || '#000000' };
        if (settings.defaultBgType === 'preset' || settings.defaultBgType === 'custom-image' || String(settings.defaultBgType).startsWith('assets/')) {
          return { type: 'image', value: settings.defaultBgValue };
        }
      }
      if (fmt.bgValue && fmt.bgValue.startsWith('data:image')) {
        return { type: 'image', value: fmt.bgValue };
      }
      return { type: 'color', value: '#000000' };
    },

    getRawLines(rawText) {
      return String(rawText || '')
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0);
    },

    splitCueChunks(rawText) {
      const lines = this.getRawLines(rawText);
      if (lines.length === 0) return [];
      if (lines.length <= 4) return [lines];
      return this.splitLinesIntoSlideChunks(rawText);
    },

    buildTrackSlides(song, stanzas, track, styleObj, layoutMode, numberVerses) {
      const blocks = [];
      let verseNum = 0;

      stanzas.forEach((stanza) => {
        const text = track === 'tamil' ? stanza.tamil : stanza.tanglish;
        const chunks = layoutMode === 'cue'
          ? this.splitCueChunks(text)
          : this.splitLinesIntoSlideChunks(text);

        if (!chunks.length) return;
        if (stanza.type === 'verse') verseNum++;

        chunks.forEach((rawLines, cIdx) => {
          const displayLines = rawLines.slice();
          if (
            layoutMode === 'cue' &&
            numberVerses &&
            stanza.type === 'verse' &&
            cIdx === 0 &&
            displayLines.length > 0 &&
            !/^\d+\./.test(displayLines[0])
          ) {
            displayLines[0] = `${verseNum}.${displayLines[0]}`;
          }

          blocks.push({
            id: `${song.id}_${stanza.id}_${track}_${cIdx}`,
            songId: song.id,
            songTitle: song.title,
            type: 'lyric',
            stanzaType: stanza.type,
            track,
            sectionLabel: chunks.length > 1
              ? `${stanza.label || stanza.type} (${cIdx + 1}/${chunks.length})`
              : (stanza.label || stanza.type),
            rawLines,
            lines: displayLines,
            text: displayLines.join('\n'),
            nextCueLines: [],
            nextCueText: '',
            style: styleObj
          });
        });
      });

      if (layoutMode === 'cue' && blocks.length > 0) {
        const chorusBlock = blocks.find((b) => b.stanzaType === 'chorus');
        for (let i = 0; i < blocks.length; i++) {
          let cueSource = null;
          if (i + 1 < blocks.length) {
            cueSource = blocks[i + 1].rawLines;
          } else if (chorusBlock && blocks[i].stanzaType !== 'chorus') {
            cueSource = chorusBlock.rawLines;
          }
          if (cueSource && cueSource.length) {
            const cueLines = cueSource.slice(0, 2);
            blocks[i].nextCueLines = cueLines;
            blocks[i].nextCueText = cueLines.join('\n');
          }
        }
      }

      return blocks;
    },

    buildSongSlides(song, settings, trackMode = 'tamil', projectOverride = null) {
      if (!song) return [];
      const fmt = song.formatting || {};
      const bg = this.resolveBackground(song, settings, projectOverride);
      const layoutMode = fmt.slideLayoutMode || settings.slideLayoutMode || 'cue';
      const numberVerses = fmt.numberVerses !== undefined ? Boolean(fmt.numberVerses) : Boolean(settings.numberVerses);
      const includeTitleSlide = settings.includeTitleSlide !== false;

      const commonStyle = {
        lineSpacing: Number(fmt.lineSpacing || settings.lineSpacing || 1.5),
        fontWeight: fmt.fontWeight || settings.fontWeight || '700',
        alignment: fmt.alignment || settings.alignment || 'center',
        valign: fmt.valign || 'center',
        textShadow: fmt.textShadow !== false,
        letterSpacing: Number(fmt.letterSpacing || 0),
        textTransform: fmt.textTransform || 'none',
        textColor: fmt.textColor || settings.textColor || '#FFFFFF',
        nextCueColor: fmt.nextCueColor || settings.nextCueColor || '#FFC000',
        showEndWord: fmt.showEndWord !== undefined ? Boolean(fmt.showEndWord) : (settings.showEndWord !== false),
        endWordText: fmt.endWordText !== undefined ? String(fmt.endWordText) : (settings.endWordText || 'END'),
        endWordColor: fmt.endWordColor || settings.endWordColor || '#FF3B30',
        bg
      };

      const tamilStyle = Object.assign({}, commonStyle, {
        fontFamily: fmt.tamilFont || settings.tamilFont || DEFAULT_SETTINGS.tamilFont,
        fontSize: Number(fmt.tamilFontSize || settings.tamilFontSize || 40)
      });

      const tanglishStyle = Object.assign({}, commonStyle, {
        fontFamily: fmt.tanglishFont || settings.tanglishFont || DEFAULT_SETTINGS.tanglishFont,
        fontSize: Number(fmt.tanglishFontSize || settings.tanglishFontSize || 48)
      });

      const slides = [];

      // 1. Dedicated Title Slide (always separate from lyrics)
      if (includeTitleSlide) {
        slides.push({
          id: `${song.id}_title`,
          songId: song.id,
          songTitle: song.title,
          type: 'title',
          track: song.language === 'tanglish' ? 'tanglish' : 'tamil',
          sectionLabel: 'Title Slide',
          titleText: layoutMode === 'pair2x2' ? `SONG: ${song.title}` : song.title,
          subtitleText: layoutMode === 'pair2x2' ? '' : (song.author || song.category || ''),
          churchTag: layoutMode === 'pair2x2' ? '' : (settings.showChurchOnTitle ? settings.churchName : ''),
          text: song.title,
          nextCueText: '',
          style: song.language === 'tanglish' ? tanglishStyle : tamilStyle
        });
      }

      // 2. Lyric Slides
      const stanzas = this.expandStanzasWithChorus(song);

      if (layoutMode === 'pair2x2') {
        // Strict 2 Tamil + 2 Tanglish lines together on every lyric slide
        let carry = null;
        stanzas.forEach((stanza, sIdx) => {
          const tLines = this.getRawLines(stanza.tamil);
          const eLines = this.getRawLines(stanza.tanglish);
          const pairs = [];
          const count = Math.max(tLines.length, eLines.length);
          for (let i = 0; i < count; i++) {
            pairs.push({ t: tLines[i] || '', e: eLines[i] || '' });
          }
          const pool = carry ? [carry, ...pairs] : pairs;
          carry = null;
          for (let i = 0; i < pool.length; i += 2) {
            if (i + 1 < pool.length) {
              slides.push({
                id: `${song.id}_${stanza.id}_2x2_${i}`,
                songId: song.id,
                songTitle: song.title,
                type: 'lyric2x2',
                stanzaType: stanza.type,
                track: 'both',
                sectionLabel: `${stanza.label || stanza.type} (2+2)`,
                text: `${pool[i].t}\n${pool[i + 1].t}`,
                nextCueText: `${pool[i].e}\n${pool[i + 1].e}`,
                style: tamilStyle,
                tanglishStyle
              });
            } else {
              carry = pool[i];
            }
          }
        });
        if (carry) {
          slides.push({
            id: `${song.id}_2x2_last`,
            songId: song.id,
            songTitle: song.title,
            type: 'lyric2x2',
            track: 'both',
            sectionLabel: 'Final Line (Needs Pair)',
            text: carry.t,
            nextCueText: carry.e,
            style: tamilStyle,
            tanglishStyle
          });
        }
        if (commonStyle.showEndWord && commonStyle.endWordText.trim() && slides.length > 0) {
          const lastSlide = slides[slides.length - 1];
          if (lastSlide.type !== 'title') {
            lastSlide.endWordText = commonStyle.endWordText.trim();
            lastSlide.endWordColor = commonStyle.endWordColor;
          }
        }
        return slides;
      }

      const tamilSlides = this.buildTrackSlides(song, stanzas, 'tamil', tamilStyle, layoutMode, numberVerses);
      const tanglishSlides = this.buildTrackSlides(song, stanzas, 'tanglish', tanglishStyle, layoutMode, numberVerses);

      if (commonStyle.showEndWord && commonStyle.endWordText.trim()) {
        if (tamilSlides.length > 0) {
          tamilSlides[tamilSlides.length - 1].endWordText = commonStyle.endWordText.trim();
          tamilSlides[tamilSlides.length - 1].endWordColor = commonStyle.endWordColor;
        }
        if (tanglishSlides.length > 0) {
          tanglishSlides[tanglishSlides.length - 1].endWordText = commonStyle.endWordText.trim();
          tanglishSlides[tanglishSlides.length - 1].endWordColor = commonStyle.endWordColor;
        }
      }

      if (trackMode === 'tamil') {
        slides.push(...(tamilSlides.length ? tamilSlides : tanglishSlides));
      } else if (trackMode === 'tanglish') {
        slides.push(...(tanglishSlides.length ? tanglishSlides : tamilSlides));
      } else {
        // 'both': interleave Tamil and Tanglish slides in order
        const maxLen = Math.max(tamilSlides.length, tanglishSlides.length);
        for (let i = 0; i < maxLen; i++) {
          if (tamilSlides[i]) slides.push(tamilSlides[i]);
          if (tanglishSlides[i]) slides.push(tanglishSlides[i]);
        }
      }

      return slides;
    },

    buildProjectSlides(project, state) {
      if (!project) return [];
      const settings = state.settings;
      const override = {
        mode: project.bgOverrideMode || 'black',
        value: project.bgOverrideValue || '#000000'
      };
      const allSlides = [];
      (project.songIds || []).forEach((songId) => {
        let song = state.songs.find((s) => s.id === songId);
        if (!song) return;
        if (project.layoutOverride && project.layoutOverride !== 'song') {
          song = Object.assign({}, song, {
            formatting: Object.assign({}, song.formatting || {}, { slideLayoutMode: project.layoutOverride })
          });
        }
        const songSlides = this.buildSongSlides(song, settings, project.languageMode || 'tamil', override);
        allSlides.push(...songSlides);
      });
      return allSlides;
    },

    /* Render a slide object into an HTML element containing a 1280x720 virtual canvas */
    renderSlideToContainer(containerEl, slide, modeOrBool = false, options = {}) {
      if (!containerEl) return;
      containerEl.innerHTML = '';

      const rawMode = typeof modeOrBool === 'string' ? modeOrBool : (modeOrBool ? 'blackout' : 'live');
      const mode = rawMode === 'blank' ? 'blackout' : rawMode;
      const fontZoom = Number(options.fontZoom || 1);
      const customScrim = options.bgScrim !== undefined ? options.bgScrim : 0.35;

      const virtual = document.createElement('div');
      virtual.className = 'wls-virtual-slide';

      if (mode === 'blackout' || (!slide && mode === 'live')) {
        virtual.style.backgroundColor = '#000000';
        containerEl.appendChild(virtual);
        this.scaleVirtualSlide(containerEl);
        return;
      }

      const style = (slide && slide.style) || {};
      const bg = style.bg || { type: 'color', value: '#000000' };
      const motionBg = options.motionBg || (slide && slide.motionBg) || null;
      const effAlign = (motionBg && motionBg.alignment) || style.alignment || 'center';
      const effValign = (motionBg && motionBg.position) || style.valign || 'center';
      virtual.style.justifyContent = effValign;

      if (motionBg && (motionBg.src || motionBg.dataUrl || motionBg.id)) {
        if (options.externalVideoManaged && motionBg.mediaType === 'video') {
          virtual.style.backgroundColor = 'transparent';
          virtual.style.backgroundImage = 'none';
          virtual.style.setProperty('--wls-bg-scrim', '0');
        } else {
          const mediaSrc = motionBg.dataUrl || motionBg.src || '';
          const filterCss = `brightness(${motionBg.brightness ?? 100}%) contrast(${motionBg.contrast ?? 100}%) blur(${motionBg.blur ?? 0}px)`;
          const opacityVal = Math.max(0.1, Math.min(1, Number(motionBg.opacity ?? 100) / 100));
          const scaleFit = motionBg.scaling === 'contain' ? 'contain' : 'cover';

          if (motionBg.mediaType === 'video' && mediaSrc) {
            const vid = document.createElement('video');
            vid.className = 'wls-motion-bg-media';
            vid.src = mediaSrc;
            vid.autoplay = true;
            vid.loop = true;
            vid.muted = true;
            vid.playsInline = true;
            vid.style.filter = filterCss;
            vid.style.opacity = String(opacityVal);
            vid.style.objectFit = scaleFit;
            virtual.appendChild(vid);
          } else if (mediaSrc) {
            const imgLayer = document.createElement('img');
            imgLayer.className = 'wls-motion-bg-media';
            imgLayer.src = mediaSrc;
            imgLayer.alt = '';
            imgLayer.style.filter = filterCss;
            imgLayer.style.opacity = String(opacityVal);
            imgLayer.style.objectFit = scaleFit;
            virtual.appendChild(imgLayer);
          }

          virtual.style.backgroundColor = '#05070e';
          virtual.style.setProperty('--wls-bg-scrim', String((motionBg.darkOverlay ?? 35) / 100));

          if (motionBg.gradientOverlay && motionBg.gradientOverlay !== 'none') {
            const gradEl = document.createElement('div');
            gradEl.className = `wls-motion-bg-gradient grad-${motionBg.gradientOverlay}`;
            virtual.appendChild(gradEl);
          }
        }
      } else if (bg.type === 'image' && bg.value) {
        virtual.style.backgroundImage = `url("${bg.value}")`;
        virtual.style.backgroundColor = '#05070e';
        virtual.style.setProperty('--wls-bg-scrim', String(customScrim));
      } else {
        virtual.style.backgroundImage = 'none';
        virtual.style.backgroundColor = bg.value || '#000000';
        virtual.style.setProperty('--wls-bg-scrim', '0');
      }

      if (mode === 'clear') {
        containerEl.appendChild(virtual);
        this.scaleVirtualSlide(containerEl);
        return;
      }

      const inner = document.createElement('div');
      inner.className = 'wls-slide-inner';
      inner.style.textAlign = effAlign;
      inner.style.color = style.textColor || '#FFFFFF';

      if (mode === 'logo') {
        inner.style.textAlign = 'center';
        inner.style.alignItems = 'center';
        const logoSrc = options.churchLogo || 'assets/icons/logo.svg';
        const img = document.createElement('img');
        img.src = logoSrc;
        img.alt = 'Church Logo';
        img.style.width = '180px';
        img.style.height = '180px';
        img.style.borderRadius = '28px';
        img.style.objectFit = 'cover';
        img.style.marginBottom = '26px';
        img.style.boxShadow = '0 16px 40px rgba(0,0,0,0.6)';
        inner.appendChild(img);

        const titleEl = document.createElement('div');
        titleEl.className = 'wls-slide-title-heading';
        titleEl.style.fontSize = '52px';
        titleEl.textContent = options.churchName || 'Grace Sanctuary';
        inner.appendChild(titleEl);

        virtual.appendChild(inner);
        containerEl.appendChild(virtual);
        this.scaleVirtualSlide(containerEl);
        return;
      }

      const shadowCss = style.textShadow === false ? 'none' : '0 3px 18px rgba(0, 0, 0, 0.72)';

      if (slide.type === 'title') {
        if (slide.churchTag) {
          const churchEl = document.createElement('div');
          churchEl.className = 'wls-slide-church-tag';
          churchEl.textContent = slide.churchTag;
          inner.appendChild(churchEl);
        }
        const titleEl = document.createElement('div');
        titleEl.className = 'wls-slide-title-heading';
        titleEl.style.fontFamily = style.fontFamily;
        titleEl.style.fontSize = `${Math.round(62 * fontZoom)}px`;
        titleEl.style.textShadow = shadowCss;
        titleEl.textContent = slide.titleText;
        inner.appendChild(titleEl);

        if (slide.subtitleText) {
          const subEl = document.createElement('div');
          subEl.className = 'wls-slide-title-sub';
          subEl.textContent = slide.subtitleText;
          inner.appendChild(subEl);
        }
      } else if (slide.type === 'lyric2x2') {
        const tStyle = slide.style || {};
        const eStyle = slide.tanglishStyle || tStyle;

        const tamilEl = document.createElement('div');
        tamilEl.className = 'wls-slide-lyrics';
        tamilEl.style.fontFamily = tStyle.fontFamily;
        tamilEl.style.fontSize = `${Math.round((tStyle.fontSize || 40) * fontZoom)}px`;
        tamilEl.style.fontWeight = tStyle.fontWeight || '700';
        tamilEl.style.lineHeight = String(tStyle.lineSpacing || 1.45);
        tamilEl.style.letterSpacing = `${tStyle.letterSpacing || 0}px`;
        tamilEl.style.textShadow = shadowCss;
        tamilEl.textContent = slide.text || '';
        inner.appendChild(tamilEl);

        if (slide.nextCueText) {
          const tanglishEl = document.createElement('div');
          tanglishEl.className = 'wls-slide-next-cue';
          tanglishEl.style.fontFamily = eStyle.fontFamily;
          tanglishEl.style.fontSize = `${Math.round((eStyle.fontSize || 48) * fontZoom)}px`;
          tanglishEl.style.fontWeight = eStyle.fontWeight || '700';
          tanglishEl.style.lineHeight = String(eStyle.lineSpacing || 1.4);
          tanglishEl.style.letterSpacing = `${eStyle.letterSpacing || 0}px`;
          tanglishEl.style.textTransform = eStyle.textTransform || 'none';
          tanglishEl.style.color = eStyle.textColor || '#FFFFFF';
          tanglishEl.style.textShadow = shadowCss;
          tanglishEl.textContent = slide.nextCueText;
          inner.appendChild(tanglishEl);
        }

        if (slide.endWordText) {
          const endEl = document.createElement('div');
          endEl.className = 'wls-slide-end-word';
          endEl.style.fontFamily = tStyle.fontFamily;
          endEl.style.fontSize = `${Math.round((tStyle.fontSize || 40) * fontZoom)}px`;
          endEl.style.fontWeight = '800';
          endEl.style.color = slide.endWordColor || '#FF3B30';
          endEl.style.textShadow = shadowCss;
          endEl.textContent = slide.endWordText;
          inner.appendChild(endEl);
        }
      } else if (slide.type === 'announcement') {
        virtual.style.justifyContent = 'center';
        const annBg = (slide.style && slide.style.bg && slide.style.bg.value) || '#0b0d13';
        if (!(bg.type === 'image' && bg.value)) {
          virtual.style.background = `radial-gradient(circle at top right, rgba(234, 179, 8, 0.16), transparent 52%), linear-gradient(145deg, #090b10 0%, ${annBg} 100%)`;
        }
        inner.style.textAlign = 'left';

        const wrap = document.createElement('div');
        wrap.className = 'wls-ann-slide-wrap';
        if (slide.imageDataUrl) {
          wrap.classList.add('has-image');
        }

        const mainCol = document.createElement('div');
        mainCol.className = 'wls-ann-slide-main';

        const badgeRow = document.createElement('div');
        badgeRow.className = 'wls-ann-slide-badges';

        const catBadge = document.createElement('span');
        catBadge.className = 'wls-ann-slide-cat';
        catBadge.textContent = slide.category || 'Notice';
        badgeRow.appendChild(catBadge);

        if (slide.dateText || slide.timeText) {
          const metaBadge = document.createElement('span');
          metaBadge.className = 'wls-ann-slide-datetime';
          metaBadge.textContent = [slide.dateText, slide.timeText].filter(Boolean).join(' • ');
          badgeRow.appendChild(metaBadge);
        }
        mainCol.appendChild(badgeRow);

        const titleEl = document.createElement('div');
        titleEl.className = 'wls-ann-slide-title';
        titleEl.style.fontFamily = (style && style.fontFamily) || "'Noto Sans Tamil', 'Inter', sans-serif";
        titleEl.style.fontSize = `${Math.round(52 * fontZoom)}px`;
        titleEl.textContent = slide.titleText || slide.title || 'Church Announcement';
        mainCol.appendChild(titleEl);

        const divider = document.createElement('div');
        divider.className = 'wls-ann-slide-divider';
        mainCol.appendChild(divider);

        if (slide.description) {
          const descEl = document.createElement('div');
          descEl.className = 'wls-ann-slide-desc';
          descEl.style.fontFamily = "'Noto Sans Tamil', 'Inter', sans-serif";
          descEl.style.fontSize = `${Math.round(31 * fontZoom)}px`;
          descEl.textContent = slide.description;
          mainCol.appendChild(descEl);
        }

        if (options.churchName || slide.churchName) {
          const footerEl = document.createElement('div');
          footerEl.className = 'wls-ann-slide-footer';
          footerEl.textContent = slide.churchName || options.churchName;
          mainCol.appendChild(footerEl);
        }

        wrap.appendChild(mainCol);

        if (slide.imageDataUrl) {
          const mediaCol = document.createElement('div');
          mediaCol.className = 'wls-ann-slide-media';
          const img = document.createElement('img');
          img.src = slide.imageDataUrl;
          img.alt = slide.title || 'Announcement image';
          mediaCol.appendChild(img);
          wrap.appendChild(mediaCol);
        }

        inner.appendChild(wrap);
      } else if (slide.type === 'bible') {
        const bAlign = style.alignment || 'center';
        inner.style.textAlign = bAlign;
        inner.style.alignItems = bAlign === 'left' ? 'flex-start' : bAlign === 'right' ? 'flex-end' : 'center';

        const headerBadge = document.createElement('div');
        headerBadge.className = 'wls-bible-slide-ref';
        headerBadge.style.color = slide.accentColor || '#FACC15';
        headerBadge.style.fontSize = `${Math.round(30 * fontZoom)}px`;
        headerBadge.textContent = slide.reference || 'Scripture Reading';
        inner.appendChild(headerBadge);

        const divider = document.createElement('div');
        divider.className = 'wls-bible-slide-rule';
        divider.style.background = `linear-gradient(90deg, transparent, ${slide.accentColor || '#FACC15'}, transparent)`;
        if (bAlign === 'left') divider.style.marginLeft = '0';
        if (bAlign === 'right') divider.style.marginRight = '0';
        inner.appendChild(divider);

        const dMode = slide.displayMode || 'bilingual';
        if ((dMode === 'bilingual' || dMode === 'tamil') && slide.tamilText) {
          const taEl = document.createElement('div');
          taEl.className = 'wls-bible-slide-tamil';
          taEl.style.fontFamily = slide.tamilFont || "'Noto Sans Tamil', 'Latha', sans-serif";
          taEl.style.fontSize = `${Math.round((slide.tamilSize || 38) * fontZoom)}px`;
          taEl.style.color = style.textColor || '#FFFFFF';
          taEl.style.textShadow = shadowCss;
          taEl.textContent = slide.tamilText;
          inner.appendChild(taEl);
        }

        if ((dMode === 'bilingual' || dMode === 'english') && slide.englishText) {
          const enEl = document.createElement('div');
          enEl.className = 'wls-bible-slide-english';
          enEl.style.fontFamily = slide.englishFont || "'Noto Serif', 'Georgia', serif";
          enEl.style.fontSize = `${Math.round((slide.englishSize || 34) * fontZoom)}px`;
          enEl.style.color = dMode === 'bilingual' ? (slide.englishColor || '#E2E8F0') : (style.textColor || '#FFFFFF');
          enEl.style.textShadow = shadowCss;
          enEl.textContent = slide.englishText;
          inner.appendChild(enEl);
        }
      } else if (slide.type === 'sermon') {
        inner.style.textAlign = 'left';
        const tag = document.createElement('div');
        tag.className = 'wls-ann-slide-cat';
        tag.style.alignSelf = 'flex-start';
        tag.style.marginBottom = '18px';
        tag.textContent = slide.sectionLabel || 'Sermon Point';
        inner.appendChild(tag);

        const titleEl = document.createElement('div');
        titleEl.className = 'wls-slide-title-heading';
        titleEl.style.fontSize = `${Math.round(52 * fontZoom)}px`;
        titleEl.style.marginBottom = '18px';
        titleEl.textContent = slide.titleText || slide.songTitle || 'Sermon Note';
        inner.appendChild(titleEl);

        if (slide.text) {
          const bodyEl = document.createElement('div');
          bodyEl.className = 'wls-slide-lyrics';
          bodyEl.style.fontSize = `${Math.round(34 * fontZoom)}px`;
          bodyEl.style.lineHeight = '1.5';
          bodyEl.style.textShadow = shadowCss;
          bodyEl.textContent = slide.text;
          inner.appendChild(bodyEl);
        }
      } else {
        const lyricsEl = document.createElement('div');
        lyricsEl.className = 'wls-slide-lyrics';
        lyricsEl.style.fontFamily = style.fontFamily;
        lyricsEl.style.fontSize = `${Math.round((style.fontSize || 40) * fontZoom)}px`;
        lyricsEl.style.fontWeight = style.fontWeight || '700';
        lyricsEl.style.lineHeight = String(style.lineSpacing || 1.5);
        lyricsEl.style.letterSpacing = `${style.letterSpacing || 0}px`;
        if (slide.track === 'tanglish' && style.textTransform && style.textTransform !== 'none') {
          lyricsEl.style.textTransform = style.textTransform;
        }
        lyricsEl.style.textShadow = shadowCss;
        lyricsEl.textContent = slide.text || '';
        inner.appendChild(lyricsEl);

        if (slide.nextCueText) {
          const cueEl = document.createElement('div');
          cueEl.className = 'wls-slide-next-cue';
          cueEl.style.fontFamily = style.fontFamily;
          cueEl.style.fontSize = `${Math.round((style.fontSize || 40) * fontZoom)}px`;
          cueEl.style.fontWeight = style.fontWeight || '700';
          cueEl.style.lineHeight = String(style.lineSpacing || 1.5);
          cueEl.style.letterSpacing = `${style.letterSpacing || 0}px`;
          cueEl.style.color = style.nextCueColor || '#FFC000';
          cueEl.style.textShadow = shadowCss;
          cueEl.textContent = slide.nextCueText;
          inner.appendChild(cueEl);
        }

        if (slide.endWordText) {
          const endEl = document.createElement('div');
          endEl.className = 'wls-slide-end-word';
          endEl.style.fontFamily = style.fontFamily;
          endEl.style.fontSize = `${Math.round((style.fontSize || 40) * fontZoom)}px`;
          endEl.style.fontWeight = '800';
          endEl.style.color = slide.endWordColor || '#FF3B30';
          endEl.style.textShadow = shadowCss;
          endEl.textContent = slide.endWordText;
          inner.appendChild(endEl);
        }
      }

      virtual.appendChild(inner);
      containerEl.appendChild(virtual);
      this.scaleVirtualSlide(containerEl);
    },

    renderCountdownToContainer(containerEl, countdownState = {}, churchInfo = {}) {
      if (!containerEl) return;
      containerEl.innerHTML = '';

      const virtual = document.createElement('div');
      virtual.className = 'wls-virtual-slide wls-countdown-virtual';

      const status = countdownState.status || 'idle';
      let remaining = Number(countdownState.remainingSeconds ?? countdownState.durationSeconds ?? 300);
      if (status === 'running' && countdownState.endAt) {
        remaining = Math.max(0, Math.ceil((countdownState.endAt - Date.now()) / 1000));
      }
      remaining = Math.max(0, remaining);

      const isComplete = remaining === 0 || status === 'completed';
      const mins = String(Math.floor(remaining / 60)).padStart(2, '0');
      const secs = String(remaining % 60).padStart(2, '0');
      const timeStr = `${mins}:${secs}`;

      if (isComplete && countdownState.visualAlertOnFinish !== false) {
        virtual.classList.add('is-complete-alert');
      }

      const inner = document.createElement('div');
      inner.className = 'wls-slide-inner';
      inner.style.textAlign = 'center';
      inner.style.alignItems = 'center';

      const churchLabel = document.createElement('div');
      churchLabel.className = 'wls-countdown-church';
      churchLabel.textContent = churchInfo.churchName || 'Grace Sanctuary';
      inner.appendChild(churchLabel);

      const headingEl = document.createElement('div');
      headingEl.className = 'wls-countdown-heading';
      headingEl.textContent = isComplete
        ? (countdownState.completionMessage || 'Service Is Beginning • Welcome!')
        : (countdownState.title || 'Worship Service Begins In');
      inner.appendChild(headingEl);

      const digitsEl = document.createElement('div');
      digitsEl.className = `wls-countdown-digits${isComplete ? ' is-zero' : ''}`;
      digitsEl.textContent = timeStr;
      inner.appendChild(digitsEl);

      const statusPill = document.createElement('div');
      statusPill.className = `wls-countdown-status-pill ${isComplete ? 'done' : status}`;
      statusPill.textContent = isComplete
        ? 'COUNTDOWN COMPLETE'
        : status === 'paused'
          ? 'PAUSED'
          : status === 'running'
            ? 'PRE-SERVICE COUNTDOWN'
            : 'READY';
      inner.appendChild(statusPill);

      virtual.appendChild(inner);
      containerEl.appendChild(virtual);
      this.scaleVirtualSlide(containerEl);
    },

    scaleVirtualSlide(containerEl) {
      if (!containerEl) return;
      const virtual = containerEl.querySelector('.wls-virtual-slide');
      if (!virtual) return;
      const rect = containerEl.getBoundingClientRect();
      if (rect.width > 0) {
        const scale = rect.width / 1280;
        virtual.style.setProperty('--wls-scale', scale.toFixed(4));
      }
    }
  };

  WLS.uid = uid;
  WLS.clone = clone;
  WLS.DEFAULT_SETTINGS = DEFAULT_SETTINGS;
  WLS.Storage = Storage;
  WLS.Formatter = Formatter;
})(window);
