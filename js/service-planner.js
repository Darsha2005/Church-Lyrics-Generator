/* ==========================================================================
   Worship Lyrics Studio — Smart Service Planner (IndexedDB)
   Full church service ordering, drag-and-drop, templates & START SERVICE live queue
   ========================================================================== */

(function (global) {
  'use strict';

  const WLS = (global.WLS = global.WLS || {});

  const DEFAULT_TEMPLATES = [
    {
      id: 'tpl_sunday_worship',
      name: 'Sunday Worship Service',
      category: 'Sunday Worship',
      isBuiltIn: true,
      items: [
        { itemType: 'countdown', title: 'Pre-Service Countdown', durationSeconds: 300, notes: '05:00 Warmup' },
        { itemType: 'song', title: 'Opening Praise Song', notes: 'Upbeat congregation song' },
        { itemType: 'bible', title: 'Call to Worship Scripture', notes: 'Opening Bible reading' },
        { itemType: 'song', title: 'Worship Anthem (Tamil + Tanglish)', notes: 'Congregational worship' },
        { itemType: 'announcement', title: 'Church Announcements & Offering', notes: 'Weekly notices' },
        { itemType: 'sermon', title: 'Sermon Outline & Key Points', notes: 'Word of God' }
      ]
    },
    {
      id: 'tpl_youth_meeting',
      name: 'Youth Meeting',
      category: 'Youth Meeting',
      isBuiltIn: true,
      items: [
        { itemType: 'countdown', title: 'Youth Gathering Countdown', durationSeconds: 300 },
        { itemType: 'song', title: 'Youth Praise Set', notes: 'High energy worship' },
        { itemType: 'bible', title: 'Youth Theme Verse', notes: 'Memory Scripture' },
        { itemType: 'sermon', title: 'Youth Word & Discussion', notes: 'Interactive sharing' },
        { itemType: 'announcement', title: 'Upcoming Youth Camp / Events', notes: 'Registration info' }
      ]
    },
    {
      id: 'tpl_prayer_meeting',
      name: 'Prayer Meeting',
      category: 'Prayer Meeting',
      isBuiltIn: true,
      items: [
        { itemType: 'song', title: 'Quiet Adoration Hymn', notes: 'Reflective tempo' },
        { itemType: 'bible', title: 'Prayer Promise Verse', notes: 'Scripture focus' },
        { itemType: 'sermon', title: 'Corporate Prayer Points', notes: 'Church, Families & Missions' }
      ]
    },
    {
      id: 'tpl_special_worship',
      name: 'Special Worship',
      category: 'Special Worship',
      isBuiltIn: true,
      items: [
        { itemType: 'countdown', title: 'Special Worship Countdown', durationSeconds: 300 },
        { itemType: 'song', title: 'Praise Medley', notes: 'Opening thanksgiving' },
        { itemType: 'song', title: 'Deep Worship & Ministry Song', notes: 'Extended worship' },
        { itemType: 'bible', title: 'Benediction Verse', notes: 'Closing blessing' }
      ]
    },
    {
      id: 'tpl_christmas_service',
      name: 'Christmas Service',
      category: 'Christmas Service',
      isBuiltIn: true,
      items: [
        { itemType: 'countdown', title: 'Christmas Carol Countdown', durationSeconds: 300 },
        { itemType: 'song', title: 'Christmas Carols Selection', notes: 'Tamil & English carols' },
        { itemType: 'bible', title: 'Nativity Scripture Reading', notes: 'Gospel passage' },
        { itemType: 'sermon', title: 'Christmas Message', notes: 'Good News of Great Joy' },
        { itemType: 'announcement', title: 'Christmas Fellowship & Wishes', notes: 'Seasonal notices' }
      ]
    },
    {
      id: 'tpl_easter_service',
      name: 'Easter Service',
      category: 'Easter Service',
      isBuiltIn: true,
      items: [
        { itemType: 'countdown', title: 'Resurrection Sunday Countdown', durationSeconds: 300 },
        { itemType: 'song', title: 'Resurrection Victory Praise', notes: 'Celebration worship' },
        { itemType: 'bible', title: 'Resurrection Gospel Reading', notes: 'Sunrise / Easter reading' },
        { itemType: 'sermon', title: 'Easter Hope Message', notes: 'He Is Risen' }
      ]
    },
    {
      id: 'tpl_anniversary',
      name: 'Church Anniversary',
      category: 'Church Anniversary',
      isBuiltIn: true,
      items: [
        { itemType: 'countdown', title: 'Thanksgiving Anniversary Countdown', durationSeconds: 300 },
        { itemType: 'song', title: 'Ebenezer Thanksgiving Song', notes: 'Counting God’s faithfulness' },
        { itemType: 'announcement', title: 'Ministry Milestones & Vision', notes: 'Highlights' },
        { itemType: 'sermon', title: 'Anniversary Keynote', notes: 'Forward in Faith' }
      ]
    }
  ];

  const ITEM_META = {
    song: { label: 'Song', badgeClass: 'text-bg-primary', icon: 'bi-music-note-beamed' },
    bible: { label: 'Bible Verse', badgeClass: 'text-bg-warning text-dark', icon: 'bi-book-half' },
    announcement: { label: 'Announcement', badgeClass: 'text-bg-info text-dark', icon: 'bi-megaphone-fill' },
    pptx: { label: 'PowerPoint', badgeClass: 'text-bg-danger', icon: 'bi-file-earmark-slides-fill' },
    sermon: { label: 'Sermon Slide', badgeClass: 'text-bg-light text-dark', icon: 'bi-journal-richtext' },
    media: { label: 'Media / BG', badgeClass: 'text-bg-secondary', icon: 'bi-collection-play-fill' },
    countdown: { label: 'Countdown', badgeClass: 'text-bg-success', icon: 'bi-hourglass-split' }
  };

  const ServicePlanner = {
    services: [],
    templates: [],
    selectedServiceId: null,
    dragIndex: null,

    async init() {
      this.bindEvents();
      await this.loadFromDB();
    },

    bindEvents() {
      document.getElementById('spNewServiceBtn')?.addEventListener('click', () => this.createNewService());
      document.getElementById('spSaveServiceBtn')?.addEventListener('click', () => this.saveCurrentServiceForm());
      document.getElementById('spDuplicateServiceBtn')?.addEventListener('click', () => this.duplicateSelectedService());
      document.getElementById('spDeleteServiceBtn')?.addEventListener('click', () => this.deleteSelectedService());
      document.getElementById('spSaveAsTemplateBtn')?.addEventListener('click', () => this.saveCurrentAsTemplate());
      document.getElementById('spApplyTemplateBtn')?.addEventListener('click', () => this.applySelectedTemplate());
      document.getElementById('spStartServiceBtn')?.addEventListener('click', () => this.startServiceLive());

      document.getElementById('spAddItemType')?.addEventListener('change', () => this.populateAddItemChoices());
      document.getElementById('spAddItemBtn')?.addEventListener('click', () => this.addItemFromBuilder());

      ['spTitleInput', 'spDateInput', 'spTimeInput', 'spCategorySelect', 'spDescInput'].forEach((id) => {
        document.getElementById(id)?.addEventListener('change', () => this.saveCurrentServiceForm(true));
      });
    },

    async loadFromDB() {
      try {
        if (!WLS.AppDB) return;
        const [plans, customTemplates] = await Promise.all([
          WLS.AppDB.getAll('service_plans'),
          WLS.AppDB.getAll('service_templates')
        ]);
        this.services = (plans || []).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        this.templates = [...DEFAULT_TEMPLATES, ...(customTemplates || [])];

        if (!this.services.length) {
          const initial = this.createPlanObject({
            title: 'Sunday Worship Service',
            category: 'Sunday Worship',
            date: new Date().toISOString().slice(0, 10),
            time: '09:00',
            description: 'Weekly congregational Tamil & Tanglish worship service'
          });
          // Populate initial items from existing real library songs without hardcoding fake songs
          const songs = WLS.Storage.getSongs();
          if (songs[0]) {
            initial.items.push({
              id: WLS.uid('sitem'),
              itemType: 'countdown',
              title: 'Pre-Service Countdown (05:00)',
              durationSeconds: 300,
              notes: 'Welcome congregations'
            });
            initial.items.push({
              id: WLS.uid('sitem'),
              itemType: 'song',
              refId: songs[0].id,
              title: songs[0].title,
              notes: songs[0].category || 'Worship'
            });
          }
          if (songs[1]) {
            initial.items.push({
              id: WLS.uid('sitem'),
              itemType: 'song',
              refId: songs[1].id,
              title: songs[1].title,
              notes: songs[1].category || 'Worship'
            });
          }
          await WLS.AppDB.put('service_plans', initial);
          this.services = [initial];
        }

        if (!this.selectedServiceId || !this.services.some((s) => s.id === this.selectedServiceId)) {
          this.selectedServiceId = this.services[0]?.id || null;
        }
      } catch (err) {
        console.warn('ServicePlanner IndexedDB load failed:', err);
      }

      this.render();
    },

    createPlanObject(partial = {}) {
      return {
        id: WLS.uid('svc'),
        title: partial.title || 'New Worship Service',
        date: partial.date || new Date().toISOString().slice(0, 10),
        time: partial.time || '09:00',
        category: partial.category || 'Sunday Worship',
        description: partial.description || '',
        items: Array.isArray(partial.items) ? partial.items : [],
        updatedAt: Date.now()
      };
    },

    getSelectedService() {
      return this.services.find((s) => s.id === this.selectedServiceId) || null;
    },

    async createNewService() {
      const plan = this.createPlanObject({
        title: 'Sunday Service Plan',
        date: new Date().toISOString().slice(0, 10),
        time: '09:30'
      });
      if (WLS.AppDB) await WLS.AppDB.put('service_plans', plan);
      this.services.unshift(plan);
      this.selectedServiceId = plan.id;
      this.render();
      WLS.toast('Created new church service plan.', 'success');
    },

    async saveCurrentServiceForm(silent = false) {
      const svc = this.getSelectedService();
      if (!svc) return;
      svc.title = document.getElementById('spTitleInput')?.value.trim() || 'Untitled Service';
      svc.date = document.getElementById('spDateInput')?.value || '';
      svc.time = document.getElementById('spTimeInput')?.value || '';
      svc.category = document.getElementById('spCategorySelect')?.value || 'Sunday Worship';
      svc.description = document.getElementById('spDescInput')?.value.trim() || '';
      svc.updatedAt = Date.now();

      if (WLS.AppDB) await WLS.AppDB.put('service_plans', svc);
      this.renderServicesList();
      if (!silent) WLS.toast(`Saved "${svc.title}" to IndexedDB.`, 'success');
    },

    async duplicateSelectedService() {
      const svc = this.getSelectedService();
      if (!svc) return;
      const copy = WLS.clone(svc);
      copy.id = WLS.uid('svc');
      copy.title = `${svc.title} (Copy)`;
      copy.updatedAt = Date.now();
      copy.items = (copy.items || []).map((it) => Object.assign({}, it, { id: WLS.uid('sitem') }));
      if (WLS.AppDB) await WLS.AppDB.put('service_plans', copy);
      this.services.unshift(copy);
      this.selectedServiceId = copy.id;
      this.render();
      WLS.toast(`Duplicated "${svc.title}".`, 'success');
    },

    async deleteSelectedService() {
      const svc = this.getSelectedService();
      if (!svc) return;
      WLS.confirmDialog('Delete Service Plan', `Delete "${svc.title}" permanently?`, async () => {
        if (WLS.AppDB) await WLS.AppDB.delete('service_plans', svc.id);
        this.services = this.services.filter((s) => s.id !== svc.id);
        this.selectedServiceId = this.services[0]?.id || null;
        this.render();
        WLS.toast(`Deleted "${svc.title}".`, 'info');
      });
    },

    async applySelectedTemplate() {
      const tplId = document.getElementById('spTemplateSelect')?.value;
      const tpl = this.templates.find((t) => t.id === tplId);
      if (!tpl) return;

      const songs = WLS.Storage.getSongs();
      let songCursor = 0;
      const populatedItems = (tpl.items || []).map((item) => {
        const clone = Object.assign({ id: WLS.uid('sitem') }, item);
        if (clone.itemType === 'song' && !clone.refId && songs[songCursor]) {
          clone.refId = songs[songCursor].id;
          clone.title = `${item.title}: ${songs[songCursor].title}`;
          songCursor = (songCursor + 1) % songs.length;
        }
        return clone;
      });

      const svc = this.createPlanObject({
        title: tpl.name,
        category: tpl.category || 'Sunday Worship',
        date: new Date().toISOString().slice(0, 10),
        time: '09:00',
        description: `Created from ${tpl.name} template`,
        items: populatedItems
      });

      if (WLS.AppDB) await WLS.AppDB.put('service_plans', svc);
      this.services.unshift(svc);
      this.selectedServiceId = svc.id;
      this.render();
      WLS.toast(`Created service from "${tpl.name}" template.`, 'success');
    },

    async saveCurrentAsTemplate() {
      const svc = this.getSelectedService();
      if (!svc) return;
      WLS.promptDialog('Save Service Template', 'Template Name', svc.title, async (name) => {
        const tpl = {
          id: WLS.uid('tpl'),
          name,
          category: svc.category || 'Custom',
          isBuiltIn: false,
          items: (svc.items || []).map((it) => Object.assign({}, it, { id: undefined }))
        };
        if (WLS.AppDB) await WLS.AppDB.put('service_templates', tpl);
        this.templates.push(tpl);
        this.renderTemplateSelect();
        WLS.toast(`Saved custom template "${name}".`, 'success');
      });
    },

    populateAddItemChoices() {
      const type = document.getElementById('spAddItemType')?.value || 'song';
      const refSel = document.getElementById('spAddItemRefSelect');
      const customWrap = document.getElementById('spCustomItemFields');
      const titleInp = document.getElementById('spCustomItemTitle');
      const bodyInp = document.getElementById('spCustomItemBody');
      const durInp = document.getElementById('spCustomDurationSec');

      if (!refSel) return;
      let options = [];

      if (type === 'song') {
        options = WLS.Storage.getSongs().map((s) => ({ id: s.id, label: s.title }));
      } else if (type === 'bible') {
        options = (WLS.BibleGenerator?.items || []).map((b) => ({ id: b.id, label: b.reference }));
      } else if (type === 'announcement') {
        options = (WLS.Announcements?.items || []).map((a) => ({ id: a.id, label: a.title }));
      } else if (type === 'pptx') {
        options = (WLS.PptxLibrary?.items || []).map((p) => ({ id: p.id, label: p.name }));
      } else if (type === 'media') {
        options = (WLS.BackgroundStudio?.items || []).map((m) => ({ id: m.id, label: `${m.name} (${m.mediaType})` }));
      }

      const showRef = ['song', 'bible', 'announcement', 'pptx', 'media'].includes(type);
      refSel.classList.toggle('d-none', !showRef || options.length === 0);
      refSel.innerHTML = options.length
        ? options.map((o) => `<option value="${WLS.escapeHtml(o.id)}">${WLS.escapeHtml(o.label)}</option>`).join('')
        : '<option value="">(None saved yet — create custom below)</option>';

      if (customWrap) {
        customWrap.classList.remove('d-none');
      }
      if (durInp) {
        durInp.classList.toggle('d-none', type !== 'countdown');
      }
      if (bodyInp) {
        bodyInp.classList.toggle('d-none', type === 'countdown');
        bodyInp.placeholder = type === 'sermon' ? 'Sermon key points / notes...' : 'Optional item notes / slide text...';
      }
      if (titleInp) {
        titleInp.placeholder =
          type === 'countdown' ? 'Pre-Service Countdown' : type === 'sermon' ? 'Sermon Slide Title' : 'Optional custom label override';
      }
    },

    async addItemFromBuilder() {
      const svc = this.getSelectedService();
      if (!svc) return;

      const type = document.getElementById('spAddItemType')?.value || 'song';
      const refSel = document.getElementById('spAddItemRefSelect');
      const refId = refSel && !refSel.classList.contains('d-none') ? refSel.value : '';
      const customTitle = document.getElementById('spCustomItemTitle')?.value.trim() || '';
      const customBody = document.getElementById('spCustomItemBody')?.value.trim() || '';
      const durSec = Number(document.getElementById('spCustomDurationSec')?.value || 300);

      let resolvedTitle = customTitle;
      if (!resolvedTitle) {
        if (refId && refSel?.selectedOptions[0]) {
          resolvedTitle = refSel.selectedOptions[0].textContent;
        } else {
          resolvedTitle = (ITEM_META[type] && ITEM_META[type].label) || 'Service Item';
        }
      }

      svc.items.push({
        id: WLS.uid('sitem'),
        itemType: type,
        refId: refId || '',
        title: resolvedTitle,
        notes: customBody,
        durationSeconds: type === 'countdown' ? Math.max(10, durSec) : undefined
      });
      svc.updatedAt = Date.now();

      if (document.getElementById('spCustomItemTitle')) document.getElementById('spCustomItemTitle').value = '';
      if (document.getElementById('spCustomItemBody')) document.getElementById('spCustomItemBody').value = '';

      if (WLS.AppDB) await WLS.AppDB.put('service_plans', svc);
      this.renderOrderItems();
      WLS.toast(`Added "${resolvedTitle}" to service order.`, 'success');
    },

    async persistPlan(svc) {
      if (!svc) return;
      try {
        localStorage.setItem('wls_service_plans_fallback_v1', JSON.stringify(this.services));
      } catch (_) {}
      try {
        if (WLS.AppDB) await WLS.AppDB.put('service_plans', svc);
      } catch (_) {}
    },

    async moveItem(fromIndex, toIndex) {
      const svc = this.getSelectedService();
      if (!svc || fromIndex === toIndex) return;
      if (fromIndex < 0 || toIndex < 0 || fromIndex >= svc.items.length || toIndex >= svc.items.length) return;
      const [moved] = svc.items.splice(fromIndex, 1);
      svc.items.splice(toIndex, 0, moved);
      svc.updatedAt = Date.now();
      await this.persistPlan(svc);
      this.renderOrderItems();
    },

    async duplicateItem(idx) {
      const svc = this.getSelectedService();
      if (!svc || !svc.items[idx]) return;
      const copy = Object.assign({}, svc.items[idx], { id: WLS.uid('sitem') });
      svc.items.splice(idx + 1, 0, copy);
      svc.updatedAt = Date.now();
      await this.persistPlan(svc);
      this.renderOrderItems();
    },

    async editItem(idx) {
      const svc = this.getSelectedService();
      const item = svc && svc.items[idx];
      if (!item) return;
      WLS.promptDialog('Edit Service Item Title', 'Item Title', item.title, async (newTitle) => {
        item.title = newTitle;
        svc.updatedAt = Date.now();
        await this.persistPlan(svc);
        this.renderOrderItems();
      });
    },

    async removeItem(idx) {
      const svc = this.getSelectedService();
      if (!svc || !svc.items[idx]) return;
      svc.items.splice(idx, 1);
      svc.updatedAt = Date.now();
      await this.persistPlan(svc);
      this.renderOrderItems();
    },

    buildServiceSlideQueue(svc) {
      if (!svc) return [];
      const settings = WLS.Storage.getSettings();
      const queue = [];

      (svc.items || []).forEach((item, itemIdx) => {
        if (item.itemType === 'song') {
          const song = item.refId ? WLS.Storage.getSongById(item.refId) : WLS.Storage.getSongs()[0];
          if (song) {
            const slides = WLS.Formatter.buildSongSlides(song, settings, 'both');
            slides.forEach((sl) => {
              queue.push({
                serviceItemIndex: itemIdx,
                serviceItemTitle: item.title || song.title,
                itemType: 'song',
                songId: song.id,
                songTitle: song.title,
                slide: sl
              });
            });
          }
        } else if (item.itemType === 'bible') {
          const verse = (WLS.BibleGenerator?.items || []).find((v) => v.id === item.refId);
          const slide = verse
            ? WLS.BibleGenerator.buildSlideFromRecord(verse)
            : {
                id: `sp_bible_${item.id}`,
                type: 'bible',
                songTitle: item.title,
                sectionLabel: 'Bible Reading',
                reference: item.title,
                tamilText: item.notes || '',
                englishText: '',
                displayMode: 'tamil',
                style: { bg: { type: 'color', value: '#0b0e14' }, alignment: 'center', textColor: '#FFFFFF' }
              };
          queue.push({
            serviceItemIndex: itemIdx,
            serviceItemTitle: item.title,
            itemType: 'bible',
            songId: '',
            songTitle: slide.reference || item.title,
            slide
          });
        } else if (item.itemType === 'announcement') {
          const ann = (WLS.Announcements?.items || []).find((a) => a.id === item.refId);
          const slide = ann
            ? WLS.Announcements.buildSlideFromAnnouncement(ann)
            : {
                id: `sp_ann_${item.id}`,
                type: 'announcement',
                songTitle: item.title,
                sectionLabel: 'Announcement',
                category: 'Notice',
                title: item.title,
                titleText: item.title,
                description: item.notes || '',
                style: { bg: { type: 'color', value: '#111520' }, alignment: 'left', textColor: '#FFFFFF' }
              };
          queue.push({
            serviceItemIndex: itemIdx,
            serviceItemTitle: item.title,
            itemType: 'announcement',
            songId: '',
            songTitle: item.title,
            slide
          });
        } else if (item.itemType === 'sermon') {
          queue.push({
            serviceItemIndex: itemIdx,
            serviceItemTitle: item.title,
            itemType: 'sermon',
            songId: '',
            songTitle: item.title,
            slide: {
              id: `sp_sermon_${item.id}`,
              type: 'sermon',
              songTitle: item.title,
              sectionLabel: 'Sermon Message',
              titleText: item.title,
              text: item.notes || '',
              style: { bg: { type: 'color', value: '#090b10' }, alignment: 'left', textColor: '#FFFFFF' }
            }
          });
        } else if (item.itemType === 'media') {
          const bg = (WLS.BackgroundStudio?.items || []).find((b) => b.id === item.refId);
          queue.push({
            serviceItemIndex: itemIdx,
            serviceItemTitle: item.title,
            itemType: 'media',
            songId: '',
            songTitle: item.title,
            slide: {
              id: `sp_media_${item.id}`,
              type: 'title',
              songTitle: item.title,
              sectionLabel: 'Special Media',
              titleText: item.title,
              subtitleText: item.notes || '',
              motionBg: bg ? WLS.BackgroundStudio.toSyncPayload(bg) : null,
              style: { bg: { type: 'color', value: '#000000' }, alignment: 'center', textColor: '#FFFFFF' }
            }
          });
        } else if (item.itemType === 'countdown') {
          queue.push({
            serviceItemIndex: itemIdx,
            serviceItemTitle: item.title,
            itemType: 'countdown',
            durationSeconds: item.durationSeconds || 300,
            songId: '',
            songTitle: item.title,
            slide: {
              id: `sp_cd_${item.id}`,
              type: 'countdown',
              songTitle: item.title,
              sectionLabel: 'Pre-Service Countdown',
              text: item.title
            }
          });
        } else if (item.itemType === 'pptx') {
          const deck = (WLS.PptxLibrary?.items || []).find((p) => p.id === item.refId);
          queue.push({
            serviceItemIndex: itemIdx,
            serviceItemTitle: item.title,
            itemType: 'pptx',
            songId: '',
            songTitle: deck ? deck.name : item.title,
            slide: {
              id: `sp_pptx_${item.id}`,
              type: 'title',
              songTitle: deck ? deck.name : item.title,
              sectionLabel: 'PowerPoint Deck',
              titleText: deck ? deck.name : item.title,
              subtitleText: 'Open PowerPoint Library for full .pptx deck or advance slides',
              style: { bg: { type: 'color', value: '#090b10' }, alignment: 'center', textColor: '#FFFFFF' }
            }
          });
        }
      });

      return queue;
    },

    startServiceLive() {
      const svc = this.getSelectedService();
      if (!svc) {
        WLS.toast('Create or select a service first.', 'warning');
        return;
      }
      const queue = this.buildServiceSlideQueue(svc);
      if (!queue.length) {
        WLS.toast('Add at least one worship item to the service order before starting.', 'warning');
        return;
      }

      if (WLS.LiveControl && WLS.LiveControl.startServiceSession) {
        WLS.LiveControl.startServiceSession(svc, queue);
        WLS.navigateTo('live-control');
        WLS.toast(`Started live service "${svc.title}" (${queue.length} cue slides loaded).`, 'success');
      }
    },

    render() {
      this.renderTemplateSelect();
      this.renderServicesList();
      this.renderSelectedServiceForm();
      this.populateAddItemChoices();
      this.renderOrderItems();
    },

    renderTemplateSelect() {
      const sel = document.getElementById('spTemplateSelect');
      if (!sel) return;
      sel.innerHTML = this.templates
        .map((t) => `<option value="${WLS.escapeHtml(t.id)}">${WLS.escapeHtml(t.name)}${t.isBuiltIn ? '' : ' (Custom)'}</option>`)
        .join('');
    },

    renderServicesList() {
      const listEl = document.getElementById('spServicesList');
      const countBadge = document.getElementById('navServiceCount');
      if (countBadge) countBadge.textContent = String(this.services.length);
      if (!listEl) return;

      if (!this.services.length) {
        listEl.innerHTML = '<div class="text-center text-secondary small py-4">No service plans yet. Click New Service.</div>';
        return;
      }

      listEl.innerHTML = this.services
        .map((svc) => {
          const active = svc.id === this.selectedServiceId;
          return `
            <div class="wls-live-song-row ${active ? 'selected' : ''}" data-svc-id="${WLS.escapeHtml(svc.id)}" role="button">
              <div class="d-flex align-items-center justify-content-between gap-2">
                <div class="fw-semibold text-light text-truncate small">${WLS.escapeHtml(svc.title)}</div>
                <span class="badge text-bg-dark border border-secondary-subtle font-monospace" style="font-size:0.65rem;">${(svc.items || []).length} items</span>
              </div>
              <div class="d-flex align-items-center justify-content-between mt-1" style="font-size:0.72rem;">
                <span class="text-warning">${WLS.escapeHtml(svc.category || 'Service')}</span>
                <span class="text-secondary font-monospace">${WLS.escapeHtml([svc.date, svc.time].filter(Boolean).join(' • '))}</span>
              </div>
            </div>
          `;
        })
        .join('');

      listEl.querySelectorAll('[data-svc-id]').forEach((row) => {
        row.addEventListener('click', () => {
          this.selectedServiceId = row.dataset.svcId;
          this.render();
        });
      });
    },

    renderSelectedServiceForm() {
      const svc = this.getSelectedService();
      if (!svc) return;
      const setVal = (id, v) => {
        const el = document.getElementById(id);
        if (el) el.value = v ?? '';
      };
      setVal('spTitleInput', svc.title);
      setVal('spDateInput', svc.date);
      setVal('spTimeInput', svc.time);
      setVal('spCategorySelect', svc.category);
      setVal('spDescInput', svc.description);
    },

    renderOrderItems() {
      const container = document.getElementById('spOrderList');
      const countEl = document.getElementById('spOrderCountLabel');
      const svc = this.getSelectedService();
      if (!container) return;

      const items = (svc && svc.items) || [];
      if (countEl) countEl.textContent = `${items.length} items`;

      if (!items.length) {
        container.innerHTML =
          '<div class="text-center text-secondary small py-4 border border-secondary-subtle rounded">Service order is empty. Add songs, Bible verses, announcements, countdowns, or sermon slides above.</div>';
        return;
      }

      container.innerHTML = items
        .map((it, idx) => {
          const meta = ITEM_META[it.itemType] || ITEM_META.song;
          return `
            <div class="wls-sp-order-item" draggable="true" data-idx="${idx}">
              <div class="d-flex align-items-center gap-2 min-w-0 flex-grow-1">
                <span class="wls-sp-drag-handle text-secondary" title="Drag to reorder"><i class="bi bi-grip-vertical"></i></span>
                <span class="badge ${meta.badgeClass} flex-shrink-0"><i class="bi ${meta.icon} me-1"></i>${meta.label}</span>
                <div class="min-w-0">
                  <div class="fw-semibold text-light text-truncate small">${idx + 1}. ${WLS.escapeHtml(it.title)}</div>
                  ${it.notes ? `<div class="small text-secondary text-truncate" style="font-size:0.74rem;">${WLS.escapeHtml(it.notes)}</div>` : ''}
                </div>
              </div>
              <div class="btn-group btn-group-sm flex-shrink-0">
                <button class="btn btn-outline-secondary sp-up-btn" data-idx="${idx}" type="button" title="Move Up" ${idx === 0 ? 'disabled' : ''}><i class="bi bi-arrow-up"></i></button>
                <button class="btn btn-outline-secondary sp-down-btn" data-idx="${idx}" type="button" title="Move Down" ${idx === items.length - 1 ? 'disabled' : ''}><i class="bi bi-arrow-down"></i></button>
                <button class="btn btn-outline-secondary sp-edit-btn" data-idx="${idx}" type="button" title="Edit Title"><i class="bi bi-pencil"></i></button>
                <button class="btn btn-outline-secondary sp-dup-btn" data-idx="${idx}" type="button" title="Duplicate"><i class="bi bi-copy"></i></button>
                <button class="btn btn-outline-danger sp-del-btn" data-idx="${idx}" type="button" title="Remove"><i class="bi bi-trash"></i></button>
              </div>
            </div>
          `;
        })
        .join('');

      // Drag-and-drop listeners
      container.querySelectorAll('.wls-sp-order-item').forEach((row) => {
        row.addEventListener('dragstart', (e) => {
          this.dragIndex = Number(row.dataset.idx);
          row.classList.add('opacity-50');
          if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
        });
        row.addEventListener('dragend', () => {
          row.classList.remove('opacity-50');
          container.querySelectorAll('.wls-sp-order-item').forEach((r) => r.classList.remove('border-warning'));
        });
        row.addEventListener('dragover', (e) => {
          e.preventDefault();
          row.classList.add('border-warning');
        });
        row.addEventListener('dragleave', () => {
          row.classList.remove('border-warning');
        });
        row.addEventListener('drop', (e) => {
          e.preventDefault();
          const dropIdx = Number(row.dataset.idx);
          if (this.dragIndex !== null && this.dragIndex !== dropIdx) {
            this.moveItem(this.dragIndex, dropIdx);
          }
          this.dragIndex = null;
        });
      });

      container.querySelectorAll('.sp-up-btn').forEach((b) => b.addEventListener('click', () => this.moveItem(Number(b.dataset.idx), Number(b.dataset.idx) - 1)));
      container.querySelectorAll('.sp-down-btn').forEach((b) => b.addEventListener('click', () => this.moveItem(Number(b.dataset.idx), Number(b.dataset.idx) + 1)));
      container.querySelectorAll('.sp-edit-btn').forEach((b) => b.addEventListener('click', () => this.editItem(Number(b.dataset.idx))));
      container.querySelectorAll('.sp-dup-btn').forEach((b) => b.addEventListener('click', () => this.duplicateItem(Number(b.dataset.idx))));
      container.querySelectorAll('.sp-del-btn').forEach((b) => b.addEventListener('click', () => this.removeItem(Number(b.dataset.idx))));
    }
  };

  WLS.ServicePlanner = ServicePlanner;
})(window);
