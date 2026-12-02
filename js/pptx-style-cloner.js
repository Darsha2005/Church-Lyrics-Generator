/* ==========================================================================
   Worship Lyrics Studio — Sample PPTX Style Cloner & Worship Design Engine
   Analyzes any uploaded .pptx deck (background, fonts, sizes, colors, align,
   line count, rolling overlap & yellow next-cue lines) + Smart Design Remixes
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});

  const REMIX_PRESETS = [
    { id: 'exact', label: 'Exact Sample Clone' },
    { id: 'sanctuary_glow', label: 'Contrast Scrim + Glow' },
    { id: 'worship_pro_hud', label: 'Worship HUD (Pill + Bar)' },
    { id: 'minimal_blackout', label: 'Blackout Stage Minimal' }
  ];

  function normalizeColorHex(c, fallback = '#FFFFFF') {
    if (!c) return fallback;
    const s = String(c).trim();
    if (/^#[0-9a-f]{6}$/i.test(s)) return s.toUpperCase();
    if (/^#[0-9a-f]{3}$/i.test(s)) {
      return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`.toUpperCase();
    }
    const rgb = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    if (rgb) {
      const hex = [rgb[1], rgb[2], rgb[3]]
        .map((v) => Math.max(0, Math.min(255, Number(v))).toString(16).padStart(2, '0'))
        .join('');
      return `#${hex}`.toUpperCase();
    }
    return fallback;
  }

  function extractPrimaryFontName(fontFamilyCss) {
    if (!fontFamilyCss) return 'Latha';
    const first = String(fontFamilyCss).split(',')[0] || '';
    return first.replace(/['"]/g, '').trim() || 'Latha';
  }

  function hasTamil(str) {
    return /[\u0B80-\u0BFF]/.test(str || '');
  }

  function median(nums, fallback = 0) {
    if (!nums || !nums.length) return fallback;
    const sorted = nums.slice().sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  }

  function modeValue(arr, fallback) {
    if (!arr || !arr.length) return fallback;
    const counts = new Map();
    arr.forEach((v) => counts.set(v, (counts.get(v) || 0) + 1));
    let best = fallback;
    let bestCount = -1;
    counts.forEach((c, k) => {
      if (c > bestCount) {
        bestCount = c;
        best = k;
      }
    });
    return best;
  }

  function extractVisualLinesFromSlide(slide) {
    const lines = [];
    if (!slide || !Array.isArray(slide.elements)) return lines;

    // Sort elements top-to-bottom so line extraction preserves visual top->bottom order
    const textShapes = slide.elements
      .filter((el) => el.kind === 'shape' && el.textBody && Array.isArray(el.textBody.paragraphs))
      .slice()
      .sort((a, b) => (a.xfrm?.y || 0) - (b.xfrm?.y || 0));

    textShapes.forEach((shape) => {
      shape.textBody.paragraphs.forEach((p) => {
        const align = p.align || 'center';
        const lineHeight = p.lineHeight || 1.35;
        let currentRuns = [];

        const flushLine = () => {
          const text = currentRuns.map((r) => r.text || '').join('').trim();
          if (!text) {
            currentRuns = [];
            return;
          }
          // Pick dominant non-empty run for styling
          const nonEmptyRuns = currentRuns.filter((r) => (r.text || '').trim().length > 0);
          const rep = nonEmptyRuns[0] || currentRuns[0] || {};
          const pt = rep.fontSizePx ? Math.round(rep.fontSizePx * (72 / 96)) : 40;
          lines.push({
            text,
            color: normalizeColorHex(rep.color, '#FFFFFF'),
            fontFamily: rep.fontFamily || "'Latha', 'Noto Sans Tamil', sans-serif",
            fontFaceName: extractPrimaryFontName(rep.fontFamily),
            fontSizePt: Math.max(14, Math.min(72, pt)),
            bold: Boolean(rep.bold),
            align,
            lineHeight
          });
          currentRuns = [];
        };

        (p.runs || []).forEach((r) => {
          if (r.br) {
            flushLine();
          } else {
            const parts = String(r.text || '').split('\n');
            parts.forEach((part, idx) => {
              if (idx > 0) flushLine();
              currentRuns.push(Object.assign({}, r, { text: part }));
            });
          }
        });
        flushLine();
      });
    });

    return lines;
  }

  function resolveDeckBackgroundSpec(slide, mediaMap) {
    const bg = slide?.background;
    if (!bg) return { type: 'color', value: '#000000' };
    if (bg.type === 'image' && bg.mediaPath && mediaMap?.[bg.mediaPath]) {
      return { type: 'image', value: mediaMap[bg.mediaPath] };
    }
    if (bg.type === 'gradient' && bg.css) {
      return { type: 'gradient', css: bg.css, value: '#090D16' };
    }
    if (bg.type === 'solid' && bg.color) {
      return { type: 'color', value: normalizeColorHex(bg.color, '#000000') };
    }
    return { type: 'color', value: '#000000' };
  }

  /* Analyze a parsed PPTX deck into a reusable Style Profile for Lyrics Generator */
  function analyzeDeck(parsedDeck, sourceName = 'Sample PPTX') {
    if (!parsedDeck || !Array.isArray(parsedDeck.slides) || !parsedDeck.slides.length) {
      throw new Error('Sample PPTX has no slides to analyze.');
    }

    const slideWidth = parsedDeck.slideWidth || 1280;
    const slideHeight = parsedDeck.slideHeight || 720;
    const slides = parsedDeck.slides;

    // Extract visual lines per slide
    const slideLineLists = slides.map((sl) => extractVisualLinesFromSlide(sl));

    // Skip Slide 0 if it looks like a single-line Title slide and there are lyric slides after
    let contentStartIdx = 0;
    let titleSlideInfo = null;
    if (slides.length > 1 && slideLineLists[0].length > 0 && slideLineLists[0].length <= 2) {
      contentStartIdx = 1;
      const tLine = slideLineLists[0][0];
      titleSlideInfo = {
        bg: resolveDeckBackgroundSpec(slides[0], parsedDeck.mediaMap),
        fontFamily: tLine.fontFamily,
        fontFaceName: tLine.fontFaceName,
        fontSizePt: tLine.fontSizePt,
        color: tLine.color
      };
    }

    const lyricSlideIndices = [];
    for (let i = contentStartIdx; i < slides.length; i++) {
      if (slideLineLists[i].length > 0) lyricSlideIndices.push(i);
    }
    if (!lyricSlideIndices.length && slideLineLists[0].length > 0) {
      lyricSlideIndices.push(0);
    }

    const repSlideIdx = lyricSlideIndices.length ? lyricSlideIndices[0] : 0;
    const repSlide = slides[repSlideIdx];
    const background = resolveDeckBackgroundSpec(repSlide, parsedDeck.mediaMap);

    // Capture decorative overlay logos/images (< 45% slide width) from representative slide
    const decorativeImages = (repSlide?.elements || [])
      .filter((el) => el.kind === 'image' && el.mediaPath && parsedDeck.mediaMap?.[el.mediaPath])
      .filter((el) => (el.xfrm?.w || 0) < slideWidth * 0.45 && (el.xfrm?.h || 0) < slideHeight * 0.45)
      .slice(0, 2)
      .map((el) => ({
        dataUrl: parsedDeck.mediaMap[el.mediaPath],
        xPct: Math.max(0, Math.min(90, ((el.xfrm.x || 0) / slideWidth) * 100)),
        yPct: Math.max(0, Math.min(90, ((el.xfrm.y || 0) / slideHeight) * 100)),
        wPct: Math.max(3, Math.min(40, ((el.xfrm.w || 80) / slideWidth) * 100)),
        hPct: Math.max(3, Math.min(40, ((el.xfrm.h || 80) / slideHeight) * 100))
      }));

    // Analyze lines & color/overlap patterns across lyric slides
    const allLineCounts = [];
    const primaryColors = [];
    const primaryFonts = [];
    const primaryFontFamilies = [];
    const primarySizes = [];
    const aligns = [];
    const lineHeights = [];
    const cueColors = [];
    const bottomCueCounts = [];
    const detectedOverlapCounts = [];
    let endWordDetected = null;
    let endColorDetected = '#FF3B30';
    let bilingualSlideHits = 0;

    lyricSlideIndices.forEach((idx, pos) => {
      let lines = slideLineLists[idx].slice();

      // Detect final END word on the last slide
      if (pos === lyricSlideIndices.length - 1 && lines.length > 1) {
        const lastLn = lines[lines.length - 1];
        if (/^(?:end|ஆமென்|amen)$/i.test(lastLn.text.trim()) && lastLn.color !== lines[0].color) {
          endWordDetected = lastLn.text.trim();
          endColorDetected = lastLn.color;
          lines = lines.slice(0, -1);
        }
      }

      if (!lines.length) return;
      allLineCounts.push(lines.length);

      const firstColor = lines[0].color;
      primaryColors.push(firstColor);
      primaryFonts.push(lines[0].fontFaceName);
      primaryFontFamilies.push(lines[0].fontFamily);
      primarySizes.push(lines[0].fontSizePt);
      aligns.push(lines[0].align || 'center');
      lineHeights.push(lines[0].lineHeight || 1.38);

      // Check bilingual Tamil top + Tanglish/Roman bottom
      const hasTopTamil = hasTamil(lines[0].text);
      const hasBottomLatin = lines.some((l, li) => li > 0 && !hasTamil(l.text) && /[a-zA-Z]{3,}/.test(l.text));
      if (hasTopTamil && hasBottomLatin && lines.every((l) => l.color === firstColor)) {
        bilingualSlideHits++;
      }

      // Check two-color White top + Yellow/Accent bottom cue pattern
      let bottomDiffCount = 0;
      let bottomCueCol = null;
      for (let k = lines.length - 1; k >= 1; k--) {
        if (lines[k].color !== firstColor) {
          if (!bottomCueCol) bottomCueCol = lines[k].color;
          if (lines[k].color === bottomCueCol) bottomDiffCount++;
          else break;
        } else {
          break;
        }
      }
      if (bottomDiffCount > 0 && bottomDiffCount < lines.length && bottomCueCol) {
        cueColors.push(bottomCueCol);
        bottomCueCounts.push(bottomDiffCount);
      }

      // Check overlap with next lyric slide
      if (pos < lyricSlideIndices.length - 1) {
        const nextLines = slideLineLists[lyricSlideIndices[pos + 1]];
        const norm = (t) => String(t || '').trim().replace(/\s+/g, ' ');
        for (let ov = Math.min(3, lines.length - 1, nextLines.length - 1); ov >= 1; ov--) {
          const tail = lines.slice(lines.length - ov).map((l) => norm(l.text));
          const head = nextLines.slice(0, ov).map((l) => norm(l.text));
          if (tail.every((t, ti) => t === head[ti])) {
            detectedOverlapCounts.push(ov);
            break;
          }
        }
      }
    });

    const linesPerSlide = Math.max(1, Math.min(10, median(allLineCounts, 4)));
    const primaryColor = modeValue(primaryColors, '#FFFFFF');
    const primaryFontFace = modeValue(primaryFonts, 'Latha');
    const primaryFontFamily = modeValue(primaryFontFamilies, "'Latha', 'Noto Sans Tamil', sans-serif");
    const primarySizePt = median(primarySizes, linesPerSlide >= 6 ? 29 : 40);
    const textAlign = modeValue(aligns, 'center');
    const lineHeight = Number(modeValue(lineHeights, 1.4).toFixed(2));

    const hasCueColors = cueColors.length > 0 && bottomCueCounts.length > 0;
    const cueColor = hasCueColors ? modeValue(cueColors, '#FFC000') : '#FFC000';
    const yellowCueCount = hasCueColors ? median(bottomCueCounts, 2) : 0;
    const overlapCount = detectedOverlapCounts.length
      ? median(detectedOverlapCounts, yellowCueCount || 2)
      : yellowCueCount;

    let suggestedMethod = 'projection_smart';
    let patternLabel = `${linesPerSlide} Lines/Slide • ${textAlign}`;

    if (hasCueColors || overlapCount > 0) {
      suggestedMethod = 'rolling_overlap';
      const ov = Math.max(1, overlapCount || yellowCueCount || 2);
      const wCount = Math.max(1, linesPerSlide - ov);
      patternLabel = hasCueColors
        ? `Rolling ${linesPerSlide}L (${wCount} ${primaryColor === '#FFFFFF' ? 'White' : 'Main'} + ${ov} Cue)`
        : `Rolling ${linesPerSlide}L (${ov} overlap + ${wCount} new)`;
    } else if (bilingualSlideHits >= Math.max(1, Math.floor(lyricSlideIndices.length / 2))) {
      suggestedMethod = 'bilingual_mirror';
      patternLabel = 'Tamil + Tanglish Mirror';
    } else if (linesPerSlide <= 2) {
      suggestedMethod = 'strict_pairs';
      patternLabel = '2-Line Minimalist Slides';
    } else if (linesPerSlide === 4) {
      suggestedMethod = 'compact_stanza';
      patternLabel = '4-Line Stanza Blocks';
    }

    return {
      id: WLS.uid('tpl'),
      sourceName: String(sourceName || 'Sample PPTX').replace(/\.pptx$/i, ''),
      slideCount: parsedDeck.slideCount,
      slideWidth,
      slideHeight,
      background,
      titleSlideBg: titleSlideInfo?.bg || background,
      titleColor: titleSlideInfo?.color || primaryColor,
      decorativeImages,
      primaryFontFace,
      primaryFontFamily,
      primarySizePt,
      primaryColor,
      bold: true,
      textAlign,
      lineHeight,
      linesPerSlide,
      overlapCount,
      newLinesCount: Math.max(1, linesPerSlide - overlapCount),
      hasCueColors,
      cueColor,
      yellowCueCount,
      endWordDetected,
      endColorDetected,
      suggestedMethod,
      patternLabel,

      // Interactive "New Ideas" Enhancements (applied live on top of cloned template)
      remixPreset: 'exact',
      scrimOpacity: 0,
      addDropShadow: true,
      showSectionPill: false,
      showProgressBar: false
    };
  }

  WLS.PptxStyleCloner = {
    REMIX_PRESETS,
    analyzeDeck
  };
})(window);
