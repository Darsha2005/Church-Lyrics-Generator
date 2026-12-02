/* ==========================================================================
   Worship Lyrics Studio — Live Stream Overlay for OBS Controller
   Transparent Browser Source controls, live preview & setup documentation
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});

  const ObsOverlay = {
    init() {
      this.bindEvents();
      this.updateUrlDisplay();

      if (WLS.LiveSync) {
        WLS.LiveSync.subscribe((state) => this.render(state));
        WLS.LiveSync.subscribeConnection((status) => {
          const b = document.getElementById('obsConnBadge');
          if (b) {
            b.className = `badge ${status.overlayConnected ? 'text-bg-success' : 'text-bg-secondary'}`;
            b.textContent = status.overlayConnected ? 'OBS Overlay Tab Connected' : 'Overlay Not Opened Locally';
          }
        });
      }
      this.render(WLS.LiveSync?.state);
    },

    getOverlayUrl() {
      try {
        return new URL('./overlay.html', global.location.href).href;
      } catch (_) {
        return './overlay.html';
      }
    },

    updateUrlDisplay() {
      const inp = document.getElementById('obsOverlayUrlInput');
      if (inp) inp.value = this.getOverlayUrl();
    },

    bindEvents() {
      document.getElementById('obsShowBtn')?.addEventListener('click', () => this.updateOverlay({ visible: true }));
      document.getElementById('obsHideBtn')?.addEventListener('click', () => this.updateOverlay({ visible: false }));
      document.getElementById('obsResetBtn')?.addEventListener('click', () => this.resetOverlay());
      document.getElementById('obsOpenTabBtn')?.addEventListener('click', () => WLS.LiveSync?.openOverlayWindow());

      document.getElementById('obsCopyUrlBtn')?.addEventListener('click', () => {
        const url = this.getOverlayUrl();
        if (global.navigator?.clipboard?.writeText) {
          global.navigator.clipboard.writeText(url).then(() => WLS.toast('Copied OBS Overlay URL!', 'success'));
        } else {
          WLS.toast(url, 'info');
        }
      });

      [
        'obsLayoutSelect',
        'obsFontSizeInput',
        'obsTextColorInput',
        'obsTanglishColorInput',
        'obsBgColorInput',
        'obsBgOpacityRange',
        'obsAlignSelect',
        'obsPositionSelect',
        'obsCustomTextInput',
        'obsShowTitleCheck',
        'obsShadowCheck'
      ].forEach((id) => {
        document.getElementById(id)?.addEventListener('input', () => this.syncFromForm());
        document.getElementById(id)?.addEventListener('change', () => this.syncFromForm());
      });

      document.getElementById('obsPushCustomBtn')?.addEventListener('click', () => {
        const customText = document.getElementById('obsCustomTextInput')?.value || '';
        const layoutSel = document.getElementById('obsLayoutSelect');
        if (layoutSel) layoutSel.value = 'custom_lower_third';
        this.updateOverlay({ visible: true, layout: 'custom_lower_third', customText });
      });
    },

    syncFromForm() {
      const opacityPct = Number(document.getElementById('obsBgOpacityRange')?.value ?? 72);
      const lbl = document.getElementById('obsOpacityVal');
      if (lbl) lbl.textContent = `${opacityPct}%`;
      const fSize = Number(document.getElementById('obsFontSizeInput')?.value ?? 34);
      const fsLbl = document.getElementById('obsFontSizeVal');
      if (fsLbl) fsLbl.textContent = `${fSize}px`;

      this.updateOverlay({
        layout: document.getElementById('obsLayoutSelect')?.value || 'tamil_tanglish',
        fontSize: fSize,
        textColor: document.getElementById('obsTextColorInput')?.value || '#FFFFFF',
        tanglishColor: document.getElementById('obsTanglishColorInput')?.value || '#FACC15',
        bgColor: document.getElementById('obsBgColorInput')?.value || '#090b10',
        bgOpacity: opacityPct / 100,
        alignment: document.getElementById('obsAlignSelect')?.value || 'center',
        position: document.getElementById('obsPositionSelect')?.value || 'bottom',
        customText: document.getElementById('obsCustomTextInput')?.value || '',
        showSongTitle: Boolean(document.getElementById('obsShowTitleCheck')?.checked),
        shadow: Boolean(document.getElementById('obsShadowCheck')?.checked)
      });
    },

    updateOverlay(patch) {
      if (!WLS.LiveSync) return;
      WLS.LiveSync.publishState({
        overlay: Object.assign({}, WLS.LiveSync.state.overlay, patch)
      });
    },

    resetOverlay() {
      this.updateOverlay({
        visible: true,
        layout: 'tamil_tanglish',
        fontSize: 34,
        textColor: '#FFFFFF',
        tanglishColor: '#FACC15',
        bgOpacity: 0.72,
        bgColor: '#090b10',
        shadow: true,
        alignment: 'center',
        position: 'bottom',
        showSongTitle: true,
        customText: ''
      });
      WLS.toast('Reset OBS overlay defaults.', 'info');
    },

    render(state) {
      if (!state) return;
      const ov = state.overlay || {};
      const statusBadge = document.getElementById('obsVisibleBadge');
      if (statusBadge) {
        statusBadge.className = `badge ${ov.visible ? 'text-bg-success' : 'text-bg-danger'}`;
        statusBadge.textContent = ov.visible ? 'OVERLAY VISIBLE' : 'OVERLAY HIDDEN';
      }

      const setIfIdle = (id, val) => {
        const el = document.getElementById(id);
        if (el && document.activeElement !== el) el.value = val;
      };
      setIfIdle('obsLayoutSelect', ov.layout || 'tamil_tanglish');
      setIfIdle('obsFontSizeInput', ov.fontSize || 34);
      setIfIdle('obsBgOpacityRange', Math.round((ov.bgOpacity ?? 0.72) * 100));
      setIfIdle('obsTextColorInput', ov.textColor || '#FFFFFF');
      setIfIdle('obsTanglishColorInput', ov.tanglishColor || '#FACC15');
      setIfIdle('obsBgColorInput', ov.bgColor || '#090b10');
      setIfIdle('obsAlignSelect', ov.alignment || 'center');
      setIfIdle('obsPositionSelect', ov.position || 'bottom');
      setIfIdle('obsCustomTextInput', ov.customText || '');

      const previewBox = document.getElementById('obsSimulatedPreviewCard');
      const headerEl = document.getElementById('obsSimHeader');
      const primEl = document.getElementById('obsSimPrimary');
      const secEl = document.getElementById('obsSimSecondary');
      const stageWrap = document.getElementById('obsSimulatedStage');

      if (!previewBox || !stageWrap) return;

      stageWrap.style.alignItems = ov.position === 'top' ? 'flex-start' : ov.position === 'center' ? 'center' : 'flex-end';
      const isHidden = !ov.visible || state.screenMode === 'blank' || state.screenMode === 'clear';
      previewBox.style.opacity = isHidden ? '0.2' : '1';
      previewBox.style.textAlign = ov.alignment || 'center';
      previewBox.style.background = `rgba(9, 11, 16, ${ov.bgOpacity ?? 0.72})`;

      const slide = state.currentSlide || {};
      let header = state.songTitle || slide.songTitle || 'Worship Song';
      let prim = slide.text || slide.titleText || 'Select a slide in Live Presentation to preview OBS overlay';
      let sec = ov.layout === 'tamil_tanglish' ? (slide.nextCueText || '') : '';

      if (ov.layout === 'custom_lower_third') {
        header = state.churchName || 'Grace Sanctuary';
        prim = ov.customText || 'Welcome to Sunday Worship Service';
        sec = '';
      } else if (ov.layout === 'bible' || slide.type === 'bible') {
        header = slide.reference || 'Scripture Reading';
        prim = slide.tamilText || slide.text || '';
        sec = slide.englishText || '';
      } else if (ov.layout === 'announcement' || slide.type === 'announcement') {
        header = slide.category || 'Announcement';
        prim = slide.titleText || slide.title || '';
        sec = slide.description || '';
      }

      if (headerEl) headerEl.textContent = ov.showSongTitle !== false ? header : '';
      if (primEl) {
        primEl.textContent = prim;
        primEl.style.color = ov.textColor || '#FFFFFF';
      }
      if (secEl) {
        secEl.textContent = sec;
        secEl.style.color = ov.tanglishColor || '#FACC15';
      }
    }
  };

  WLS.ObsOverlay = ObsOverlay;
})(window);
