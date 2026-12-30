/* ==========================================================================
   Worship Lyrics Studio — Song Library Module
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});

  const Songs = {
    filters: {
      query: '',
      searchMode: 'all', // 'all' | 'title'
      language: 'all',
      category: 'all',
      favoriteOnly: false,
      sort: 'recent'
    },

    init() {
      this.bindEvents();
      this.render();
    },

    bindEvents() {
      const searchInput = document.getElementById('songSearchInput');
      const searchMode = document.getElementById('songSearchMode');
      const categoryFilter = document.getElementById('songCategoryFilter');
      const sortSelect = document.getElementById('songSortSelect');
      const langGroup = document.getElementById('songLanguageFilterGroup');
      const addBtn = document.getElementById('libraryAddSongBtn');
      const exportBtn = document.getElementById('libraryExportBtn');
      const importBtn = document.getElementById('libraryImportBtn');
      const importInput = document.getElementById('libraryImportInput');

      searchInput?.addEventListener('input', (e) => {
        this.filters.query = e.target.value.trim().toLowerCase();
        this.render();
      });

      searchMode?.addEventListener('change', (e) => {
        this.filters.searchMode = e.target.value;
        this.render();
      });

      categoryFilter?.addEventListener('change', (e) => {
        this.filters.category = e.target.value;
        this.render();
      });

      sortSelect?.addEventListener('change', (e) => {
        this.filters.sort = e.target.value;
        this.render();
      });

      langGroup?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-lang]');
        if (!btn) return;
        langGroup.querySelectorAll('[data-lang]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.filters.language = btn.dataset.lang;
        this.render();
      });

      addBtn?.addEventListener('click', () => this.handleNewSong());
      exportBtn?.addEventListener('click', () => this.exportSongsJson());
      importBtn?.addEventListener('click', () => importInput?.click());
      importInput?.addEventListener('change', (e) => this.handleImportFile(e));

      const favBtn = document.getElementById('songFavFilterBtn');
      favBtn?.addEventListener('click', () => {
        this.filters.favoriteOnly = !this.filters.favoriteOnly;
        favBtn.classList.toggle('active', this.filters.favoriteOnly);
        favBtn.innerHTML = this.filters.favoriteOnly
          ? '<i class="bi bi-star-fill"></i> Fav'
          : '<i class="bi bi-star"></i> Fav';
        this.render();
      });
    },

    handleNewSong() {
      const song = WLS.Storage.createSong({
        title: 'Untitled Worship Song',
        language: 'bilingual',
        category: 'Worship'
      });
      WLS.refreshAll();
      WLS.Editor.loadSong(song.id);
      WLS.navigateTo('editor');
      WLS.toast('New song created. Start typing Tamil & Tanglish lyrics!', 'success');
    },

    getFilteredSongs() {
      const songs = WLS.Storage.getSongs().slice();
      const { query, searchMode, language, category, favoriteOnly, sort } = this.filters;

      const filtered = songs.filter((song) => {
        if (language !== 'all' && song.language !== language) return false;
        if (category !== 'all' && song.category !== category) return false;
        if (favoriteOnly && !song.favorite) return false;

        if (query) {
          const titleMatch = song.title.toLowerCase().includes(query);
          if (searchMode === 'title') return titleMatch;

          const authorMatch = (song.author || '').toLowerCase().includes(query);
          const tagsMatch = (song.tags || []).some((t) => String(t).toLowerCase().includes(query));
          const lyricsMatch = (song.stanzas || []).some(
            (st) =>
              (st.tamil || '').toLowerCase().includes(query) ||
              (st.tanglish || '').toLowerCase().includes(query)
          );
          return titleMatch || authorMatch || tagsMatch || lyricsMatch;
        }
        return true;
      });

      if (sort === 'title') {
        filtered.sort((a, b) => a.title.localeCompare(b.title));
      } else if (sort === 'favorites') {
        filtered.sort((a, b) => (b.favorite ? 1 : 0) - (a.favorite ? 1 : 0) || new Date(b.updatedAt) - new Date(a.updatedAt));
      } else {
        filtered.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
      }
      return filtered;
    },

    render() {
      const container = document.getElementById('songsListContainer');
      const countLabel = document.getElementById('libraryCountLabel');
      if (!container) return;

      const songs = this.getFilteredSongs();
      const total = WLS.Storage.getSongs().length;
      if (countLabel) {
        countLabel.textContent = `Showing ${songs.length} of ${total} song${total === 1 ? '' : 's'}`;
      }

      if (songs.length === 0) {
        container.innerHTML = `
          <div class="col-12">
            <div class="wls-card text-center py-5">
              <i class="bi bi-music-note-list fs-1 text-secondary d-block mb-2"></i>
              <h4 class="h6 fw-semibold">No songs match your search</h4>
              <p class="small text-secondary mb-3">Try clearing your filters or create a new worship song.</p>
              <button class="btn btn-primary btn-sm" id="emptyAddSongBtn" type="button">
                <i class="bi bi-plus-lg me-1"></i>Add New Song
              </button>
            </div>
          </div>
        `;
        document.getElementById('emptyAddSongBtn')?.addEventListener('click', () => this.handleNewSong());
        return;
      }

      container.innerHTML = songs
        .map((song) => {
          const langBadgeClass =
            song.language === 'tamil'
              ? 'wls-badge-tamil'
              : song.language === 'tanglish'
              ? 'wls-badge-tanglish'
              : 'wls-badge-bilingual';
          const langLabel =
            song.language === 'tamil' ? 'Tamil' : song.language === 'tanglish' ? 'Tanglish' : 'Tamil + Tanglish';

          const firstStanza = song.stanzas && song.stanzas[0];
          const snippet = firstStanza
            ? (firstStanza.tamil || firstStanza.tanglish || 'No lyrics yet')
            : 'No lyrics yet';
          const stanzaCount = (song.stanzas || []).length;
          const slideCount = WLS.Formatter.buildSongSlides(
            song,
            WLS.Storage.getSettings(),
            song.language === 'tanglish' ? 'tanglish' : 'tamil'
          ).length;

          const chordMeta = WLS.ChordManager?.chordMap?.[song.id] || WLS.ChordManager?.chords?.[song.id] || null;
          const chordBadges = chordMeta
            ? `${chordMeta.key ? `<span class="badge text-bg-dark border border-warning border-opacity-25 text-warning font-monospace">${WLS.escapeHtml(chordMeta.key)}</span>` : ''}${chordMeta.bpm ? `<span class="badge text-bg-dark border border-secondary-subtle text-secondary font-monospace">${WLS.escapeHtml(chordMeta.bpm)} BPM</span>` : ''}`
            : '';

          return `
            <div class="col-md-6 col-xl-4">
              <div class="wls-song-card" data-song-id="${song.id}">
                <div class="d-flex align-items-start justify-content-between gap-2 mb-2">
                  <div class="min-w-0">
                    <h3 class="h6 fw-bold mb-1 text-truncate" title="${WLS.escapeHtml(song.title)}">${WLS.escapeHtml(song.title)}</h3>
                    <div class="d-flex flex-wrap align-items-center gap-1">
                      <span class="badge ${langBadgeClass}">${langLabel}</span>
                      <span class="badge text-bg-dark border border-secondary-subtle">${WLS.escapeHtml(song.category)}</span>
                      ${chordBadges}
                      <span class="small text-secondary ms-1">${stanzaCount} stz • ${slideCount} sld</span>
                    </div>
                  </div>
                  <button class="s2-fav-btn song-fav-toggle-btn ${song.favorite ? 'is-fav' : ''}" data-id="${song.id}" type="button" title="${song.favorite ? 'Remove from Favourites' : 'Add to Favourites'}" aria-label="Toggle Favourite">
                    <i class="bi ${song.favorite ? 'bi-star-fill' : 'bi-star'}"></i>
                  </button>
                </div>

                <div class="wls-song-snippet flex-grow-1 mb-3">${WLS.escapeHtml(snippet)}</div>

                <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 pt-2 border-top border-secondary-subtle">
                  <div class="d-flex gap-1">
                    <button class="btn btn-primary btn-sm song-edit-btn" data-id="${song.id}" type="button" title="Edit Lyrics">
                      <i class="bi bi-pencil-square me-1"></i>Edit
                    </button>
                    <button class="btn btn-outline-info btn-sm song-add-proj-btn" data-id="${song.id}" type="button" title="Add to Active Project">
                      <i class="bi bi-folder-plus"></i>
                    </button>
                    <button class="btn btn-outline-light btn-sm song-present-btn" data-id="${song.id}" type="button" title="Present Now">
                      <i class="bi bi-play-fill"></i>
                    </button>
                  </div>
                  <div class="d-flex gap-1">
                    <button class="btn btn-outline-secondary btn-sm song-dup-btn" data-id="${song.id}" type="button" title="Duplicate Song">
                      <i class="bi bi-copy"></i>
                    </button>
                    <button class="btn btn-outline-danger btn-sm song-del-btn" data-id="${song.id}" type="button" title="Delete Song">
                      <i class="bi bi-trash"></i>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          `;
        })
        .join('');

      // Attach card button handlers
      container.querySelectorAll('.song-fav-toggle-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const song = WLS.Storage.getSongById(btn.dataset.id);
          if (!song) return;
          const next = !song.favorite;
          WLS.Storage.updateSong(song.id, { favorite: next });
          WLS.refreshAll();
          WLS.toast(next ? `Starred "${song.title}".` : `Removed "${song.title}" from favourites.`, 'info');
        });
      });

      container.querySelectorAll('.song-edit-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          WLS.Editor.loadSong(btn.dataset.id);
          WLS.navigateTo('editor');
        });
      });

      container.querySelectorAll('.song-add-proj-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const proj = WLS.Storage.getActiveProject();
          if (!proj) return;
          const song = WLS.Storage.getSongById(btn.dataset.id);
          if (!proj.songIds.includes(btn.dataset.id)) {
            proj.songIds.push(btn.dataset.id);
            WLS.Storage.updateProject(proj.id, { songIds: proj.songIds });
            WLS.refreshAll();
            WLS.toast(`Added "${song?.title}" to "${proj.name}".`, 'success');
          } else {
            WLS.toast(`"${song?.title}" is already in "${proj.name}".`, 'info');
          }
        });
      });

      container.querySelectorAll('.song-present-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const proj = WLS.Storage.getActiveProject();
          if (!proj) return;
          if (!proj.songIds.includes(btn.dataset.id)) {
            proj.songIds.push(btn.dataset.id);
            WLS.Storage.updateProject(proj.id, { songIds: proj.songIds });
          }
          WLS.refreshAll();
          WLS.Presentation.jumpToSong(btn.dataset.id);
          WLS.navigateTo('presentation');
        });
      });

      container.querySelectorAll('.song-dup-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const copy = WLS.Storage.duplicateSong(btn.dataset.id);
          if (copy) {
            WLS.refreshAll();
            WLS.toast(`Duplicated "${copy.title}".`, 'success');
          }
        });
      });

      container.querySelectorAll('.song-del-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const song = WLS.Storage.getSongById(btn.dataset.id);
          WLS.confirmDialog(
            'Delete Song',
            `Are you sure you want to permanently delete "${song?.title || 'this song'}"? It will also be removed from presentation setlists.`,
            () => {
              WLS.Storage.deleteSong(btn.dataset.id);
              WLS.refreshAll();
              WLS.toast('Song deleted from library.', 'warning');
            }
          );
        });
      });
    },

    exportSongsJson() {
      const payload = {
        app: 'Worship Lyrics Studio — Song Library',
        exportedAt: new Date().toISOString(),
        songs: WLS.Storage.getSongs()
      };
      WLS.downloadFile(
        JSON.stringify(payload, null, 2),
        `worship-songs-library-${new Date().toISOString().slice(0, 10)}.json`,
        'application/json'
      );
      WLS.toast('Song library exported as JSON.', 'success');
    },

    handleImportFile(event) {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;

      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          let incoming = [];
          if (Array.isArray(parsed)) incoming = parsed;
          else if (Array.isArray(parsed.songs)) incoming = parsed.songs;
          else if (parsed.data && Array.isArray(parsed.data.songs)) incoming = parsed.data.songs;
          else if (parsed.title && parsed.stanzas) incoming = [parsed];

          if (incoming.length === 0) {
            throw new Error('No valid songs found in file.');
          }

          let added = 0;
          incoming.forEach((raw) => {
            const copy = Object.assign({}, raw, { id: WLS.uid('song') });
            WLS.Storage.createSong(copy);
            added++;
          });
          WLS.refreshAll();
          WLS.toast(`Imported ${added} song${added === 1 ? '' : 's'} into library.`, 'success');
        } catch (err) {
          WLS.toast(`Import failed: ${err.message}`, 'danger');
        }
      };
      reader.readAsText(file);
    }
  };

  WLS.Songs = Songs;
})(window);
