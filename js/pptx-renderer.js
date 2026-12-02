/* ==========================================================================
   Worship Lyrics Studio — High-Fidelity OpenXML (.pptx) Parser & Renderer (v2)
   Supports clrMap/clrMapOvr, Placeholder & Master txStyles inheritance,
   bgRef/bgFillStyleLst, gradients, images, shapes, tables & Tamil Unicode
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});
  const EMU_PER_PX = 9525; // 96 DPI: 914400 / 96
  const PARSER_VERSION = 2;

  function emuToPx(val) {
    const n = Number(val);
    return Number.isFinite(n) ? n / EMU_PER_PX : 0;
  }

  function parseXml(xmlText) {
    const parser = new DOMParser();
    return parser.parseFromString(xmlText, 'application/xml');
  }

  function childByLocalName(parent, localName) {
    if (!parent || !parent.children) return null;
    for (let i = 0; i < parent.children.length; i++) {
      if (parent.children[i].localName === localName) return parent.children[i];
    }
    return null;
  }

  function childrenByLocalName(parent, localName) {
    const res = [];
    if (!parent || !parent.children) return res;
    for (let i = 0; i < parent.children.length; i++) {
      if (parent.children[i].localName === localName) res.push(parent.children[i]);
    }
    return res;
  }

  function findDescendant(parent, localName) {
    if (!parent) return null;
    const stack = Array.from(parent.children || []);
    while (stack.length) {
      const node = stack.shift();
      if (node.localName === localName) return node;
      if (node.children && node.children.length) {
        stack.unshift(...Array.from(node.children));
      }
    }
    return null;
  }

  function resolveZipPath(baseFile, target) {
    if (!target) return '';
    if (target.startsWith('/')) return target.slice(1);
    const parts = baseFile.split('/');
    parts.pop();
    const segs = target.split('/');
    for (const seg of segs) {
      if (seg === '..') parts.pop();
      else if (seg !== '.' && seg !== '') parts.push(seg);
    }
    return parts.join('/');
  }

  function relsPathFor(filePath) {
    const idx = filePath.lastIndexOf('/');
    if (idx === -1) return `_rels/${filePath}.rels`;
    return `${filePath.slice(0, idx)}/_rels/${filePath.slice(idx + 1)}.rels`;
  }

  function mimeFromExt(path) {
    const ext = (path.split('.').pop() || '').toLowerCase();
    const map = {
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      gif: 'image/gif',
      svg: 'image/svg+xml',
      webp: 'image/webp',
      bmp: 'image/bmp'
    };
    return map[ext] || 'image/png';
  }

  function clamp255(v) {
    return Math.max(0, Math.min(255, Math.round(v)));
  }

  function applyColorTransforms(hex, colorNode) {
    if (!hex || !colorNode) return hex;
    let r = parseInt(hex.slice(1, 3), 16);
    let g = parseInt(hex.slice(3, 5), 16);
    let b = parseInt(hex.slice(5, 7), 16);
    let alpha = 1;

    const lumMod = childByLocalName(colorNode, 'lumMod');
    const lumOff = childByLocalName(colorNode, 'lumOff');
    const tint = childByLocalName(colorNode, 'tint');
    const shade = childByLocalName(colorNode, 'shade');
    const alphaNode = childByLocalName(colorNode, 'alpha');

    if (lumMod || lumOff) {
      const mod = lumMod ? Number(lumMod.getAttribute('val')) / 100000 : 1;
      const off = lumOff ? (Number(lumOff.getAttribute('val')) / 100000) * 255 : 0;
      r = clamp255(r * mod + off);
      g = clamp255(g * mod + off);
      b = clamp255(b * mod + off);
    }
    if (tint) {
      const t = Number(tint.getAttribute('val')) / 100000;
      r = clamp255(r + (255 - r) * (1 - t));
      g = clamp255(g + (255 - g) * (1 - t));
      b = clamp255(b + (255 - b) * (1 - t));
    }
    if (shade) {
      const s = Number(shade.getAttribute('val')) / 100000;
      r = clamp255(r * s);
      g = clamp255(g * s);
      b = clamp255(b * s);
    }
    if (alphaNode) {
      alpha = Number(alphaNode.getAttribute('val')) / 100000;
    }

    if (alpha < 0.999) {
      return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
    }
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  }

  function resolveColorNode(parentNode, themeColors, phClrHex = null) {
    if (!parentNode) return null;
    const srgb = childByLocalName(parentNode, 'srgbClr');
    if (srgb) {
      const val = `#${(srgb.getAttribute('val') || '000000').slice(0, 6)}`;
      return applyColorTransforms(val, srgb);
    }
    const scheme = childByLocalName(parentNode, 'schemeClr');
    if (scheme) {
      const key = scheme.getAttribute('val') || 'tx1';
      let base = key === 'phClr' && phClrHex ? phClrHex : (themeColors[key] || '#FFFFFF');
      if (base.startsWith('rgba')) return base;
      return applyColorTransforms(base, scheme);
    }
    const prst = childByLocalName(parentNode, 'prstClr');
    if (prst) {
      const name = (prst.getAttribute('val') || 'black').toLowerCase();
      const prstMap = { black: '#000000', white: '#FFFFFF', red: '#FF0000', blue: '#0000FF', yellow: '#FFFF00', green: '#008000' };
      return applyColorTransforms(prstMap[name] || '#000000', prst);
    }
    const sys = childByLocalName(parentNode, 'sysClr');
    if (sys) {
      const last = sys.getAttribute('lastClr');
      if (last) return applyColorTransforms(`#${last.slice(0, 6)}`, sys);
    }
    return null;
  }

  function resolveFill(containerNode, rels, basePath, themeColors, mediaMap, phClrHex = null) {
    if (!containerNode) return null;
    if (childByLocalName(containerNode, 'noFill')) return { type: 'none' };

    const solid = childByLocalName(containerNode, 'solidFill');
    if (solid) {
      const color = resolveColorNode(solid, themeColors, phClrHex);
      return color ? { type: 'solid', color } : null;
    }

    const grad = childByLocalName(containerNode, 'gradFill');
    if (grad) {
      const gsLst = childByLocalName(grad, 'gsLst');
      const stops = childrenByLocalName(gsLst, 'gs').map((gs) => ({
        pos: Math.round((Number(gs.getAttribute('pos') || 0) / 100000) * 100),
        color: resolveColorNode(gs, themeColors, phClrHex) || '#000000'
      }));
      stops.sort((a, b) => a.pos - b.pos);
      const lin = childByLocalName(grad, 'lin');
      const ang = lin ? Math.round((Number(lin.getAttribute('ang') || 0) / 60000) + 90) % 360 : 180;
      if (stops.length) {
        return {
          type: 'gradient',
          css: `linear-gradient(${ang}deg, ${stops.map((s) => `${s.color} ${s.pos}%`).join(', ')})`
        };
      }
    }

    const blipFill = childByLocalName(containerNode, 'blipFill');
    if (blipFill) {
      const blip = childByLocalName(blipFill, 'blip');
      const rId = blip?.getAttribute('r:embed') || blip?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed');
      if (rId && rels[rId]) {
        const mediaPath = resolveZipPath(basePath, rels[rId].target);
        if (mediaMap[mediaPath]) {
          return { type: 'image', mediaPath };
        }
      }
    }

    return null;
  }

  function parseXfrm(xfrmNode) {
    if (!xfrmNode) return null;
    const off = childByLocalName(xfrmNode, 'off');
    const ext = childByLocalName(xfrmNode, 'ext');
    if (!off || !ext) return null;
    return {
      x: emuToPx(off.getAttribute('x') || 0),
      y: emuToPx(off.getAttribute('y') || 0),
      w: emuToPx(ext.getAttribute('cx') || 0),
      h: emuToPx(ext.getAttribute('cy') || 0),
      rot: Number(xfrmNode.getAttribute('rot') || 0) / 60000,
      flipH: xfrmNode.getAttribute('flipH') === '1',
      flipV: xfrmNode.getAttribute('flipV') === '1'
    };
  }

  /* Extract style defaults from a <a:lstStyle> or <p:titleStyle>/<p:bodyStyle> element */
  function extractStyleLevels(styleContainer, themeColors, themeFonts) {
    const levels = {};
    if (!styleContainer) return levels;
    for (let lvl = 1; lvl <= 9; lvl++) {
      const pPr = childByLocalName(styleContainer, `lvl${lvl}pPr`);
      if (!pPr) continue;
      const defRPr = childByLocalName(pPr, 'defRPr');
      const algnMap = { l: 'left', ctr: 'center', r: 'right', just: 'justify' };
      const latin = childByLocalName(defRPr, 'latin');
      const cs = childByLocalName(defRPr, 'cs');
      let fontFace = cs?.getAttribute('typeface') || latin?.getAttribute('typeface') || '';
      if (fontFace.startsWith('+mj')) fontFace = themeFonts.major || 'Inter';
      if (fontFace.startsWith('+mn')) fontFace = themeFonts.minor || 'Inter';

      levels[lvl - 1] = {
        align: algnMap[pPr.getAttribute('algn')] || null,
        fontSizePt: defRPr?.hasAttribute('sz') ? Number(defRPr.getAttribute('sz')) / 100 : null,
        bold: defRPr?.hasAttribute('b') ? (defRPr.getAttribute('b') === '1' || defRPr.getAttribute('b') === 'true') : null,
        italic: defRPr?.hasAttribute('i') ? (defRPr.getAttribute('i') === '1' || defRPr.getAttribute('i') === 'true') : null,
        color: resolveColorNode(childByLocalName(defRPr, 'solidFill'), themeColors),
        fontFace: fontFace || null
      };
    }
    return levels;
  }

  function mergeLevelDefaults(sources, lvlIdx) {
    const merged = { align: null, fontSizePt: null, bold: null, italic: null, color: null, fontFace: null };
    sources.forEach((src) => {
      const l = src && src[lvlIdx];
      if (!l) return;
      if (l.align) merged.align = l.align;
      if (l.fontSizePt) merged.fontSizePt = l.fontSizePt;
      if (l.bold !== null) merged.bold = l.bold;
      if (l.italic !== null) merged.italic = l.italic;
      if (l.color) merged.color = l.color;
      if (l.fontFace) merged.fontFace = l.fontFace;
    });
    return merged;
  }

  function parseParagraphs(txBody, themeColors, themeFonts, defaultTextColor = '#000000', defaultFontSizePt = 18, inheritedLevels = [], inheritedBodyPr = null) {
    const bodyPr = childByLocalName(txBody, 'bodyPr');
    const anchorMap = { t: 'flex-start', ctr: 'center', b: 'flex-end' };
    const anchorVal = bodyPr?.getAttribute('anchor') || inheritedBodyPr?.getAttribute('anchor');
    const anchor = anchorMap[anchorVal] || 'flex-start';

    const insL = bodyPr?.hasAttribute('lIns') ? emuToPx(bodyPr.getAttribute('lIns')) : (inheritedBodyPr?.hasAttribute('lIns') ? emuToPx(inheritedBodyPr.getAttribute('lIns')) : 8);
    const insR = bodyPr?.hasAttribute('rIns') ? emuToPx(bodyPr.getAttribute('rIns')) : (inheritedBodyPr?.hasAttribute('rIns') ? emuToPx(inheritedBodyPr.getAttribute('rIns')) : 8);
    const insT = bodyPr?.hasAttribute('tIns') ? emuToPx(bodyPr.getAttribute('tIns')) : (inheritedBodyPr?.hasAttribute('tIns') ? emuToPx(inheritedBodyPr.getAttribute('tIns')) : 4);
    const insB = bodyPr?.hasAttribute('bIns') ? emuToPx(bodyPr.getAttribute('bIns')) : (inheritedBodyPr?.hasAttribute('bIns') ? emuToPx(inheritedBodyPr.getAttribute('bIns')) : 4);

    const lstStyle = childByLocalName(txBody, 'lstStyle');
    const shapeLevels = extractStyleLevels(lstStyle, themeColors, themeFonts);
    const allLevelSources = [...inheritedLevels, shapeLevels];

    const pNodes = childrenByLocalName(txBody, 'p');
    const paragraphs = pNodes.map((pNode) => {
      const pPr = childByLocalName(pNode, 'pPr');
      const lvl = Number(pPr?.getAttribute('lvl') || 0);
      const lvlDef = mergeLevelDefaults(allLevelSources, lvl);

      const algnMap = { l: 'left', ctr: 'center', r: 'right', just: 'justify' };
      const align = algnMap[pPr?.getAttribute('algn')] || lvlDef.align || 'left';

      let lineHeight = 1.25;
      const lnSpc = childByLocalName(pPr, 'lnSpc');
      if (lnSpc) {
        const pct = childByLocalName(lnSpc, 'spcPct');
        if (pct) lineHeight = Math.max(0.9, Number(pct.getAttribute('val')) / 100000);
      }

      const spcBefNode = childByLocalName(pPr, 'spcBef');
      const spcAftNode = childByLocalName(pPr, 'spcAft');
      const marginTop = spcBefNode && childByLocalName(spcBefNode, 'spcPts')
        ? (Number(childByLocalName(spcBefNode, 'spcPts').getAttribute('val')) / 100) * (96 / 72)
        : 0;
      const marginBottom = spcAftNode && childByLocalName(spcAftNode, 'spcPts')
        ? (Number(childByLocalName(spcAftNode, 'spcPts').getAttribute('val')) / 100) * (96 / 72)
        : 0;

      const buChar = childByLocalName(pPr, 'buChar')?.getAttribute('char') || '';
      const pDefRPr = childByLocalName(pPr, 'defRPr');

      const runs = [];
      let isFirstRun = true;
      for (let i = 0; i < pNode.children.length; i++) {
        const child = pNode.children[i];
        if (child.localName === 'br') {
          runs.push({ br: true });
          continue;
        }
        if (child.localName !== 'r' && child.localName !== 'fld') continue;
        const rPr = childByLocalName(child, 'rPr') || pDefRPr;
        const tNode = childByLocalName(child, 't');
        let text = tNode ? tNode.textContent : '';
        if (isFirstRun && buChar && text.trim()) {
          text = `${buChar} ${text}`;
        }
        isFirstRun = false;

        const szAttr = rPr?.getAttribute('sz') || pDefRPr?.getAttribute('sz');
        const fontSizePt = szAttr ? Number(szAttr) / 100 : (lvlDef.fontSizePt || defaultFontSizePt);
        const fontSizePx = fontSizePt * (96 / 72);

        const bAttr = rPr?.getAttribute('b') ?? pDefRPr?.getAttribute('b');
        const bold = bAttr !== null && bAttr !== undefined ? (bAttr === '1' || bAttr === 'true') : Boolean(lvlDef.bold);
        const iAttr = rPr?.getAttribute('i') ?? pDefRPr?.getAttribute('i');
        const italic = iAttr !== null && iAttr !== undefined ? (iAttr === '1' || iAttr === 'true') : Boolean(lvlDef.italic);
        const uAttr = rPr?.getAttribute('u') ?? pDefRPr?.getAttribute('u');
        const underline = Boolean(uAttr && uAttr !== 'none');

        let color = resolveColorNode(childByLocalName(rPr, 'solidFill'), themeColors)
          || resolveColorNode(childByLocalName(pDefRPr, 'solidFill'), themeColors)
          || lvlDef.color
          || defaultTextColor;

        const latin = childByLocalName(rPr, 'latin') || childByLocalName(pDefRPr, 'latin');
        const cs = childByLocalName(rPr, 'cs') || childByLocalName(pDefRPr, 'cs');
        let fontFamily = cs?.getAttribute('typeface') || latin?.getAttribute('typeface') || lvlDef.fontFace || themeFonts.minor || 'Inter';
        if (fontFamily.startsWith('+mj')) fontFamily = themeFonts.major || 'Inter';
        if (fontFamily.startsWith('+mn')) fontFamily = themeFonts.minor || 'Inter';
        fontFamily = `'${fontFamily}', 'Noto Sans Tamil', 'Latha', 'Inter', sans-serif`;

        runs.push({
          text,
          fontSizePx,
          fontFamily,
          bold,
          italic,
          underline,
          color
        });
      }

      return { align, lineHeight, marginTop, marginBottom, runs };
    });

    return { anchor, insL, insR, insT, insB, paragraphs };
  }

  function isDarkColorCss(cssColor) {
    if (!cssColor) return false;
    const m = String(cssColor).match(/^#([0-9a-f]{6})$/i);
    if (!m) return false;
    const hex = m[1];
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    // Perceived luminance < 0.35 -> dark background
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return lum < 0.35;
  }

  const PptxRenderer = {
    PARSER_VERSION,

    async readRels(zip, relsPath) {
      const rels = {};
      const file = zip.file(relsPath);
      if (!file) return rels;
      const xml = parseXml(await file.async('text'));
      const nodes = childrenByLocalName(xml.documentElement, 'Relationship');
      nodes.forEach((n) => {
        rels[n.getAttribute('Id')] = {
          type: n.getAttribute('Type') || '',
          target: n.getAttribute('Target') || ''
        };
      });
      return rels;
    },

    async readTheme(zip) {
      const baseThemeColors = {
        dk1: '#000000',
        lt1: '#FFFFFF',
        dk2: '#1F2937',
        lt2: '#F3F4F6',
        accent1: '#6366F1',
        accent2: '#14B8A6',
        accent3: '#F59E0B',
        accent4: '#EC4899',
        accent5: '#8B5CF6',
        accent6: '#10B981',
        hlink: '#3B82F6',
        folHlink: '#8B5CF6'
      };
      const themeFonts = { major: 'Inter', minor: 'Inter' };
      const bgFillStyleNodes = [];

      const themeFiles = Object.keys(zip.files).filter((k) => /^ppt\/theme\/theme\d+\.xml$/i.test(k));
      if (!themeFiles.length) return { baseThemeColors, themeFonts, bgFillStyleNodes };

      const xml = parseXml(await zip.file(themeFiles[0]).async('text'));
      const clrScheme = findDescendant(xml.documentElement, 'clrScheme');
      if (clrScheme) {
        Array.from(clrScheme.children).forEach((c) => {
          const hex = resolveColorNode(c, baseThemeColors);
          if (hex) baseThemeColors[c.localName] = hex;
        });
      }

      const fontScheme = findDescendant(xml.documentElement, 'fontScheme');
      if (fontScheme) {
        const major = findDescendant(childByLocalName(fontScheme, 'majorFont'), 'latin');
        const minor = findDescendant(childByLocalName(fontScheme, 'minorFont'), 'latin');
        if (major?.getAttribute('typeface')) themeFonts.major = major.getAttribute('typeface');
        if (minor?.getAttribute('typeface')) themeFonts.minor = minor.getAttribute('typeface');
      }

      const fmtScheme = findDescendant(xml.documentElement, 'fmtScheme');
      const bgLst = childByLocalName(fmtScheme, 'bgFillStyleLst');
      if (bgLst) {
        bgFillStyleNodes.push(...Array.from(bgLst.children));
      }

      return { baseThemeColors, themeFonts, bgFillStyleNodes };
    },

    /* Build effective color map for a slide using Master <p:clrMap> + Layout/Slide <p:clrMapOvr> */
    buildEffectiveColors(baseThemeColors, masterXml, layoutXml, slideXml) {
      const mapping = {
        bg1: 'lt1',
        tx1: 'dk1',
        bg2: 'lt2',
        tx2: 'dk2',
        accent1: 'accent1',
        accent2: 'accent2',
        accent3: 'accent3',
        accent4: 'accent4',
        accent5: 'accent5',
        accent6: 'accent6',
        hlink: 'hlink',
        folHlink: 'folHlink'
      };

      const applyMapNode = (mapNode) => {
        if (!mapNode) return;
        Object.keys(mapping).forEach((k) => {
          const v = mapNode.getAttribute(k);
          if (v) mapping[k] = v;
        });
      };

      if (masterXml) {
        applyMapNode(childByLocalName(masterXml.documentElement, 'clrMap'));
      }
      [layoutXml, slideXml].forEach((doc) => {
        if (!doc) return;
        const ovr = childByLocalName(doc.documentElement, 'clrMapOvr');
        const ovrMap = childByLocalName(ovr, 'overrideClrMapping');
        if (ovrMap) applyMapNode(ovrMap);
      });

      const resolved = Object.assign({}, baseThemeColors);
      Object.keys(mapping).forEach((k) => {
        resolved[k] = baseThemeColors[mapping[k]] || baseThemeColors[k] || '#000000';
      });
      return resolved;
    },

    extractPlaceholders(doc, rels, docPath, themeColors, themeFonts, mediaMap) {
      const phs = { byIdx: {}, byType: {} };
      if (!doc) return phs;
      const cSld = childByLocalName(doc.documentElement, 'cSld');
      const spTree = childByLocalName(cSld, 'spTree');
      if (!spTree) return phs;

      childrenByLocalName(spTree, 'sp').forEach((sp) => {
        const nvSpPr = childByLocalName(sp, 'nvSpPr');
        const nvPr = childByLocalName(nvSpPr, 'nvPr');
        const ph = childByLocalName(nvPr, 'ph');
        if (!ph) return;

        const phType = ph.getAttribute('type') || 'obj';
        const phIdx = ph.getAttribute('idx');
        const spPr = childByLocalName(sp, 'spPr');
        const xfrm = parseXfrm(childByLocalName(spPr, 'xfrm'));
        const fill = resolveFill(spPr, rels, docPath, themeColors, mediaMap);
        const prstGeom = childByLocalName(spPr, 'prstGeom')?.getAttribute('prst') || 'rect';
        const txBody = childByLocalName(sp, 'txBody');
        const bodyPr = txBody ? childByLocalName(txBody, 'bodyPr') : null;
        const lstStyle = txBody ? childByLocalName(txBody, 'lstStyle') : null;
        const levels = extractStyleLevels(lstStyle, themeColors, themeFonts);

        const info = { type: phType, idx: phIdx, xfrm, fill, geom: prstGeom, bodyPr, levels };
        if (phIdx !== null && phIdx !== undefined) phs.byIdx[phIdx] = info;
        if (!phs.byType[phType]) phs.byType[phType] = info;
      });
      return phs;
    },

    parseSpTree(spTree, rels, basePath, themeColors, themeFonts, mediaMap, masterTextColor, layoutPhs = null, masterPhs = null, masterTxStyles = null) {
      const elements = [];
      if (!spTree) return elements;

      for (let i = 0; i < spTree.children.length; i++) {
        const node = spTree.children[i];

        if (node.localName === 'sp') {
          const nvSpPr = childByLocalName(node, 'nvSpPr');
          const nvPr = childByLocalName(nvSpPr, 'nvPr');
          const phNode = childByLocalName(nvPr, 'ph');

          let layoutPh = null;
          let masterPh = null;
          let phType = '';
          if (phNode) {
            phType = phNode.getAttribute('type') || '';
            const phIdx = phNode.getAttribute('idx');
            if (layoutPhs) {
              layoutPh = (phIdx !== null && phIdx !== undefined && layoutPhs.byIdx[phIdx]) || (phType && layoutPhs.byType[phType]) || null;
            }
            const effectiveType = phType || layoutPh?.type || 'body';
            if (masterPhs) {
              const masterLookupType = effectiveType === 'ctrTitle' ? 'title' : effectiveType;
              masterPh = (phIdx !== null && phIdx !== undefined && masterPhs.byIdx[phIdx]) || masterPhs.byType[masterLookupType] || null;
            }
          }

          const spPr = childByLocalName(node, 'spPr');
          const xfrm = parseXfrm(childByLocalName(spPr, 'xfrm')) || layoutPh?.xfrm || masterPh?.xfrm;
          if (!xfrm || (xfrm.w <= 0 && xfrm.h <= 0)) continue;

          const prstGeom = childByLocalName(spPr, 'prstGeom')?.getAttribute('prst') || layoutPh?.geom || masterPh?.geom || 'rect';
          let fill = resolveFill(spPr, rels, basePath, themeColors, mediaMap) || layoutPh?.fill || masterPh?.fill;
          const ln = childByLocalName(spPr, 'ln');
          const lnFill = ln ? resolveFill(ln, rels, basePath, themeColors, mediaMap) : null;
          const strokeWidth = ln?.hasAttribute('w') ? Math.max(1, emuToPx(ln.getAttribute('w'))) : 1;
          const strokeColor = lnFill && lnFill.type === 'solid' ? lnFill.color : null;

          const styleNode = childByLocalName(node, 'style');
          if (!fill && styleNode) {
            const fillRef = childByLocalName(styleNode, 'fillRef');
            if (fillRef && fillRef.getAttribute('idx') !== '0') {
              const refColor = resolveColorNode(fillRef, themeColors);
              if (refColor) fill = { type: 'solid', color: refColor };
            }
          }
          const fontRef = childByLocalName(styleNode, 'fontRef');
          const styleColor = resolveColorNode(fontRef, themeColors);

          const inheritedLevels = [];
          if (masterTxStyles) {
            const tKey = (phType === 'title' || phType === 'ctrTitle' || layoutPh?.type === 'title' || layoutPh?.type === 'ctrTitle')
              ? 'titleStyle'
              : phNode
              ? 'bodyStyle'
              : 'otherStyle';
            if (masterTxStyles[tKey]) inheritedLevels.push(masterTxStyles[tKey]);
          }
          if (masterPh?.levels) inheritedLevels.push(masterPh.levels);
          if (layoutPh?.levels) inheritedLevels.push(layoutPh.levels);

          const txBody = childByLocalName(node, 'txBody');
          const defaultPt = (phType === 'title' || phType === 'ctrTitle') ? 44 : 18;
          const textBody = txBody
            ? parseParagraphs(txBody, themeColors, themeFonts, styleColor || masterTextColor, defaultPt, inheritedLevels, layoutPh?.bodyPr || masterPh?.bodyPr)
            : null;

          elements.push({
            kind: 'shape',
            xfrm,
            geom: prstGeom,
            fill,
            strokeColor,
            strokeWidth,
            textBody
          });
        } else if (node.localName === 'pic') {
          const spPr = childByLocalName(node, 'spPr');
          const xfrm = parseXfrm(childByLocalName(spPr, 'xfrm'));
          const blipFill = childByLocalName(node, 'blipFill');
          const blip = childByLocalName(blipFill, 'blip');
          const rId = blip?.getAttribute('r:embed') || blip?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed');
          if (xfrm && rId && rels[rId]) {
            const mediaPath = resolveZipPath(basePath, rels[rId].target);
            if (mediaMap[mediaPath]) {
              elements.push({ kind: 'image', xfrm, mediaPath });
            }
          }
        } else if (node.localName === 'grpSp') {
          const grpSpPr = childByLocalName(node, 'grpSpPr');
          const grpXfrmNode = childByLocalName(grpSpPr, 'xfrm');
          const grpXfrm = parseXfrm(grpXfrmNode);
          const chOff = childByLocalName(grpXfrmNode, 'chOff');
          const chExt = childByLocalName(grpXfrmNode, 'chExt');
          const children = this.parseSpTree(node, rels, basePath, themeColors, themeFonts, mediaMap, masterTextColor, layoutPhs, masterPhs, masterTxStyles);

          if (grpXfrm && chOff && chExt) {
            const cx0 = emuToPx(chOff.getAttribute('x') || 0);
            const cy0 = emuToPx(chOff.getAttribute('y') || 0);
            const cw = emuToPx(chExt.getAttribute('cx') || 1) || 1;
            const ch = emuToPx(chExt.getAttribute('cy') || 1) || 1;
            const sx = grpXfrm.w / cw;
            const sy = grpXfrm.h / ch;

            children.forEach((el) => {
              el.xfrm.x = grpXfrm.x + (el.xfrm.x - cx0) * sx;
              el.xfrm.y = grpXfrm.y + (el.xfrm.y - cy0) * sy;
              el.xfrm.w *= sx;
              el.xfrm.h *= sy;
            });
          }
          elements.push(...children);
        } else if (node.localName === 'graphicFrame') {
          const xfrm = parseXfrm(childByLocalName(node, 'xfrm'));
          const tbl = findDescendant(node, 'tbl');
          if (xfrm && tbl) {
            const rows = childrenByLocalName(tbl, 'tr').map((tr) => ({
              h: emuToPx(tr.getAttribute('h') || 0),
              cells: childrenByLocalName(tr, 'tc').map((tc) => {
                const tcPr = childByLocalName(tc, 'tcPr');
                const fill = resolveFill(tcPr, rels, basePath, themeColors, mediaMap);
                const txBody = childByLocalName(tc, 'txBody');
                return {
                  fill,
                  textBody: txBody ? parseParagraphs(txBody, themeColors, themeFonts, masterTextColor, 14) : null
                };
              })
            }));
            elements.push({ kind: 'table', xfrm, rows });
          }
        }
      }

      return elements;
    },

    async parsePptx(fileOrBlob, onProgress) {
      if (typeof global.JSZip !== 'function') {
        throw new Error('JSZip is not loaded.');
      }

      if (onProgress) onProgress(10, 'Reading PPTX archive...');
      const zip = await global.JSZip.loadAsync(fileOrBlob);

      // Extract all media files as DataURLs once
      const mediaMap = {};
      const mediaKeys = Object.keys(zip.files).filter((k) => k.startsWith('ppt/media/') && !zip.files[k].dir);
      for (let i = 0; i < mediaKeys.length; i++) {
        const key = mediaKeys[i];
        const b64 = await zip.files[key].async('base64');
        mediaMap[key] = `data:${mimeFromExt(key)};base64,${b64}`;
      }

      if (onProgress) onProgress(28, 'Parsing presentation theme & slide order...');
      const { baseThemeColors, themeFonts, bgFillStyleNodes } = await this.readTheme(zip);

      const presFile = zip.file('ppt/presentation.xml');
      if (!presFile) throw new Error('Invalid PPTX: missing ppt/presentation.xml');
      const presXml = parseXml(await presFile.async('text'));
      const presRels = await this.readRels(zip, 'ppt/_rels/presentation.xml.rels');

      const sldSz = findDescendant(presXml.documentElement, 'sldSz');
      const slideWidth = sldSz ? emuToPx(sldSz.getAttribute('cx')) : 1280;
      const slideHeight = sldSz ? emuToPx(sldSz.getAttribute('cy')) : 720;

      // Exact slide order from sldIdLst
      const sldIdLst = findDescendant(presXml.documentElement, 'sldIdLst');
      const sldIdNodes = childrenByLocalName(sldIdLst, 'sldId');
      let slidePaths = sldIdNodes
        .map((n) => {
          const rId = n.getAttribute('r:id') || n.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
          return presRels[rId] ? resolveZipPath('ppt/presentation.xml', presRels[rId].target) : null;
        })
        .filter(Boolean);

      if (!slidePaths.length) {
        slidePaths = Object.keys(zip.files)
          .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
          .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
      }

      // Note: Do not blindly trust docProps/thumbnail.jpeg if it's generic; we generate Slide 1 thumbnail if needed
      let embeddedThumb = '';
      const thumbFile = zip.file('docProps/thumbnail.jpeg') || zip.file('docProps/thumbnail.png');
      if (thumbFile) {
        const tb64 = await thumbFile.async('base64');
        embeddedThumb = `data:${mimeFromExt(thumbFile.name)};base64,${tb64}`;
      }

      const slides = [];
      for (let i = 0; i < slidePaths.length; i++) {
        const sPath = slidePaths[i];
        const sFile = zip.file(sPath);
        if (!sFile) continue;

        if (onProgress) {
          onProgress(30 + Math.round(((i + 1) / slidePaths.length) * 60), `Rendering slide ${i + 1} of ${slidePaths.length}...`);
        }

        const sXml = parseXml(await sFile.async('text'));
        const sRels = await this.readRels(zip, relsPathFor(sPath));

        const layoutRel = Object.values(sRels).find((r) => r.type.endsWith('/slideLayout'));
        const layoutPath = layoutRel ? resolveZipPath(sPath, layoutRel.target) : '';
        const layoutXml = layoutPath && zip.file(layoutPath) ? parseXml(await zip.file(layoutPath).async('text')) : null;
        const layoutRels = layoutPath ? await this.readRels(zip, relsPathFor(layoutPath)) : {};

        const masterRel = Object.values(layoutRels).find((r) => r.type.endsWith('/slideMaster'));
        const masterPath = masterRel ? resolveZipPath(layoutPath, masterRel.target) : '';
        const masterXml = masterPath && zip.file(masterPath) ? parseXml(await zip.file(masterPath).async('text')) : null;
        const masterRels = masterPath ? await this.readRels(zip, relsPathFor(masterPath)) : {};

        // Compute slide-specific color map from Master + Layout + Slide clrMapOvr
        const themeColors = this.buildEffectiveColors(baseThemeColors, masterXml, layoutXml, sXml);

        const readBgFromDoc = (doc, rels, docPath) => {
          if (!doc) return null;
          const cSld = childByLocalName(doc.documentElement, 'cSld');
          const bgNode = childByLocalName(cSld, 'bg');
          if (!bgNode) return null;
          const bgPr = childByLocalName(bgNode, 'bgPr');
          if (bgPr) return resolveFill(bgPr, rels, docPath, themeColors, mediaMap);
          const bgRef = childByLocalName(bgNode, 'bgRef');
          if (bgRef) {
            const idx = Number(bgRef.getAttribute('idx') || 0);
            const phClr = resolveColorNode(bgRef, themeColors);
            if (idx >= 1001 && bgFillStyleNodes.length) {
              const styleNode = bgFillStyleNodes[idx - 1001];
              if (styleNode) {
                const wrapper = doc.createElement('tmp');
                wrapper.appendChild(styleNode.cloneNode(true));
                const resolved = resolveFill(wrapper, rels, docPath, themeColors, mediaMap, phClr);
                if (resolved) return resolved;
              }
            }
            if (phClr) return { type: 'solid', color: phClr };
          }
          return null;
        };

        let background =
          readBgFromDoc(sXml, sRels, sPath) ||
          readBgFromDoc(layoutXml, layoutRels, layoutPath) ||
          readBgFromDoc(masterXml, masterRels, masterPath);

        if (!background) {
          background = { type: 'solid', color: themeColors.bg1 || '#FFFFFF' };
        }

        const isDarkBg =
          (background.type === 'solid' && isDarkColorCss(background.color)) ||
          (background.type === 'gradient' && /#0[0-5]|#1[0-5]|#000/i.test(background.css)) ||
          background.type === 'image';
        const defaultTxtColor = isDarkBg ? '#FFFFFF' : (themeColors.tx1 || '#000000');

        const layoutPhs = this.extractPlaceholders(layoutXml, layoutRels, layoutPath, themeColors, themeFonts, mediaMap);
        const masterPhs = this.extractPlaceholders(masterXml, masterRels, masterPath, themeColors, themeFonts, mediaMap);

        let masterTxStyles = null;
        if (masterXml) {
          const txStylesNode = childByLocalName(masterXml.documentElement, 'txStyles');
          if (txStylesNode) {
            masterTxStyles = {
              titleStyle: extractStyleLevels(childByLocalName(txStylesNode, 'titleStyle'), themeColors, themeFonts),
              bodyStyle: extractStyleLevels(childByLocalName(txStylesNode, 'bodyStyle'), themeColors, themeFonts),
              otherStyle: extractStyleLevels(childByLocalName(txStylesNode, 'otherStyle'), themeColors, themeFonts)
            };
          }
        }

        const sCSld = childByLocalName(sXml.documentElement, 'cSld');
        const spTree = childByLocalName(sCSld, 'spTree');

        const elements = [];
        // Master & layout decorative non-placeholder shapes/images
        if (masterXml && sXml.documentElement.getAttribute('showMasterSp') !== '0') {
          const mSpTree = childByLocalName(childByLocalName(masterXml.documentElement, 'cSld'), 'spTree');
          const mEls = this.parseSpTree(mSpTree, masterRels, masterPath, themeColors, themeFonts, mediaMap, defaultTxtColor);
          mEls.filter((el) => el.kind === 'image' || (el.kind === 'shape' && el.fill && el.fill.type !== 'none' && !el.textBody)).forEach((el) => elements.push(el));
        }
        if (layoutXml && sXml.documentElement.getAttribute('showMasterSp') !== '0') {
          const lSpTree = childByLocalName(childByLocalName(layoutXml.documentElement, 'cSld'), 'spTree');
          const lEls = this.parseSpTree(lSpTree, layoutRels, layoutPath, themeColors, themeFonts, mediaMap, defaultTxtColor);
          lEls.filter((el) => el.kind === 'image' || (el.kind === 'shape' && el.fill && el.fill.type !== 'none' && !el.textBody)).forEach((el) => elements.push(el));
        }

        elements.push(...this.parseSpTree(spTree, sRels, sPath, themeColors, themeFonts, mediaMap, defaultTxtColor, layoutPhs, masterPhs, masterTxStyles));

        // Safety check: if a slide background resolved to #FFFFFF but ALL text runs on the slide are explicitly white (#FFFFFF)
        // with no dark shape behind them (common in themes that store dark theme only via Office preset), keep contrast readable
        const hasDarkBackdropShape = elements.some((el) => el.kind === 'image' || (el.kind === 'shape' && el.fill?.type === 'solid' && isDarkColorCss(el.fill.color)));
        if (background.type === 'solid' && /^#fff(fff)?$/i.test(background.color) && !hasDarkBackdropShape) {
          const allTextColors = elements
            .flatMap((el) => el.textBody?.paragraphs || [])
            .flatMap((p) => p.runs || [])
            .filter((r) => r.text && r.text.trim())
            .map((r) => r.color);
          if (allTextColors.length > 0 && allTextColors.every((c) => /^#fff(fff)?$/i.test(c))) {
            background = { type: 'solid', color: '#000000' };
          }
        }

        slides.push({
          index: i,
          background,
          elements
        });
      }

      return {
        parserVersion: PARSER_VERSION,
        slideWidth: slideWidth || 1280,
        slideHeight: slideHeight || 720,
        slideCount: slides.length,
        embeddedThumb,
        mediaMap,
        slides
      };
    },

    renderSlideToContainer(containerEl, deck, slideIndex, isBlackout = false) {
      if (!containerEl || !deck) return;
      containerEl.innerHTML = '';

      const w = deck.slideWidth || 1280;
      const h = deck.slideHeight || 720;
      const slide = deck.slides?.[slideIndex];

      const stage = document.createElement('div');
      stage.className = 'wls-pptx-virtual-slide';
      stage.style.width = `${w}px`;
      stage.style.height = `${h}px`;

      if (isBlackout || !slide) {
        stage.style.backgroundColor = '#000000';
        containerEl.appendChild(stage);
        this.scaleSlide(containerEl, w);
        return;
      }

      const bg = slide.background || { type: 'solid', color: '#FFFFFF' };
      if (bg.type === 'solid') {
        stage.style.backgroundColor = bg.color;
      } else if (bg.type === 'gradient') {
        stage.style.backgroundImage = bg.css;
      } else if (bg.type === 'image' && deck.mediaMap?.[bg.mediaPath]) {
        stage.style.backgroundImage = `url("${deck.mediaMap[bg.mediaPath]}")`;
        stage.style.backgroundSize = 'cover';
        stage.style.backgroundPosition = 'center';
      }

      (slide.elements || []).forEach((el) => {
        const box = document.createElement('div');
        box.className = 'wls-pptx-el';
        box.style.left = `${el.xfrm.x}px`;
        box.style.top = `${el.xfrm.y}px`;
        box.style.width = `${el.xfrm.w}px`;
        box.style.height = `${el.xfrm.h}px`;

        const transforms = [];
        if (el.xfrm.rot) transforms.push(`rotate(${el.xfrm.rot}deg)`);
        if (el.xfrm.flipH) transforms.push('scaleX(-1)');
        if (el.xfrm.flipV) transforms.push('scaleY(-1)');
        if (transforms.length) box.style.transform = transforms.join(' ');

        if (el.kind === 'image') {
          const img = document.createElement('img');
          img.src = deck.mediaMap?.[el.mediaPath] || '';
          img.alt = '';
          img.style.width = '100%';
          img.style.height = '100%';
          img.style.objectFit = 'fill';
          img.style.display = 'block';
          box.appendChild(img);
        } else if (el.kind === 'table') {
          const table = document.createElement('table');
          table.style.width = '100%';
          table.style.height = '100%';
          table.style.borderCollapse = 'collapse';
          el.rows.forEach((r) => {
            const tr = document.createElement('tr');
            if (r.h) tr.style.height = `${r.h}px`;
            r.cells.forEach((c) => {
              const td = document.createElement('td');
              td.style.border = '1px solid rgba(148,163,184,0.35)';
              td.style.padding = '4px 8px';
              if (c.fill?.type === 'solid') td.style.backgroundColor = c.fill.color;
              if (c.textBody) td.appendChild(this.renderTextBody(c.textBody));
              tr.appendChild(td);
            });
            table.appendChild(tr);
          });
          box.appendChild(table);
        } else if (el.kind === 'shape') {
          if (el.geom === 'ellipse') {
            box.style.borderRadius = '50%';
          } else if (el.geom === 'roundRect') {
            box.style.borderRadius = `${Math.min(el.xfrm.w, el.xfrm.h) * 0.14}px`;
          }

          if (el.fill?.type === 'solid') box.style.backgroundColor = el.fill.color;
          else if (el.fill?.type === 'gradient') box.style.backgroundImage = el.fill.css;
          else if (el.fill?.type === 'image' && deck.mediaMap?.[el.fill.mediaPath]) {
            box.style.backgroundImage = `url("${deck.mediaMap[el.fill.mediaPath]}")`;
            box.style.backgroundSize = 'cover';
          }

          if (el.strokeColor) {
            box.style.border = `${el.strokeWidth || 1}px solid ${el.strokeColor}`;
          }

          if (el.textBody) {
            box.appendChild(this.renderTextBody(el.textBody));
          }
        }

        stage.appendChild(box);
      });

      containerEl.appendChild(stage);
      this.scaleSlide(containerEl, w);
    },

    renderTextBody(tb) {
      const wrap = document.createElement('div');
      wrap.className = 'wls-pptx-textbody';
      wrap.style.justifyContent = tb.anchor;
      wrap.style.padding = `${tb.insT}px ${tb.insR}px ${tb.insB}px ${tb.insL}px`;

      (tb.paragraphs || []).forEach((p) => {
        const pEl = document.createElement('div');
        pEl.className = 'wls-pptx-p';
        pEl.style.textAlign = p.align;
        pEl.style.lineHeight = String(p.lineHeight || 1.25);
        if (p.marginTop) pEl.style.marginTop = `${p.marginTop}px`;
        if (p.marginBottom) pEl.style.marginBottom = `${p.marginBottom}px`;

        if (!p.runs || p.runs.length === 0) {
          pEl.innerHTML = '&nbsp;';
        } else {
          p.runs.forEach((r) => {
            if (r.br) {
              pEl.appendChild(document.createElement('br'));
              return;
            }
            const span = document.createElement('span');
            span.textContent = r.text;
            span.style.fontSize = `${r.fontSizePx}px`;
            span.style.fontFamily = r.fontFamily;
            span.style.fontWeight = r.bold ? '700' : '400';
            if (r.italic) span.style.fontStyle = 'italic';
            if (r.underline) span.style.textDecoration = 'underline';
            span.style.color = r.color;
            pEl.appendChild(span);
          });
        }
        wrap.appendChild(pEl);
      });
      return wrap;
    },

    scaleSlide(containerEl, slideWidth = 1280) {
      if (!containerEl) return;
      const virtual = containerEl.querySelector('.wls-pptx-virtual-slide');
      if (!virtual) return;
      const rect = containerEl.getBoundingClientRect();
      if (rect.width > 0) {
        virtual.style.setProperty('--wls-pptx-scale', (rect.width / slideWidth).toFixed(4));
      }
    },

    async generateSlideThumbnail(deck) {
      if (deck.embeddedThumb) return deck.embeddedThumb;
      try {
        const slide = deck.slides?.[0];
        if (!slide) return '';
        const w = deck.slideWidth || 1280;
        const h = deck.slideHeight || 720;
        const canvas = document.createElement('canvas');
        canvas.width = 480;
        canvas.height = Math.round((480 * h) / w);
        const ctx = canvas.getContext('2d');
        const sx = canvas.width / w;
        const sy = canvas.height / h;

        const bg = slide.background || { type: 'solid', color: '#000000' };
        ctx.fillStyle = bg.type === 'solid' ? bg.color : '#111827';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        if (bg.type === 'image' && deck.mediaMap?.[bg.mediaPath]) {
          const img = await WLS.Presentation.loadImage(deck.mediaMap[bg.mediaPath]);
          if (img) ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        }

        for (const el of slide.elements || []) {
          if (el.kind === 'image' && deck.mediaMap?.[el.mediaPath]) {
            const img = await WLS.Presentation.loadImage(deck.mediaMap[el.mediaPath]);
            if (img) ctx.drawImage(img, el.xfrm.x * sx, el.xfrm.y * sy, el.xfrm.w * sx, el.xfrm.h * sy);
          } else if (el.kind === 'shape' && el.fill?.type === 'solid') {
            ctx.fillStyle = el.fill.color;
            ctx.fillRect(el.xfrm.x * sx, el.xfrm.y * sy, el.xfrm.w * sx, el.xfrm.h * sy);
          }
          if (el.textBody) {
            const nonEmpty = el.textBody.paragraphs.slice(0, 8);
            const firstRun = nonEmpty.flatMap((p) => p.runs).find((r) => r.text && r.text.trim());
            const fSize = Math.max(9, Math.round((firstRun?.fontSizePx || 24) * sx));
            const lineStep = fSize * 1.38;
            let yCursor = el.textBody.anchor === 'center'
              ? (el.xfrm.y + el.xfrm.h / 2) * sy - (nonEmpty.length * lineStep) / 2 + lineStep / 2
              : el.xfrm.y * sy + 18;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            nonEmpty.forEach((p) => {
              const lineText = p.runs.map((r) => r.text || '').join('').trim();
              if (!lineText) {
                yCursor += lineStep * 0.7;
                return;
              }
              const run = p.runs.find((r) => r.text && r.text.trim()) || firstRun;
              const rSize = Math.max(9, Math.round((run?.fontSizePx || 24) * sx));
              ctx.font = `${run?.bold ? '700' : '400'} ${rSize}px ${run?.fontFamily || 'Noto Sans Tamil, sans-serif'}`;
              ctx.fillStyle = run?.color || '#FFFFFF';
              ctx.fillText(lineText.slice(0, 44), (el.xfrm.x + el.xfrm.w / 2) * sx, yCursor);
              yCursor += lineStep;
            });
          }
        }
        return canvas.toDataURL('image/jpeg', 0.85);
      } catch (_) {
        return '';
      }
    }
  };

  WLS.PptxRenderer = PptxRenderer;
})(window);
