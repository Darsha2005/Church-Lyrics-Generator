/* ==========================================================================
   Worship Lyrics Studio — Dashboard & Telemetry Module
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});

  const Dashboard = {
    langChart: null,
    slidesChart: null,

    init() {
      this.bindEvents();
      this.render();
    },

    bindEvents() {
      document.querySelectorAll('[data-action="quick-new-song"]').forEach((btn) => {
        btn.addEventListener('click', () => WLS.Songs.handleNewSong());
      });
      document.querySelectorAll('[data-action="quick-new-project"]').forEach((btn) => {
        btn.addEventListener('click', () => WLS.Projects.handleCreateProject());
      });
      document.querySelectorAll('[data-action="quick-open-studio"]').forEach((btn) => {
        btn.addEventListener('click', () => WLS.navigateTo('presentation'));
      });
      document.querySelectorAll('[data-action="quick-settings"]').forEach((btn) => {
        btn.addEventListener('click', () => WLS.navigateTo('settings'));
      });
      document.querySelectorAll('[data-nav]').forEach((btn) => {
        btn.addEventListener('click', () => WLS.navigateTo(btn.dataset.nav));
      });
    },

    render() {
      const state = WLS.Storage.state;
      const settings = state.settings;
      const songs = state.songs;
      const projects = state.projects;
      const activeProj = WLS.Storage.getActiveProject();

      // Welcome Banner
      const welcomeTitle = document.getElementById('dashWelcomeTitle');
      const dashLogo = document.getElementById('dashChurchLogo');
      const dashTamilSpec = document.getElementById('dashTamilSpec');
      const dashTanglishSpec = document.getElementById('dashTanglishSpec');
      const dashResSpec = document.getElementById('dashResolutionSpec');

      if (welcomeTitle) welcomeTitle.textContent = settings.churchName || 'Grace Sanctuary';
      if (dashLogo) dashLogo.src = settings.logo || 'assets/icons/logo.svg';
      if (dashTamilSpec) dashTamilSpec.textContent = `Latha • ${settings.tamilFontSize}px Bold`;
      if (dashTanglishSpec) dashTanglishSpec.textContent = `Amasis MT • ${settings.tanglishFontSize}px Bold`;
      if (dashResSpec) dashResSpec.textContent = `16:9 • ${settings.resolution.replace('x', '×')}`;

      const deckNameEl = document.getElementById('dashActiveDeckName');
      const deckMetaEl = document.getElementById('dashActiveDeckMeta');
      const activeSlides = activeProj ? WLS.Formatter.buildProjectSlides(activeProj, state).length : 0;
      if (deckNameEl) deckNameEl.textContent = activeProj ? activeProj.name : 'No active deck';
      if (deckMetaEl) deckMetaEl.textContent = activeProj ? `${activeProj.songIds.length} songs • ${activeSlides} slides ready` : 'Create a presentation deck in Songs → Projects';

      // KPIs
      const tamilCount = songs.filter((s) => s.language === 'tamil').length;
      const tanglishCount = songs.filter((s) => s.language === 'tanglish').length;
      const bilingualCount = songs.filter((s) => s.language === 'bilingual').length;

      document.getElementById('statTotalSongs').textContent = songs.length;
      document.getElementById('statSongsSub').textContent = `${tamilCount + bilingualCount} Tamil • ${tanglishCount + bilingualCount} Tanglish`;
      document.getElementById('statTotalProjects').textContent = projects.length;
      document.getElementById('statProjectsSub').textContent = activeProj ? `Active: ${activeProj.name}` : 'No active project';
      document.getElementById('statActiveSlides').textContent = activeSlides;
      document.getElementById('statActiveSlidesSub').textContent = `${activeProj?.songIds.length || 0} songs in active deck`;
      document.getElementById('statBilingualSongs').textContent = bilingualCount;

      this.renderRecentSongs(songs);
      this.renderRecentProjects(projects, state);
      this.renderCharts(tamilCount, tanglishCount, bilingualCount, projects, state);
      WLS.SanctuaryStudio?.renderDashboardEnhancements();
    },

    renderRecentSongs(songs) {
      const container = document.getElementById('dashRecentSongs');
      if (!container) return;

      const recent = songs
        .slice()
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
        .slice(0, 5);

      if (!recent.length) {
        container.innerHTML = `<div class="text-secondary small py-3">No songs yet. Click "Add New Song" to begin.</div>`;
        return;
      }

      container.innerHTML = recent
        .map((song) => {
          const badgeClass =
            song.language === 'tamil'
              ? 'wls-badge-tamil'
              : song.language === 'tanglish'
              ? 'wls-badge-tanglish'
              : 'wls-badge-bilingual';
          return `
            <div class="wls-list-row">
              <div class="min-w-0">
                <div class="fw-semibold small text-truncate text-light">${WLS.escapeHtml(song.title)}</div>
                <div class="d-flex align-items-center gap-2 mt-1">
                  <span class="badge ${badgeClass}" style="font-size: 0.68rem;">${song.language}</span>
                  <span class="text-secondary" style="font-size: 0.72rem;">${WLS.formatRelativeTime(song.updatedAt)}</span>
                </div>
              </div>
              <div class="d-flex gap-1 flex-shrink-0">
                <button class="btn btn-outline-light btn-sm dash-edit-song" data-id="${song.id}" type="button" title="Edit in Lyrics Editor">
                  <i class="bi bi-pencil-square"></i>
                </button>
                <button class="btn btn-outline-primary btn-sm dash-present-song" data-id="${song.id}" type="button" title="Present Song">
                  <i class="bi bi-play-fill"></i>
                </button>
              </div>
            </div>
          `;
        })
        .join('');

      container.querySelectorAll('.dash-edit-song').forEach((btn) => {
        btn.addEventListener('click', () => {
          WLS.Editor.loadSong(btn.dataset.id);
          WLS.navigateTo('editor');
        });
      });

      container.querySelectorAll('.dash-present-song').forEach((btn) => {
        btn.addEventListener('click', () => {
          const proj = WLS.Storage.getActiveProject();
          if (proj && !proj.songIds.includes(btn.dataset.id)) {
            proj.songIds.push(btn.dataset.id);
            WLS.Storage.updateProject(proj.id, { songIds: proj.songIds });
            WLS.refreshAll();
          }
          WLS.Presentation.jumpToSong(btn.dataset.id);
          WLS.navigateTo('presentation');
        });
      });
    },

    renderRecentProjects(projects, state) {
      const container = document.getElementById('dashRecentProjects');
      if (!container) return;

      const recent = projects
        .slice()
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
        .slice(0, 5);

      container.innerHTML = recent
        .map((proj) => {
          const slideCount = WLS.Formatter.buildProjectSlides(proj, state).length;
          const isActive = proj.id === state.activeProjectId;
          return `
            <div class="wls-list-row">
              <div class="min-w-0">
                <div class="d-flex align-items-center gap-2">
                  <span class="fw-semibold small text-truncate text-light">${WLS.escapeHtml(proj.name)}</span>
                  ${isActive ? '<span class="badge text-bg-success" style="font-size: 0.64rem;">Active</span>' : ''}
                </div>
                <div class="text-secondary mt-1" style="font-size: 0.72rem;">
                  ${proj.songIds.length} songs • ${slideCount} slides • ${WLS.formatRelativeTime(proj.updatedAt)}
                </div>
              </div>
              <button class="btn btn-primary btn-sm dash-open-proj flex-shrink-0" data-id="${proj.id}" type="button">
                Open Studio
              </button>
            </div>
          `;
        })
        .join('');

      container.querySelectorAll('.dash-open-proj').forEach((btn) => {
        btn.addEventListener('click', () => {
          WLS.Storage.setActiveProject(btn.dataset.id);
          WLS.refreshAll();
          WLS.navigateTo('presentation');
        });
      });
    },

    renderCharts(tamilCount, tanglishCount, bilingualCount, projects, state) {
      if (typeof global.Chart !== 'function') return;

      const langCanvas = document.getElementById('languageChart');
      const slidesCanvas = document.getElementById('projectSlidesChart');

      if (langCanvas) {
        if (this.langChart) this.langChart.destroy();
        this.langChart = new global.Chart(langCanvas.getContext('2d'), {
          type: 'doughnut',
          data: {
            labels: ['Tamil + Tanglish', 'Tamil Only', 'Tanglish Only'],
            datasets: [
              {
                data: [bilingualCount, tamilCount, tanglishCount],
                backgroundColor: ['#8b5cf6', '#2dd4bf', '#d4af37'],
                borderColor: '#101522',
                borderWidth: 3
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '66%',
            plugins: {
              legend: {
                position: 'bottom',
                labels: { color: '#cbd5e1', boxWidth: 12, padding: 14, font: { size: 12 } }
              }
            }
          }
        });
      }

      if (slidesCanvas) {
        if (this.slidesChart) this.slidesChart.destroy();
        const topProjects = projects.slice(0, 6);
        const labels = topProjects.map((p) => (p.name.length > 18 ? `${p.name.slice(0, 18)}…` : p.name));
        const slideCounts = topProjects.map((p) => WLS.Formatter.buildProjectSlides(p, state).length);

        this.slidesChart = new global.Chart(slidesCanvas.getContext('2d'), {
          type: 'bar',
          data: {
            labels,
            datasets: [
              {
                label: '16:9 Slides',
                data: slideCounts,
                backgroundColor: 'rgba(212, 175, 55, 0.72)',
                borderColor: '#e9cc6b',
                borderWidth: 1,
                borderRadius: 8
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false }
            },
            scales: {
              x: {
                ticks: { color: '#94a3b8', font: { size: 11 } },
                grid: { display: false }
              },
              y: {
                beginAtZero: true,
                ticks: { color: '#94a3b8', precision: 0 },
                grid: { color: 'rgba(255,255,255,0.06)' }
              }
            }
          }
        });
      }
    }
  };

  WLS.Dashboard = Dashboard;
})(window);
