/* ==========================================================================
   Worship Lyrics Studio — Core App Router, Projects, Settings & Utilities
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});

  const VIEW_META = {
    dashboard: { title: 'Dashboard', subtitle: 'Overview & studio telemetry' },
    songs: { title: 'Song Library', subtitle: 'Search, categorize & manage Tamil and Tanglish songs' },
    editor: { title: 'Lyrics Editor', subtitle: 'Separate Tamil & Tanglish stanzas with live 16:9 preview' },
    presentation: { title: 'Presentation Studio', subtitle: '16:9 widescreen slide deck, fullscreen & exports' },
    pptx: { title: 'PowerPoint Library', subtitle: 'Import, store & present original .pptx decks in fullscreen' },
    generator: { title: 'Lyrics Generator & Formatter', subtitle: '4→2+2 & keep-3s projection formatter + multi-method slide builder' },
    'live-control': { title: 'Live Presentation', subtitle: 'Operator console synchronized with Projector & Stage Monitor' },
    prompter: { title: 'Live Presentation', subtitle: 'Instant ChurchPrompter-style live projection' },
    'dual-screen': { title: 'Dual Screen & Stage Sync', subtitle: 'Manage Projector Display & Stage Confidence Monitor windows' },
    countdown: { title: 'Pre-Service Countdown Timer', subtitle: 'Synchronized 05:00 countdown for Congregation & Stage' },
    announcements: { title: 'Church Announcements', subtitle: '16:9 event slides, service timings & notices saved in IndexedDB' },
    bible: { title: 'Bible Verse Generator', subtitle: 'Manual verified bilingual Scripture slides saved in IndexedDB' },
    'service-planner': { title: 'Smart Service Planner', subtitle: 'Build drag-and-drop service orders, templates & start live services' },
    chords: { title: 'Worship Team Chord Manager', subtitle: 'Chords above lyrics, chromatic transposition & stage chart modes' },
    backgrounds: { title: 'Motion Background Studio', subtitle: 'Image & video backgrounds with overlays & per-song assignment' },
    'obs-overlay': { title: 'Live Presentation', subtitle: 'OBS Broadcast Overlay' },
    'mobile-remote': { title: 'Live Presentation', subtitle: 'Mobile Remote' },
    'bible-studio': { title: 'Bible Studio', subtitle: 'Tamil & NLT parallel scripture' },
    projects: { title: 'Songs', subtitle: 'Presentation Projects' },
    settings: { title: 'Settings', subtitle: 'Appearance, typography, providers & backup' }
  };

  /* -------------------- Shared UI Helpers -------------------- */
  WLS.escapeHtml = function (str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  WLS.formatRelativeTime = function (iso) {
    if (!iso) return 'Just now';
    const diffSec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
    if (diffSec < 60) return 'Just now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    return new Date(iso).toLocaleDateString();
  };

  WLS.downloadFile = function (content, filename, mimeType = 'application/json') {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  WLS.readImageFileAsDataUrl = function (file, callback) {
    const reader = new FileReader();
    reader.onload = () => callback(reader.result);
    reader.readAsDataURL(file);
  };

  WLS.showLoading = function (message = 'Working...', subtext = 'Please wait') {
    const overlay = document.getElementById('loadingOverlay');
    const msgEl = document.getElementById('loadingMessage');
    const subEl = document.getElementById('loadingSubtext');
    if (msgEl) msgEl.textContent = message;
    if (subEl) subEl.textContent = subtext;
    overlay?.classList.add('show');
  };

  WLS.hideLoading = function () {
    document.getElementById('loadingOverlay')?.classList.remove('show');
  };

  WLS.toast = function (message, variant = 'success') {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const iconMap = {
      success: 'bi-check-circle-fill text-success',
      danger: 'bi-exclamation-octagon-fill text-danger',
      warning: 'bi-exclamation-triangle-fill text-warning',
      info: 'bi-info-circle-fill text-info'
    };

    const el = document.createElement('div');
    el.className = 'toast align-items-center text-bg-dark border border-secondary-subtle shadow-lg';
    el.setAttribute('role', 'alert');
    el.innerHTML = `
      <div class="d-flex">
        <div class="toast-body d-flex align-items-center gap-2 small">
          <i class="bi ${iconMap[variant] || iconMap.info}"></i>
          <span>${WLS.escapeHtml(message)}</span>
        </div>
        <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
      </div>
    `;
    container.appendChild(el);
    if (global.bootstrap) {
      const t = new global.bootstrap.Toast(el, { delay: 3400 });
      t.show();
      el.addEventListener('hidden.bs.toast', () => el.remove());
    } else {
      setTimeout(() => el.remove(), 3500);
    }
  };

  WLS.confirmDialog = function (title, body, onConfirm) {
    const modalEl = document.getElementById('confirmModal');
    if (!modalEl || !global.bootstrap) {
      if (global.confirm(`${title}\n\n${body}`)) onConfirm();
      return;
    }
    document.getElementById('confirmModalTitle').textContent = title;
    document.getElementById('confirmModalBody').textContent = body;

    const btn = document.getElementById('confirmModalActionBtn');
    const freshBtn = btn.cloneNode(true);
    btn.parentNode.replaceChild(freshBtn, btn);

    const modal = global.bootstrap.Modal.getOrCreateInstance(modalEl);
    freshBtn.addEventListener('click', () => {
      modal.hide();
      onConfirm();
    });
    modal.show();
  };

  WLS.promptDialog = function (title, label, initialValue, onSubmit) {
    const modalEl = document.getElementById('promptModal');
    if (!modalEl || !global.bootstrap) {
      const val = global.prompt(label, initialValue);
      if (val !== null && val.trim()) onSubmit(val.trim());
      return;
    }
    document.getElementById('promptModalTitle').textContent = title;
    document.getElementById('promptModalLabel').textContent = label;
    const input = document.getElementById('promptModalInput');
    input.value = initialValue || '';

    const form = document.getElementById('promptModalForm');
    const freshForm = form.cloneNode(true);
    form.parentNode.replaceChild(freshForm, form);

    const modal = global.bootstrap.Modal.getOrCreateInstance(modalEl);
    freshForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = freshForm.querySelector('#promptModalInput').value.trim();
      if (!val) return;
      modal.hide();
      onSubmit(val);
    });
    modal.show();
    setTimeout(() => {
      const inp = document.getElementById('promptModalInput');
      inp?.focus();
      inp?.select();
    }, 180);
  };

  WLS.markSaving = function () {
    const badge = document.getElementById('saveStatusBadge');
    if (!badge) return;
    badge.classList.add('saving');
    badge.classList.remove('saved');
    badge.innerHTML = '<i class="bi bi-arrow-repeat"></i><span>Saving...</span>';
  };

  WLS.markSaved = function () {
    const badge = document.getElementById('saveStatusBadge');
    if (!badge) return;
    badge.classList.remove('saving');
    badge.classList.add('saved');
    badge.innerHTML = '<i class="bi bi-cloud-check-fill"></i><span>All changes saved</span>';
  };

  /* -------------------- Projects & File Management Module -------------------- */
  const Projects = {
    init() {
      document.getElementById('newProjectBtn')?.addEventListener('click', () => this.handleCreateProject());
      document.getElementById('exportBackupBtn')?.addEventListener('click', () => this.handleExportBackup());
      document.getElementById('importBackupBtn')?.addEventListener('click', () => {
        document.getElementById('importBackupInput')?.click();
      });
      document.getElementById('importBackupInput')?.addEventListener('change', (e) => this.handleImportBackup(e));
      this.render();
    },

    handleCreateProject() {
      WLS.promptDialog('Create New Presentation Project', 'Project Name', 'Sunday Worship Service', (name) => {
        const proj = WLS.Storage.createProject(name);
        WLS.refreshAll();
        WLS.toast(`Created project "${proj.name}".`, 'success');
      });
    },

    async handleExportBackup() {
      const coreObj = JSON.parse(WLS.Storage.exportFullBackup());
      if (WLS.AppDB) {
        coreObj.masterIndexedDB = await WLS.AppDB.exportMasterSnapshot();
      }
      WLS.downloadFile(
        JSON.stringify(coreObj, null, 2),
        `worship-lyrics-studio-backup-${new Date().toISOString().slice(0, 10)}.json`,
        'application/json'
      );
      WLS.toast('Full studio backup (Songs, Services, Chords & Settings) exported.', 'success');
    },

    handleImportBackup(event) {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;

      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          WLS.confirmDialog(
            'Restore JSON Backup',
            'Importing a full backup will replace your current songs, projects, service plans, chords, and church settings. Continue?',
            async () => {
              WLS.Storage.importFullBackup(parsed);
              if (parsed.masterIndexedDB && WLS.AppDB) {
                await WLS.AppDB.importMasterSnapshot(parsed.masterIndexedDB);
                await WLS.ServicePlanner?.loadFromDB();
                await WLS.ChordManager?.loadFromDB();
                await WLS.BackgroundStudio?.loadFromDB();
              }
              WLS.Editor.currentSongId = WLS.Storage.state.activeSongId;
              WLS.Settings.loadToForm();
              WLS.refreshAll();
              WLS.toast('Backup restored successfully!', 'success');
            }
          );
        } catch (err) {
          WLS.toast(`Invalid backup JSON: ${err.message}`, 'danger');
        }
      };
      reader.readAsText(file);
    },

    render() {
      const grid = document.getElementById('projectsGrid');
      if (!grid) return;

      const state = WLS.Storage.state;
      const projects = state.projects;

      grid.innerHTML = projects
        .map((proj) => {
          const isActive = proj.id === state.activeProjectId;
          const slideCount = WLS.Formatter.buildProjectSlides(proj, state).length;
          return `
            <div class="col-md-6 col-xl-4">
              <div class="wls-card h-100 d-flex flex-column ${isActive ? 'border-primary' : ''}">
                <div class="d-flex align-items-start justify-content-between gap-2 mb-2">
                  <div class="min-w-0">
                    <div class="d-flex align-items-center gap-2">
                      <h3 class="h6 fw-bold mb-0 text-truncate">${WLS.escapeHtml(proj.name)}</h3>
                      ${isActive ? '<span class="badge text-bg-primary">Active</span>' : ''}
                    </div>
                    <div class="small text-secondary mt-1">Updated ${WLS.formatRelativeTime(proj.updatedAt)}</div>
                  </div>
                </div>

                <div class="d-flex gap-3 my-2 py-2 px-3 rounded-3" style="background: rgba(255,255,255,0.03);">
                  <div>
                    <div class="small text-secondary">Songs</div>
                    <div class="fw-bold">${proj.songIds.length}</div>
                  </div>
                  <div>
                    <div class="small text-secondary">Slides</div>
                    <div class="fw-bold">${slideCount}</div>
                  </div>
                  <div>
                    <div class="small text-secondary">Track</div>
                    <div class="fw-bold text-capitalize">${proj.languageMode || 'tamil'}</div>
                  </div>
                </div>

                <div class="d-flex flex-wrap gap-1 mt-auto pt-3 border-top border-secondary-subtle">
                  <button class="btn btn-primary btn-sm proj-open-btn" data-id="${proj.id}" type="button">
                    <i class="bi bi-easel2 me-1"></i>Open Studio
                  </button>
                  <button class="btn btn-outline-light btn-sm proj-rename-btn" data-id="${proj.id}" type="button" title="Rename">
                    <i class="bi bi-pencil"></i>
                  </button>
                  <button class="btn btn-outline-info btn-sm proj-dup-btn" data-id="${proj.id}" type="button" title="Duplicate">
                    <i class="bi bi-copy"></i>
                  </button>
                  <button class="btn btn-outline-secondary btn-sm proj-export-btn" data-id="${proj.id}" type="button" title="Export Project JSON">
                    <i class="bi bi-download"></i>
                  </button>
                  <button class="btn btn-outline-danger btn-sm proj-del-btn ms-auto" data-id="${proj.id}" type="button" title="Delete" ${projects.length <= 1 ? 'disabled' : ''}>
                    <i class="bi bi-trash"></i>
                  </button>
                </div>
              </div>
            </div>
          `;
        })
        .join('');

      grid.querySelectorAll('.proj-open-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          WLS.Storage.setActiveProject(btn.dataset.id);
          WLS.refreshAll();
          WLS.navigateTo('presentation');
        });
      });

      grid.querySelectorAll('.proj-rename-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const proj = WLS.Storage.getProjectById(btn.dataset.id);
          if (!proj) return;
          WLS.promptDialog('Rename Project', 'New Project Name', proj.name, (newName) => {
            WLS.Storage.updateProject(proj.id, { name: newName });
            WLS.refreshAll();
            WLS.toast(`Project renamed to "${newName}".`, 'success');
          });
        });
      });

      grid.querySelectorAll('.proj-dup-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const copy = WLS.Storage.duplicateProject(btn.dataset.id);
          if (copy) {
            WLS.refreshAll();
            WLS.toast(`Duplicated "${copy.name}".`, 'success');
          }
        });
      });

      grid.querySelectorAll('.proj-export-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const proj = WLS.Storage.getProjectById(btn.dataset.id);
          if (!proj) return;
          const songs = proj.songIds.map((sid) => WLS.Storage.getSongById(sid)).filter(Boolean);
          const payload = { app: 'Worship Lyrics Studio — Project', project: proj, songs };
          const safe = proj.name.replace(/[^a-z0-9-_]+/gi, '-').toLowerCase();
          WLS.downloadFile(JSON.stringify(payload, null, 2), `${safe}.json`, 'application/json');
          WLS.toast(`Exported "${proj.name}" JSON.`, 'success');
        });
      });

      grid.querySelectorAll('.proj-del-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const proj = WLS.Storage.getProjectById(btn.dataset.id);
          if (!proj) return;
          WLS.confirmDialog(
            'Delete Presentation Project',
            `Delete "${proj.name}"? Songs inside the Song Library will remain safe.`,
            () => {
              if (WLS.Storage.deleteProject(proj.id)) {
                WLS.refreshAll();
                WLS.toast('Project deleted.', 'warning');
              } else {
                WLS.toast('At least one project must remain.', 'danger');
              }
            }
          );
        });
      });
    }
  };

  /* -------------------- Church Settings Module -------------------- */
  const Settings = {
    pendingLogo: null,
    pendingBgImage: null,

    init() {
      this.bindEvents();
      this.loadToForm();
    },

    bindEvents() {
      document.getElementById('setLogoInput')?.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        WLS.readImageFileAsDataUrl(file, (dataUrl) => {
          this.pendingLogo = dataUrl;
          document.getElementById('setLogoPreview').src = dataUrl;
          this.saveFromForm();
        });
      });

      document.getElementById('setRemoveLogoBtn')?.addEventListener('click', () => {
        this.pendingLogo = '';
        document.getElementById('setLogoPreview').src = 'assets/icons/logo.svg';
        this.saveFromForm();
      });

      document.getElementById('setDefaultBg')?.addEventListener('change', (e) => {
        const val = e.target.value;
        document.getElementById('setCustomBgColor')?.classList.toggle('d-none', val !== 'custom-color');
        document.getElementById('setCustomBgImageLabel')?.classList.toggle('d-none', val !== 'custom-image');
      });

      document.getElementById('setCustomBgImageInput')?.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        WLS.readImageFileAsDataUrl(file, (dataUrl) => {
          this.pendingBgImage = dataUrl;
          WLS.toast('Default background image ready. Click Save Settings or auto-saved.', 'info');
          this.saveFromForm();
        });
      });

      document.getElementById('saveSettingsBtn')?.addEventListener('click', () => {
        this.saveFromForm();
        WLS.toast('Church settings saved!', 'success');
      });

      document.getElementById('resetSettingsBtn')?.addEventListener('click', () => {
        WLS.confirmDialog(
          'Reset Church Settings',
          'Restore default fonts (Latha 40px Bold, Amasis MT Pro 48px Bold), center alignment, 1.5 spacing, and black background?',
          () => {
            this.pendingLogo = null;
            this.pendingBgImage = null;
            WLS.Storage.resetSettings();
            this.loadToForm();
            WLS.refreshAll();
            WLS.toast('Settings reset to defaults.', 'info');
          }
        );
      });
    },

    loadToForm() {
      const s = WLS.Storage.getSettings();
      this.pendingLogo = s.logo || '';
      this.pendingBgImage = s.defaultBgType === 'custom-image' ? s.defaultBgValue : '';

      document.getElementById('setChurchName').value = s.churchName || '';
      document.getElementById('setLogoPreview').src = s.logo || 'assets/icons/logo.svg';
      document.getElementById('setResolution').value = s.resolution || '1920x1080';
      document.getElementById('setShowLogoOnTitle').checked = Boolean(s.showChurchOnTitle);

      document.getElementById('setTamilFont').value = s.tamilFont || WLS.DEFAULT_SETTINGS.tamilFont;
      document.getElementById('setTamilSize').value = s.tamilFontSize || 40;
      document.getElementById('setTanglishFont').value = s.tanglishFont || WLS.DEFAULT_SETTINGS.tanglishFont;
      document.getElementById('setTanglishSize').value = s.tanglishFontSize || 48;
      document.getElementById('setAlignment').value = s.alignment || 'center';
      document.getElementById('setLineSpacing').value = s.lineSpacing || 1.5;
      document.getElementById('setTextColor').value = s.textColor || '#FFFFFF';
      document.getElementById('setSlideLayoutMode').value = s.slideLayoutMode || 'cue';
      document.getElementById('setNextCueColor').value = s.nextCueColor || '#FFC000';
      document.getElementById('setNumberVerses').checked = s.numberVerses !== false;
      document.getElementById('setIncludeTitleSlide').checked = s.includeTitleSlide !== false;
      document.getElementById('setShowEndWord').checked = s.showEndWord !== false;
      document.getElementById('setEndWordText').value = s.endWordText !== undefined ? s.endWordText : 'END';
      document.getElementById('setEndWordColor').value = s.endWordColor || '#FF3B30';

      const bgSelect = document.getElementById('setDefaultBg');
      if (s.defaultBgType === 'preset') {
        bgSelect.value = s.defaultBgValue;
      } else {
        bgSelect.value = s.defaultBgType || 'black';
      }
      document.getElementById('setCustomBgColor').classList.toggle('d-none', bgSelect.value !== 'custom-color');
      document.getElementById('setCustomBgImageLabel').classList.toggle('d-none', bgSelect.value !== 'custom-image');
      if (s.defaultBgType === 'custom-color') {
        document.getElementById('setCustomBgColor').value = s.defaultBgValue || '#05070E';
      }
    },

    saveFromForm() {
      const bgSelVal = document.getElementById('setDefaultBg').value;
      let defaultBgType = bgSelVal;
      let defaultBgValue = '#000000';

      if (bgSelVal.startsWith('assets/')) {
        defaultBgType = 'preset';
        defaultBgValue = bgSelVal;
      } else if (bgSelVal === 'custom-color') {
        defaultBgType = 'custom-color';
        defaultBgValue = document.getElementById('setCustomBgColor').value || '#000000';
      } else if (bgSelVal === 'custom-image') {
        defaultBgType = 'custom-image';
        defaultBgValue = this.pendingBgImage || WLS.Storage.getSettings().defaultBgValue || '';
      }

      WLS.Storage.updateSettings({
        churchName: document.getElementById('setChurchName').value.trim() || 'Grace Sanctuary',
        logo: this.pendingLogo !== null ? this.pendingLogo : WLS.Storage.getSettings().logo,
        resolution: document.getElementById('setResolution').value || '1920x1080',
        showChurchOnTitle: document.getElementById('setShowLogoOnTitle').checked,
        tamilFont: document.getElementById('setTamilFont').value,
        tamilFontSize: Number(document.getElementById('setTamilSize').value) || 40,
        tanglishFont: document.getElementById('setTanglishFont').value,
        tanglishFontSize: Number(document.getElementById('setTanglishSize').value) || 48,
        alignment: document.getElementById('setAlignment').value || 'center',
        lineSpacing: Number(document.getElementById('setLineSpacing').value) || 1.5,
        textColor: document.getElementById('setTextColor').value || '#FFFFFF',
        slideLayoutMode: document.getElementById('setSlideLayoutMode').value || 'cue',
        nextCueColor: document.getElementById('setNextCueColor').value || '#FFC000',
        numberVerses: document.getElementById('setNumberVerses').checked,
        includeTitleSlide: document.getElementById('setIncludeTitleSlide').checked,
        showEndWord: document.getElementById('setShowEndWord').checked,
        endWordText: document.getElementById('setEndWordText').value,
        endWordColor: document.getElementById('setEndWordColor').value || '#FF3B30',
        defaultBgType,
        defaultBgValue
      });

      WLS.refreshAll();
    }
  };

  /* -------------------- Navigation & Global Sync -------------------- */
  WLS.navigateTo = function (viewName) {
    if (!VIEW_META[viewName]) viewName = 'dashboard';

    document.querySelectorAll('.wls-view').forEach((v) => v.classList.remove('active'));
    document.getElementById(`view-${viewName}`)?.classList.add('active');

    document.querySelectorAll('#mainNav .wls-nav-item').forEach((item) => {
      item.classList.toggle('active', item.dataset.view === viewName);
    });
    if (WLS.SanctuaryStudio?.syncNavigationUI) {
      WLS.SanctuaryStudio.syncNavigationUI(viewName);
    }

    const meta = VIEW_META[viewName];
    document.getElementById('topbarTitle').textContent = meta.title;
    document.getElementById('topbarSubtitle').textContent = meta.subtitle;

    // Close mobile sidebar if open
    document.getElementById('appSidebar')?.classList.remove('open');
    document.getElementById('sidebarBackdrop')?.classList.remove('show');

    // Rescale 16:9 stages when becoming visible
    requestAnimationFrame(() => {
      if (viewName === 'editor') {
        WLS.Formatter.scaleVirtualSlide(document.getElementById('editorLivePreviewContent'));
      }
      if (viewName === 'presentation') {
        WLS.Presentation.render();
        WLS.Presentation.rescaleAllStages();
      }
      if (viewName === 'pptx' && WLS.PptxLibrary) {
        WLS.PptxLibrary.rescaleVisibleStages();
      }
      if (viewName === 'generator' && WLS.SongGenerator) {
        WLS.SongGenerator.refreshTargetPptxList();
        WLS.SongGenerator.rescaleAll();
      }
      if ((viewName === 'live-control' || viewName === 'dual-screen') && WLS.LiveControl) {
        WLS.LiveControl.render();
        WLS.LiveControl.rescaleAll();
      }
      if (viewName === 'countdown' && WLS.Countdown) {
        WLS.Countdown.rescale();
      }
      if (viewName === 'announcements' && WLS.Announcements) {
        WLS.Announcements.rescale();
      }
      if (viewName === 'bible' && WLS.BibleGenerator) {
        WLS.BibleGenerator.rescale();
      }
      if (viewName === 'service-planner' && WLS.ServicePlanner) {
        WLS.ServicePlanner.render();
      }
      if (viewName === 'chords' && WLS.ChordManager) {
        WLS.ChordManager.render();
      }
      if (viewName === 'backgrounds' && WLS.BackgroundStudio) {
        WLS.BackgroundStudio.render();
        WLS.Formatter.scaleVirtualSlide(document.getElementById('bgStudioPreviewContent'));
      }
      if (viewName === 'obs-overlay' && WLS.ObsOverlay) {
        WLS.ObsOverlay.render(WLS.LiveSync?.state);
      }
      if (viewName === 'mobile-remote' && WLS.MobileRemote) {
        WLS.MobileRemote.renderQR();
      }
      if (viewName === 'bible-studio' && WLS.BibleStudio) {
        WLS.BibleStudio.render();
      }
      if (viewName === 'prompter' && WLS.ChurchPrompter) {
        WLS.ChurchPrompter.populateSongPicker();
        WLS.ChurchPrompter.renderPreview();
      }
      if (viewName === 'dual-screen' && WLS.ProjectionEngine) {
        WLS.ProjectionEngine.renderDisplays();
        WLS.ProjectionEngine.renderStatus();
      }
      if (viewName === 'dashboard') {
        WLS.Dashboard.render();
      }
    });
  };

  WLS.refreshAll = function () {
    const state = WLS.Storage.state;
    const settings = state.settings;
    const activeProj = WLS.Storage.getActiveProject();

    // Sidebar Branding & Badges
    const sideLogo = document.getElementById('sidebarChurchLogo');
    const sideName = document.getElementById('sidebarChurchName');
    if (sideLogo) sideLogo.src = settings.logo || 'assets/icons/logo.svg';
    if (sideName) sideName.textContent = settings.churchName || 'Grace Sanctuary';

    document.getElementById('navSongCount').textContent = state.songs.length;
    document.getElementById('navProjectCount').textContent = state.projects.length;

    // Global Project Switcher & Sidebar Active Project Card
    const globalSelect = document.getElementById('globalProjectSelect');
    if (globalSelect) {
      globalSelect.innerHTML = state.projects
        .map((p) => `<option value="${p.id}" ${activeProj && p.id === activeProj.id ? 'selected' : ''}>${WLS.escapeHtml(p.name)}</option>`)
        .join('');
    }

    if (activeProj) {
      const slidesCount = WLS.Formatter.buildProjectSlides(activeProj, state).length;
      document.getElementById('sidebarActiveProjectName').textContent = activeProj.name;
      document.getElementById('sidebarActiveProjectMeta').textContent = `${activeProj.songIds.length} songs • ${slidesCount} slides`;
    }

    // Re-render all modules cleanly
    WLS.Dashboard.render();
    WLS.Songs.render();
    WLS.Editor.render();
    WLS.Presentation.render();
    if (WLS.LiveControl) WLS.LiveControl.render();
    if (WLS.ChordManager) WLS.ChordManager.render();
    if (WLS.ServicePlanner) WLS.ServicePlanner.populateAddItemChoices();
    if (WLS.BackgroundStudio) WLS.BackgroundStudio.render();
    Projects.render();
  };

  function initApp() {
    WLS.Storage.init();

    // Sidebar Navigation & Mobile Drawer
    document.querySelectorAll('#mainNav .wls-nav-item').forEach((btn) => {
      btn.addEventListener('click', () => WLS.navigateTo(btn.dataset.view));
    });

    const sidebar = document.getElementById('appSidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    document.getElementById('openSidebarBtn')?.addEventListener('click', () => {
      sidebar?.classList.add('open');
      backdrop?.classList.add('show');
    });
    document.getElementById('closeSidebarBtn')?.addEventListener('click', () => {
      sidebar?.classList.remove('open');
      backdrop?.classList.remove('show');
    });
    backdrop?.addEventListener('click', () => {
      sidebar?.classList.remove('open');
      backdrop?.classList.remove('show');
    });

    // Global Topbar Actions
    document.getElementById('globalProjectSelect')?.addEventListener('change', (e) => {
      WLS.Storage.setActiveProject(e.target.value);
      WLS.refreshAll();
    });
    document.getElementById('topNewSongBtn')?.addEventListener('click', () => WLS.Songs.handleNewSong());
    document.getElementById('topPresentBtn')?.addEventListener('click', () => {
      if (WLS.Presentation && typeof WLS.Presentation.broadcastToPopout === 'function') {
        WLS.Presentation.broadcastToPopout(true);
      }
      if (WLS.LiveSync) {
        WLS.LiveSync.openProjectorWindow();
      }
      WLS.navigateTo('live-control');
    });
    document.getElementById('sidebarPresentBtn')?.addEventListener('click', () => {
      if (WLS.Presentation && typeof WLS.Presentation.broadcastToPopout === 'function') {
        WLS.Presentation.broadcastToPopout(true);
      }
      if (WLS.LiveSync) {
        WLS.LiveSync.openProjectorWindow();
      }
      WLS.navigateTo('live-control');
    });

    // Initialize Modules
    if (WLS.LiveSync) WLS.LiveSync.init('operator');
    WLS.Songs.init();
    WLS.Editor.init();
    WLS.Presentation.init();
    if (WLS.LiveControl) WLS.LiveControl.init();
    if (WLS.Countdown) WLS.Countdown.init();
    if (WLS.Announcements) WLS.Announcements.init();
    if (WLS.BibleGenerator) WLS.BibleGenerator.init();
    if (WLS.ServicePlanner) WLS.ServicePlanner.init();
    if (WLS.ChordManager) WLS.ChordManager.init();
    if (WLS.BackgroundStudio) WLS.BackgroundStudio.init();
    if (WLS.ObsOverlay) WLS.ObsOverlay.init();
    if (WLS.MobileRemote) WLS.MobileRemote.init();
    if (WLS.PptxLibrary) WLS.PptxLibrary.init();

    // Register PWA Service Worker with relative path for GitHub Pages subpath safety
    if ('serviceWorker' in global.navigator && (global.location.protocol === 'https:' || global.location.hostname === 'localhost' || global.location.hostname === '127.0.0.1')) {
      global.navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
    if (WLS.SongGenerator) WLS.SongGenerator.init();
    WLS.Dashboard.init();
    Projects.init();
    Settings.init();

    WLS.refreshAll();
    WLS.navigateTo('dashboard');
  }

  WLS.Projects = Projects;
  WLS.Settings = Settings;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
})(window);
