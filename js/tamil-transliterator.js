/* ==========================================================================
   Worship Lyrics Studio — Tamil-to-Tanglish Phonetic Transliteration & Analysis
   Preserves Tamil pronunciation in Roman letters (never translates meaning)
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});

  // Curated Christian Worship, Biblical Names & Common Tamil Lyric Lexicon
  // Keys are normalized Tamil words (without trailing punctuation)
  const WORSHIP_LEXICON = {
    'இயேசு': 'Yesu',
    'இயேசுவே': 'Yesuvae',
    'இயேசுவின்': 'Yesuvin',
    'இயேசுவை': 'Yesuvai',
    'இயேசுவுக்கு': 'Yesuvukku',
    'இயேசையா': 'Yesaiya',
    'யேசு': 'Yesu',
    'யேசுவே': 'Yesuvae',
    'யேசுரனாய்': 'Yesuranaai',
    'கிறிஸ்து': 'Kristhu',
    'கிறிஸ்துவே': 'Kristhuvae',
    'கிறிஸ்துவின்': 'Kristhuvin',
    'தேவன்': 'Devan',
    'தேவனே': 'Devanae',
    'தேவனுக்கு': 'Devanukku',
    'தெய்வம்': 'Deivam',
    'தெய்வமே': 'Deivamae',
    'ஆண்டவர்': 'Aandavar',
    'ஆண்டவரே': 'Aandavarae',
    'கர்த்தர்': 'Karthar',
    'கர்த்தரே': 'Kartharae',
    'கர்த்தரின்': 'Kartharin',
    'கர்த்தரை': 'Kartharai',
    'பரலோகம்': 'paralogam',
    'பரலோக': 'paraloga',
    'பரிசுத்த': 'parisutha',
    'பரிசுத்தர்': 'Parisuthar',
    'பரிசுத்தரே': 'Parisutharae',
    'தூயவரே': 'Thooyavarae',
    'தூயவர்': 'Thooyavar',
    'ஆவியானவர்': 'Aaviyaanavar',
    'ஆவியானவரே': 'Aaviyaanavarae',
    'அல்லேலூயா': 'Hallelujah',
    'ஆமென்': 'Amen',
    'ஓசன்னா': 'Hosanna',
    'இம்மானுவேல்': 'Immanuel',
    'யெகோவா': 'Yegova',
    'மேசியா': 'Mesiya',
    'இரட்சகர்': 'Ratchagar',
    'இரட்சகரே': 'Ratchagarae',
    'மீட்பர்': 'Meetpar',
    'மீட்பரே': 'Meetparae',
    'பிதா': 'Pithaa',
    'பிதாவே': 'Pithaavae',
    'தந்தை': 'thanthai',
    'தகப்பன்': 'thagappan',
    'மகன்': 'magan',
    'குமாரன்': 'kumaaran',
    'ராஜா': 'Raaja',
    'ராஜாவே': 'Raajaavae',
    'துதி': 'thuthi',
    'துதியும்': 'thuthiyum',
    'துதிப்பேன்': 'thuthippen',
    'துதித்திடுவேன்': 'thuthithiduven',
    'துதிக்கிறோம்': 'thuthikkirom',
    'போற்றுவேன்': 'potruven',
    'போற்றிடுவேன்': 'potriduven',
    'பாடுவேன்': 'paaduven',
    'பாடுகிறோம்': 'paadugirom',
    'ஆராதனை': 'aaradhanai',
    'ஆராதிப்பேன்': 'aaraadhippen',
    'ஆராதிப்போம்': 'aaraadhippom',
    'வணங்குவேன்': 'vananguven',
    'நம்பிக்கை': 'nambikkai',
    'நம்பிக்கையே': 'nambikkaiyae',
    'நம்புகிறேன்': 'nambugiren',
    'நம்புவேன்': 'nambuven',
    'நீர்தானையா': 'neerthaanaiya',
    'நீரே': 'neerae',
    'நீர்': 'neer',
    'என்': 'en',
    'என்னை': 'ennai',
    'என்னைக்': 'ennai',
    'எங்கள்': 'engal',
    'எனக்கு': 'enakku',
    'உம்': 'um',
    'உம்மை': 'ummai',
    'உம்மைப்': 'ummai',
    'உம்மையே': 'ummaiye',
    'உமக்கு': 'umakku',
    'உமக்கே': 'umakke',
    'உமது': 'umadhu',
    'உம்முடைய': 'ummudaiya',
    'கிருபை': 'kirubai',
    'கிருபையும்': 'kirubaiyum',
    'கிருபையின்': 'kirubaiyin',
    'அன்பு': 'anbu',
    'அன்பே': 'anbae',
    'அன்பின்': 'anbin',
    'மகிமை': 'magimai',
    'மகிமையும்': 'magimaiyum',
    'மகிமையால்': 'magimaiyaal',
    'வல்லமை': 'vallamai',
    'வல்லவரே': 'vallavarae',
    'நல்லவரே': 'nallavarae',
    'உயர்ந்தவரே': 'uyarnthavarae',
    'உன்னதமானவரின்': 'unnadhamanavarin',
    'உன்னதமானவரே': 'unnadhamanavarae',
    'உயர்': 'uyar',
    'மறைவில்': 'maraivil',
    'வைத்தவரே': 'vaithavarae',
    'இதுவரை': 'idhuvarai',
    'கொண்டுவர': 'konduvara',
    'நான்': 'naan',
    'எம்மாத்திரம்': 'emmaathiram',
    'தன்': 'than',
    'குழந்தைகளை': 'kuzhandhaigalai',
    'தூக்கி': 'thookki',
    'சுமக்குமாபோல்': 'sumakkumaapol',
    'வரவர': 'varavara',
    'பலக்க': 'balakka',
    'செய்தீர்': 'seidheer',
    'வளர்த்தீர்': 'valartheer',
    'சிலுவை': 'siluvai',
    'சிலுவையில்': 'siluvaiyil',
    'இரத்தம்': 'ratham',
    'இரத்தமே': 'rathamae',
    'கல்வாரி': 'Kalvaari',
    'சீயோன்': 'Seeyon',
    'இஸ்ரவேல்': 'Isravel',
    'தாவீது': 'Thaaveedhu',
    'ஆபிரகாம்': 'Aabirahaam',
    'மோசே': 'Mose',
    'ஜீவன்': 'jeevan',
    'நித்திய': 'nithiya',
    'சமாதானம்': 'samaadhaanam',
    'சந்தோஷம்': 'santhosham',
    'ஆறுதல்': 'aarudhal',
    'பெலன்': 'belan',
    'பெலனே': 'belanae',
    'கேடகம்': 'kedagam',
    'கோட்டை': 'kottai',
    'கன்மலை': 'kanmalai',
    'நன்றி': 'nandri',
    'ஸ்தோத்திரம்': 'sthothiram',
    'ஒன்று': 'ondru',
    'இரண்டு': 'irandu',
    'மூன்று': 'moondru',
    'வரி': 'vari',
    'தமிழ்': 'Tamil',
    'என்றும்': 'endrum',
    'என்றென்றும்': 'endrendrum',
    'போதும்': 'podhum',
    'மாத்திரம்': 'maathiram',
    'இரக்கம்': 'irakkam',
    'இரக்கமும்': 'irakkamum',
    'வாசல்': 'vaasal',
    'பிரசன்னம்': 'prasannam',
    'சமுகம்': 'samugam',
    'சமுகத்தில்': 'samugathil',
    'நாமம்': 'naamam',
    'நாமத்தை': 'naamaththai',
    'ஜெபம்': 'jebam',
    'வேதம்': 'vedham',
    'வசனம்': 'vasanam',
    'என்னோடிருக்க': 'ennodirukka',
    'உயர்த்திடுவார்': 'uyarthiduvaar',
    'உன்னை': 'unnai',
    'உன்னைக்': 'unnai',
    'மேல்': 'mel',
    'நிலைநிறுத்திடுவார்': 'nilainiruthiduvaar',
    'கரம்': 'karam',
    'கால்களை': 'kaalkalai',
    'சூழ்நிலையும்': 'soozhnilaiyum',
    'எந்த': 'entha',
    'யார்': 'yaar',
    'கைவிட்டாலும்': 'kaivittaalum',
    'கைவிடமாட்டார்': 'kaividamaattaar',
    'தம்': 'tham',
    'தன்': 'than',
    'கரத்தினால்': 'karathinaal',
    'காத்து': 'kaathu'
  };

  // Independent Vowels
  const VOWELS = {
    'அ': 'a',
    'ஆ': 'aa',
    'இ': 'i',
    'ஈ': 'ee',
    'உ': 'u',
    'ஊ': 'oo',
    'எ': 'e',
    'ஏ': 'ae',
    'ஐ': 'ai',
    'ஒ': 'o',
    'ஓ': 'o',
    'ஔ': 'au'
  };

  // Vowel Diacritics (Uyirmei markers)
  const VOWEL_SIGNS = {
    'ா': 'aa',
    'ி': 'i',
    'ீ': 'ee',
    'ு': 'u',
    'ூ': 'oo',
    'ெ': 'e',
    'ே': 'ae',
    'ை': 'ai',
    'ொ': 'o',
    'ோ': 'o',
    'ௌ': 'au'
  };

  const PULLI = '்';

  const CONSONANTS = {
    'க': 'k',
    'ங': 'ng',
    'ச': 's',
    'ஞ': 'ny',
    'ட': 't',
    'ண': 'n',
    'த': 'th',
    'ந': 'n',
    'ப': 'p',
    'ம': 'm',
    'ய': 'y',
    'ர': 'r',
    'ல': 'l',
    'வ': 'v',
    'ழ': 'zh',
    'ள': 'l',
    'ற': 'r',
    'ன': 'n',
    // Grantha
    'ஜ': 'j',
    'ஷ': 'sh',
    'ஸ': 's',
    'ஹ': 'h'
  };

  const INTERVOCALIC_SOFT = {
    'க': 'g',
    'ச': 's',
    'ட': 'd',
    'த': 'dh',
    'ப': 'b'
  };

  const POST_NASAL_VOICED = {
    'ங:க': 'ng',
    'ஞ:ச': 'nj',
    'ண:ட': 'nd',
    'ந:த': 'nth',
    'ன:ற': 'ndr',
    'ம:ப': 'mb'
  };

  function isTamilChar(ch) {
    if (!ch) return false;
    const cp = ch.codePointAt(0);
    return cp >= 0x0b80 && cp <= 0x0bff;
  }

  function hasTamil(text) {
    return /[\u0B80-\u0BFF]/.test(String(text || ''));
  }

  function transliterateTamilWord(word) {
    // Strip leading/trailing punctuation while preserving it
    const match = String(word).match(/^([^[\u0B80-\u0BFF]*)([\u0B80-\u0BFF]+)([^[\u0B80-\u0BFF]*)$/);
    if (!match) return { roman: word, confident: true };

    const [, prefix, core, suffix] = match;

    // 1. Check Worship & Biblical Lexicon first
    if (WORSHIP_LEXICON[core]) {
      return { roman: `${prefix}${WORSHIP_LEXICON[core]}${suffix}`, confident: true };
    }

    // 2. Phonetic syllable-by-syllable conversion
    const chars = Array.from(core);
    let out = '';
    let i = 0;

    while (i < chars.length) {
      const ch = chars[i];

      // Special conjunct: க்ஷ -> ksh
      if (ch === 'க' && chars[i + 1] === PULLI && chars[i + 2] === 'ஷ') {
        const nextSign = chars[i + 3];
        if (nextSign === PULLI) {
          out += 'ksh';
          i += 4;
        } else if (VOWEL_SIGNS[nextSign]) {
          out += 'ksh' + VOWEL_SIGNS[nextSign];
          i += 4;
        } else {
          out += 'ksha';
          i += 3;
        }
        continue;
      }

      // Special: ஶ்ரீ -> sri
      if ((ch === 'ஶ' || ch === 'ஸ') && chars[i + 1] === PULLI && chars[i + 2] === 'ர' && chars[i + 3] === 'ீ') {
        out += 'sri';
        i += 4;
        continue;
      }

      // Independent vowels
      if (VOWELS[ch]) {
        out += VOWELS[ch];
        i++;
        continue;
      }

      // Aytham ஃ
      if (ch === 'ஃ') {
        out += 'h';
        i++;
        continue;
      }

      // Consonants
      if (CONSONANTS[ch]) {
        const next = chars[i + 1];

        // Geminated consonant: C + pulli + C (e.g., க்க, த்த, ப்ப, ச்ச, ட்ட, ற்ற)
        if (next === PULLI && chars[i + 2] === ch) {
          const gemMap = {
            'க': 'kk',
            'ச': 'ch',
            'ட': 'tt',
            'த': 'th',
            'ப': 'pp',
            'ற': 'tr',
            'ம': 'mm',
            'ன': 'nn',
            'ண': 'nn',
            'ல': 'll',
            'ள': 'll',
            'ர': 'rr',
            'ய': 'yy',
            'வ': 'vv',
            'ந': 'nn'
          };
          const afterSecond = chars[i + 3];
          const gemSound = gemMap[ch] || (CONSONANTS[ch] + CONSONANTS[ch]);
          if (afterSecond === PULLI) {
            out += gemSound;
            i += 4;
          } else if (VOWEL_SIGNS[afterSecond]) {
            out += gemSound + VOWEL_SIGNS[afterSecond];
            i += 4;
          } else {
            out += gemSound + 'a';
            i += 3;
          }
          continue;
        }

        // Nasal + Stop cluster: N + pulli + C (e.g., ந்த, ம்ப, ண்ட, ங்க, ஞ்ச, ன்ற)
        if (next === PULLI && POST_NASAL_VOICED[`${ch}:${chars[i + 2]}`]) {
          const cluster = POST_NASAL_VOICED[`${ch}:${chars[i + 2]}`];
          const afterSecond = chars[i + 3];
          if (afterSecond === PULLI) {
            out += cluster;
            i += 4;
          } else if (VOWEL_SIGNS[afterSecond]) {
            out += cluster + VOWEL_SIGNS[afterSecond];
            i += 4;
          } else {
            out += cluster + 'a';
            i += 3;
          }
          continue;
        }

        // Determine base consonant sound (contextual voicing when medial & non-geminated)
        let baseSound = CONSONANTS[ch];
        const prev = i > 0 ? chars[i - 1] : null;
        if (i > 0 && next !== PULLI && INTERVOCALIC_SOFT[ch] && prev !== PULLI) {
          baseSound = INTERVOCALIC_SOFT[ch];
        }

        if (next === PULLI) {
          out += baseSound;
          i += 2;
        } else if (VOWEL_SIGNS[next]) {
          let v = VOWEL_SIGNS[next];
          // Final -ே commonly pronounced -ae / -e; final -உ after stop slightly softer, keep 'u'
          if (v === 'ae' && i + 2 < chars.length) v = 'e';
          out += baseSound + v;
          i += 2;
        } else {
          // Inherent 'a'
          out += baseSound + 'a';
          i += 1;
        }
        continue;
      }

      // Unknown Tamil character fallback
      out += ch;
      i++;
    }

    // Clean final vowel smoothing: ending 'ai' stays, word-initial capitalized by sentence formatter
    return {
      roman: `${prefix}${out}${suffix}`,
      confident: Boolean(WORSHIP_LEXICON[core])
    };
  }

  function transliterateLine(tamilLine) {
    const raw = String(tamilLine || '').trim();
    if (!raw) return { tanglish: '', confident: true, isInstruction: false };

    // Preserve pure performance/BGM notes unchanged
    if (isInstructionLine(raw)) {
      return { tanglish: raw, confident: true, isInstruction: true };
    }

    // Split by whitespace while preserving spacing and trailing repetition markers (-2, -4, x2)
    const tokens = raw.split(/(\s+)/);
    let lexiconHits = 0;
    let tamilWords = 0;

    const converted = tokens
      .map((tok) => {
        if (!tok || /^\s+$/.test(tok)) return tok;
        if (!hasTamil(tok)) return tok;
        tamilWords++;
        const res = transliterateTamilWord(tok);
        if (res.confident) lexiconHits++;
        return res.roman;
      })
      .join('');

    // Capitalize first alphabetic character of the line
    const formatted = converted.replace(/^([^A-Za-z]*)([a-z])/, (_, pre, c) => `${pre}${c.toUpperCase()}`);
    const confident = tamilWords > 0 && lexiconHits === tamilWords;

    return {
      tanglish: formatted,
      confident,
      isInstruction: false
    };
  }

  function isInstructionLine(line) {
    const s = String(line || '').trim();
    return /^(?:\[?\s*(?:bgm|instrumental|music|interlude|solo|piano|guitar|drums)\s*\]?|\-\s*[24]|x\s*[24]|repeat\s*(?:chorus|verse|\d+)?)$/i.test(s);
  }

  function isSectionHeader(line) {
    const s = String(line || '').trim();
    return /^(?:chorus|verse\s*\d*|pre-?chorus|bridge|ending|intro|outro|pallavi|anupallavi|charanam\s*\d*|பல்லவி|அனுபல்லவி|சரணம்\s*\d*)\s*:?$/i.test(s);
  }

  function detectSectionType(headerLine) {
    const s = String(headerLine || '').toLowerCase();
    if (s.includes('chorus') || s.includes('pallavi') || s.includes('பல்லவி')) return 'chorus';
    if (s.includes('bridge')) return 'bridge';
    if (s.includes('ending') || s.includes('outro')) return 'ending';
    return 'verse';
  }

  /* Analyze raw Tamil lyrics into structured stanzas, headers, BGM notes & line items */
  function analyzeTamilLyrics(rawLyrics) {
    const rawLines = String(rawLyrics || '').split(/\r?\n/);
    const stanzas = [];
    let current = null;

    const flush = () => {
      if (current && current.lines.length > 0) {
        stanzas.push(current);
      }
      current = null;
    };

    rawLines.forEach((rawLine) => {
      const line = rawLine.trim();
      if (!line) {
        flush();
        return;
      }

      if (isSectionHeader(line)) {
        flush();
        current = {
          type: detectSectionType(line),
          label: line.replace(/:$/, ''),
          lines: []
        };
        return;
      }

      if (isInstructionLine(line)) {
        flush();
        stanzas.push({
          type: 'bgm',
          label: line,
          lines: [{ tamil: line, tanglish: line, isInstruction: true, status: 'verified' }]
        });
        return;
      }

      if (!current) {
        current = {
          type: stanzas.length === 0 ? 'chorus' : 'verse',
          label: `Stanza ${stanzas.length + 1}`,
          lines: []
        };
      }

      const tr = transliterateLine(line);
      current.lines.push({
        tamil: line,
        tanglish: tr.tanglish,
        isInstruction: false,
        status: tr.confident ? 'auto-high' : 'needs-review'
      });
    });

    flush();
    return stanzas;
  }

  /* Split an overlong line cleanly at natural phrase boundary without changing words or order */
  function splitAtNaturalBoundary(text) {
    const words = String(text || '').trim().split(/\s+/).filter(Boolean);
    if (words.length < 4) return null;

    // Prefer comma / semicolon / dash boundaries near middle
    const mid = Math.floor(words.length / 2);
    let splitIdx = -1;
    for (let offset = 0; offset <= Math.floor(words.length / 3); offset++) {
      for (const candidate of [mid + offset, mid - offset]) {
        if (candidate > 1 && candidate < words.length - 1) {
          if (/[,;—–\-]$/.test(words[candidate - 1])) {
            splitIdx = candidate;
            break;
          }
        }
      }
      if (splitIdx !== -1) break;
    }
    if (splitIdx === -1) splitIdx = mid;

    return [words.slice(0, splitIdx).join(' '), words.slice(splitIdx).join(' ')];
  }

  /* Synchronized natural phrase-boundary split for a Tamil + Tanglish pair */
  function splitPairOnce(tamilLine, tanglishLine) {
    const tWords = String(tamilLine || '').trim().split(/\s+/).filter(Boolean);
    const eWords = String(tanglishLine || '').trim().split(/\s+/).filter(Boolean);

    if (tWords.length < 2 && eWords.length < 2) return null;

    // Never leave a trailing -2 / -4 repetition token stranded alone as the first word of part 2
    const isRepToken = (w) => /^[-–]?\s*[24]$|^x[24]$/i.test(w);
    let tLimit = tWords.length;
    if (tLimit >= 3 && isRepToken(tWords[tLimit - 1])) tLimit--;

    let tSplit = Math.max(1, Math.floor(tLimit / 2));
    for (let offset = 0; offset <= Math.floor(tLimit / 3); offset++) {
      for (const c of [tSplit + offset, tSplit - offset]) {
        if (c >= 1 && c < tLimit && /[,;—–]$/.test(tWords[c - 1])) {
          tSplit = c;
          break;
        }
      }
    }

    let eLimit = eWords.length;
    if (eLimit >= 3 && isRepToken(eWords[eLimit - 1])) eLimit--;

    let eSplit = -1;
    // Try matching punctuation boundary in Tanglish too
    for (let i = 1; i < eLimit; i++) {
      if (/[,;—–]$/.test(eWords[i - 1])) {
        eSplit = i;
        break;
      }
    }
    if (eSplit === -1) {
      const ratio = tWords.length ? tSplit / tWords.length : 0.5;
      eSplit = Math.max(1, Math.min(eLimit - 1, Math.round(ratio * eWords.length)));
    }

    const t1 = tWords.slice(0, tSplit).join(' ').replace(/,\s*$/, '');
    const t2 = tWords.slice(tSplit).join(' ');
    const e1 = eWords.slice(0, eSplit).join(' ').replace(/,\s*$/, '');
    const e2 = eWords.slice(eSplit).join(' ');

    if (!t1 || !t2 || !e1 || !e2) return null;
    // Capitalize start of second Tanglish phrase cleanly
    const e2Cap = e2.replace(/^([^A-Za-z]*)([a-z])/, (_, pre, ch) => `${pre}${ch.toUpperCase()}`);
    return [
      { tamil: t1, tanglish: e1 },
      { tamil: t2, tanglish: e2Cap }
    ];
  }

  function splitPairToFitWidth(tamilLine, tanglishLine, maxPx, measureTamil, measureTanglish, depth = 0) {
    const tW = measureTamil(tamilLine);
    const eW = measureTanglish(tanglishLine);
    if ((tW <= maxPx && eW <= maxPx) || depth >= 3) {
      return [{ tamil: tamilLine, tanglish: tanglishLine }];
    }
    const parts = splitPairOnce(tamilLine, tanglishLine);
    if (!parts) {
      return [{ tamil: tamilLine, tanglish: tanglishLine }];
    }
    return [
      ...splitPairToFitWidth(parts[0].tamil, parts[0].tanglish, maxPx, measureTamil, measureTanglish, depth + 1),
      ...splitPairToFitWidth(parts[1].tamil, parts[1].tanglish, maxPx, measureTamil, measureTanglish, depth + 1)
    ];
  }

  WLS.TamilTransliterator = {
    WORSHIP_LEXICON,
    hasTamil,
    isTamilChar,
    isInstructionLine,
    isSectionHeader,
    transliterateWord: transliterateTamilWord,
    transliterateLine,
    analyzeTamilLyrics,
    splitAtNaturalBoundary,
    splitPairOnce,
    splitPairToFitWidth
  };
})(window);
