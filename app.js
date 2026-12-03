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
    walk: 'Прогулки',
    fun: 'Досуг',
    trip: 'Поездки',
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
    formRating: 0,
    notifyTimer: null,
    miniToastTimer: null,
    searchDebounce: null,
    confirmDeleteId: null,
  };

  const el = {
    searchInput: document.getElementById('searchInput'),
    searchClearBtn: document.getElementById('searchClearBtn'),
    searchResults: document.getElementById('searchResults'),
    viewToggleBtn: document.getElementById('viewToggleBtn'),
    viewToggleIcon: document.getElementById('viewToggleIcon'),
    settingsBtn: document.getElementById('settingsBtn'),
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
    placesList: document.getElementById('placesList'),
    fabGroup: document.getElementById('fabGroup'),
    randomPlaceBtn: document.getElementById('randomPlaceBtn'),
    locateBtn: document.getElementById('locateBtn'),
    addPlaceFab: document.getElementById('addPlaceFab'),
    pickerOverlay: document.getElementById('pickerOverlay'),
    pickerAddress: document.getElementById('pickerAddress'),
    pickerCancelBtn: document.getElementById('pickerCancelBtn'),
    pickerConfirmBtn: document.getElementById('pickerConfirmBtn'),
    quickAddToast: document.getElementById('quickAddToast'),
    quickAddAddr: document.getElementById('quickAddAddr'),
    quickAddConfirmBtn: document.getElementById('quickAddConfirmBtn'),
    quickAddCloseBtn: document.getElementById('quickAddCloseBtn'),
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
    saveNamesBtn: document.getElementById('saveNamesBtn'),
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
      partner1: { ...base.partner1, name: n1, initial: n1.trim().charAt(0).toUpperCase() || 'Ж' },
      partner2: { ...base.partner2, name: n2, initial: n2.trim().charAt(0).toUpperCase() || 'В' },
    };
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
      btn.querySelector('.avatar-dot').textContent = p.initial;
      btn.querySelector('.partner-name').textContent = p.name;
      btn.classList.toggle('active', state.currentPartner === pid);
    });
  }

  function renderAll({ skipList = false } = {}) {
    updateCounters();
    updatePartnerSwitcherUI();
    const filtered = getFilteredPlaces();
    window.MapAdapter.renderPlaces(filtered, state.selectedPlaceId);
    if (!skipList && state.viewMode === 'list') {
      renderList(filtered);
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
    el.placesList.innerHTML = places.map((p) => {
      const st = STATUS_META[p.status] || STATUS_META.wishlist;
      const r1 = p.reviews?.partner1?.rating || 0;
      const r2 = p.reviews?.partner2?.rating || 0;
      const svg = window.MapAdapter.getCategorySvg(p.category);

      return `
        <article class="place-card-item" data-open-place="${p.id}">
          <div class="place-card-top">
            <div class="place-card-title-wrap">
              <div class="cat-icon-box status-${p.status}">${svg}</div>
              <div>
                <div class="place-card-title">${escapeHtml(p.name)}</div>
                ${p.address ? `<div class="place-card-meta">${escapeHtml(p.address)}</div>` : ''}
              </div>
            </div>
            <span class="status-pill ${p.status}">${st.short}</span>
          </div>
          <div class="place-card-ratings">
            <span class="rating-chip">
              <span class="avatar-dot avatar-p1">${escapeHtml(partner1.initial)}</span>
              <span>${escapeHtml(partner1.name)}: ${r1 ? `<span class="star-accent">★ ${r1}</span>` : '<span class="muted">—</span>'}</span>
            </span>
            <span class="rating-chip">
              <span class="avatar-dot avatar-p2">${escapeHtml(partner2.initial)}</span>
              <span>${escapeHtml(partner2.name)}: ${r2 ? `<span class="star-accent">★ ${r2}</span>` : '<span class="muted">—</span>'}</span>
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

  function notifyAction({ action, place, rating, note, reaction, commentText }) {
    const actor = getPartner(state.currentPartner);
    const receiver = getPartner(getOtherPartnerId(state.currentPartner));
    const st = STATUS_META[place.status] || STATUS_META.wishlist;

    let text = '';
    if (action === 'add') {
      text = `<b>${escapeHtml(actor.name)}</b> добавил(а) <b>${escapeHtml(place.name)}</b> · ${st.short}`;
      if (note) text += `<br><i>«${escapeHtml(note)}»</i>`;
    } else if (action === 'status') {
      text = `<b>${escapeHtml(actor.name)}</b> перенёс(ла) <b>${escapeHtml(place.name)}</b> в «${st.label}»`;
    } else if (action === 'review') {
      const stars = rating ? ` · ${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}` : '';
      text = `<b>${escapeHtml(actor.name)}</b> обновил(а) отзыв о <b>${escapeHtml(place.name)}</b>${stars}`;
      if (note) text += `<br><i>«${escapeHtml(note)}»</i>`;
    } else if (action === 'reaction') {
      text = `${escapeHtml(reaction)} <b>${escapeHtml(actor.name)}</b> отреагировал(а) на <b>${escapeHtml(place.name)}</b>`;
    } else if (action === 'comment') {
      text = `<b>${escapeHtml(actor.name)}</b> написал(а) к <b>${escapeHtml(place.name)}</b>:<br><i>«${escapeHtml(commentText)}»</i>`;
    }

    if (text) {
      showTelegramNotificationPreview(`Уведомление → ${receiver.name}`, text);
      window.PlacesStorage.sendTelegramNotification({
        actorId: state.currentPartner,
        actorName: actor.name,
        action,
        placeName: place.name,
        status: place.status,
        rating,
        note,
        reaction,
        commentText,
        placeId: place.id,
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

    const r1 = place.reviews?.partner1?.rating || 0;
    const r2 = place.reviews?.partner2?.rating || 0;
    const rated = [r1, r2].filter((v) => v > 0);
    const avgVal = rated.length ? (rated.reduce((a, b) => a + b, 0) / rated.length) : 0;
    const avgStr = rated.length
      ? `★ ${Number.isInteger(avgVal) ? avgVal : avgVal.toFixed(1)} на двоих`
      : 'без оценок';

    const yandexUrl = `https://yandex.ru/maps/?pt=${place.lng},${place.lat}&z=16&l=map`;
    const gisUrl = `https://2gis.ru/geo/${place.lng},${place.lat}`;

    const partnerOrder = [state.currentPartner, getOtherPartnerId(state.currentPartner)];
    const isWishlist = place.status === 'wishlist';

    const reviewsHtml = partnerOrder.map((pid) => {
      const p = partners[pid];
      const avatarClass = pid === 'partner1' ? 'avatar-p1' : 'avatar-p2';
      const rev = place.reviews?.[pid] || { rating: 0, note: '' };
      const isMe = pid === state.currentPartner;

      if (isMe) {
        const starsHtml = [1, 2, 3, 4, 5].map((s) =>
          `<button type="button" class="${s <= (rev.rating || 0) ? 'filled' : ''}" data-my-star="${s}" aria-label="${s}">★</button>`
        ).join('');
        return `
          <div class="review-card is-me">
            <div class="review-card-head">
              <div class="review-author">
                <span class="avatar-dot ${avatarClass}">${escapeHtml(p.initial)}</span>
                <span>${escapeHtml(p.name)}</span>
                <span class="me-badge">ты</span>
              </div>
              <span class="small muted">${isWishlist ? 'планы и идеи' : (rev.rating ? `${rev.rating} из 5` : 'оцени место')}</span>
            </div>
            ${isWishlist ? '' : `<div class="star-picker" id="myReviewStars">${starsHtml}</div>`}
            <textarea id="myReviewNote" rows="2" maxlength="300" placeholder="${isWishlist ? 'Что хотим здесь попробовать или когда сходим…' : 'Твоя заметка об этом месте…'}">${escapeHtml(rev.note || '')}</textarea>
            <div style="display:flex;justify-content:flex-end;margin-top:8px;">
              <button type="button" class="btn btn-primary btn-sm" id="saveMyReviewBtn">${isWishlist ? 'Сохранить заметку' : 'Сохранить отзыв'}</button>
            </div>
          </div>
        `;
      }

      const readonlyStars = !isWishlist && rev.rating
        ? `<span class="stars-readonly">${'★'.repeat(rev.rating)}${'☆'.repeat(5 - rev.rating)}</span>`
        : `<span class="small muted">${isWishlist ? 'в планах' : 'ещё без оценки'}</span>`;

      return `
        <div class="review-card">
          <div class="review-card-head">
            <div class="review-author">
              <span class="avatar-dot ${avatarClass}">${escapeHtml(p.initial)}</span>
              <span>${escapeHtml(p.name)}</span>
            </div>
            ${readonlyStars}
          </div>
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
        ? `<span class="reaction-avatars">${hasP1 ? `<span class="avatar-dot avatar-p1">${escapeHtml(partners.partner1.initial)}</span>` : ''}${hasP2 ? `<span class="avatar-dot avatar-p2">${escapeHtml(partners.partner2.initial)}</span>` : ''}</span>`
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
              <span class="avatar-dot ${avClass}">${escapeHtml(author.initial)}</span>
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

    el.placeSheetContent.innerHTML = `
      <div class="sheet-header">
        <div>
          <h2>${escapeHtml(place.name)}</h2>
          ${place.address ? `<div class="muted small" style="margin-top:3px;">${escapeHtml(place.address)}</div>` : ''}
        </div>
        <button class="icon-btn" id="closePlaceSheetBtn" type="button" aria-label="Закрыть">${ICONS.close}</button>
      </div>

      <div class="meta-row">
        <span class="tag-badge">${catSvg} ${catName}</span>
        <span>Добавил(а): ${escapeHtml(creator.name)} · ${formatDate(place.createdAt)}</span>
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
        <span>${isWishlist ? 'Заметки перед походом' : 'Оценки и заметки'}</span>
        <span>${isWishlist ? 'вишлист' : avgStr}</span>
      </div>
      <div class="reviews-stack">${reviewsHtml}</div>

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
      haptic('medium');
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

    let draftRating = place.reviews?.[state.currentPartner]?.rating || 0;
    const starBtns = document.querySelectorAll('#myReviewStars [data-my-star]');
    starBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.myStar);
        draftRating = draftRating === val ? 0 : val;
        haptic('light');
        starBtns.forEach((b) => b.classList.toggle('filled', Number(b.dataset.myStar) <= draftRating));
      });
    });

    document.getElementById('saveMyReviewBtn').addEventListener('click', () => {
      const note = document.getElementById('myReviewNote').value.trim();
      const updated = {
        ...place,
        reviews: {
          ...(place.reviews || {}),
          [state.currentPartner]: { rating: draftRating, note },
        },
      };
      haptic('medium');
      savePlaceOptimistic(updated, {
        action: 'review',
        actorId: state.currentPartner,
        placeName: updated.name,
      });
      notifyAction({ action: 'review', place: updated, rating: draftRating, note });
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
    el.fabGroup.classList.remove('hidden');
  }

  async function updatePickerLocation(lat, lng) {
    state.pickerCoords = { lat, lng };
    el.pickerAddress.textContent = 'Определяем адрес…';
    const addr = await window.MapAdapter.reverseGeocode(lat, lng);
    state.pickerAddress = addr;
    el.pickerAddress.textContent = addr || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  }

  // ---- Быстрый клик по карте ----
  async function showQuickAdd(lat, lng) {
    if (state.pickerActive) return;
    state.quickAddCoords = { lat, lng };
    state.quickAddAddress = '';
    el.quickAddAddr.textContent = 'Определяем адрес…';
    el.quickAddToast.classList.remove('hidden');
    el.fabGroup.classList.add('hidden');

    const addr = await window.MapAdapter.reverseGeocode(lat, lng);
    state.quickAddAddress = addr;
    el.quickAddAddr.textContent = addr || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  }

  function hideQuickAdd() {
    el.quickAddToast.classList.add('hidden');
    if (!state.pickerActive) el.fabGroup.classList.remove('hidden');
  }

  // ---- Шторки и режимы ----
  function openSheet(sheetEl) {
    closeAllSheets(false);
    el.sheetBackdrop.classList.remove('hidden');
    sheetEl.classList.remove('hidden');
  }

  function closeAllSheets(clearSelection = true) {
    el.sheetBackdrop.classList.add('hidden');
    el.placeSheet.classList.add('hidden');
    el.formSheet.classList.add('hidden');
    el.settingsSheet.classList.add('hidden');
    state.confirmDeleteId = null;
    if (clearSelection && state.selectedPlaceId) {
      state.selectedPlaceId = null;
      window.MapAdapter.setSelected(null);
    }
  }

  function setViewMode(mode) {
    state.viewMode = mode;
    const isList = mode === 'list';
    el.listView.classList.toggle('hidden', !isList);
    el.viewToggleBtn.classList.toggle('active', isList);
    el.viewToggleIcon.innerHTML = isList ? ICONS.map : ICONS.list;
    if (isList) {
      closeAllSheets();
      hideQuickAdd();
      stopPickerMode();
      renderList(getFilteredPlaces());
    }
  }

  // ---- Поиск ----
  function hideSearchResults() {
    el.searchResults.classList.add('hidden');
    el.searchResults.innerHTML = '';
  }

  async function runSearch(query) {
    const q = query.trim();
    el.searchClearBtn.classList.toggle('hidden', !q);
    if (q.length < 2) {
      hideSearchResults();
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

    if (!localMatches.length && !mapMatches.length) {
      el.searchResults.innerHTML = `<div class="search-result-item"><span class="muted small">Ничего не нашлось — можно поставить точку прямо на карте.</span></div>`;
      return;
    }

    const parts = [];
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

    el.searchResults.innerHTML = parts.join('');

    el.searchResults.querySelectorAll('[data-search-existing]').forEach((row) => {
      row.addEventListener('click', () => {
        hideSearchResults();
        setViewMode('map');
        openPlaceById(row.dataset.searchExisting, true);
      });
    });

    el.searchResults.querySelectorAll('[data-search-new]').forEach((row) => {
      row.addEventListener('click', async () => {
        const raw = mapMatches[Number(row.dataset.searchNew)];
        hideSearchResults();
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
      state.searchDebounce = setTimeout(() => runSearch(val), 280);
    });

    el.searchClearBtn.addEventListener('click', () => {
      el.searchInput.value = '';
      el.searchClearBtn.classList.add('hidden');
      hideSearchResults();
    });

    // Переключатель вида
    el.viewToggleBtn.addEventListener('click', () => {
      setViewMode(state.viewMode === 'map' ? 'list' : 'map');
    });

    // Переключатель Женя / Викуля
    el.partnerSwitcher.querySelectorAll('.partner-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.currentPartner = btn.dataset.partner;
        haptic('light');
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
          (pos) => window.MapAdapter.flyTo(pos.coords.latitude, pos.coords.longitude, 15),
          () => window.MapAdapter.flyTo(...window.APP_CONFIG.defaultCenter, window.APP_CONFIG.defaultZoom)
        );
      } else {
        window.MapAdapter.flyTo(...window.APP_CONFIG.defaultCenter, window.APP_CONFIG.defaultZoom);
      }
    });

    el.randomPlaceBtn.addEventListener('click', () => {
      const candidates = state.places.filter((p) => p.status === 'wishlist');
      const pool = candidates.length ? candidates : state.places;
      if (!pool.length) {
        showMiniToast('Добавьте хотя бы одно место в «Хотим»');
        return;
      }
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      haptic('medium');
      setViewMode('map');
      openPlaceById(chosen.id, true);
      showMiniToast(`Идея на сегодня: ${chosen.name}`);
    });

    // Закрытие по Esc
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (state.pickerActive) stopPickerMode();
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

    // Настройки
    el.settingsBtn.addEventListener('click', () => {
      const partners = getPartners();
      el.settingsYandexKey.value = getActiveYandexKey();
      el.settingsYandexSearchKey.value = getActiveYandexSuggestKey();
      el.settingsName1.value = partners.partner1.name;
      el.settingsName2.value = partners.partner2.name;
      el.settingsSyncInfo.textContent =
        window.PlacesStorage.getMode() === 'supabase'
          ? 'Подключён Supabase Realtime — все изменения мгновенно синхронизируются между вашими телефонами.'
          : 'Локальный режим. Открой вторую вкладку и переключи там профиль на Викулю — изменения появятся мгновенно.';
      openSheet(el.settingsSheet);
    });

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
    el.viewToggleIcon.innerHTML = ICONS.list;
    initTelegram();

    const prefs = window.PlacesStorage.loadPrefs();
    applyTheme(prefs.theme || 'auto', false);

    const { mode } = await window.PlacesStorage.init();
    el.syncStatusBadge.textContent = mode === 'supabase' ? 'Онлайн (Live)' : 'Локально (Live)';

    state.places = await window.PlacesStorage.getAll();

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
