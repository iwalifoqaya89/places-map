// Основная логика Telegram Mini App «Наши места» (Женя и Викуля)
// Оптимистичное обновление UI (0 ms отклика), дифференциальный рендер маркеров, поддержка клавиатуры и тем.

(() => {
  const STATUS_META = {
    wishlist: { label: 'Хотим посетить', short: 'Хотим посетить' },
    loved: { label: 'Любимое', short: 'Любимое' },
    disliked: { label: 'Не зашло', short: 'Не зашло' },
  };

  const CATEGORY_META = {
    coffee: 'Кофе',
    food: 'Рестораны',
    fastfood: 'Фастфуд',
    bar: 'Бары',
    walk: 'Прогулки',
    fun: 'Досуг',
    other: 'Другое',
  };

  const REACTION_OPTIONS = [
    { key: '❤️', label: 'Обожаю' },
    { key: '🔥', label: 'Хочу!' },
    { key: '🤤', label: 'Вкусно' },
    { key: '✨', label: 'Уютно' },
    { key: '📸', label: 'Красиво' },
    { key: '🥂', label: 'На свидание' },
  ];

  const CRITERIA_META = [
    { key: 'atmosphere', label: 'Атмосфера' },
    { key: 'service', label: 'Сервис' },
    { key: 'food', label: 'Еда' },
    { key: 'price', label: 'Цена' },
  ];

  const TOURNAMENT_MIN_PLACES = 4;

  const ICONS = {
    list: `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>`,
    map: `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/></svg>`,
    close: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>`,
    route: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>`,
    edit: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>`,
    trash: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>`,
  };

  const state = {
    places: [],
    currentPartner: 'partner1',
    isTelegramEnv: false,
    theme: 'auto', // 'auto' | 'light' | 'dark'
    statusFilter: 'all',
    categoryFilter: 'all',
    viewMode: 'map',
    selectedPlaceId: null,
    pickerActive: false,
    pickerCoords: null,
    pickerAddress: '',
    quickAddCoords: null,
    quickAddAddress: '',
    quickAddSeq: 0,
    searchState: {
      query: '',
      localMatches: [],
      mapMatches: [],
      resolved: [],
      selectedIdx: -1,
      mapActive: false,
    },
    formRating: 0,
    notifyTimer: null,
    miniToastTimer: null,
    searchDebounce: null,
    confirmDeleteId: null,
    tournaments: {},
    selectedPodiumCat: null,
    activeDuel: null,
    activityFeed: [],
    partnerAvatars: {},
    avatarMode: 'photo', // 'photo' | 'initial'
    listSort: 'newest', // 'newest' | 'rating' | 'nearby'
    userCoords: null,
  };

  const el = {
    topShell: document.querySelector('.top-shell'),
    searchInput: document.getElementById('searchInput'),
    searchClearBtn: document.getElementById('searchClearBtn'),
    searchResults: document.getElementById('searchResults'),
    bottomTabBar: document.getElementById('bottomTabBar'),
    mapEngineBadge: document.getElementById('mapEngineBadge'),
    syncStatusBadge: document.getElementById('syncStatusBadge'),
    partnerSwitcher: document.getElementById('partnerSwitcher'),
    statusFilterStrip: document.getElementById('statusFilterStrip'),
    catFilterToggle: document.getElementById('catFilterToggle'),
    catFilterToggleText: document.getElementById('catFilterToggleText'),
    categoryFilterStrip: document.getElementById('categoryFilterStrip'),
    listView: document.getElementById('listView'),
    listTitle: document.getElementById('listTitle'),
    listSubtitle: document.getElementById('listSubtitle'),
    listSortStrip: document.getElementById('listSortStrip'),
    placesList: document.getElementById('placesList'),
    memoriesView: document.getElementById('memoriesView'),
    memoriesContent: document.getElementById('memoriesContent'),
    photoLightbox: document.getElementById('photoLightbox'),
    photoLightboxImg: document.getElementById('photoLightboxImg'),
    photoLightboxCaption: document.getElementById('photoLightboxCaption'),
    photoLightboxClose: document.getElementById('photoLightboxClose'),
    tournamentModal: document.getElementById('tournamentModal'),
    tournamentKicker: document.getElementById('tournamentKicker'),
    tournamentTitle: document.getElementById('tournamentTitle'),
    tournamentCloseBtn: document.getElementById('tournamentCloseBtn'),
    tournamentBody: document.getElementById('tournamentBody'),
    fabGroup: document.getElementById('fabGroup'),
    activityFeedBtn: document.getElementById('activityFeedBtn'),
    activityBadge: document.getElementById('activityBadge'),
    activitySheet: document.getElementById('activitySheet'),
    activityCloseBtn: document.getElementById('activityCloseBtn'),
    activityFeedList: document.getElementById('activityFeedList'),
    locateBtn: document.getElementById('locateBtn'),
    addPlaceFab: document.getElementById('addPlaceFab'),
    pickerOverlay: document.getElementById('pickerOverlay'),
    pickerAddress: document.getElementById('pickerAddress'),
    pickerCancelBtn: document.getElementById('pickerCancelBtn'),
    pickerConfirmBtn: document.getElementById('pickerConfirmBtn'),
    quickAddToast: document.getElementById('quickAddToast'),
    quickAddTitle: document.getElementById('quickAddTitle'),
    quickAddAddr: document.getElementById('quickAddAddr'),
    quickAddNearby: document.getElementById('quickAddNearby'),
    quickAddYandexLink: document.getElementById('quickAddYandexLink'),
    quickAddConfirmBtn: document.getElementById('quickAddConfirmBtn'),
    quickAddCloseBtn: document.getElementById('quickAddCloseBtn'),
    searchMapDock: document.getElementById('searchMapDock'),
    searchDockTitle: document.getElementById('searchDockTitle'),
    searchDockListBtn: document.getElementById('searchDockListBtn'),
    searchDockCloseBtn: document.getElementById('searchDockCloseBtn'),
    searchDockCards: document.getElementById('searchDockCards'),
    tgNotifyPreview: document.getElementById('tgNotifyPreview'),
    tgNotifyTitle: document.getElementById('tgNotifyTitle'),
    tgNotifyText: document.getElementById('tgNotifyText'),
    miniToast: document.getElementById('miniToast'),
    sheetBackdrop: document.getElementById('sheetBackdrop'),
    placeSheet: document.getElementById('placeSheet'),
    placeSheetContent: document.getElementById('placeSheetContent'),
    formSheet: document.getElementById('formSheet'),
    formSheetTitle: document.getElementById('formSheetTitle'),
    formCloseBtn: document.getElementById('formCloseBtn'),
    formCancelBtn: document.getElementById('formCancelBtn'),
    placeForm: document.getElementById('placeForm'),
    formPlaceId: document.getElementById('formPlaceId'),
    formLat: document.getElementById('formLat'),
    formLng: document.getElementById('formLng'),
    formName: document.getElementById('formName'),
    formAddress: document.getElementById('formAddress'),
    formStatusGroup: document.getElementById('formStatusGroup'),
    formCategoryGroup: document.getElementById('formCategoryGroup'),
    initialReviewSection: document.getElementById('initialReviewSection'),
    formReviewHeading: document.getElementById('formReviewHeading'),
    formStars: document.getElementById('formStars'),
    formStarsLabel: document.getElementById('formStarsLabel'),
    formNote: document.getElementById('formNote'),
    settingsSheet: document.getElementById('settingsSheet'),
    settingsCloseBtn: document.getElementById('settingsCloseBtn'),
    themeGroup: document.getElementById('themeGroup'),
    settingsYandexKey: document.getElementById('settingsYandexKey'),
    saveYandexKeyBtn: document.getElementById('saveYandexKeyBtn'),
    settingsYandexSearchKey: document.getElementById('settingsYandexSearchKey'),
    saveYandexSearchKeyBtn: document.getElementById('saveYandexSearchKeyBtn'),
    settingsName1: document.getElementById('settingsName1'),
    settingsName2: document.getElementById('settingsName2'),
    avatarModeGroup: document.getElementById('avatarModeGroup'),
    myAvatarFileInput: document.getElementById('myAvatarFileInput'),
    saveNamesBtn: document.getElementById('saveNamesBtn'),
    confettiCanvas: document.getElementById('confettiCanvas'),
    settingsSyncInfo: document.getElementById('settingsSyncInfo'),
    openSecondTabHintBtn: document.getElementById('openSecondTabHintBtn'),
    resetDemoBtn: document.getElementById('resetDemoBtn'),
    clearAllBtn: document.getElementById('clearAllBtn'),
  };

  function getPartners() {
    const prefs = window.PlacesStorage.loadPrefs();
    const base = window.APP_CONFIG.partners;
    const n1 = prefs.name1 || base.partner1.name;
    const n2 = prefs.name2 || base.partner2.name;
    return {
      partner1: {
        ...base.partner1,
        name: n1,
        initial: n1.trim().charAt(0).toUpperCase() || 'Ж',
        photoUrl: state.partnerAvatars?.partner1 || '',
      },
      partner2: {
        ...base.partner2,
        name: n2,
        initial: n2.trim().charAt(0).toUpperCase() || 'В',
        photoUrl: state.partnerAvatars?.partner2 || '',
      },
    };
  }

  function renderAvatarHtml(pid, { title = '' } = {}) {
    const p = getPartner(pid);
    const cls = pid === 'partner1' ? 'avatar-p1' : 'avatar-p2';
    const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
    const imgHtml = (state.avatarMode === 'photo' && p.photoUrl)
      ? `<img src="${escapeHtml(p.photoUrl)}" alt="${escapeHtml(p.name)}" onerror="this.remove()" />`
      : '';
    return `<span class="avatar-dot ${cls}"${titleAttr}>${escapeHtml(p.initial)}${imgHtml}</span>`;
  }

  function getPartner(id) {
    const p = getPartners();
    return p[id] || p.partner1;
  }

  function getOtherPartnerId(id) {
    return id === 'partner1' ? 'partner2' : 'partner1';
  }

  function getActiveYandexKey() {
    const prefs = window.PlacesStorage.loadPrefs();
    const prefKey = (prefs.yandexMapsApiKey || '').trim();
    const cfgKey = (window.APP_CONFIG.yandexMapsApiKey || '').trim();
    return prefKey || cfgKey || '';
  }

  function getActiveYandexSuggestKey() {
    const prefs = window.PlacesStorage.loadPrefs();
    const prefKey = (prefs.yandexSuggestApiKey || '').trim();
    const cfgKey = (window.APP_CONFIG.yandexSuggestApiKey || '').trim();
    return prefKey || cfgKey || '';
  }

  function getActiveYandexGeocoderKey() {
    const prefs = window.PlacesStorage.loadPrefs();
    const prefKey = (prefs.yandexGeocoderApiKey || '').trim();
    const cfgKey = (window.APP_CONFIG.yandexGeocoderApiKey || '').trim();
    return prefKey || cfgKey || '';
  }

  function resolveIsDark(themePref) {
    if (themePref === 'dark') return true;
    if (themePref === 'light') return false;
    const tgScheme = window.Telegram?.WebApp?.colorScheme;
    if (tgScheme) return tgScheme === 'dark';
    return window.matchMedia?.('(prefers-color-scheme: dark)')?.matches || false;
  }

  function applyTheme(themePref, updateMap = true) {
    state.theme = themePref || 'auto';
    const isDark = resolveIsDark(state.theme);
    document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
    if (updateMap) window.MapAdapter.setDarkTheme(isDark);
    el.themeGroup.querySelectorAll('[data-theme]').forEach((b) => {
      b.classList.toggle('active', b.dataset.theme === state.theme);
    });
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatDate(iso) {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
    } catch (_) {
      return '';
    }
  }

  function haptic(type = 'light') {
    try {
      window.Telegram?.WebApp?.HapticFeedback?.impactOccurred(type);
    } catch (_) {}
  }

  function hapticNotify(kind = 'success') {
    try {
      window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred(kind);
    } catch (_) {}
  }

  function hapticSelect() {
    try {
      window.Telegram?.WebApp?.HapticFeedback?.selectionChanged();
    } catch (_) {}
  }

  // ---- Тёплое конфетти (лёгкий canvas без библиотек) ----
  let confettiRaf = null;
  function launchWarmConfetti() {
    const canvas = el.confettiCanvas;
    if (!canvas) return;
    if (confettiRaf) cancelAnimationFrame(confettiRaf);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.classList.remove('hidden');

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = ['#d97654', '#e57a8f', '#f0ae54', '#fff5e4', '#648f82', '#e89d6b'];
    const particles = Array.from({ length: 68 }, () => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.45;
      const speed = 6 + Math.random() * 10;
      return {
        x: w * (0.3 + Math.random() * 0.4),
        y: h * 0.42 + (Math.random() - 0.5) * 50,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.5,
        size: 5 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.22,
        color: colors[Math.floor(Math.random() * colors.length)],
        shape: Math.random() > 0.45 ? 'rect' : 'circle',
        alpha: 1,
      };
    });

    const startTime = performance.now();
    const duration = 1750;

    function frame(now) {
      const elapsed = now - startTime;
      ctx.clearRect(0, 0, w, h);

      let alive = false;
      for (const p of particles) {
        p.vy += 0.24;
        p.vx *= 0.988;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;
        if (elapsed > duration * 0.55) {
          p.alpha = Math.max(0, 1 - (elapsed - duration * 0.55) / (duration * 0.45));
        }
        if (p.alpha > 0.02 && p.y < h + 30) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          if (p.shape === 'rect') {
            ctx.fillRect(-p.size / 2, -p.size * 0.35, p.size, p.size * 0.7);
          } else {
            ctx.beginPath();
            ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      if (alive && elapsed < duration + 150) {
        confettiRaf = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, w, h);
        canvas.classList.add('hidden');
        confettiRaf = null;
      }
    }

    confettiRaf = requestAnimationFrame(frame);
  }

  // ---- Расстояние между координатами (гаверсинус) ----
  function distanceMeters(lat1, lng1, lat2, lng2) {
    const R = 6371000;
    const toRad = (v) => (v * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function formatDistance(meters) {
    if (!Number.isFinite(meters)) return '';
    if (meters < 1000) return `${Math.round(meters / 10) * 10} м`;
    return `${(meters / 1000).toFixed(1)} км`;
  }

  // ---- Нативный свайп вниз для закрытия нижних шторок на мобильном ----
  function setupSheetSwipe(sheetEl) {
    if (!sheetEl) return;
    let tracking = false;
    let startY = 0;
    let startTime = 0;
    let currentY = 0;

    sheetEl.addEventListener('touchstart', (e) => {
      if (window.innerWidth >= 780) return;
      if (e.touches.length !== 1) return;
      const content = sheetEl.querySelector('.sheet-content');
      const onHandle = Boolean(e.target.closest('.sheet-handle, .sheet-header'));
      const atTop = !content || content.scrollTop <= 2;
      if (!onHandle && !atTop) return;

      tracking = true;
      startY = e.touches[0].clientY;
      startTime = performance.now();
      currentY = 0;
    }, { passive: true });

    sheetEl.addEventListener('touchmove', (e) => {
      if (!tracking) return;
      const dy = e.touches[0].clientY - startY;
      if (dy <= 0) {
        if (currentY > 0) {
          currentY = 0;
          sheetEl.style.transform = 'translateX(-50%)';
        }
        return;
      }
      // Если начали на контенте и он успел проскроллиться — отпускаем
      const content = sheetEl.querySelector('.sheet-content');
      if (!e.target.closest('.sheet-handle, .sheet-header') && content && content.scrollTop > 2) {
        tracking = false;
        return;
      }
      currentY = dy;
      sheetEl.classList.add('dragging');
      sheetEl.style.transform = `translate(-50%, ${dy}px)`;
      const fade = Math.max(0.15, 1 - dy / 340);
      el.sheetBackdrop.style.opacity = String(fade);
    }, { passive: true });

    const finishSwipe = () => {
      if (!tracking) return;
      tracking = false;
      sheetEl.classList.remove('dragging');
      if (currentY <= 0) {
        sheetEl.style.transform = '';
        el.sheetBackdrop.style.opacity = '';
        return;
      }
      const elapsed = Math.max(1, performance.now() - startTime);
      const velocity = currentY / elapsed;

      sheetEl.classList.add('snapping');
      if (currentY > 95 || velocity > 0.55) {
        sheetEl.style.transform = 'translate(-50%, 105%)';
        el.sheetBackdrop.style.opacity = '0';
        haptic('light');
        setTimeout(() => {
          sheetEl.classList.remove('snapping');
          sheetEl.style.transform = '';
          el.sheetBackdrop.style.opacity = '';
          closeAllSheets();
        }, 210);
      } else {
        sheetEl.style.transform = 'translateX(-50%)';
        el.sheetBackdrop.style.opacity = '';
        setTimeout(() => {
          sheetEl.classList.remove('snapping');
          sheetEl.style.transform = '';
        }, 230);
      }
    };

    sheetEl.addEventListener('touchend', finishSwipe, { passive: true });
    sheetEl.addEventListener('touchcancel', finishSwipe, { passive: true });
  }

  function showMiniToast(msg) {
    el.miniToast.textContent = msg;
    el.miniToast.classList.remove('hidden');
    clearTimeout(state.miniToastTimer);
    state.miniToastTimer = setTimeout(() => el.miniToast.classList.add('hidden'), 2400);
  }

  // ---- Telegram WebApp ----
  function initTelegram() {
    const tg = window.Telegram?.WebApp;
    if (!tg || !tg.initData) {
      state.isTelegramEnv = false;
      return;
    }
    state.isTelegramEnv = true;
    tg.ready();
    tg.expand();

    const tgUser = tg.initDataUnsafe?.user || {};
    const userId = tgUser.id ? Number(tgUser.id) : null;
    const uname = (tgUser.username || '').replace(/^@/, '').toLowerCase();
    const { partner1, partner2 } = window.APP_CONFIG.partners;

    const matchPartner = (p) => {
      if (userId && p.telegramId && userId === Number(p.telegramId)) return true;
      if (uname && p.username && uname === p.username.replace(/^@/, '').toLowerCase()) return true;
      return false;
    };

    if (matchPartner(partner1)) {
      state.currentPartner = 'partner1';
      el.partnerSwitcher.classList.add('hidden');
    } else if (matchPartner(partner2)) {
      state.currentPartner = 'partner2';
      el.partnerSwitcher.classList.add('hidden');
    }

    // Сохраняем настоящую аватарку пользователя из Telegram, если она передана
    if (tgUser.photo_url) {
      state._tgPhotoUrl = tgUser.photo_url;
    }
  }

  // ---- Фильтрация и рендер ----
  function getFilteredPlaces() {
    return state.places.filter((p) => {
      if (state.statusFilter !== 'all' && p.status !== state.statusFilter) return false;
      if (state.categoryFilter !== 'all' && p.category !== state.categoryFilter) return false;
      return true;
    });
  }

  function updateCounters() {
    const counts = { all: state.places.length, wishlist: 0, loved: 0, disliked: 0 };
    state.places.forEach((p) => {
      if (counts[p.status] !== undefined) counts[p.status] += 1;
    });
    document.querySelectorAll('[data-count]').forEach((node) => {
      node.textContent = counts[node.dataset.count] ?? 0;
    });
  }

  function updatePartnerSwitcherUI() {
    const { partner1, partner2 } = getPartners();
    el.partnerSwitcher.querySelectorAll('.partner-pill').forEach((btn) => {
      const pid = btn.dataset.partner;
      const p = pid === 'partner1' ? partner1 : partner2;
      const dot = btn.querySelector('.avatar-dot');
      if (dot) {
        const imgHtml = (state.avatarMode === 'photo' && p.photoUrl)
          ? `<img src="${escapeHtml(p.photoUrl)}" alt="${escapeHtml(p.name)}" onerror="this.remove()" />`
          : '';
        dot.innerHTML = `${escapeHtml(p.initial)}${imgHtml}`;
      }
      btn.querySelector('.partner-name').textContent = p.name;
      btn.classList.toggle('active', state.currentPartner === pid);
    });
  }

  function renderAll({ skipList = false } = {}) {
    window.MapAdapter.setCurrentPartner(state.currentPartner);
    updateCounters();
    updatePartnerSwitcherUI();
    const filtered = getFilteredPlaces();
    window.MapAdapter.renderPlaces(filtered, state.selectedPlaceId);
    if (!skipList && state.viewMode === 'list') {
      renderList(filtered);
    }
    if (state.viewMode === 'memories') {
      renderMemories();
    }

    if (state.selectedPlaceId && !el.placeSheet.classList.contains('hidden')) {
      const stillExists = state.places.find((p) => p.id === state.selectedPlaceId);
      if (stillExists) renderPlaceSheet(stillExists);
      else closeAllSheets();
    }
  }

  function pluralPlaces(n) {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return 'место';
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'места';
    return 'мест';
  }

  function renderList(places) {
    const statusLabel = state.statusFilter === 'all' ? 'Все места' : STATUS_META[state.statusFilter].label;
    el.listTitle.textContent = statusLabel;
    el.listSubtitle.textContent = `${places.length} ${pluralPlaces(places.length)}`;

    if (!places.length) {
      el.placesList.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-title">Пока тут тихо и пусто</div>
          <p class="small">Отметьте первую кофейню, уютный парк или идею для свидания — просто нажми «Добавить» или тапни по карте.</p>
          <button type="button" class="btn btn-primary btn-sm" id="emptyAddBtn" style="margin-top:10px;">Добавить первое место</button>
        </div>
      `;
      document.getElementById('emptyAddBtn')?.addEventListener('click', startPickerMode);
      return;
    }

    const { partner1, partner2 } = getPartners();

    // Применяем выбранную сортировку в списке
    const sorted = [...places];
    if (state.listSort === 'rating') {
      const visibleAvg = (p) => {
        const r1 = Number(p.reviews?.partner1?.rating || 0);
        const r2 = Number(p.reviews?.partner2?.rating || 0);
        const isVis = p.status === 'loved' || p.status === 'disliked';
        const myR = state.currentPartner === 'partner1' ? r1 : r2;
        const otherR = state.currentPartner === 'partner1' ? r2 : r1;
        // Не спойлерим скрытую оценку при сортировке
        if (isVis && otherR > 0 && myR === 0) return 0;
        const vals = [r1, r2].filter((v) => v > 0);
        return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
      };
      sorted.sort((a, b) => visibleAvg(b) - visibleAvg(a));
    } else if (state.listSort === 'nearby' && state.userCoords) {
      const [uLat, uLng] = state.userCoords;
      sorted.sort((a, b) => distanceMeters(uLat, uLng, a.lat, a.lng) - distanceMeters(uLat, uLng, b.lat, b.lng));
    } else {
      sorted.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    }

    el.placesList.innerHTML = sorted.map((p) => {
      const st = STATUS_META[p.status] || STATUS_META.wishlist;
      const r1 = Number(p.reviews?.partner1?.rating || 0);
      const r2 = Number(p.reviews?.partner2?.rating || 0);
      const isVisited = p.status === 'loved' || p.status === 'disliked';
      const hideP1 = isVisited && state.currentPartner === 'partner2' && r1 > 0 && r2 === 0;
      const hideP2 = isVisited && state.currentPartner === 'partner1' && r2 > 0 && r1 === 0;
      const svg = window.MapAdapter.getCategorySvg(p.category);
      const distStr = state.userCoords
        ? formatDistance(distanceMeters(state.userCoords[0], state.userCoords[1], p.lat, p.lng))
        : '';

      return `
        <article class="place-card-item" data-open-place="${p.id}">
          <div class="place-card-top">
            <div class="place-card-title-wrap">
              <div class="cat-icon-box status-${p.status}">${svg}</div>
              <div>
                <div class="place-card-title">
                  ${escapeHtml(p.name)}${distStr ? `<span class="distance-badge">${distStr}</span>` : ''}
                </div>
                ${p.address ? `<div class="place-card-meta">${escapeHtml(p.address)}</div>` : ''}
              </div>
            </div>
            <span class="status-pill ${p.status}">${st.short}</span>
          </div>
          <div class="place-card-ratings">
            <span class="rating-chip">
              ${renderAvatarHtml('partner1')}
              <span>${escapeHtml(partner1.name)}: ${hideP1 ? '<span class="muted">🔒 скрыто</span>' : (r1 ? `<span class="star-accent">★ ${r1}</span>` : '<span class="muted">—</span>')}</span>
            </span>
            <span class="rating-chip">
              ${renderAvatarHtml('partner2')}
              <span>${escapeHtml(partner2.name)}: ${hideP2 ? '<span class="muted">🔒 скрыто</span>' : (r2 ? `<span class="star-accent">★ ${r2}</span>` : '<span class="muted">—</span>')}</span>
            </span>
          </div>
        </article>
      `;
    }).join('');

    el.placesList.querySelectorAll('[data-open-place]').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.dataset.openPlace;
        setViewMode('map');
        openPlaceById(id, true);
      });
    });
  }

  // ---- Превью уведомления от Telegram-бота ----
  function showTelegramNotificationPreview(title, htmlText) {
    el.tgNotifyTitle.textContent = title;
    el.tgNotifyText.innerHTML = htmlText;
    el.tgNotifyPreview.classList.remove('hidden');

    clearTimeout(state.notifyTimer);
    state.notifyTimer = setTimeout(() => el.tgNotifyPreview.classList.add('hidden'), 4600);
  }

  function formatTime(iso) {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      const today = new Date();
      const sameDay = d.toDateString() === today.toDateString();
      if (sameDay) {
        return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
      }
      return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) + ' ' +
        d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    } catch (_) {
      return '';
    }
  }

  // ---- Лента обновлений пары ----
  function getEffectiveActivityFeed() {
    if (Array.isArray(state.activityFeed) && state.activityFeed.length) {
      return state.activityFeed;
    }
    // Если лента ещё не заполнялась (события были до обновления) — соберём стартовую историю из текущих мест
    const seed = [];
    state.places.forEach((p) => {
      seed.push({
        id: 'seed-p-' + p.id,
        actorId: p.createdBy || 'partner1',
        action: 'add',
        placeId: p.id,
        placeName: p.name,
        status: p.status,
        detail: '',
        createdAt: p.createdAt,
      });
      (p.comments || []).forEach((c) => {
        seed.push({
          id: 'seed-c-' + c.id,
          actorId: c.author || 'partner1',
          action: 'comment',
          placeId: p.id,
          placeName: p.name,
          detail: c.text,
          createdAt: c.createdAt,
        });
      });
    });
    return seed.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)).slice(0, 30);
  }

  function updateActivityBadge() {
    const prefs = window.PlacesStorage.loadPrefs();
    const lastSeen = prefs.lastFeedSeenAt ? new Date(prefs.lastFeedSeenAt).getTime() : 0;
    const feed = getEffectiveActivityFeed();
    const unread = feed.filter((item) => {
      if (item.actorId === state.currentPartner) return false;
      const ts = item.createdAt ? new Date(item.createdAt).getTime() : 0;
      return ts > lastSeen;
    }).length;

    if (unread > 0) {
      el.activityBadge.textContent = unread > 9 ? '9+' : String(unread);
      el.activityBadge.classList.remove('hidden');
    } else {
      el.activityBadge.classList.add('hidden');
    }
  }

  function pushActivityEvent(entry) {
    const item = {
      id: 'act-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      actorId: state.currentPartner,
      createdAt: new Date().toISOString(),
      ...entry,
    };
    const base = getEffectiveActivityFeed();
    const next = [item, ...base].slice(0, 40);
    state.activityFeed = next;
    updateActivityBadge();
    window.PlacesStorage.setCoupleState('activity_feed', { items: next }).catch((err) => {
      console.warn('Не удалось сохранить событие в ленту:', err);
    });
  }

  function renderActivityFeed() {
    const partners = getPartners();
    const prefs = window.PlacesStorage.loadPrefs();
    const lastSeen = prefs.lastFeedSeenAt ? new Date(prefs.lastFeedSeenAt).getTime() : 0;
    const feed = getEffectiveActivityFeed();

    if (!feed.length) {
      el.activityFeedList.innerHTML = `
        <div class="empty-state" style="padding:32px 16px;">
          <div class="empty-state-title">Пока всё тихо</div>
          <p class="small">Здесь будут появляться новые места, реакции, шпаргалки и комментарии Жени и Викули.</p>
        </div>
      `;
      return;
    }

    const ACTION_ICON = {
      add: '📍',
      status: '✨',
      secret_review: '🔒',
      reveal_review: '🎉',
      review: '⭐',
      reaction: '❤️',
      comment: '💬',
      photo: '📸',
      favorite: '🍽️',
      tournament: '🏆',
    };

    el.activityFeedList.innerHTML = feed.map((it) => {
      const actor = partners[it.actorId] || partners.partner1;
      const avClass = it.actorId === 'partner1' ? 'avatar-p1' : 'avatar-p2';
      const ts = it.createdAt ? new Date(it.createdAt).getTime() : 0;
      const isUnread = it.actorId !== state.currentPartner && ts > lastSeen;
      const emoji = it.action === 'reaction' && it.detail ? escapeHtml(it.detail) : (ACTION_ICON[it.action] || '✨');
      const nameHtml = `<b>${escapeHtml(actor.name)}</b>`;
      const placeHtml = it.placeName ? `<b>${escapeHtml(it.placeName)}</b>` : '';

      let line = '';
      let sub = '';
      if (it.action === 'add') {
        const st = STATUS_META[it.status]?.short || 'на карту';
        line = `${nameHtml} добавил(а) ${placeHtml} (${st})`;
        sub = it.detail ? `«${it.detail}»` : '';
      } else if (it.action === 'status') {
        const st = STATUS_META[it.status]?.label || '';
        line = `${nameHtml} перенёс(ла) ${placeHtml} в «${st}»`;
      } else if (it.action === 'secret_review') {
        line = `${nameHtml} поставил(а) тайную оценку ${placeHtml}`;
        sub = 'Поставь свою, чтобы раскрыть впечатления ✨';
      } else if (it.action === 'reveal_review') {
        line = `Оценки ${placeHtml} раскрыты!`;
        sub = it.detail || '';
      } else if (it.action === 'review') {
        line = `${nameHtml} обновил(а) отзыв о ${placeHtml}`;
        sub = it.detail ? `«${it.detail}»` : '';
      } else if (it.action === 'reaction') {
        line = `${nameHtml} отреагировал(а) на ${placeHtml}`;
      } else if (it.action === 'comment') {
        line = `${nameHtml} прокомментировал(а) ${placeHtml}`;
        sub = it.detail ? `«${it.detail}»` : '';
      } else if (it.action === 'photo') {
        line = `${nameHtml} добавил(а) фото к ${placeHtml}`;
      } else if (it.action === 'favorite') {
        line = `${nameHtml} добавил(а) в шпаргалку ${placeHtml}`;
        sub = it.detail || '';
      } else if (it.action === 'tournament') {
        line = `${nameHtml} прошёл(ла) турнир «${escapeHtml(it.categoryLabel || '')}»`;
        sub = it.detail ? `Топ-1: ${it.detail}` : '';
      }

      return `
        <div class="activity-item ${isUnread ? 'is-unread' : ''}" data-act-place="${escapeHtml(it.placeId || '')}" data-act-type="${escapeHtml(it.action || '')}">
          ${renderAvatarHtml(it.actorId)}
          <div class="activity-body">
            <div class="activity-text">${line}</div>
            ${sub ? `<div class="activity-detail">${escapeHtml(sub)}</div>` : ''}
            <div class="activity-time">${formatTime(it.createdAt)}</div>
          </div>
          <span class="activity-emoji">${emoji}</span>
        </div>
      `;
    }).join('');

    el.activityFeedList.querySelectorAll('.activity-item').forEach((row) => {
      row.addEventListener('click', () => {
        const pid = row.dataset.actPlace;
        const type = row.dataset.actType;
        closeAllSheets();
        if (type === 'tournament') {
          setViewMode('memories');
          return;
        }
        if (pid && state.places.some((p) => p.id === pid)) {
          setViewMode('map');
          openPlaceById(pid, true);
        }
      });
    });

    // Отмечаем ленту прочитанной
    window.PlacesStorage.savePrefs({ lastFeedSeenAt: new Date().toISOString() });
    updateActivityBadge();
  }

  function openActivitySheet() {
    renderActivityFeed();
    openSheet(el.activitySheet);
  }

  function notifyAction({ action, place, rating, otherRating, note, reaction, commentText, favoriteText, categoryLabel, winnerName }) {
    const actor = getPartner(state.currentPartner);
    const receiver = getPartner(getOtherPartnerId(state.currentPartner));
    const st = place ? (STATUS_META[place.status] || STATUS_META.wishlist) : null;

    let text = '';
    if (action === 'add') {
      text = `<b>${escapeHtml(actor.name)}</b> добавил(а) <b>${escapeHtml(place.name)}</b> · ${st.short}`;
      if (note) text += `<br><i>«${escapeHtml(note)}»</i>`;
    } else if (action === 'status') {
      text = `<b>${escapeHtml(actor.name)}</b> перенёс(ла) <b>${escapeHtml(place.name)}</b> в «${st.label}»`;
    } else if (action === 'secret_review') {
      text = `🔒 <b>${escapeHtml(actor.name)}</b> поставил(а) тайную оценку <b>${escapeHtml(place.name)}</b>! Поставь свою, чтобы раскрыть.`;
    } else if (action === 'reveal_review') {
      const diff = Math.abs(Number(rating || 0) - Number(otherRating || 0));
      const matchWord = diff === 0 ? 'Идеальное совпадение!' : diff === 1 ? 'Почти на одной волне!' : 'Разные вкусы 😄';
      text = `🎉 Оценки <b>${escapeHtml(place.name)}</b> раскрыты! ★ ${rating} и ★ ${otherRating} — ${matchWord}`;
    } else if (action === 'review') {
      const stars = rating ? ` · ${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}` : '';
      text = `<b>${escapeHtml(actor.name)}</b> обновил(а) отзыв о <b>${escapeHtml(place.name)}</b>${stars}`;
      if (note) text += `<br><i>«${escapeHtml(note)}»</i>`;
    } else if (action === 'reaction') {
      text = `${escapeHtml(reaction)} <b>${escapeHtml(actor.name)}</b> отреагировал(а) на <b>${escapeHtml(place.name)}</b>`;
    } else if (action === 'comment') {
      text = `<b>${escapeHtml(actor.name)}</b> написал(а) к <b>${escapeHtml(place.name)}</b>:<br><i>«${escapeHtml(commentText)}»</i>`;
    } else if (action === 'photo') {
      text = `📸 <b>${escapeHtml(actor.name)}</b> добавил(а) фото к месту <b>${escapeHtml(place.name)}</b>`;
    } else if (action === 'favorite') {
      text = `🍽️ <b>${escapeHtml(actor.name)}</b> добавил(а) в шпаргалку «<b>${escapeHtml(place.name)}</b>»: <i>${escapeHtml(favoriteText)}</i>`;
    } else if (action === 'tournament') {
      text = `🏆 <b>${escapeHtml(actor.name)}</b> прошёл(ла) турнир «<b>${escapeHtml(categoryLabel)}</b>»! Топ-1: <b>${escapeHtml(winnerName)}</b>`;
    }

    if (text) {
      // Записываем событие в общую ленту обновлений пары (без спойлера для secret_review!)
      let feedDetail = '';
      if (action === 'add' || action === 'review') feedDetail = note || '';
      else if (action === 'reveal_review') feedDetail = `★ ${rating} и ★ ${otherRating}`;
      else if (action === 'reaction') feedDetail = reaction || '❤️';
      else if (action === 'comment') feedDetail = commentText || '';
      else if (action === 'favorite') feedDetail = favoriteText || '';
      else if (action === 'tournament') feedDetail = winnerName || '';

      pushActivityEvent({
        action,
        placeId: place?.id || '',
        placeName: place?.name || '',
        status: place?.status || '',
        categoryLabel: categoryLabel || '',
        detail: feedDetail,
      });

      showTelegramNotificationPreview(`Уведомление → ${receiver.name}`, text);
      window.PlacesStorage.sendTelegramNotification({
        actorId: state.currentPartner,
        actorName: actor.name,
        action,
        placeName: place?.name || '',
        status: place?.status || '',
        rating,
        otherRating,
        note,
        reaction,
        commentText,
        favoriteText,
        categoryLabel,
        winnerName,
        placeId: place?.id || '',
      });
    }
  }

  // ---- Оптимистичные операции с данными (мгновенный отклик) ----
  function savePlaceOptimistic(place, meta = {}) {
    const idx = state.places.findIndex((p) => p.id === place.id);
    if (idx >= 0) state.places[idx] = place;
    else state.places.unshift(place);

    renderAll();
    window.PlacesStorage.upsertPlace(place, meta).catch((err) => {
      console.error('Ошибка сохранения:', err);
      showMiniToast('Не удалось синхронизировать');
    });
  }

  function removePlaceOptimistic(id) {
    state.places = state.places.filter((p) => p.id !== id);
    state.selectedPlaceId = null;
    closeAllSheets();
    renderAll();
    window.PlacesStorage.deletePlace(id, { action: 'delete' }).catch((err) => {
      console.error('Ошибка удаления:', err);
    });
  }

  // ---- Сжатие фото для быстрого хранения ----
  function compressImageFile(file, maxDim = 760, quality = 0.74) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Некорректное изображение'));
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function openPhotoLightbox(src, caption) {
    el.photoLightboxImg.src = src;
    el.photoLightboxCaption.textContent = caption || '';
    el.photoLightbox.classList.remove('hidden');
  }

  function closePhotoLightbox() {
    el.photoLightbox.classList.add('hidden');
    el.photoLightboxImg.src = '';
  }

  // ---- Турнир любимых мест (строго внутри одной категории) ----
  function getTournamentCandidates(cat) {
    // В турнире участвуют любимые и посещённые места (исключая «Не зашло» и вишлист)
    return state.places.filter((p) => p.category === cat && p.status === 'loved');
  }

  function buildDuelPairs(candidates) {
    const shuffled = [...candidates].sort(() => Math.random() - 0.5);
    const pairs = [];
    if (shuffled.length <= 5) {
      // Честный круговой турнир — все пары (от 1 до 10 дуэлей)
      for (let i = 0; i < shuffled.length; i += 1) {
        for (let j = i + 1; j < shuffled.length; j += 1) {
          pairs.push([shuffled[i], shuffled[j]]);
        }
      }
    } else {
      // Для 6+ мест: быстрая серия (каждое место играет 2–3 раза, максимум 10 дуэлей)
      for (let i = 0; i < shuffled.length; i += 1) {
        pairs.push([shuffled[i], shuffled[(i + 1) % shuffled.length]]);
      }
      for (let i = 0; i < Math.min(shuffled.length, 4); i += 1) {
        pairs.push([shuffled[i], shuffled[(i + 2) % shuffled.length]]);
      }
    }
    return pairs.sort(() => Math.random() - 0.5).slice(0, 10);
  }

  function startCategoryTournament(cat) {
    const candidates = getTournamentCandidates(cat);
    if (candidates.length < TOURNAMENT_MIN_PLACES) {
      showMiniToast(`Для турнира нужно минимум ${TOURNAMENT_MIN_PLACES} любимых места в категории «${CATEGORY_META[cat]}»`);
      return;
    }
    const pairs = buildDuelPairs(candidates);
    const scores = {};
    candidates.forEach((p) => { scores[p.id] = 0; });

    state.activeDuel = {
      cat,
      candidates,
      pairs,
      index: 0,
      scores,
    };
    el.tournamentKicker.textContent = `Турнир · ${CATEGORY_META[cat]}`;
    el.tournamentTitle.textContent = 'Что круче?';
    el.tournamentModal.classList.remove('hidden');
    renderDuelStep();
  }

  function closeTournamentModal() {
    el.tournamentModal.classList.add('hidden');
    state.activeDuel = null;
  }

  function renderDuelStep() {
    const d = state.activeDuel;
    if (!d) return;

    if (d.index >= d.pairs.length) {
      finishCategoryTournament();
      return;
    }

    const [a, b] = d.pairs[d.index];
    const renderCard = (place, side) => `
      <button type="button" class="duel-option" data-duel-win="${side}">
        <div style="min-width:0;flex:1;">
          <div class="duel-option-title">${escapeHtml(place.name)}</div>
          ${place.address ? `<div class="small muted">${escapeHtml(place.address)}</div>` : ''}
        </div>
        <span class="cat-icon-box status-loved">${window.MapAdapter.getCategorySvg(place.category)}</span>
      </button>
    `;

    el.tournamentBody.innerHTML = `
      <div class="duel-progress">
        <span>Раунд ${d.index + 1} из ${d.pairs.length}</span>
        <span>${CATEGORY_META[d.cat]}</span>
      </div>
      <div class="duel-stack">
        ${renderCard(a, 'a')}
        <div class="duel-vs">VS</div>
        ${renderCard(b, 'b')}
      </div>
    `;

    el.tournamentBody.querySelectorAll('[data-duel-win]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const winner = btn.dataset.duelWin === 'a' ? a : b;
        d.scores[winner.id] = (d.scores[winner.id] || 0) + 1;
        d.index += 1;
        haptic('light');
        renderDuelStep();
      });
    });
  }

  async function finishCategoryTournament() {
    const d = state.activeDuel;
    if (!d) return;

    const ranked = [...d.candidates].sort((x, y) => (d.scores[y.id] || 0) - (d.scores[x.id] || 0));
    const topIds = ranked.map((p) => p.id);
    const winner = ranked[0];

    const nextTournaments = structuredClone(state.tournaments || {});
    if (!nextTournaments[d.cat]) nextTournaments[d.cat] = {};
    nextTournaments[d.cat][state.currentPartner] = {
      scores: d.scores,
      topIds,
      updatedAt: new Date().toISOString(),
    };
    state.tournaments = nextTournaments;
    state.selectedPodiumCat = d.cat;

    hapticNotify('success');
    launchWarmConfetti();
    window.PlacesStorage.setCoupleState('tournaments', nextTournaments).catch((err) => {
      console.error('Ошибка сохранения турнира:', err);
    });

    notifyAction({
      action: 'tournament',
      categoryLabel: CATEGORY_META[d.cat],
      winnerName: winner?.name || '',
    });

    const medals = ['🥇', '🥈', '🥉'];
    el.tournamentTitle.textContent = 'Твой пьедестал готов!';
    el.tournamentBody.innerHTML = `
      <div class="podium-list" style="margin-bottom:14px;">
        ${ranked.slice(0, 3).map((p, idx) => `
          <div class="podium-row ${idx === 0 ? 'rank-1' : ''}">
            <div class="podium-medal">${medals[idx] || `${idx + 1}.`}</div>
            <div class="podium-info">
              <div class="podium-name">${escapeHtml(p.name)}</div>
              ${p.address ? `<div class="podium-sub">${escapeHtml(p.address)}</div>` : ''}
            </div>
            <span class="tag-badge">${d.scores[p.id] || 0} поб.</span>
          </div>
        `).join('')}
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-primary" id="tournamentDoneBtn">Смотреть общий пьедестал</button>
      </div>
    `;

    document.getElementById('tournamentDoneBtn').addEventListener('click', () => {
      closeTournamentModal();
      renderMemories();
    });
  }

  function renderPodiumBlock(partners) {
    const allCats = Object.keys(CATEGORY_META);
    const catsReady = allCats.filter((c) => getTournamentCandidates(c).length >= TOURNAMENT_MIN_PLACES);
    const catsWithAny = allCats.filter((c) => getTournamentCandidates(c).length > 0);
    const activeCat =
      (state.selectedPodiumCat && CATEGORY_META[state.selectedPodiumCat])
        ? state.selectedPodiumCat
        : (catsReady[0] || catsWithAny[0] || allCats[0]);
    state.selectedPodiumCat = activeCat;

    const candidates = getTournamentCandidates(activeCat);
    const catData = state.tournaments?.[activeCat] || {};
    const p1Vote = catData.partner1 || null;
    const p2Vote = catData.partner2 || null;

    // Суммируем очки Жени и Викули для объединённого пьедестала
    const combinedRanking = candidates.map((p) => {
      const s1 = Number(p1Vote?.scores?.[p.id] || 0);
      const s2 = Number(p2Vote?.scores?.[p.id] || 0);
      const p1Top = p1Vote?.topIds?.[0] === p.id;
      const p2Top = p2Vote?.topIds?.[0] === p.id;
      return { place: p, total: s1 + s2, s1, s2, p1Top, p2Top };
    }).sort((a, b) => b.total - a.total);

    const hasVotes = Boolean(p1Vote || p2Vote);
    const medals = ['🥇', '🥈', '🥉'];

    let bodyHtml = '';
    if (candidates.length < TOURNAMENT_MIN_PLACES) {
      const need = TOURNAMENT_MIN_PLACES - candidates.length;
      const pct = Math.min(100, Math.round((candidates.length / TOURNAMENT_MIN_PLACES) * 100));
      bodyHtml = `
        <div class="podium-lock-progress">
          <div class="podium-lock-head">
            <span class="muted">Любимых мест в «${CATEGORY_META[activeCat]}»</span>
            <strong>${candidates.length} / ${TOURNAMENT_MIN_PLACES}</strong>
          </div>
          <div class="ach-bar"><div class="ach-bar-fill" style="width:${pct}%"></div></div>
          <div class="muted small">
            Добавьте ещё ${need} ${pluralPlaces(need)} в категорию «${CATEGORY_META[activeCat]}», чтобы открыть турнир!
          </div>
        </div>
      `;
    } else if (!hasVotes) {
      bodyHtml = `
        <div class="muted small" style="padding:4px 2px;">
          В категории «${CATEGORY_META[activeCat]}» уже ${candidates.length} любимых мест — пора выяснить, какое из них №1 для вас двоих!
        </div>
        <div class="podium-footer">
          <span class="small muted">Дуэль строго внутри категории</span>
          <button type="button" class="btn btn-primary btn-sm" id="launchTournamentBtn">🏆 Запустить турнир</button>
        </div>
      `;
    } else {
      const votedNames = [p1Vote ? partners.partner1.name : null, p2Vote ? partners.partner2.name : null].filter(Boolean);
      const myVoted = state.currentPartner === 'partner1' ? Boolean(p1Vote) : Boolean(p2Vote);
      bodyHtml = `
        <div class="podium-list">
          ${combinedRanking.slice(0, 3).map((row, idx) => `
            <div class="podium-row ${idx === 0 ? 'rank-1' : ''}" data-podium-open="${row.place.id}">
              <div class="podium-medal">${medals[idx] || `${idx + 1}.`}</div>
              <div class="podium-info">
                <div class="podium-name">${escapeHtml(row.place.name)}</div>
                <div class="podium-sub">${row.place.address ? escapeHtml(row.place.address) : CATEGORY_META[activeCat]}</div>
              </div>
              <div class="podium-badges">
                ${row.p1Top ? renderAvatarHtml('partner1', { title: `Топ-1: ${partners.partner1.name}` }) : ''}
                ${row.p2Top ? renderAvatarHtml('partner2', { title: `Топ-1: ${partners.partner2.name}` }) : ''}
              </div>
            </div>
          `).join('')}
        </div>
        <div class="podium-footer">
          <span class="small muted">Голосовали: ${votedNames.join(' и ')}</span>
          <button type="button" class="btn ${myVoted ? 'btn-secondary' : 'btn-primary'} btn-sm" id="launchTournamentBtn">
            ${myVoted ? 'Переиграть турнир' : '🏆 Пройти турнир'}
          </button>
        </div>
      `;
    }

    return `
      <div class="memories-section-title">
        <span>Золотой пьедестал Екб</span>
        <span class="small muted">по категориям</span>
      </div>
      <div class="podium-box">
        <div class="podium-cats" id="podiumCatsBar">
          ${allCats.map((c) => {
            const cnt = getTournamentCandidates(c).length;
            return `<button type="button" class="podium-cat-btn ${c === activeCat ? 'active' : ''}" data-podium-cat="${c}">${CATEGORY_META[c]}${cnt ? ` (${cnt})` : ''}</button>`;
          }).join('')}
        </div>
        ${bodyHtml}
      </div>
    `;
  }

  // ---- Экран «Копилка воспоминаний и ачивки пары» ----
  function renderMemories() {
    const partners = getPartners();
    const places = state.places;
    const visited = places.filter((p) => p.status === 'loved' || p.status === 'disliked');
    const loved = places.filter((p) => p.status === 'loved');
    const wishlist = places.filter((p) => p.status === 'wishlist');

    // Совпадение вкусов по раскрытым парным оценкам
    const bothRated = visited.filter((p) => Number(p.reviews?.partner1?.rating || 0) > 0 && Number(p.reviews?.partner2?.rating || 0) > 0);
    let exactMatches = 0;
    let matchScoreSum = 0;
    bothRated.forEach((p) => {
      const r1 = Number(p.reviews.partner1.rating);
      const r2 = Number(p.reviews.partner2.rating);
      const diff = Math.abs(r1 - r2);
      if (diff === 0) exactMatches += 1;
      matchScoreSum += Math.max(0, 100 - diff * 25);
    });
    const matchPercent = bothRated.length ? Math.round(matchScoreSum / bothRated.length) : null;

    // Комментарии, совпадения реакций и все фото
    let totalComments = 0;
    let matchedReactionPlaces = 0;
    const allPhotos = [];
    places.forEach((p) => {
      totalComments += (p.comments || []).length;
      const r1 = p.reactions?.partner1 || [];
      const r2 = p.reactions?.partner2 || [];
      if (r1.some((k) => r2.includes(k))) matchedReactionPlaces += 1;
      (p.photos || []).forEach((ph) => {
        allPhotos.push({ ...ph, placeId: p.id, placeName: p.name });
      });
    });

    const visitedCoffee = visited.filter((p) => p.category === 'coffee').length;
    const visitedFood = visited.filter((p) => p.category === 'food').length;
    const visitedBar = visited.filter((p) => p.category === 'bar').length;
    const walkCount = places.filter((p) => p.category === 'walk').length;

    const achievements = [
      { icon: '📍', title: 'Первая точка', desc: 'Отметьте первое место на общей карте', cur: places.length, goal: 1 },
      { icon: '❤️', title: 'Первое свидание', desc: 'Посетите вместе первое место', cur: visited.length, goal: 1 },
      { icon: '🔓', title: 'Слепой тест', desc: 'Раскройте скрытые оценки вдвоём', cur: bothRated.length, goal: 1 },
      { icon: '✨', title: 'На одной волне', desc: 'Поставьте одинаковые звёзды в одном месте', cur: exactMatches, goal: 1 },
      { icon: '🗺️', title: 'Мечтатели', desc: 'Соберите 5 мест в «Хотим посетить»', cur: wishlist.length, goal: 5 },
      { icon: '☕', title: 'Кофеманы Екб', desc: 'Посетите вместе 3 кофейни', cur: visitedCoffee, goal: 3 },
      { icon: '🍽️', title: 'Гурманы', desc: 'Посетите вместе 3 ресторана', cur: visitedFood, goal: 3 },
      { icon: '🍸', title: 'Коктейльный вечер', desc: 'Посетите вместе 2 бара', cur: visitedBar, goal: 2 },
      { icon: '🌿', title: 'Романтики прогулок', desc: 'Отметьте 3 места для прогулок', cur: walkCount, goal: 3 },
      { icon: '🏆', title: 'Покорители Екб', desc: 'Соберите 10 мест на общей карте', cur: places.length, goal: 10 },
      { icon: '📸', title: 'Фотоальбом пары', desc: 'Добавьте 3 фото-воспоминания к местам', cur: allPhotos.length, goal: 3 },
    ];

    const unlockedCount = achievements.filter((a) => a.cur >= a.goal).length;

    // Категории
    const catCounts = Object.keys(CATEGORY_META).map((key) => ({
      key,
      label: CATEGORY_META[key],
      count: places.filter((p) => p.category === key).length,
    })).filter((c) => c.count > 0).sort((a, b) => b.count - a.count);
    const maxCat = Math.max(1, ...catCounts.map((c) => c.count));

    // Топ любимых мест
    const topLoved = loved
      .map((p) => {
        const r1 = Number(p.reviews?.partner1?.rating || 0);
        const r2 = Number(p.reviews?.partner2?.rating || 0);
        const both = r1 > 0 && r2 > 0;
        const avg = both ? (r1 + r2) / 2 : Math.max(r1, r2);
        return { place: p, avg, both };
      })
      .sort((a, b) => b.avg - a.avg)
      .slice(0, 4);

    el.memoriesContent.innerHTML = `
      <div class="memories-hero">
        <div>
          <div class="list-kicker">Копилка воспоминаний</div>
          <h2>${escapeHtml(partners.partner1.name)} и ${escapeHtml(partners.partner2.name)}</h2>
          <div class="muted small" style="margin-top:4px;">Открыто ачивок: ${unlockedCount} из ${achievements.length}</div>
        </div>
        <div class="memories-pair-avatars">
          ${renderAvatarHtml('partner1')}
          ${renderAvatarHtml('partner2')}
        </div>
      </div>

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-num">${visited.length}</div>
          <div class="stat-label">Посетили вместе</div>
        </div>
        <div class="stat-card">
          <div class="stat-num">${wishlist.length}</div>
          <div class="stat-label">Хотим посетить</div>
        </div>
        <div class="stat-card">
          <div class="stat-num">${matchPercent !== null ? `${matchPercent}%` : '—'}</div>
          <div class="stat-label">Совпадение вкусов</div>
        </div>
        <div class="stat-card">
          <div class="stat-num">${totalComments + matchedReactionPlaces}</div>
          <div class="stat-label">Комменты и матчи</div>
        </div>
      </div>

      ${renderPodiumBlock(partners)}

      ${allPhotos.length ? `
        <div class="memories-section-title">
          <span>Фото-воспоминания</span>
          <span class="small muted">${allPhotos.length} фото</span>
        </div>
        <div class="memories-gallery">
          ${allPhotos.slice(0, 12).map((ph, idx) => `
            <div class="photo-thumb" data-mem-photo="${idx}">
              <img src="${ph.dataUrl}" alt="${escapeHtml(ph.placeName)}" loading="lazy" />
            </div>
          `).join('')}
        </div>
      ` : ''}

      <div class="memories-section-title">
        <span>Ачивки пары</span>
        <span class="small muted">${unlockedCount}/${achievements.length}</span>
      </div>
      <div class="achievements-grid">
        ${achievements.map((a) => {
          const done = a.cur >= a.goal;
          const pct = Math.min(100, Math.round((a.cur / a.goal) * 100));
          return `
            <div class="ach-card ${done ? 'unlocked' : ''}">
              <div class="ach-top">
                <span class="ach-icon">${a.icon}</span>
                <span class="ach-badge">${done ? 'Открыто' : `${Math.min(a.cur, a.goal)}/${a.goal}`}</span>
              </div>
              <div class="ach-title">${a.title}</div>
              <div class="ach-desc">${a.desc}</div>
              ${done ? '' : `<div class="ach-bar"><div class="ach-bar-fill" style="width:${pct}%"></div></div>`}
            </div>
          `;
        }).join('')}
      </div>

      ${catCounts.length ? `
        <div class="memories-section-title"><span>Наши интересы</span></div>
        <div class="cat-bars-card">
          ${catCounts.map((c) => `
            <div class="cat-bar-row">
              <div class="cat-bar-head">
                <span>${c.label}</span>
                <span class="muted">${c.count}</span>
              </div>
              <div class="ach-bar"><div class="ach-bar-fill" style="width:${Math.round((c.count / maxCat) * 100)}%"></div></div>
            </div>
          `).join('')}
        </div>
      ` : ''}

      ${topLoved.length ? `
        <div class="memories-section-title"><span>Наши любимые места</span></div>
        <div class="places-list">
          ${topLoved.map(({ place: p, avg, both }) => `
            <article class="place-card-item" data-mem-open="${p.id}">
              <div class="place-card-top">
                <div class="place-card-title-wrap">
                  <div class="cat-icon-box status-loved">${window.MapAdapter.getCategorySvg(p.category)}</div>
                  <div>
                    <div class="place-card-title">${escapeHtml(p.name)}</div>
                    ${p.address ? `<div class="place-card-meta">${escapeHtml(p.address)}</div>` : ''}
                  </div>
                </div>
                ${both ? `<span class="status-pill loved">★ ${Number.isInteger(avg) ? avg : avg.toFixed(1)}</span>` : `<span class="status-pill loved">Любимое</span>`}
              </div>
            </article>
          `).join('')}
        </div>
      ` : ''}
    `;

    el.memoriesContent.querySelectorAll('[data-mem-open], [data-podium-open]').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.dataset.memOpen || card.dataset.podiumOpen;
        setViewMode('map');
        openPlaceById(id, true);
      });
    });

    el.memoriesContent.querySelectorAll('[data-podium-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedPodiumCat = btn.dataset.podiumCat;
        renderMemories();
      });
    });

    document.getElementById('launchTournamentBtn')?.addEventListener('click', () => {
      startCategoryTournament(state.selectedPodiumCat);
    });

    el.memoriesContent.querySelectorAll('[data-mem-photo]').forEach((thumb) => {
      thumb.addEventListener('click', () => {
        const ph = allPhotos[Number(thumb.dataset.memPhoto)];
        if (ph) {
          const author = getPartner(ph.author);
          openPhotoLightbox(ph.dataUrl, `${ph.placeName} · ${author.name}`);
        }
      });
    });
  }

  // ---- Карточка места ----
  function openPlaceById(id, panMap = false) {
    const place = state.places.find((p) => p.id === id);
    if (!place) return;
    state.selectedPlaceId = id;
    state.confirmDeleteId = null;
    hideQuickAdd();
    if (panMap) window.MapAdapter.flyTo(place.lat, place.lng, 15);
    window.MapAdapter.setSelected(id);
    renderPlaceSheet(place);
    openSheet(el.placeSheet);
  }

  function renderPlaceSheet(place) {
    const catName = CATEGORY_META[place.category] || 'Другое';
    const catSvg = window.MapAdapter.getCategorySvg(place.category);
    const creator = getPartner(place.createdBy);
    const partners = getPartners();

    const r1 = Number(place.reviews?.partner1?.rating || 0);
    const r2 = Number(place.reviews?.partner2?.rating || 0);
    const isWishlist = place.status === 'wishlist';
    const isVisited = !isWishlist;
    const myPid = state.currentPartner;
    const otherPid = getOtherPartnerId(myPid);
    const myRating = myPid === 'partner1' ? r1 : r2;
    const otherRating = otherPid === 'partner1' ? r1 : r2;

    // Скрытые оценки до раскрытия: пока ты не оценил посещённое место, оценка и отзыв партнёра скрыты!
    const isPartnerReviewHidden = isVisited && otherRating > 0 && myRating === 0;
    const areBothRevealed = isVisited && myRating > 0 && otherRating > 0;

    const rated = [r1, r2].filter((v) => v > 0);
    const avgVal = rated.length ? (rated.reduce((a, b) => a + b, 0) / rated.length) : 0;
    const avgStr = isPartnerReviewHidden
      ? '🔒 тайная оценка'
      : (rated.length
          ? `★ ${Number.isInteger(avgVal) ? avgVal : avgVal.toFixed(1)} на двоих`
          : 'без оценок');

    const yandexUrl = `https://yandex.ru/maps/?pt=${place.lng},${place.lat}&z=16&l=map`;
    const gisUrl = `https://2gis.ru/geo/${place.lng},${place.lat}`;

    const partnerOrder = [myPid, otherPid];

    let matchBannerHtml = '';
    if (areBothRevealed) {
      const diff = Math.abs(r1 - r2);
      const matchTitle = diff === 0
        ? 'Идеальное совпадение!'
        : diff === 1
          ? 'Почти на одной волне'
          : 'Разные вкусы 😄';
      const matchSub = `${partners.partner1.name} ★ ${r1} · ${partners.partner2.name} ★ ${r2}`;
      matchBannerHtml = `
        <div class="match-banner">
          <div>
            <strong>${matchTitle}</strong>
            <span>${matchSub}</span>
          </div>
          <span class="status-pill loved">★ ${Number.isInteger(avgVal) ? avgVal : avgVal.toFixed(1)}</span>
        </div>
      `;
    }

    // Сводка по 4 критериям (показывается, когда нет скрытых оценок и хотя бы один критерий заполнен)
    let criteriaSummaryHtml = '';
    if (isVisited && !isPartnerReviewHidden) {
      const c1 = place.reviews?.partner1?.criteria || {};
      const c2 = place.reviews?.partner2?.criteria || {};
      const summaryItems = CRITERIA_META.map((cm) => {
        const vals = [Number(c1[cm.key] || 0), Number(c2[cm.key] || 0)].filter((v) => v > 0);
        if (!vals.length) return null;
        const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
        return {
          label: cm.label,
          val: Number.isInteger(avg) ? String(avg) : avg.toFixed(1),
          pct: Math.round((avg / 5) * 100),
        };
      }).filter(Boolean);

      if (summaryItems.length) {
        criteriaSummaryHtml = `
          <div class="criteria-summary-card">
            ${summaryItems.map((it) => `
              <div class="crit-sum-item">
                <div class="crit-sum-head">
                  <span class="crit-sum-name">${it.label}</span>
                  <span class="crit-sum-val">${it.val}</span>
                </div>
                <div class="crit-sum-bar"><div class="crit-sum-fill" style="width:${it.pct}%"></div></div>
              </div>
            `).join('')}
          </div>
        `;
      }
    }

    const reviewsHtml = partnerOrder.map((pid) => {
      const p = partners[pid];
      const avatarClass = pid === 'partner1' ? 'avatar-p1' : 'avatar-p2';
      const rev = place.reviews?.[pid] || { rating: 0, note: '', criteria: {} };
      const revCrit = rev.criteria || {};
      const isMe = pid === myPid;

      if (isMe) {
        const starsHtml = [1, 2, 3, 4, 5].map((s) =>
          `<button type="button" class="${s <= (rev.rating || 0) ? 'filled' : ''}" data-my-star="${s}" aria-label="${s}">★</button>`
        ).join('');
        const criteriaEditorHtml = isWishlist ? '' : `
          <div class="criteria-editor" id="myCriteriaEditor">
            ${CRITERIA_META.map((cm) => {
              const cur = Number(revCrit[cm.key] || 0);
              const dots = [1, 2, 3, 4, 5].map((n) =>
                `<button type="button" class="crit-dot-btn ${n <= cur ? 'filled' : ''}" data-crit="${cm.key}" data-val="${n}" aria-label="${cm.label} ${n}">${n}</button>`
              ).join('');
              return `
                <div class="crit-row">
                  <span class="crit-label">${cm.label}</span>
                  <div class="crit-dots">${dots}</div>
                </div>
              `;
            }).join('')}
          </div>
        `;
        const saveLabel = isWishlist
          ? 'Сохранить заметку'
          : (isPartnerReviewHidden ? 'Сохранить и раскрыть!' : 'Сохранить отзыв');
        return `
          <div class="review-card is-me">
            <div class="review-card-head">
              <div class="review-author">
                ${renderAvatarHtml(pid)}
                <span>${escapeHtml(p.name)}</span>
                <span class="me-badge">ты</span>
              </div>
              <span class="small muted">${isWishlist ? 'планы и идеи' : (rev.rating ? `${rev.rating} из 5` : 'оцени место')}</span>
            </div>
            ${isWishlist ? '' : `<div class="star-picker" id="myReviewStars">${starsHtml}</div>`}
            ${criteriaEditorHtml}
            <textarea id="myReviewNote" rows="2" maxlength="300" placeholder="${isWishlist ? 'Что хотим здесь попробовать или когда сходим…' : 'Что запомнилось больше всего?'}">${escapeHtml(rev.note || '')}</textarea>
            <div style="display:flex;justify-content:flex-end;margin-top:8px;">
              <button type="button" class="btn btn-primary btn-sm" id="saveMyReviewBtn">${saveLabel}</button>
            </div>
          </div>
        `;
      }

      // Скрытый блок партнёра (слепой тест до твоей оценки!)
      if (isPartnerReviewHidden) {
        return `
          <div class="secret-review-card">
            <div class="secret-lock-row">
              <div class="secret-lock-icon">🔒</div>
              <div>
                <div class="review-author">
                  ${renderAvatarHtml(pid)}
                  <span>${escapeHtml(p.name)} уже оценил(а) это место!</span>
                </div>
                <div class="small muted" style="margin-top:2px;">Поставь свою оценку выше — и впечатления раскроются одновременно ✨</div>
              </div>
            </div>
            <div class="secret-blur-preview">★★★★★ · Очень понравилось, обязательно вернёмся сюда вместе!</div>
          </div>
        `;
      }

      const readonlyStars = !isWishlist && rev.rating
        ? `<span class="stars-readonly">${'★'.repeat(rev.rating)}${'☆'.repeat(5 - rev.rating)}</span>`
        : `<span class="small muted">${isWishlist ? 'в планах' : 'ещё без оценки'}</span>`;

      const partnerCritPills = !isWishlist
        ? CRITERIA_META
            .map((cm) => {
              const v = Number(revCrit[cm.key] || 0);
              return v > 0 ? `<span class="partner-crit-pill">${cm.label} <strong>${v}</strong></span>` : '';
            })
            .filter(Boolean)
            .join('')
        : '';

      return `
        <div class="review-card">
          <div class="review-card-head">
            <div class="review-author">
              ${renderAvatarHtml(pid)}
              <span>${escapeHtml(p.name)}</span>
            </div>
            ${readonlyStars}
          </div>
          ${partnerCritPills ? `<div class="partner-crit-pills">${partnerCritPills}</div>` : ''}
          <div class="review-note-text ${rev.note ? 'has-quote' : 'muted small'}">${rev.note ? `«${escapeHtml(rev.note)}»` : 'Пока без заметки'}</div>
        </div>
      `;
    }).join('');

    const visitedBannerHtml = isWishlist ? `
      <div class="visited-banner">
        <div class="visited-banner-text">
          <strong>Ещё не были здесь</strong>
          <span>Сходили сюда? Отметьте визит и поставьте оценки</span>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="markVisitedBtn">Были здесь!</button>
      </div>
    ` : '';

    // Реакции пары
    const reactionsMap = place.reactions || {};
    const p1Reacts = Array.isArray(reactionsMap.partner1) ? reactionsMap.partner1 : [];
    const p2Reacts = Array.isArray(reactionsMap.partner2) ? reactionsMap.partner2 : [];
    const myReacts = state.currentPartner === 'partner1' ? p1Reacts : p2Reacts;

    const reactionsHtml = REACTION_OPTIONS.map((opt) => {
      const hasP1 = p1Reacts.includes(opt.key);
      const hasP2 = p2Reacts.includes(opt.key);
      const isMine = myReacts.includes(opt.key);
      const isBoth = hasP1 && hasP2;
      const cls = isBoth ? 'matched-both' : (isMine ? 'active-mine' : '');
      const avatars = (hasP1 || hasP2)
        ? `<span class="reaction-avatars">${hasP1 ? renderAvatarHtml('partner1') : ''}${hasP2 ? renderAvatarHtml('partner2') : ''}</span>`
        : '';
      return `
        <button type="button" class="reaction-pill ${cls}" data-react="${opt.key}">
          <span>${opt.key}</span>
          <span class="reaction-label">${opt.label}</span>
          ${avatars}
        </button>
      `;
    }).join('');

    // Комментарии пары
    const comments = Array.isArray(place.comments) ? place.comments : [];
    const commentsListHtml = comments.length
      ? comments.map((c) => {
          const author = partners[c.author] || partners.partner1;
          const avClass = c.author === 'partner1' ? 'avatar-p1' : 'avatar-p2';
          const isMe = c.author === state.currentPartner;
          return `
            <div class="comment-item">
              ${renderAvatarHtml(c.author)}
              <div class="comment-bubble ${isMe ? 'is-me' : ''}">
                <div class="comment-head">
                  <span class="comment-author">${escapeHtml(author.name)}</span>
                  <span class="comment-meta">
                    <span>${formatTime(c.createdAt)}</span>
                    ${isMe ? `<button type="button" class="comment-del-btn" data-del-comment="${c.id}" title="Удалить">✕</button>` : ''}
                  </span>
                </div>
                <div class="comment-text">${escapeHtml(c.text)}</div>
              </div>
            </div>
          `;
        }).join('')
      : `<div class="muted small" style="text-align:center;padding:4px 0;">Комментариев пока нет — напишите что-нибудь друг другу!</div>`;

    // Шпаргалка: что здесь брать (любимые блюда, напитки, столик)
    const favorites = Array.isArray(place.favorites) ? place.favorites : [];
    const favoritesHtml = `
      <div class="cheat-box">
        ${favorites.length ? `
          <div class="cheat-tags">
            ${favorites.map((item) => {
              const author = partners[item.author] || partners.partner1;
              const avClass = item.author === 'partner1' ? 'avatar-p1' : 'avatar-p2';
              const isMe = item.author === state.currentPartner;
              return `
                <span class="cheat-tag">
                  ${renderAvatarHtml(item.author, { title: author.name })}
                  <span>${escapeHtml(item.text)}</span>
                  ${isMe ? `<button type="button" class="cheat-tag-del" data-del-fav="${item.id}" title="Убрать">✕</button>` : ''}
                </span>
              `;
            }).join('')}
          </div>
        ` : `<div class="muted small">Пока пусто — запишите любимое блюдо, коктейль или столик, чтобы не забыть в следующий раз!</div>`}
        <form class="comment-form" id="favoriteForm">
          <input type="text" id="favoriteInput" maxlength="60" placeholder="Что здесь брать? Например: сырники, негрони…" autocomplete="off" />
          <button type="submit" class="btn btn-secondary btn-sm">＋</button>
        </form>
      </div>
    `;

    // Фото-воспоминания к месту (до 3 фото)
    const photos = Array.isArray(place.photos) ? place.photos : [];
    const photosHtml = `
      <div class="photos-strip">
        ${photos.map((ph, idx) => `
          <div class="photo-thumb" data-open-photo="${idx}">
            <img src="${ph.dataUrl}" alt="${escapeHtml(place.name)}" loading="lazy" />
            <button type="button" class="photo-del-btn" data-del-photo="${ph.id}" title="Удалить фото">✕</button>
          </div>
        `).join('')}
        ${photos.length < 3 ? `
          <label class="photo-add-tile" for="placePhotoInput">
            <span style="font-size:20px;line-height:1;">＋</span>
            <span>Фото</span>
            <input type="file" id="placePhotoInput" accept="image/*" class="hidden" />
          </label>
        ` : ''}
      </div>
    `;

    el.placeSheetContent.innerHTML = `
      <div class="sheet-header">
        <div>
          <h2>${escapeHtml(place.name)}</h2>
          ${place.address ? `<div class="muted small" style="margin-top:3px;">${escapeHtml(place.address)}</div>` : ''}
        </div>
        <button class="icon-btn" id="closePlaceSheetBtn" type="button" aria-label="Закрыть">${ICONS.close}</button>
      </div>

      <div class="meta-row">
        <button type="button" class="tag-badge tag-badge-editable" id="toggleCatPickerBtn" title="Нажми, чтобы сменить категорию">
          ${catSvg}
          <span>${catName}</span>
          <svg class="cat-chevron" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>
        </button>
        <span>Добавил(а): ${escapeHtml(creator.name)} · ${formatDate(place.createdAt)}</span>
      </div>

      <div class="card-cat-picker hidden" id="cardCatPicker">
        ${Object.entries(CATEGORY_META).map(([key, label]) => `
          <button type="button" class="card-cat-opt ${place.category === key ? 'active' : ''}" data-card-cat="${key}">
            ${window.MapAdapter.getCategorySvg(key)}
            <span>${label}</span>
          </button>
        `).join('')}
      </div>

      ${visitedBannerHtml}

      <div class="section-label"><span>Статус</span></div>
      <div class="segmented" id="cardStatusGroup">
        <button type="button" class="seg-btn ${place.status === 'wishlist' ? 'active' : ''}" data-val="wishlist">Хотим посетить</button>
        <button type="button" class="seg-btn ${place.status === 'loved' ? 'active' : ''}" data-val="loved">Любимое</button>
        <button type="button" class="seg-btn ${place.status === 'disliked' ? 'active' : ''}" data-val="disliked">Не зашло</button>
      </div>

      <div class="section-label"><span>Реакции</span></div>
      <div class="reactions-bar" id="reactionsBar">${reactionsHtml}</div>

      <div class="section-label">
        <span>Шпаргалка: что здесь брать</span>
        <span>${favorites.length}</span>
      </div>
      ${favoritesHtml}

      <div class="section-label">
        <span>${isWishlist ? 'Заметки перед походом' : 'Оценки и заметки'}</span>
        <span>${isWishlist ? 'вишлист' : avgStr}</span>
      </div>
      ${matchBannerHtml}
      ${criteriaSummaryHtml}
      <div class="reviews-stack">${reviewsHtml}</div>

      <div class="section-label">
        <span>Фото-воспоминания</span>
        <span>${photos.length}/3</span>
      </div>
      ${photosHtml}

      <div class="section-label">
        <span>Комментарии</span>
        <span>${comments.length}</span>
      </div>
      <div class="comments-box">
        <div class="comments-list" id="commentsList">${commentsListHtml}</div>
        <form class="comment-form" id="commentForm">
          <input type="text" id="commentInput" maxlength="280" placeholder="Написать комментарий…" autocomplete="off" />
          <button type="submit" class="btn btn-primary btn-sm">Отправить</button>
        </form>
      </div>

      <div class="route-actions">
        <a class="btn btn-secondary btn-sm" href="${yandexUrl}" target="_blank" rel="noopener">${ICONS.route} Яндекс Карты</a>
        <a class="btn btn-secondary btn-sm" href="${gisUrl}" target="_blank" rel="noopener">${ICONS.route} 2ГИС</a>
      </div>

      <div class="card-footer-actions">
        <button type="button" class="btn btn-ghost btn-sm" id="editPlaceBtn">${ICONS.edit} Изменить</button>
        <button type="button" class="btn btn-danger-ghost btn-sm" id="deletePlaceBtn">${ICONS.trash} Удалить</button>
      </div>
    `;

    document.getElementById('closePlaceSheetBtn').addEventListener('click', closeAllSheets);

    // Быстрая смена категории в 1 клик (синхронизируется у обоих участников)
    const toggleCatBtn = document.getElementById('toggleCatPickerBtn');
    const cardCatPicker = document.getElementById('cardCatPicker');
    toggleCatBtn?.addEventListener('click', () => {
      const opening = cardCatPicker.classList.toggle('hidden');
      toggleCatBtn.classList.toggle('open', !opening);
      haptic('light');
    });
    cardCatPicker?.querySelectorAll('[data-card-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextCat = btn.dataset.cardCat;
        if (!nextCat || nextCat === place.category) {
          cardCatPicker.classList.add('hidden');
          toggleCatBtn.classList.remove('open');
          return;
        }
        const updated = { ...place, category: nextCat };
        hapticSelect();
        savePlaceOptimistic(updated, {
          action: 'edit',
          actorId: state.currentPartner,
          placeName: updated.name,
        });
        showMiniToast(`Категория: ${CATEGORY_META[nextCat]}`);
      });
    });

    // Шпаргалка: добавление и удаление любимых блюд
    document.getElementById('favoriteForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('favoriteInput');
      const text = input.value.trim();
      if (!text) return;
      const nextFav = {
        id: 'f-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
        author: state.currentPartner,
        text,
      };
      const updated = {
        ...place,
        favorites: [...(Array.isArray(place.favorites) ? place.favorites : []), nextFav],
      };
      input.value = '';
      haptic('light');
      savePlaceOptimistic(updated, {
        action: 'favorite',
        actorId: state.currentPartner,
        placeName: updated.name,
      });
      notifyAction({ action: 'favorite', place: updated, favoriteText: text });
    });

    document.querySelectorAll('[data-del-fav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const fid = btn.dataset.delFav;
        const updated = {
          ...place,
          favorites: (place.favorites || []).filter((f) => f.id !== fid),
        };
        haptic('light');
        savePlaceOptimistic(updated, { action: 'edit' });
      });
    });

    // Фото: добавление, просмотр, удаление
    document.getElementById('placePhotoInput')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        showMiniToast('Сжимаем и сохраняем фото…');
        const dataUrl = await compressImageFile(file, 760, 0.74);
        const nextPhoto = {
          id: 'ph-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
          author: state.currentPartner,
          dataUrl,
          createdAt: new Date().toISOString(),
        };
        const updated = {
          ...place,
          photos: [...(Array.isArray(place.photos) ? place.photos : []), nextPhoto].slice(0, 3),
        };
        haptic('medium');
        savePlaceOptimistic(updated, {
          action: 'photo',
          actorId: state.currentPartner,
          placeName: updated.name,
        });
        notifyAction({ action: 'photo', place: updated });
      } catch (err) {
        showMiniToast('Не удалось загрузить фото');
      }
    });

    document.querySelectorAll('[data-open-photo]').forEach((thumb) => {
      thumb.addEventListener('click', (e) => {
        if (e.target.closest('[data-del-photo]')) return;
        const ph = photos[Number(thumb.dataset.openPhoto)];
        if (ph) {
          const author = getPartner(ph.author);
          openPhotoLightbox(ph.dataUrl, `${place.name} · ${author.name}`);
        }
      });
    });

    document.querySelectorAll('[data-del-photo]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const phId = btn.dataset.delPhoto;
        const updated = {
          ...place,
          photos: (place.photos || []).filter((p) => p.id !== phId),
        };
        haptic('light');
        savePlaceOptimistic(updated, { action: 'edit' });
      });
    });

    // Реакции
    document.querySelectorAll('#reactionsBar [data-react]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.react;
        const curr = { ...(place.reactions || {}) };
        const mine = Array.isArray(curr[state.currentPartner]) ? [...curr[state.currentPartner]] : [];
        const exists = mine.includes(key);
        const nextMine = exists ? mine.filter((k) => k !== key) : [...mine, key];
        curr[state.currentPartner] = nextMine;
        const updated = { ...place, reactions: curr };
        haptic('light');
        savePlaceOptimistic(updated, {
          action: 'reaction',
          actorId: state.currentPartner,
          placeName: updated.name,
        });
        if (!exists) {
          notifyAction({ action: 'reaction', place: updated, reaction: key });
        }
      });
    });

    // Комментарии: отправка
    document.getElementById('commentForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('commentInput');
      const text = input.value.trim();
      if (!text) return;
      const nextComment = {
        id: 'c-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
        author: state.currentPartner,
        text,
        createdAt: new Date().toISOString(),
      };
      const updated = {
        ...place,
        comments: [...(Array.isArray(place.comments) ? place.comments : []), nextComment],
      };
      input.value = '';
      haptic('light');
      savePlaceOptimistic(updated, {
        action: 'comment',
        actorId: state.currentPartner,
        placeName: updated.name,
      });
      notifyAction({ action: 'comment', place: updated, commentText: text });
    });

    // Комментарии: удаление своего
    document.querySelectorAll('[data-del-comment]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.delComment;
        const updated = {
          ...place,
          comments: (place.comments || []).filter((c) => c.id !== cid),
        };
        haptic('light');
        savePlaceOptimistic(updated, { action: 'edit' });
      });
    });

    document.getElementById('markVisitedBtn')?.addEventListener('click', () => {
      hapticNotify('success');
      launchWarmConfetti();
      const updated = { ...place, status: 'loved' };
      savePlaceOptimistic(updated, {
        action: 'status',
        actorId: state.currentPartner,
        placeName: updated.name,
      });
      notifyAction({ action: 'status', place: updated });
      showMiniToast('Отлично! Теперь можно поставить оценки');
    });

    document.querySelectorAll('#cardStatusGroup .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextStatus = btn.dataset.val;
        if (nextStatus === place.status) return;
        haptic('light');
        const updated = { ...place, status: nextStatus };
        savePlaceOptimistic(updated, {
          action: 'status',
          actorId: state.currentPartner,
          placeName: updated.name,
        });
        notifyAction({ action: 'status', place: updated });
      });
    });

    let draftRating = Number(place.reviews?.[state.currentPartner]?.rating || 0);
    const draftCriteria = { ...(place.reviews?.[state.currentPartner]?.criteria || {}) };

    const starBtns = document.querySelectorAll('#myReviewStars [data-my-star]');
    starBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.myStar);
        draftRating = draftRating === val ? 0 : val;
        haptic('light');
        starBtns.forEach((b) => b.classList.toggle('filled', Number(b.dataset.myStar) <= draftRating));
      });
    });

    document.querySelectorAll('#myCriteriaEditor [data-crit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.crit;
        const val = Number(btn.dataset.val);
        const nextVal = Number(draftCriteria[key] || 0) === val ? 0 : val;
        if (nextVal > 0) draftCriteria[key] = nextVal;
        else delete draftCriteria[key];
        haptic('light');
        document.querySelectorAll(`#myCriteriaEditor [data-crit="${key}"]`).forEach((b) => {
          b.classList.toggle('filled', Number(b.dataset.val) <= nextVal);
        });
      });
    });

    document.getElementById('saveMyReviewBtn').addEventListener('click', () => {
      const note = document.getElementById('myReviewNote').value.trim();
      const prevMyRating = Number(place.reviews?.[state.currentPartner]?.rating || 0);
      const otherPidNow = getOtherPartnerId(state.currentPartner);
      const otherRatingNow = Number(place.reviews?.[otherPidNow]?.rating || 0);

      // Если пользователь оценил по критериям, но не выбрал общие звёзды — аккуратно подставим среднее
      let finalRating = draftRating;
      if (isVisited && finalRating === 0) {
        const critVals = Object.values(draftCriteria).map(Number).filter((v) => v > 0);
        if (critVals.length) {
          finalRating = Math.round(critVals.reduce((a, b) => a + b, 0) / critVals.length);
        }
      }

      const updated = {
        ...place,
        reviews: {
          ...(place.reviews || {}),
          [state.currentPartner]: { rating: finalRating, note, criteria: draftCriteria },
        },
      };
      haptic('medium');

      let notifyType = 'review';
      if (isVisited && finalRating > 0 && otherRatingNow === 0) {
        notifyType = 'secret_review';
      } else if (isVisited && finalRating > 0 && otherRatingNow > 0 && prevMyRating === 0) {
        notifyType = 'reveal_review';
        hapticNotify('success');
        launchWarmConfetti();
        showMiniToast('Оценки раскрыты!');
      }

      savePlaceOptimistic(updated, {
        action: notifyType,
        actorId: state.currentPartner,
        placeName: updated.name,
      });
      notifyAction({
        action: notifyType,
        place: updated,
        rating: finalRating,
        otherRating: otherRatingNow,
        note,
      });
    });

    document.getElementById('editPlaceBtn').addEventListener('click', () => openFormForEdit(place));

    const delBtn = document.getElementById('deletePlaceBtn');
    delBtn.addEventListener('click', () => {
      if (state.confirmDeleteId !== place.id) {
        state.confirmDeleteId = place.id;
        delBtn.classList.add('confirming');
        delBtn.textContent = 'Точно удалить?';
        return;
      }
      haptic('medium');
      removePlaceOptimistic(place.id);
      showMiniToast('Место удалено');
    });
  }

  function syncFormStatusUI(status) {
    const isWish = status === 'wishlist';
    el.formStars.classList.toggle('hidden', isWish);
    el.formReviewHeading.textContent = isWish
      ? 'Почему хотим сюда? (необязательно)'
      : 'Твоя оценка и впечатления';
    el.formNote.placeholder = isWish
      ? 'Например: хвалят сырники и вид на закат — давай сходим в субботу…'
      : 'Что понравилось, что заказать в следующий раз…';
    if (isWish) {
      state.formRating = 0;
      updateFormStarsUI();
    }
  }

  // ---- Форма добавления / редактирования ----
  function openFormForCreate({ lat, lng, name = '', address = '', category = 'coffee' }) {
    el.formSheetTitle.textContent = 'Новое место';
    el.formPlaceId.value = '';
    el.formLat.value = lat;
    el.formLng.value = lng;
    el.formName.value = name;
    el.formAddress.value = address;
    setGroupActive(el.formStatusGroup, 'wishlist');
    syncFormStatusUI('wishlist');
    setGroupActive(el.formCategoryGroup, category || 'coffee');
    state.formRating = 0;
    updateFormStarsUI();
    el.formNote.value = '';
    el.initialReviewSection.classList.remove('hidden');
    openSheet(el.formSheet);
    setTimeout(() => el.formName.focus(), 140);
  }

  function openFormForEdit(place) {
    el.formSheetTitle.textContent = 'Изменить место';
    el.formPlaceId.value = place.id;
    el.formLat.value = place.lat;
    el.formLng.value = place.lng;
    el.formName.value = place.name;
    el.formAddress.value = place.address || '';
    setGroupActive(el.formStatusGroup, place.status || 'wishlist');
    setGroupActive(el.formCategoryGroup, place.category || 'other');
    el.initialReviewSection.classList.add('hidden');
    openSheet(el.formSheet);
  }

  function setGroupActive(container, val) {
    container.querySelectorAll('[data-val]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.val === val);
    });
  }

  function getGroupActive(container, fallback) {
    return container.querySelector('[data-val].active')?.dataset.val || fallback;
  }

  function updateFormStarsUI() {
    el.formStars.querySelectorAll('[data-star]').forEach((btn) => {
      btn.classList.toggle('filled', Number(btn.dataset.star) <= state.formRating);
    });
    el.formStarsLabel.textContent = state.formRating ? `${state.formRating} из 5` : 'необязательно';
  }

  // ---- Прицел выбора точки ----
  async function startPickerMode() {
    closeAllSheets();
    hideQuickAdd();
    clearSearchMapOverlay();
    setViewMode('map');
    state.pickerActive = true;
    el.pickerOverlay.classList.remove('hidden');
    el.fabGroup.classList.add('hidden');
    const [lat, lng] = window.MapAdapter.getCenter();
    await updatePickerLocation(lat, lng);
  }

  function stopPickerMode() {
    state.pickerActive = false;
    el.pickerOverlay.classList.add('hidden');
    if (!state.searchState.mapActive) el.fabGroup.classList.remove('hidden');
  }

  async function updatePickerLocation(lat, lng) {
    state.pickerCoords = { lat, lng };
    el.pickerAddress.textContent = 'Определяем адрес…';
    const addr = await window.MapAdapter.reverseGeocode(lat, lng);
    state.pickerAddress = addr;
    el.pickerAddress.textContent = addr || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  }

  // ---- Умный клик по недобавленному месту на карте ----
  function findExistingPlaceMatch(name, lat, lng) {
    const norm = (name || '').toLowerCase().replace(/[«»"']/g, '').trim();
    return state.places.find((p) => {
      const pNorm = (p.name || '').toLowerCase().replace(/[«»"']/g, '').trim();
      const sameName = norm && pNorm && (pNorm === norm || (norm.length >= 4 && (pNorm.includes(norm) || norm.includes(pNorm))));
      const dist = distanceMeters(lat, lng, p.lat, p.lng);
      return sameName && dist < 150;
    }) || null;
  }

  async function showQuickAdd(lat, lng) {
    if (state.pickerActive) return;
    if (state.searchState.mapActive) clearSearchMapOverlay();
    const seq = ++state.quickAddSeq;
    state.quickAddCoords = { lat, lng };
    state.quickAddAddress = '';

    window.MapAdapter.setTempPin(lat, lng);
    el.quickAddTitle.textContent = 'Точка на карте';
    el.quickAddAddr.textContent = 'Определяем адрес и места рядом…';
    el.quickAddYandexLink.href = `https://yandex.ru/maps/?pt=${lng},${lat}&z=17&l=map`;
    el.quickAddNearby.innerHTML = `<div class="quick-nearby-loading muted small">Ищем заведения в этом здании…</div>`;
    el.quickAddToast.classList.remove('hidden');
    el.fabGroup.classList.add('hidden');

    const { address, places: nearby } = await window.MapAdapter.findNearbyPlaces(lat, lng, {
      yandexSuggestApiKey: getActiveYandexSuggestKey(),
    });
    if (seq !== state.quickAddSeq) return;

    state.quickAddAddress = address;
    el.quickAddAddr.textContent = address || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

    if (nearby.length === 1) {
      el.quickAddTitle.textContent = nearby[0].name;
    } else if (nearby.length > 1) {
      el.quickAddTitle.textContent = `В этом месте найдено: ${nearby.length}`;
    } else {
      el.quickAddTitle.textContent = 'Отметить это место?';
    }

    if (!nearby.length) {
      el.quickAddNearby.innerHTML = `<div class="quick-nearby-empty muted small">Заведения рядом не подтянулись — добавь по адресу или глянь точку в Яндекс Картах.</div>`;
      return;
    }

    el.quickAddNearby.innerHTML = nearby.map((item, idx) => {
      const existing = findExistingPlaceMatch(item.name, item.lat || lat, item.lng || lng);
      const catLabel = CATEGORY_META[item.category] || 'Другое';
      const subText = item.subtitle ? `${catLabel} · ${item.subtitle}` : catLabel;
      return `
        <button type="button" class="quick-poi-item" data-nearby-idx="${idx}" ${existing ? `data-existing-id="${existing.id}"` : ''}>
          <span class="quick-poi-icon">${window.MapAdapter.getCategorySvg(item.category)}</span>
          <span class="quick-poi-text">
            <strong>${escapeHtml(item.name)}</strong>
            <span>${escapeHtml(subText)}</span>
          </span>
          <span class="${existing ? 'tag-badge' : 'quick-poi-add'}">${existing ? 'У вас' : '＋'}</span>
        </button>
      `;
    }).join('');

    el.quickAddNearby.querySelectorAll('[data-nearby-idx]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        haptic('light');
        const existingId = btn.dataset.existingId;
        if (existingId) {
          hideQuickAdd();
          openPlaceById(existingId, true);
          return;
        }
        const raw = nearby[Number(btn.dataset.nearbyIdx)];
        if (!raw) return;
        let finalLat = raw.lat || lat;
        let finalLng = raw.lng || lng;
        if (raw.uri) {
          const resolved = await window.MapAdapter.resolveSearchItem(
            { ...raw, lat: null, lng: null },
            { yandexGeocoderApiKey: getActiveYandexGeocoderKey() }
          );
          if (Number.isFinite(resolved.lat) && Number.isFinite(resolved.lng)) {
            finalLat = resolved.lat;
            finalLng = resolved.lng;
          }
        }
        hideQuickAdd();
        window.MapAdapter.flyTo(finalLat, finalLng, 16);
        openFormForCreate({
          lat: finalLat,
          lng: finalLng,
          name: raw.name,
          address: raw.address || address,
          category: raw.category || 'other',
        });
      });
    });
  }

  function hideQuickAdd() {
    state.quickAddSeq += 1;
    el.quickAddToast.classList.add('hidden');
    window.MapAdapter.clearTempPin();
    if (!state.pickerActive && !state.searchState.mapActive) {
      el.fabGroup.classList.remove('hidden');
    }
  }

  // ---- Шторки и режимы ----
  function openSheet(sheetEl) {
    closeAllSheets(false);
    el.sheetBackdrop.classList.remove('hidden');
    sheetEl.classList.remove('hidden');
  }

  function openSettingsModal() {
    const partners = getPartners();
    el.settingsYandexKey.value = getActiveYandexKey();
    el.settingsYandexSearchKey.value = getActiveYandexSuggestKey();
    el.settingsName1.value = partners.partner1.name;
    el.settingsName2.value = partners.partner2.name;
    el.avatarModeGroup.querySelectorAll('[data-avmode]').forEach((b) => {
      b.classList.toggle('active', b.dataset.avmode === state.avatarMode);
    });
    el.settingsSyncInfo.textContent =
      window.PlacesStorage.getMode() === 'supabase'
        ? 'Подключён Supabase Realtime — все изменения мгновенно синхронизируются между вашими телефонами.'
        : 'Локальный режим. Открой вторую вкладку и переключи там профиль на Викулю — изменения появятся мгновенно.';
    openSheet(el.settingsSheet);
    updateTabBarUI('more');
  }

  function updateTabBarUI(activeTab) {
    el.bottomTabBar.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === activeTab);
    });
  }

  function closeAllSheets(clearSelection = true) {
    el.sheetBackdrop.classList.add('hidden');
    el.placeSheet.classList.add('hidden');
    el.activitySheet.classList.add('hidden');
    el.formSheet.classList.add('hidden');
    el.settingsSheet.classList.add('hidden');
    state.confirmDeleteId = null;
    updateTabBarUI(state.viewMode);
    if (clearSelection && state.selectedPlaceId) {
      state.selectedPlaceId = null;
      window.MapAdapter.setSelected(null);
    }
  }

  function setViewMode(mode) {
    if (mode === 'more') {
      openSettingsModal();
      return;
    }
    state.viewMode = mode;
    const isList = mode === 'list';
    const isMemories = mode === 'memories';
    el.listView.classList.toggle('hidden', !isList);
    el.memoriesView.classList.toggle('hidden', !isMemories);
    el.topShell.classList.toggle('compact-hidden', isMemories);
    el.fabGroup.classList.toggle('hidden', isMemories || state.searchState.mapActive);
    updateTabBarUI(mode);

    if (isList || isMemories) {
      closeAllSheets();
      hideQuickAdd();
      stopPickerMode();
      if (isMemories) clearSearchMapOverlay();
    }
    if (isList) renderList(getFilteredPlaces());
    if (isMemories) renderMemories();
  }

  // ---- Поиск и показ филиалов на карте ----
  function hideSearchResults() {
    el.searchResults.classList.add('hidden');
    el.searchResults.innerHTML = '';
  }

  function clearSearchMapOverlay() {
    state.searchState.mapActive = false;
    state.searchState.selectedIdx = -1;
    window.MapAdapter.clearSearchPins();
    el.searchMapDock.classList.add('hidden');
    if (!state.pickerActive && state.viewMode === 'map' && el.quickAddToast.classList.contains('hidden')) {
      el.fabGroup.classList.remove('hidden');
    }
  }

  function selectSearchBranch(idx, { panMap = true } = {}) {
    const items = state.searchState.resolved;
    const item = items[idx];
    if (!item) return;
    state.searchState.selectedIdx = idx;
    window.MapAdapter.setSelectedSearchPin(idx);
    if (panMap && Number.isFinite(item.lat) && Number.isFinite(item.lng)) {
      window.MapAdapter.flyTo(item.lat, item.lng, 16);
    }
    el.searchDockCards.querySelectorAll('[data-dock-idx]').forEach((card) => {
      const active = Number(card.dataset.dockIdx) === idx;
      card.classList.toggle('active', active);
      if (active) {
        card.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    });
  }

  function renderSearchMapDock() {
    const { query, resolved, selectedIdx } = state.searchState;
    el.searchDockTitle.textContent = `«${query}» · ${resolved.length} на карте`;
    el.searchDockCards.innerHTML = resolved.map((m, idx) => {
      const catLabel = CATEGORY_META[m.category] || 'Другое';
      const yUrl = `https://yandex.ru/maps/?pt=${m.lng},${m.lat}&z=16&l=map`;
      return `
        <div class="search-dock-card ${idx === selectedIdx ? 'active' : ''}" data-dock-idx="${idx}">
          <div class="search-dock-card-top">
            <span class="search-dock-num">${idx + 1}</span>
            <div class="search-dock-text">
              <div class="search-dock-name">${escapeHtml(m.name)}</div>
              <div class="search-dock-addr">${escapeHtml(m.cleanAddress || m.address || catLabel)}</div>
            </div>
          </div>
          <div class="search-dock-card-btns">
            <button type="button" class="btn btn-primary btn-sm" data-dock-add="${idx}">＋ Добавить</button>
            <a class="btn btn-secondary btn-sm" href="${yUrl}" target="_blank" rel="noopener" data-dock-ext="1">Карты ↗</a>
          </div>
        </div>
      `;
    }).join('');

    el.searchDockCards.querySelectorAll('[data-dock-idx]').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-dock-add]') || e.target.closest('[data-dock-ext]')) return;
        haptic('light');
        selectSearchBranch(Number(card.dataset.dockIdx), { panMap: true });
      });
    });

    el.searchDockCards.querySelectorAll('[data-dock-add]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const m = resolved[Number(btn.dataset.dockAdd)];
        if (!m) return;
        haptic('light');
        clearSearchMapOverlay();
        window.MapAdapter.flyTo(m.lat, m.lng, 16);
        openFormForCreate({
          lat: m.lat,
          lng: m.lng,
          name: m.name,
          address: m.cleanAddress || m.address,
          category: m.category || 'coffee',
        });
      });
    });

    el.searchMapDock.classList.remove('hidden');
    el.fabGroup.classList.add('hidden');
  }

  async function showSearchOnMap() {
    const { localMatches, mapMatches } = state.searchState;
    if (!localMatches.length && !mapMatches.length) return;

    haptic('light');
    hideSearchResults();
    hideQuickAdd();
    closeAllSheets();
    if (state.viewMode !== 'map') setViewMode('map');

    if (!mapMatches.length && localMatches.length) {
      window.MapAdapter.fitBounds(localMatches.map((p) => [p.lat, p.lng]));
      if (localMatches.length === 1) openPlaceById(localMatches[0].id, false);
      return;
    }

    showMiniToast('Расставляем филиалы на карте…');
    const resolvedRaw = await Promise.all(
      mapMatches.slice(0, 8).map((raw) =>
        window.MapAdapter.resolveSearchItem(raw, {
          yandexGeocoderApiKey: getActiveYandexGeocoderKey(),
        })
      )
    );
    const resolved = resolvedRaw.filter((m) => Number.isFinite(m?.lat) && Number.isFinite(m?.lng));
    if (!resolved.length) {
      showMiniToast('Не удалось определить координаты филиалов');
      return;
    }

    state.searchState.resolved = resolved;
    state.searchState.selectedIdx = 0;
    state.searchState.mapActive = true;

    window.MapAdapter.renderSearchPins(resolved, (idx) => {
      haptic('light');
      selectSearchBranch(idx, { panMap: false });
    });
    window.MapAdapter.setSelectedSearchPin(0);

    const allCoords = [
      ...resolved.map((m) => [m.lat, m.lng]),
      ...localMatches.map((p) => [p.lat, p.lng]),
    ];
    window.MapAdapter.fitBounds(allCoords);
    renderSearchMapDock();
  }

  function renderSearchDropdown() {
    const { localMatches, mapMatches } = state.searchState;
    if (!localMatches.length && !mapMatches.length) {
      el.searchResults.classList.remove('hidden');
      el.searchResults.innerHTML = `<div class="search-result-item"><span class="muted small">Ничего не нашлось — можно поставить точку прямо на карте.</span></div>`;
      return;
    }

    const totalCount = localMatches.length + mapMatches.length;
    const parts = [];
    parts.push(`
      <div class="search-map-bar">
        <span class="small muted">Найдено: ${totalCount}</span>
        <button type="button" class="btn btn-primary btn-sm" id="showSearchOnMapBtn">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/></svg>
          Показать на карте
        </button>
      </div>
    `);

    localMatches.forEach((p) => {
      parts.push(`
        <div class="search-result-item" data-search-existing="${p.id}">
          <div class="search-result-text">
            <div class="search-result-title">${escapeHtml(p.name)}</div>
            <div class="search-result-sub">Уже на вашей карте · ${escapeHtml(p.address || '')}</div>
          </div>
          <span class="tag-badge">Открыть</span>
        </div>
      `);
    });

    mapMatches.forEach((m, idx) => {
      parts.push(`
        <div class="search-result-item" data-search-new="${idx}">
          <div class="search-result-text">
            <div class="search-result-title">${escapeHtml(m.name)}</div>
            <div class="search-result-sub">${escapeHtml(m.address || '')}</div>
          </div>
          <span class="btn btn-primary btn-sm">＋</span>
        </div>
      `);
    });

    el.searchResults.classList.remove('hidden');
    el.searchResults.innerHTML = parts.join('');

    document.getElementById('showSearchOnMapBtn')?.addEventListener('click', showSearchOnMap);

    el.searchResults.querySelectorAll('[data-search-existing]').forEach((row) => {
      row.addEventListener('click', () => {
        hideSearchResults();
        clearSearchMapOverlay();
        setViewMode('map');
        openPlaceById(row.dataset.searchExisting, true);
      });
    });

    el.searchResults.querySelectorAll('[data-search-new]').forEach((row) => {
      row.addEventListener('click', async () => {
        const raw = mapMatches[Number(row.dataset.searchNew)];
        hideSearchResults();
        clearSearchMapOverlay();
        setViewMode('map');
        const m = await window.MapAdapter.resolveSearchItem(raw, {
          yandexGeocoderApiKey: getActiveYandexGeocoderKey(),
        });
        window.MapAdapter.flyTo(m.lat, m.lng, 16);
        openFormForCreate({
          lat: m.lat,
          lng: m.lng,
          name: m.name,
          address: m.cleanAddress || m.address,
          category: m.category || 'coffee',
        });
      });
    });
  }

  async function runSearch(query) {
    const q = query.trim();
    el.searchClearBtn.classList.toggle('hidden', !q);
    if (q.length < 2) {
      hideSearchResults();
      clearSearchMapOverlay();
      state.searchState.query = '';
      state.searchState.localMatches = [];
      state.searchState.mapMatches = [];
      state.searchState.resolved = [];
      return;
    }

    el.searchResults.classList.remove('hidden');
    el.searchResults.innerHTML = `<div class="search-result-item"><span class="muted small">Ищем…</span></div>`;

    const localMatches = state.places
      .filter((p) => p.name.toLowerCase().includes(q.toLowerCase()) || (p.address || '').toLowerCase().includes(q.toLowerCase()))
      .slice(0, 3);

    const mapMatches = await window.MapAdapter.search(q, {
      yandexSuggestApiKey: getActiveYandexSuggestKey(),
      yandexGeocoderApiKey: getActiveYandexGeocoderKey(),
    });

    if (el.searchInput.value.trim() !== q) return;

    state.searchState.query = q;
    state.searchState.localMatches = localMatches;
    state.searchState.mapMatches = mapMatches;
    state.searchState.resolved = [];
    renderSearchDropdown();
  }

  // ---- Запуск карты ----
  async function bootMap() {
    const key = getActiveYandexKey();
    const isDark = resolveIsDark(state.theme);
    const res = await window.MapAdapter.init('map', {
      center: window.APP_CONFIG.defaultCenter,
      zoom: window.APP_CONFIG.defaultZoom,
      yandexApiKey: key,
      isDark,
      onPlaceClick: (id) => openPlaceById(id, false),
      onMapClick: (lat, lng) => {
        hideSearchResults();
        if (window.innerWidth >= 780 && !el.placeSheet.classList.contains('hidden')) {
          closeAllSheets();
        }
        showQuickAdd(lat, lng);
      },
      onMoveEnd: (lat, lng) => {
        if (state.pickerActive) updatePickerLocation(lat, lng);
      },
    });

    if (res.engine === 'yandex') {
      el.mapEngineBadge.textContent = 'Яндекс Карты';
      el.mapEngineBadge.classList.add('yandex');
    } else {
      el.mapEngineBadge.textContent = 'OSM превью';
      el.mapEngineBadge.classList.remove('yandex');
    }

    renderAll();
  }

  function bindEvents() {
    // Поиск
    el.searchInput.addEventListener('input', () => {
      clearTimeout(state.searchDebounce);
      const val = el.searchInput.value;
      state.searchDebounce = setTimeout(() => runSearch(val), 320);
    });

    el.searchInput.addEventListener('keydown', async (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        clearTimeout(state.searchDebounce);
        const q = el.searchInput.value.trim();
        if (q.length < 2) return;
        if (state.searchState.query !== q || (!state.searchState.mapMatches.length && !state.searchState.localMatches.length)) {
          await runSearch(q);
        }
        el.searchInput.blur();
        showSearchOnMap();
      }
    });

    el.searchClearBtn.addEventListener('click', () => {
      el.searchInput.value = '';
      el.searchClearBtn.classList.add('hidden');
      hideSearchResults();
      clearSearchMapOverlay();
    });

    el.searchDockListBtn.addEventListener('click', () => {
      haptic('light');
      renderSearchDropdown();
    });

    el.searchDockCloseBtn.addEventListener('click', () => {
      haptic('light');
      clearSearchMapOverlay();
    });

    // Сортировка в Списке
    el.listSortStrip.querySelectorAll('[data-sort]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextSort = btn.dataset.sort;
        hapticSelect();
        if (nextSort === 'nearby' && !state.userCoords) {
          if (!navigator.geolocation) {
            showMiniToast('Геолокация недоступна в этом браузере');
            return;
          }
          showMiniToast('Определяем расстояние…');
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              state.userCoords = [pos.coords.latitude, pos.coords.longitude];
              state.listSort = 'nearby';
              el.listSortStrip.querySelectorAll('[data-sort]').forEach((b) => b.classList.toggle('active', b.dataset.sort === 'nearby'));
              renderList(getFilteredPlaces());
            },
            () => showMiniToast('Разреши доступ к геолокации, чтобы сортировать рядом')
          );
          return;
        }
        state.listSort = nextSort;
        el.listSortStrip.querySelectorAll('[data-sort]').forEach((b) => b.classList.toggle('active', b === btn));
        renderList(getFilteredPlaces());
      });
    });

    // Свайп вниз для всех нижних шторок
    [el.placeSheet, el.activitySheet, el.formSheet, el.settingsSheet].forEach(setupSheetSwipe);

    // Режим аватарок и загрузка своего фото
    el.avatarModeGroup.querySelectorAll('[data-avmode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.avatarMode = btn.dataset.avmode;
        window.PlacesStorage.savePrefs({ avatarMode: state.avatarMode });
        el.avatarModeGroup.querySelectorAll('[data-avmode]').forEach((b) => b.classList.toggle('active', b === btn));
        hapticSelect();
        renderAll();
      });
    });

    el.myAvatarFileInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const dataUrl = await compressImageFile(file, 160, 0.8);
        const nextAvatars = { ...(state.partnerAvatars || {}), [state.currentPartner]: dataUrl };
        state.partnerAvatars = nextAvatars;
        state.avatarMode = 'photo';
        window.PlacesStorage.savePrefs({ avatarMode: 'photo' });
        await window.PlacesStorage.setCoupleState('partner_avatars', nextAvatars);
        hapticNotify('success');
        renderAll();
        showMiniToast('Аватарка обновлена!');
      } catch (_) {
        showMiniToast('Не удалось загрузить фото');
      }
    });

    // Нижний Tab Bar
    el.bottomTabBar.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        haptic('light');
        const tab = btn.dataset.tab;
        if (tab === 'more') {
          if (!el.settingsSheet.classList.contains('hidden')) {
            closeAllSheets();
          } else {
            openSettingsModal();
          }
          return;
        }
        closeAllSheets();
        setViewMode(tab);
      });
    });

    el.photoLightboxClose.addEventListener('click', closePhotoLightbox);
    el.photoLightbox.addEventListener('click', (e) => {
      if (e.target === el.photoLightbox) closePhotoLightbox();
    });

    el.tournamentCloseBtn.addEventListener('click', closeTournamentModal);
    el.tournamentModal.addEventListener('click', (e) => {
      if (e.target === el.tournamentModal) closeTournamentModal();
    });

    // Переключатель Женя / Викуля
    el.partnerSwitcher.querySelectorAll('.partner-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.currentPartner = btn.dataset.partner;
        haptic('light');
        updateActivityBadge();
        renderAll();
      });
    });

    // Фильтры статусов
    el.statusFilterStrip.querySelectorAll('[data-status]').forEach((chip) => {
      chip.addEventListener('click', () => {
        state.statusFilter = chip.dataset.status;
        el.statusFilterStrip.querySelectorAll('[data-status]').forEach((c) => c.classList.toggle('active', c === chip));
        renderAll();
      });
    });

    // Фильтры категорий
    el.catFilterToggle.addEventListener('click', () => {
      const opening = el.categoryFilterStrip.classList.toggle('hidden');
      el.catFilterToggle.classList.toggle('active', !opening || state.categoryFilter !== 'all');
    });

    el.categoryFilterStrip.querySelectorAll('[data-category]').forEach((chip) => {
      chip.addEventListener('click', () => {
        state.categoryFilter = chip.dataset.category;
        el.categoryFilterStrip.querySelectorAll('[data-category]').forEach((c) => c.classList.toggle('active', c === chip));
        el.catFilterToggleText.textContent = state.categoryFilter === 'all' ? 'Фильтр' : CATEGORY_META[state.categoryFilter];
        el.catFilterToggle.classList.toggle('active', state.categoryFilter !== 'all' || !el.categoryFilterStrip.classList.contains('hidden'));
        renderAll();
      });
    });

    // Плавающие кнопки
    el.addPlaceFab.addEventListener('click', startPickerMode);
    el.pickerCancelBtn.addEventListener('click', stopPickerMode);
    el.pickerConfirmBtn.addEventListener('click', () => {
      const coords = state.pickerCoords || {
        lat: window.MapAdapter.getCenter()[0],
        lng: window.MapAdapter.getCenter()[1],
      };
      const addr = state.pickerAddress;
      stopPickerMode();
      openFormForCreate({ lat: coords.lat, lng: coords.lng, address: addr });
    });

    el.quickAddCloseBtn.addEventListener('click', hideQuickAdd);
    el.quickAddConfirmBtn.addEventListener('click', () => {
      if (!state.quickAddCoords) return;
      const { lat, lng } = state.quickAddCoords;
      const addr = state.quickAddAddress;
      hideQuickAdd();
      openFormForCreate({ lat, lng, address: addr });
    });

    el.locateBtn.addEventListener('click', () => {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            state.userCoords = [pos.coords.latitude, pos.coords.longitude];
            window.MapAdapter.flyTo(pos.coords.latitude, pos.coords.longitude, 15);
          },
          () => window.MapAdapter.flyTo(...window.APP_CONFIG.defaultCenter, window.APP_CONFIG.defaultZoom)
        );
      } else {
        window.MapAdapter.flyTo(...window.APP_CONFIG.defaultCenter, window.APP_CONFIG.defaultZoom);
      }
    });

    el.activityFeedBtn.addEventListener('click', () => {
      haptic('light');
      openActivitySheet();
    });

    el.activityCloseBtn.addEventListener('click', closeAllSheets);

    // Закрытие по Esc
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!el.photoLightbox.classList.contains('hidden')) closePhotoLightbox();
        else if (!el.tournamentModal.classList.contains('hidden')) closeTournamentModal();
        else if (state.pickerActive) stopPickerMode();
        else closeAllSheets();
      }
    });

    // Форма места
    el.formCloseBtn.addEventListener('click', closeAllSheets);
    el.formCancelBtn.addEventListener('click', closeAllSheets);
    el.sheetBackdrop.addEventListener('click', closeAllSheets);

    el.formStatusGroup.querySelectorAll('[data-val]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setGroupActive(el.formStatusGroup, btn.dataset.val);
        syncFormStatusUI(btn.dataset.val);
      });
    });

    el.formCategoryGroup.querySelectorAll('[data-val]').forEach((btn) => {
      btn.addEventListener('click', () => setGroupActive(el.formCategoryGroup, btn.dataset.val));
    });

    el.formStars.querySelectorAll('[data-star]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.star);
        state.formRating = state.formRating === val ? 0 : val;
        updateFormStarsUI();
      });
    });

    el.placeForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const existingId = el.formPlaceId.value;
      const name = el.formName.value.trim();
      if (!name) return;

      const status = getGroupActive(el.formStatusGroup, 'wishlist');
      const category = getGroupActive(el.formCategoryGroup, 'other');
      const address = el.formAddress.value.trim();
      const lat = Number(el.formLat.value);
      const lng = Number(el.formLng.value);

      if (existingId) {
        const prev = state.places.find((p) => p.id === existingId);
        if (!prev) return;
        const updated = { ...prev, name, address, status, category };
        savePlaceOptimistic(updated, { action: 'edit' });
        closeAllSheets(false);
        openPlaceById(updated.id, false);
        return;
      }

      const note = el.formNote.value.trim();
      const reviews = {};
      if (state.formRating > 0 || note) {
        reviews[state.currentPartner] = { rating: state.formRating, note };
      }

      const newPlace = {
        id: 'p-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        name,
        address,
        lat,
        lng,
        status,
        category,
        createdBy: state.currentPartner,
        createdAt: new Date().toISOString(),
        reviews,
        reactions: {},
        comments: [],
        photos: [],
        favorites: [],
      };

      haptic('medium');
      savePlaceOptimistic(newPlace, {
        action: 'add',
        actorId: state.currentPartner,
        placeName: newPlace.name,
      });
      notifyAction({ action: 'add', place: newPlace, rating: state.formRating, note });
      closeAllSheets(false);
      openPlaceById(newPlace.id, true);
    });

    // Настройки (открываются из вкладки «Ещё» в Tab Bar)
    el.settingsCloseBtn.addEventListener('click', closeAllSheets);

    el.themeGroup.querySelectorAll('[data-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = btn.dataset.theme;
        window.PlacesStorage.savePrefs({ theme: t });
        applyTheme(t, true);
      });
    });

    el.saveYandexKeyBtn.addEventListener('click', async () => {
      const key = el.settingsYandexKey.value.trim();
      window.PlacesStorage.savePrefs({ yandexMapsApiKey: key });
      closeAllSheets();
      await bootMap();
      showMiniToast(key ? 'Яндекс Карты подключены' : 'Включён режим OSM');
    });

    el.saveYandexSearchKeyBtn.addEventListener('click', () => {
      const key = el.settingsYandexSearchKey.value.trim();
      window.PlacesStorage.savePrefs({ yandexSuggestApiKey: key });
      closeAllSheets();
      showMiniToast(key ? 'Яндекс Геосаджест подключён' : 'Используется стандартный поиск');
    });

    el.saveNamesBtn.addEventListener('click', () => {
      window.PlacesStorage.savePrefs({
        name1: el.settingsName1.value.trim() || window.APP_CONFIG.partners.partner1.name,
        name2: el.settingsName2.value.trim() || window.APP_CONFIG.partners.partner2.name,
      });
      renderAll();
      closeAllSheets();
      showMiniToast('Имена сохранены');
    });

    el.openSecondTabHintBtn.addEventListener('click', () => window.open(window.location.href, '_blank'));

    el.resetDemoBtn.addEventListener('click', async () => {
      state.places = await window.PlacesStorage.resetDemo();
      closeAllSheets();
      renderAll();
      showMiniToast('Демо-места восстановлены');
    });

    el.clearAllBtn.addEventListener('click', async () => {
      if (!el.clearAllBtn.classList.contains('confirming')) {
        el.clearAllBtn.classList.add('confirming');
        el.clearAllBtn.textContent = 'Точно очистить?';
        setTimeout(() => {
          el.clearAllBtn.classList.remove('confirming');
          el.clearAllBtn.textContent = 'Очистить всё';
        }, 3000);
        return;
      }
      state.places = await window.PlacesStorage.clearAll();
      el.clearAllBtn.classList.remove('confirming');
      el.clearAllBtn.textContent = 'Очистить всё';
      closeAllSheets();
      renderAll();
      showMiniToast('Карта очищена');
    });
  }

  async function start() {
    initTelegram();

    const prefs = window.PlacesStorage.loadPrefs();
    state.avatarMode = prefs.avatarMode || 'photo';
    applyTheme(prefs.theme || 'auto', false);

    const { mode } = await window.PlacesStorage.init();
    el.syncStatusBadge.textContent = mode === 'supabase' ? 'Онлайн (Live)' : 'Локально (Live)';

    state.places = await window.PlacesStorage.getAll();
    state.tournaments = (await window.PlacesStorage.getCoupleState('tournaments')) || {};
    const savedFeed = await window.PlacesStorage.getCoupleState('activity_feed');
    state.activityFeed = Array.isArray(savedFeed?.items) ? savedFeed.items : [];
    state.partnerAvatars = (await window.PlacesStorage.getCoupleState('partner_avatars')) || {};

    // Если открыли в Telegram и у пользователя есть photo_url (и ещё нет кастомной загруженной аватарки) — синхронизируем
    if (state._tgPhotoUrl && !String(state.partnerAvatars[state.currentPartner] || '').startsWith('data:')) {
      if (state.partnerAvatars[state.currentPartner] !== state._tgPhotoUrl) {
        state.partnerAvatars = { ...state.partnerAvatars, [state.currentPartner]: state._tgPhotoUrl };
        window.PlacesStorage.setCoupleState('partner_avatars', state.partnerAvatars).catch(() => {});
      }
    }

    updateActivityBadge();

    window.PlacesStorage.onCoupleStateChange((key, value) => {
      if (key === 'tournaments') {
        state.tournaments = value || {};
        if (state.viewMode === 'memories') renderMemories();
      } else if (key === 'activity_feed') {
        state.activityFeed = Array.isArray(value?.items) ? value.items : [];
        updateActivityBadge();
        if (!el.activitySheet.classList.contains('hidden')) {
          renderActivityFeed();
        }
      } else if (key === 'partner_avatars') {
        state.partnerAvatars = value || {};
        renderAll();
      }
    });

    window.PlacesStorage.onChange((freshPlaces, meta) => {
      state.places = freshPlaces;
      renderAll();

      if (meta && (meta.source === 'broadcast' || meta.source === 'realtime') && meta.placeName) {
        const actor = getPartner(meta.actorId || getOtherPartnerId(state.currentPartner));
        const verb = meta.action === 'add' ? 'добавил(а) место' : meta.action === 'review' ? 'обновил(а) отзыв о' : 'обновил(а) статус';
        showTelegramNotificationPreview(
          'Обновление на карте',
          `<b>${escapeHtml(actor.name)}</b> ${verb} <b>${escapeHtml(meta.placeName)}</b>`
        );
      }
    });

    bindEvents();
    await bootMap();

    const params = new URLSearchParams(window.location.search);
    const deepPlaceId = params.get('place');
    if (deepPlaceId) openPlaceById(deepPlaceId, true);
  }

  start();
})();
