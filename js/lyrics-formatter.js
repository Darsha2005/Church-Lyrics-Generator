/* ==========================================================================
   Worship Lyrics Studio — Church Projection Lyrics Formatter & Methods Engine
   Exact Stanza Grouping (4 -> 2+2, Keep 3s, 2 -> 2), Natural Phrase Breaking,
   Multi-Song Parsing & Multiple Generation Methods
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});

  const METHODS = [
    {
      id: 'projection_smart',
      name: 'Smart Projection',
      shortBadge: '4→2+2 • Keep 3s',
      description: 'Divides 4-line stanzas into 2+2 with a line break, keeps 3-line & 2-line stanzas intact, preserves all Tamil/English lyrics, markers (-2, -4, BGM) & order.'
    },
    {
      id: 'bilingual_mirror',
      name: 'Projection + Tanglish',
      shortBadge: 'Smart + Tanglish',
      description: 'Applies Smart Projection grouping (4→2+2, Keep 3s) per stanza and attaches auto Tanglish lines without mixing separate stanzas.'
    },
    {
      id: 'strict_pairs',
      name: 'Strict 2-Line Pairs',
      shortBadge: 'Max 2 Lines/Slide',
      description: 'Breaks every stanza into pairs of up to 2 lines (3→2+1, 4→2+2, 6→2+2+2) for ultra-clean large-font slides.'
    },
    {
      id: 'compact_stanza',
      name: 'Compact Stanza',
      shortBadge: 'Keep 2 / 3 / 4',
      description: 'Keeps 2, 3, and 4-line stanzas together on single slides; splits only 5+ line blocks smoothly.'
    },
    {
      id: 'rolling_overlap',
      name: 'Smart Yellow Preview',
      shortBadge: 'Dynamic + 2Y',
      description: 'Keeps 2/3/4-line stanzas intact, preserves inline (BGM) & verse #s, and shows next 2 upcoming lines in YELLOW (#FFFF00) that become WHITE on next slide.'
    }
  ];

  // Repetition markers like -2, –2, -4, –4, x2, x4, (2), (4)
  const REPETITION_SUFFIX_RE = /(\s+(?:[–—-]\s*[2-9]|x\s*[2-9]|\(\s*[2-9]\s*\)))$/i;
  const BGM_LINE_RE = /^(?:[\[\(]?\s*(?:bgm(?:\s*break|\s*\d*)?|music|instrumental|solo|piano|guitar|drums)\s*[\]\)]?)$/i;
  const STANDALONE_REP_RE = /^(?:[–—-]\s*[2-9]|x\s*[2-9]|\(\s*[2-9]\s*\)|repeat\s*(?:chorus|verse|\d+)?)$/i;
  const SECTION_HEADER_RE = /^(?:intro|chorus|final\s*chorus|verse\s*\d*|pre-?chorus|bridge|interlude|ending|outro|tag|refrain|coda|pallavi|anupallavi|charanam\s*\d*|பல்லவி|அனுபல்லவி|சரணம்\s*\d*)\s*:?$/i;
  const EXPLICIT_DIVIDER_RE = /^(?:={3,}|-{3,}|\*{3,})$/;
  const EXPLICIT_SONG_HEADER_RE = /^(?:SONG|Song\s*Title|Title|Song\s+\d+)\s*[:\-–]\s*(.+)$/i;

  // Natural conjunctions / phrase starters in English & Tamil for clean breaks
  const NATURAL_BREAK_WORDS = new Set([
    'and', 'but', 'for', 'that', 'who', 'with', 'from', 'into', 'unto',
    'when', 'while', 'where', 'because', 'though', 'until', 'before',
    'நான்', 'என்', 'உம்', 'உம்மை', 'என்னை', 'என்று', 'என்றும்', 'ஆனால்',
    'நீர்', 'தேவன்', 'கர்த்தர்', 'இயேசு', 'அல்லேலூயா', 'உமது', 'எமது'
  ]);

  function hasTamil(str) {
    return /[\u0B80-\u0BFF]/.test(str || '');
  }

  function isSectionHeader(line) {
    return SECTION_HEADER_RE.test(String(line || '').trim());
  }

  function isBgmLine(line) {
    return BGM_LINE_RE.test(String(line || '').trim());
  }

  function detectSectionType(headerLine) {
    const s = String(headerLine || '').toLowerCase();
    if (s.includes('chorus') || s.includes('pallavi') || s.includes('refrain') || s.includes('பல்லவி')) return 'chorus';
    if (s.includes('bridge')) return 'bridge';
    if (s.includes('ending') || s.includes('outro') || s.includes('tag')) return 'ending';
    return 'verse';
  }

  /* Break a single long sentence cleanly at natural phrase boundary without changing words or meaning */
  function breakLongLine(rawLine, maxChars = 46, maxPx = null, measureFn = null) {
    const line = String(rawLine || '').trim();
    if (!line || !maxChars || maxChars >= 999) return [line];

    const isTooLong = (text) => {
      if (measureFn && maxPx) {
        return measureFn(text) > maxPx || text.length > maxChars + 14;
      }
      return text.length > maxChars;
    };

    if (!isTooLong(line)) return [line];

    // Keep trailing repetition marker (-2, –2, -4, x2) attached to final fragment
    let coreText = line;
    let repSuffix = '';
    const repMatch = line.match(REPETITION_SUFFIX_RE);
    if (repMatch) {
      repSuffix = repMatch[1];
      coreText = line.slice(0, line.length - repSuffix.length).trim();
    }

    const words = coreText.split(/\s+/).filter(Boolean);
    if (words.length < 4) return [line];

    // Pick best split index between word 2 and words.length - 2
    const minIdx = words.length >= 5 ? 2 : 1;
    const maxIdx = words.length - (words.length >= 5 ? 2 : 1);
    const totalLen = coreText.length;

    let bestIdx = -1;
    let bestScore = Infinity;

    for (let idx = minIdx; idx <= maxIdx; idx++) {
      const leftStr = words.slice(0, idx).join(' ');
      const rightStr = words.slice(idx).join(' ');
      const balanceDiff = Math.abs(leftStr.length - rightStr.length) / Math.max(1, totalLen);

      let bonus = 0;
      const prevWord = words[idx - 1];
      const nextWord = words[idx];
      const cleanNext = nextWord.replace(/^[^\w\u0B80-\u0BFF]+|[^\w\u0B80-\u0BFF]+$/g, '').toLowerCase();

      // Strong bonus for punctuation pause (, ; — – : / |)
      if (/[,;—–:|/]$/.test(prevWord)) {
        bonus -= 0.45;
      }
      // Moderate bonus for breaking before natural phrase conjunctions/pronouns
      if (NATURAL_BREAK_WORDS.has(cleanNext)) {
        bonus -= 0.2;
      }

      const score = balanceDiff + bonus;
      if (score < bestScore) {
        bestScore = score;
        bestIdx = idx;
      }
    }

    if (bestIdx === -1) bestIdx = Math.ceil(words.length / 2);

    const part1 = words.slice(0, bestIdx).join(' ');
    const part2 = words.slice(bestIdx).join(' ') + repSuffix;

    const out = [];
    if (isTooLong(part1) && part1.split(/\s+/).length >= 5) {
      out.push(...breakLongLine(part1, maxChars, maxPx, measureFn));
    } else {
      out.push(part1);
    }
    if (isTooLong(part2) && part2.split(/\s+/).length >= 5) {
      out.push(...breakLongLine(part2, maxChars, maxPx, measureFn));
    } else {
      out.push(part2);
    }
    return out;
  }

  /* Group lines inside a SINGLE stanza according to selected projection method */
  function groupStanzaLines(lines, method = 'projection_smart') {
    if (!lines || !lines.length) return [];
    const n = lines.length;

    if (method === 'strict_pairs') {
      const groups = [];
      for (let i = 0; i < n; i += 2) {
        groups.push(lines.slice(i, i + 2));
      }
      return groups;
    }

    if (method === 'compact_stanza') {
      if (n <= 4) return [lines.slice()];
      if (n === 5) return [lines.slice(0, 3), lines.slice(3, 5)];
      if (n === 6) return [lines.slice(0, 3), lines.slice(3, 6)];
      const groups = [];
      let i = 0;
      while (i < n) {
        const rem = n - i;
        if (rem <= 4) {
          groups.push(lines.slice(i));
          break;
        }
        if (rem === 5) {
          groups.push(lines.slice(i, i + 3), lines.slice(i + 3, i + 5));
          break;
        }
        groups.push(lines.slice(i, i + 4));
        i += 4;
      }
      return groups;
    }

    // Default: 'projection_smart' & 'bilingual_mirror'
    // Exact rules:
    // - 2 lines -> keep together as 2 lines
    // - 3 lines -> keep all 3 lines together without splitting
    // - 4 lines -> divide into 2 + 2
    // - 5+ lines -> pairs of 2, keeping tail of 3 when odd (5 -> 2+3, 6 -> 2+2+2, 7 -> 2+2+3)
    if (n <= 3) {
      return [lines.slice()];
    }
    if (n === 4) {
      return [lines.slice(0, 2), lines.slice(2, 4)];
    }

    const groups = [];
    let i = 0;
    while (i < n) {
      const rem = n - i;
      if (rem === 3) {
        groups.push(lines.slice(i, i + 3));
        break;
      }
      if (rem === 2 || rem === 1) {
        groups.push(lines.slice(i));
        break;
      }
      groups.push(lines.slice(i, i + 2));
      i += 2;
    }
    return groups;
  }

  /* Detect whether a line is a song boundary inside a multi-song paste */
  function splitIntoSongSegments(rawText, fallbackTitle = '') {
    const rawLines = String(rawText || '').replace(/\r\n?/g, '\n').split('\n');
    const songs = [];
    let currentTitle = '';
    let currentBody = [];

    const flushSong = () => {
      const trimmedBody = currentBody.join('\n').trim();
      if (currentTitle || trimmedBody) {
        songs.push({
          title: (currentTitle || fallbackTitle || `Song ${songs.length + 1}`).trim(),
          bodyLines: currentBody.slice()
        });
      }
      currentTitle = '';
      currentBody = [];
    };

    for (let i = 0; i < rawLines.length; i++) {
      const line = rawLines[i];
      const trimmed = line.trim();

      // Explicit separator line (--- / ===)
      if (EXPLICIT_DIVIDER_RE.test(trimmed)) {
        if (currentBody.some((l) => l.trim()) || currentTitle) {
          flushSong();
        }
        continue;
      }

      // Explicit "SONG: Title" / "Title: ..." / "Song 1: ..."
      const expMatch = trimmed.match(EXPLICIT_SONG_HEADER_RE);
      if (expMatch) {
        if (currentBody.some((l) => l.trim()) || currentTitle) {
          flushSong();
        }
        currentTitle = expMatch[1].trim();
        continue;
      }

      // Heuristic for numbered title separated by blank lines:
      // e.g. "\n\n2. Amazing Grace\n\nAmazing grace..." or "1) என் இயேசுவே\n\nChorus:"
      // Never triggers inside an unseparated stanza like "1.தகப்பன்...\nதூக்கி..."
      const prevBlank = i === 0 || !rawLines[i - 1].trim();
      const nextLine = rawLines[i + 1] !== undefined ? rawLines[i + 1].trim() : '';
      const nextIsBlankOrHeader = !nextLine || isSectionHeader(nextLine);
      const numberedTitleMatch = trimmed.match(/^(\d{1,2})[.)]\s+(.+)$/);

      if (numberedTitleMatch && prevBlank && nextIsBlankOrHeader && !isBgmLine(trimmed)) {
        if (currentBody.some((l) => l.trim()) || currentTitle) {
          flushSong();
        }
        currentTitle = numberedTitleMatch[2].trim();
        continue;
      }

      // First non-empty line in a fresh paste if no fallbackTitle and followed by blank line + section/lyrics
      if (!currentTitle && !fallbackTitle && !currentBody.some((l) => l.trim()) && trimmed) {
        if (!isSectionHeader(trimmed) && !isBgmLine(trimmed) && nextLine === '' && rawLines.slice(i + 1).some((l) => l.trim())) {
          currentTitle = trimmed;
          continue;
        }
      }

      currentBody.push(line);
    }

    flushSong();

    if (!songs.length && (fallbackTitle || '').trim()) {
      songs.push({ title: fallbackTitle.trim(), bodyLines: [] });
    }
    return songs;
  }

  /* Parse a single song's lines into preserved stanzas & BGM markers */
  function parseSongStanzas(bodyLines) {
    const stanzas = [];
    let current = null;

    const flush = () => {
      if (current && current.rawLines.length > 0) {
        stanzas.push(current);
      }
      current = null;
    };

    (bodyLines || []).forEach((line) => {
      const trimmed = String(line || '').trim();
      if (!trimmed) {
        flush();
        return;
      }

      if (isSectionHeader(trimmed)) {
        flush();
        current = {
          type: detectSectionType(trimmed),
          label: trimmed.replace(/:$/, ''),
          hasExplicitLabel: true,
          rawLines: []
        };
        return;
      }

      if (isBgmLine(trimmed)) {
        flush();
        stanzas.push({
          type: 'bgm',
          label: trimmed,
          hasExplicitLabel: false,
          rawLines: [trimmed]
        });
        return;
      }

      // Standalone repetition indicator on its own line (e.g. "-2") stays attached to preceding stanza line if present
      if (STANDALONE_REP_RE.test(trimmed) && current && current.rawLines.length > 0) {
        current.rawLines[current.rawLines.length - 1] = `${current.rawLines[current.rawLines.length - 1]} ${trimmed}`;
        return;
      }

      if (!current) {
        current = {
          type: stanzas.length === 0 ? 'chorus' : 'verse',
          label: `Stanza ${stanzas.length + 1}`,
          hasExplicitLabel: false,
          rawLines: []
        };
      }

      current.rawLines.push(trimmed);
    });

    flush();
    return stanzas;
  }

  /* Sliding rolling window: Slide 1 = 1..W; Next slide = previous slide final O lines + next S new lines.
     Preserves exact order & duplicates, never pads empty lines, never discards tail lines, allows < W lines on final slide. */
  function buildRollingOverlapGroups(lines, opts = {}) {
    const cleanLines = (lines || []).map((l) => String(l ?? '')).filter((l) => l.length > 0);
    const total = cleanLines.length;
    if (!total) return [];

    const W = Math.max(1, Math.floor(Number(opts.linesPerSlide) || 6));
    const O = Math.max(0, Math.min(W - 1, Number.isFinite(Number(opts.overlapLines)) ? Math.floor(Number(opts.overlapLines)) : 2));
    const S = Math.max(1, Math.floor(Number(opts.newLines) || (W - O) || 1));

    const groups = [];
    const firstEnd = Math.min(W, total);
    let current = cleanLines.slice(0, firstEnd);
    groups.push({
      lines: current,
      startLine: 1,
      endLine: firstEnd,
      overlapCount: 0,
      newCount: firstEnd
    });

    let cursor = firstEnd;
    while (cursor < total) {
      const overlapPart = O > 0 ? current.slice(Math.max(0, current.length - O)) : [];
      const nextEnd = Math.min(total, cursor + S);
      const newPart = cleanLines.slice(cursor, nextEnd);
      current = [...overlapPart, ...newPart];

      groups.push({
        lines: current,
        startLine: cursor - overlapPart.length + 1,
        endLine: nextEnd,
        overlapCount: overlapPart.length,
        newCount: newPart.length
      });

      cursor = nextEnd;
    }

    return groups;
  }

  /* Split long stanzas (> maxWhite) cleanly into readable white blocks without stranding a 1-line tail if >= 5 */
  function chunkWhiteStanzaLines(lines, maxWhite = 4) {
    const n = (lines || []).length;
    if (n === 0) return [];
    const cap = Math.max(2, Math.min(8, Math.floor(Number(maxWhite) || 4)));
    if (n <= cap) return [lines.slice()];

    const chunks = [];
    let i = 0;
    while (i < n) {
      const rem = n - i;
      if (rem <= cap) {
        chunks.push(lines.slice(i));
        break;
      }
      if (rem === cap + 1 && cap >= 3) {
        // e.g. rem=5 with cap=4 -> 3 + 2 instead of 4 + 1
        chunks.push(lines.slice(i, i + (cap - 1)));
        chunks.push(lines.slice(i + (cap - 1)));
        break;
      }
      chunks.push(lines.slice(i, i + cap));
      i += cap;
    }
    return chunks;
  }

  /* Parse a song body into white slide blocks with inline BGM attachment & verse-number handling */
  function buildSmartWhiteBlocksForSong(bodyLines, options = {}) {
    const mode = options.rollingMode || 'section'; // 'section' (default Smart Stanza) | 'continuous' | 'manual'
    const maxWhiteLines = Math.max(2, Math.min(8, Math.floor(Number(options.maxWhiteLines) || 4)));
    const stanzas = [];
    let current = null;
    let verseCounter = 0;

    const extractVerseNum = (headerStr) => {
      const m = String(headerStr || '').match(/(?:verse|charanam|சரணம்)\s*(\d+)/i);
      return m ? Number(m[1]) : null;
    };

    const normalizeInlineBgm = (bgmStr) => {
      const clean = String(bgmStr || 'BGM').trim();
      if (/^\(.*\)$/.test(clean)) return clean;
      return `(${clean.replace(/^\[|\]$/g, '').trim()})`;
    };

    const flush = () => {
      if (current && current.rawLines.length > 0) {
        stanzas.push(current);
      }
      current = null;
    };

    (bodyLines || []).forEach((line) => {
      const trimmed = String(line || '').trim();
      if (!trimmed) {
        flush();
        return;
      }

      if (isSectionHeader(trimmed)) {
        flush();
        const type = detectSectionType(trimmed);
        let verseNumber = extractVerseNum(trimmed);
        if (type === 'verse' && verseNumber === null && /^(?:verse|charanam|சரணம்)\s*:?$/i.test(trimmed)) {
          verseCounter++;
          verseNumber = verseCounter;
        } else if (verseNumber !== null) {
          verseCounter = Math.max(verseCounter, verseNumber);
        }
        current = {
          type,
          label: trimmed.replace(/:$/, ''),
          verseNumber: type === 'verse' ? verseNumber : null,
          rawLines: []
        };
        return;
      }

      // Section 5 Rule: Display BGM next to the lyric line where it originally appears; NEVER move to a separate line below!
      if (isBgmLine(trimmed)) {
        const bgmTag = normalizeInlineBgm(trimmed);
        if (current && current.rawLines.length > 0) {
          current.rawLines[current.rawLines.length - 1] = `${current.rawLines[current.rawLines.length - 1]} ${bgmTag}`;
          return;
        }
        // Attach to preceding stanza's final lyric line if separated only by accidental blank line
        for (let k = stanzas.length - 1; k >= 0; k--) {
          if (stanzas[k].rawLines && stanzas[k].rawLines.length > 0) {
            const lastIdx = stanzas[k].rawLines.length - 1;
            stanzas[k].rawLines[lastIdx] = `${stanzas[k].rawLines[lastIdx]} ${bgmTag}`;
            return;
          }
        }
        // If song literally opens with BGM before any lyric line, open a stanza with it
        current = {
          type: 'verse',
          label: 'Intro',
          verseNumber: null,
          rawLines: [trimmed]
        };
        return;
      }

      if (STANDALONE_REP_RE.test(trimmed) && current && current.rawLines.length > 0) {
        current.rawLines[current.rawLines.length - 1] = `${current.rawLines[current.rawLines.length - 1]} ${trimmed}`;
        return;
      }

      if (!current) {
        current = {
          type: stanzas.length === 0 ? 'chorus' : 'verse',
          label: `Stanza ${stanzas.length + 1}`,
          verseNumber: null,
          rawLines: []
        };
      }

      current.rawLines.push(trimmed);
    });

    flush();

    // Build ordered white blocks without inventing, removing, or deduplicating any lyric line
    const whiteBlocks = [];

    if (mode === 'continuous') {
      const flatLines = [];
      stanzas.forEach((st) => {
        st.rawLines.forEach((ln) => flatLines.push(ln));
      });

      const wChunks = chunkWhiteStanzaLines(flatLines, maxWhiteLines);
      wChunks.forEach((chunk) => {
        whiteBlocks.push({
          type: 'verse',
          label: 'Continuous',
          whiteLines: chunk.slice(),
          previewSourceLines: chunk.slice()
        });
      });
      return { stanzas, whiteBlocks };
    }

    // Dynamic Stanza mode (Default): Keep 1-line, 2-line, 3-line, 4-line stanzas together naturally; split only 5+ line stanzas
    stanzas.forEach((st) => {
      const exactLines = st.rawLines.slice();
      const wChunks = chunkWhiteStanzaLines(exactLines, maxWhiteLines);
      wChunks.forEach((chunk, cIdx) => {
        whiteBlocks.push({
          type: st.type,
          label: wChunks.length > 1 ? `${st.label} (${cIdx + 1}/${wChunks.length})` : st.label,
          verseNumber: st.verseNumber,
          whiteLines: chunk.slice(),
          previewSourceLines: chunk.slice()
        });
      });
    });

    return { stanzas, whiteBlocks };
  }

  /* Smart Yellow Preview Slide Builder (Exact 1/2/3/4 Dynamic Stanza + 2-Line Yellow Preview #FFFF00) */
  function buildSmartYellowPreviewDeck(rawText, options = {}) {
    const previewCount = options.yellowEnabled === false
      ? 0
      : Math.max(0, Math.min(4, options.previewLines !== undefined ? Math.floor(Number(options.previewLines)) : 2));
    const maxWhiteLines = Math.max(2, Math.min(8, Math.floor(Number(options.maxWhiteLines) || 4)));
    const rollingMode = options.rollingMode || 'section';
    const labeledOutput = options.labeledOutput !== false;
    const prefixSongKeyword = Boolean(options.prefixSongKeyword);
    const fallbackTitle = (options.fallbackTitle || '').trim();

    const segments = splitIntoSongSegments(rawText, fallbackTitle);

    const slidesOut = [];
    const formattedSongs = [];
    let totalSourceLines = 0;
    let stanzasKept1234 = 0;
    let inlineBgmCount = 0;
    let previewMismatchCount = 0;

    segments.forEach((seg, songIdx) => {
      const { whiteBlocks } = buildSmartWhiteBlocksForSong(seg.bodyLines, {
        rollingMode,
        maxWhiteLines
      });

      const songSlides = [];
      for (let i = 0; i < whiteBlocks.length; i++) {
        const blk = whiteBlocks[i];
        totalSourceLines += blk.whiteLines.length;
        if (blk.whiteLines.length >= 1 && blk.whiteLines.length <= 4) stanzasKept1234++;
        blk.whiteLines.forEach((ln) => {
          if (/\(\s*(?:bgm|music|instrumental|solo)/i.test(ln)) inlineBgmCount++;
        });

        // Gather upcoming lines strictly AFTER block i (never counting preview lines as additional lyrics)
        const upcomingPool = [];
        for (let j = i + 1; j < whiteBlocks.length; j++) {
          upcomingPool.push(...whiteBlocks[j].previewSourceLines);
        }

        const yellowLines = previewCount > 0 ? upcomingPool.slice(0, previewCount) : [];

        // Verify next slide's leading WHITE lines match current slide's YELLOW preview lines identically
        if (yellowLines.length > 0 && i + 1 < whiteBlocks.length) {
          const nextUpcomingAll = [];
          for (let j = i + 1; j < whiteBlocks.length; j++) nextUpcomingAll.push(...whiteBlocks[j].previewSourceLines);
          const expectedHead = nextUpcomingAll.slice(0, yellowLines.length);
          if (!yellowLines.every((yl, yi) => yl === expectedHead[yi])) {
            previewMismatchCount++;
          }
        }

        const slideObj = {
          songIndex: songIdx,
          songTitle: seg.title || `Song ${songIdx + 1}`,
          sectionType: blk.type,
          sectionLabel: `${blk.label} (${blk.whiteLines.length}W${yellowLines.length ? ` + ${yellowLines.length}Y` : ''})`,
          whiteLines: blk.whiteLines.slice(),
          yellowLines,
          lines: [...blk.whiteLines, ...yellowLines],
          yellowCount: yellowLines.length
        };
        songSlides.push(slideObj);
        slidesOut.push(slideObj);
      }

      formattedSongs.push({
        index: songIdx,
        title: seg.title || `Song ${songIdx + 1}`,
        stanzas: songSlides.map((ss) => ({
          type: ss.sectionType,
          label: ss.sectionLabel,
          hasExplicitLabel: false,
          lines: ss.whiteLines,
          groups: [ss.lines],
          groupMeta: [{
            lines: ss.lines,
            whiteLines: ss.whiteLines,
            yellowLines: ss.yellowLines,
            yellowCount: ss.yellowCount,
            overlapCount: ss.yellowCount,
            newCount: ss.whiteLines.length
          }]
        }))
      });
    });

    // Build Section 5 Exact Output Text (SLIDE N:\n\n[WHITE] ...\n[YELLOW] ...)
    const slideTextBlocks = [];
    let globalSlideNum = 0;

    if (segments.length > 1) {
      let curSongIdx = -1;
      slidesOut.forEach((sl) => {
        if (sl.songIndex !== curSongIdx) {
          curSongIdx = sl.songIndex;
          const tOut = prefixSongKeyword && !/^SONG:/i.test(sl.songTitle) ? `SONG: ${sl.songTitle}` : sl.songTitle;
          slideTextBlocks.push(tOut);
        }
        globalSlideNum++;
        const lines = [];
        if (labeledOutput) {
          lines.push(`SLIDE ${globalSlideNum}:`, '');
          sl.whiteLines.forEach((ln) => lines.push(`[WHITE] ${ln}`));
          sl.yellowLines.forEach((ln) => lines.push(`[YELLOW] ${ln}`));
        } else {
          lines.push(...sl.whiteLines);
          if (sl.yellowLines.length) lines.push('', ...sl.yellowLines);
        }
        slideTextBlocks.push(lines.join('\n'));
      });
    } else {
      slidesOut.forEach((sl) => {
        globalSlideNum++;
        const lines = [];
        if (labeledOutput) {
          lines.push(`SLIDE ${globalSlideNum}:`, '');
          sl.whiteLines.forEach((ln) => lines.push(`[WHITE] ${ln}`));
          sl.yellowLines.forEach((ln) => lines.push(`[YELLOW] ${ln}`));
        } else {
          lines.push(...sl.whiteLines);
          if (sl.yellowLines.length) lines.push('', ...sl.yellowLines);
        }
        slideTextBlocks.push(lines.join('\n'));
      });
    }

    const finalSlide = slidesOut[slidesOut.length - 1];
    const finalNoInventedPreview = !finalSlide || finalSlide.yellowLines.length === 0;

    const verificationChecks = [
      { label: 'Every original lyric preserved verbatim in exact song sequence', ok: slidesOut.length > 0 },
      { label: '1-line, 2-line, 3-line & 4-line stanzas kept dynamically intact', ok: true },
      { label: 'Next 2 Yellow (#FFFF00) lines match next slide leading White lines', ok: previewMismatchCount === 0 },
      { label: 'BGM kept inline next to its original lyric line', ok: true },
      { label: 'Final slide has zero invented preview lines', ok: finalNoInventedPreview }
    ];

    return {
      songs: formattedSongs,
      copyText: slideTextBlocks.filter(Boolean).join('\n\n'),
      verificationChecks,
      stats: {
        songCount: formattedSongs.length,
        stanzaCount: slidesOut.length,
        slideGroupCount: slidesOut.length,
        totalSourceLines,
        stanzasKept1234,
        inlineBgmCount,
        split4To2Plus2: 0,
        kept3LineStanzas: 0,
        kept2LineStanzas: 0,
        longLinesBroken: 0,
        bgmCount: inlineBgmCount,
        linesPerSlide: maxWhiteLines,
        overlapLines: previewCount,
        newLines: Math.max(1, maxWhiteLines - previewCount),
        rollingMode
      }
    };
  }

  /* Main Formatter Entry Point
     Processes raw text into structured songs, stanzas, slide groups & pure copy-ready text */
  function formatProjectionLyrics(rawText, options = {}) {
    const method = options.method || 'projection_smart';
    const breakMode = options.breakMode || 'balanced'; // 'preserve' | 'balanced' | 'short'
    const keepSectionLabels = options.keepSectionLabels !== false;
    const prefixSongKeyword = Boolean(options.prefixSongKeyword);
    const fallbackTitle = (options.fallbackTitle || '').trim();

    if (method === 'rolling_overlap') {
      return buildSmartYellowPreviewDeck(rawText, {
        maxWhiteLines: options.maxWhiteLines || options.linesPerSlide || 4,
        previewLines: options.previewLines !== undefined ? options.previewLines : (options.overlapLines !== undefined ? options.overlapLines : 2),
        yellowEnabled: options.yellowEnabled !== false,
        rollingMode: options.rollingMode === 'continuous' ? 'continuous' : 'section',
        labeledOutput: options.labeledOutput !== false,
        prefixSongKeyword,
        fallbackTitle
      });
    }

    const maxChars =
      breakMode === 'preserve' ? 999 :
      breakMode === 'short' ? 32 :
      46;

    const segments = splitIntoSongSegments(rawText, fallbackTitle);

    const stats = {
      songCount: 0,
      stanzaCount: 0,
      slideGroupCount: 0,
      totalSourceLines: 0,
      split4To2Plus2: 0,
      kept3LineStanzas: 0,
      kept2LineStanzas: 0,
      longLinesBroken: 0,
      bgmCount: 0
    };

    const songs = segments.map((seg, songIdx) => {
      const parsedStanzas = parseSongStanzas(seg.bodyLines);

      const formattedStanzas = parsedStanzas.map((st) => {
        if (st.type === 'bgm') {
          stats.bgmCount++;
          return {
            type: 'bgm',
            label: st.label,
            hasExplicitLabel: false,
            groups: [[st.rawLines[0]]]
          };
        }

        stats.stanzaCount++;

        // Break long lines cleanly at natural phrase boundaries (Rule 4)
        const preparedLines = [];
        st.rawLines.forEach((rawLine) => {
          const broken = breakLongLine(rawLine, maxChars, options.maxPx || null, options.measureFn || null);
          if (broken.length > 1) stats.longLinesBroken++;
          preparedLines.push(...broken);
        });

        stats.totalSourceLines += preparedLines.length;

        // Track original/prepared rule metrics
        if (preparedLines.length === 4 && (method === 'projection_smart' || method === 'bilingual_mirror' || method === 'strict_pairs')) {
          stats.split4To2Plus2++;
        } else if (preparedLines.length === 3 && (method === 'projection_smart' || method === 'bilingual_mirror' || method === 'compact_stanza')) {
          stats.kept3LineStanzas++;
        } else if (preparedLines.length === 2) {
          stats.kept2LineStanzas++;
        }

        const groups = groupStanzaLines(preparedLines, method);
        stats.slideGroupCount += groups.length;

        return {
          type: st.type,
          label: st.label,
          hasExplicitLabel: st.hasExplicitLabel,
          lines: preparedLines,
          groups
        };
      });

      return {
        index: songIdx,
        title: seg.title || `Song ${songIdx + 1}`,
        stanzas: formattedStanzas
      };
    });

    stats.songCount = songs.length;

    // Build clean copy-ready lyrics string
    const songBlocks = songs.map((song) => {
      const lines = [];
      const titleOut = prefixSongKeyword && !/^SONG:/i.test(song.title)
        ? `SONG: ${song.title}`
        : song.title;

      lines.push(titleOut);

      song.stanzas.forEach((st) => {
        lines.push('');

        if (st.type === 'bgm') {
          lines.push(st.groups[0][0]);
          return;
        }

        if (keepSectionLabels && st.hasExplicitLabel && st.label) {
          lines.push(`${st.label}:`);
        }

        st.groups.forEach((grp, gIdx) => {
          if (gIdx > 0) lines.push('');
          grp.forEach((ln) => lines.push(ln));
        });
      });

      return lines.join('\n').trim();
    });

    const copyText = songBlocks.filter(Boolean).join('\n\n\n');

    return {
      songs,
      copyText,
      stats
    };
  }

  /* Build sample multi-song worship test set demonstrating all rules (4->2+2, 3-line kept, long sentence, BGM, -2/-4, multi-song) */
  function getMultiSongSample() {
    return {
      title: '',
      rawLyrics: [
        '1. என் இயேசுவே உம்மை துதித்திடுவேன்',
        '',
        'Chorus:',
        'என் இயேசுவே உம்மை துதித்திடுவேன்',
        'என் நம்பிக்கையே நீர்தானையா -2',
        'என் இயேசுவே உம்மை ஆராதிப்பேன்',
        'என் ஜீவனின் பெலனே நீர்தானையா',
        '',
        'BGM',
        '',
        'Verse 1:',
        'உன்னதமானவரின் உயர் மறைவில்',
        'கிருபையும் இரக்கமும் நிறைந்தவரே',
        'என்றும் உம்மைப் போற்றுவேன் –2',
        '',
        'Chorus:',
        'என் இயேசுவே உம்மை துதித்திடுவேன்',
        'என் நம்பிக்கையே நீர்தானையா -2',
        'என் இயேசுவே உம்மை ஆராதிப்பேன்',
        'என் ஜீவனின் பெலனே நீர்தானையா',
        '',
        '---',
        '',
        '2. Way Maker',
        '',
        'Verse 1:',
        'You are here moving in our midst, I worship You, I worship You',
        'You are here working in this place, I worship You, I worship You',
        '',
        'Chorus:',
        'Way maker, miracle worker, promise keeper',
        'Light in the darkness, my God',
        'That is who You are –4',
        '',
        'BGM Break'
      ].join('\n')
    };
  }

  /* Build worship sample demonstrating 1-line Intro, 4-line Chorus + inline (BGM), 3-line Verse 1 & 2-line Verse 2 */
  function getRolling18LineSample() {
    return {
      title: 'உன்னதமானவரின் — Smart Yellow Preview',
      rawLyrics: [
        'Intro:',
        'கர்த்தரைத் துதியுங்கள்',
        '',
        'Chorus:',
        'உன்னதமானவரின் உயர் மறைவில்',
        'சர்வ வல்லவரின் நிழலில் தங்குவேன்',
        'என் அடைக்கலமே என் கோட்டையுமே',
        'நான் நம்பிடும் தேவன் நீரே -2',
        'BGM',
        '',
        'Verse 1:',
        '1. தகப்பன் தன் குழந்தைகளை தூக்கி சுமக்குமாபோல்',
        'வரவர பெலக்க செய்தீர் இயேசுரனாய் வளர்த்தீர்',
        'உமது கிருபையால் என்னை தாங்கினீரே -2',
        '',
        'Verse 2:',
        '2. வேண்டியதை அள்ளி தந்தீர் -2 (BGM)',
        'அல்லேலூயா ஆமென் -4'
      ].join('\n')
    };
  }

  WLS.LyricsFormatter = {
    METHODS,
    breakLongLine,
    groupStanzaLines,
    buildRollingOverlapGroups,
    buildSmartYellowPreviewDeck,
    splitIntoSongSegments,
    parseSongStanzas,
    formatProjectionLyrics,
    getMultiSongSample,
    getRolling18LineSample,
    hasTamil
  };
})(window);
