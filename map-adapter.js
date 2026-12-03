// Быстрый адаптер карты:
// - Основной движок: Яндекс Карты JS API 2.1 (при указании ключа)
// - Превью без ключа: Carto Voyager / Dark Matter через Leaflet (минималистично и быстро)
// - Оптимизация: дифференциальное обновление маркеров (без пересоздания всей карты при кликах)

window.MapAdapter = (() => {
  let engine = 'osm'; // 'yandex' | 'osm'
  let map = null;
  let tileLayer = null;
  let markerMap = new Map(); // id -> { marker, signature }
  let tempPinMarker = null;
  let searchPinEntries = []; // [{ marker, index }]
  let selectedSearchIdx = -1;
  let lastSearchPinClickAt = 0;
  let currentSelectedId = null;
  let yandexReady = false;
  let onPlaceClickCb = null;
  let onMapClickCb = null;
  let onMoveEndCb = null;
  const geocodeCache = new Map();

  // Чистые векторные иконки категорий (Lucide-style)
  const CATEGORY_SVG = {
    coffee: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><line x1="6" y1="2" x2="6" y2="4"/><line x1="10" y1="2" x2="10" y2="4"/><line x1="14" y1="2" x2="14" y2="4"/></svg>`,
    food: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>`,
    fastfood: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.05" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11a8 8 0 0 1 16 0H4Z"/><path d="M3 14.5h18"/><path d="M5 18h14a1.5 1.5 0 0 1-1.5 2h-11A1.5 1.5 0 0 1 5 18Z"/></svg>`,
    bar: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M8 22h8"/><path d="M12 11v11"/><path d="M19 3H5l7 8 7-8Z"/></svg>`,
    walk: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22v-7"/><path d="M7 15h10l-3.5-6h2L12 3 8.5 9h2L7 15Z"/></svg>`,
    fun: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 4v16M17 4v16M2 12h20"/></svg>`,
    other: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`,
  };

  function getCategorySvg(cat) {
    return CATEGORY_SVG[cat] || CATEGORY_SVG.other;
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  let currentPartnerId = 'partner1';
  let lastPinClickAt = 0;

  function setCurrentPartner(partnerId) {
    currentPartnerId = partnerId || 'partner1';
  }

  function getPinBadge(place) {
    const r1 = Number(place.reviews?.partner1?.rating || 0);
    const r2 = Number(place.reviews?.partner2?.rating || 0);
    const isVisited = place.status === 'loved' || place.status === 'disliked';
    const myRating = currentPartnerId === 'partner1' ? r1 : r2;
    const otherRating = currentPartnerId === 'partner1' ? r2 : r1;

    // Если партнёр уже оценил, а текущий пользователь ещё нет — не спойлерим оценку!
    if (isVisited && otherRating > 0 && myRating === 0) {
      return { text: '?', hidden: true };
    }

    const ratings = [r1, r2].filter((v) => v > 0);
    if (!ratings.length) return null;
    const avg = ratings.reduce((a, b) => a + b, 0) / ratings.length;
    return {
      text: '★' + (Number.isInteger(avg) ? String(avg) : avg.toFixed(1)),
      hidden: false,
    };
  }

  function pinSignature(place) {
    const badge = getPinBadge(place);
    return `${place.lat}|${place.lng}|${place.status}|${place.category}|${place.name}|${badge ? badge.text + badge.hidden : ''}|${currentPartnerId}`;
  }

  function buildPinHtml(place, isSelected) {
    const svg = getCategorySvg(place.category);
    const badge = getPinBadge(place);
    const ratingHtml = badge
      ? `<span class="map-pin-rating${badge.hidden ? ' is-secret' : ''}">${badge.hidden ? '🔒' : badge.text}</span>`
      : '';
    const selClass = isSelected ? ' selected' : '';
    return `
      <div class="map-pin${selClass}" data-pin-id="${place.id}">
        <div class="map-pin-core status-${place.status || 'wishlist'}">
          ${svg}
          ${ratingHtml}
        </div>
        <span class="map-pin-label">${escapeHtml(place.name)}</span>
      </div>
    `;
  }

  function triggerPlaceClick(placeId) {
    const now = Date.now();
    if (now - lastPinClickAt < 220) return;
    lastPinClickAt = now;
    if (onPlaceClickCb) onPlaceClickCb(placeId);
  }

  function getTileUrl() {
    return 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  }

  function setDarkTheme(_isDark) {
    // Тёмная и светлая цветокоррекция карты применяются мгновенно через CSS на .leaflet-tile-pane
    if (engine !== 'osm' || !map || tileLayer) return;
    tileLayer = window.L.tileLayer(getTileUrl(), {
      maxZoom: 19,
      updateWhenIdle: false,
      keepBuffer: 4,
      attribution: '© OpenStreetMap',
    }).addTo(map);
  }

  function loadYandexScript(apiKey, suggestApiKey) {
    return new Promise((resolve, reject) => {
      if (window.ymaps && yandexReady) {
        resolve();
        return;
      }
      const existing = document.querySelector('script[data-ymaps-sdk]');
      if (existing) existing.remove();

      const script = document.createElement('script');
      script.dataset.ymapsSdk = 'true';
      const suggestParam = suggestApiKey ? `&suggest_apikey=${encodeURIComponent(suggestApiKey)}` : '';
      script.src = `https://api-maps.yandex.ru/2.1/?apikey=${encodeURIComponent(apiKey)}${suggestParam}&lang=ru_RU`;
      script.async = true;
      script.onload = () => {
        if (!window.ymaps) {
          reject(new Error('Yandex Maps SDK не загрузился'));
          return;
        }
        window.ymaps.ready(() => {
          yandexReady = true;
          resolve();
        });
      };
      script.onerror = () => reject(new Error('Не удалось загрузить Яндекс Карты'));
      document.head.appendChild(script);
    });
  }

  function destroy() {
    if (!map) return;
    if (engine === 'yandex') {
      map.destroy();
    } else {
      map.remove();
    }
    map = null;
    tileLayer = null;
    markerMap.clear();
    tempPinMarker = null;
    searchPinEntries = [];
    selectedSearchIdx = -1;
    currentSelectedId = null;
  }

  async function init(containerId, { center, zoom, yandexApiKey, isDark, onPlaceClick, onMapClick, onMoveEnd }) {
    destroy();
    onPlaceClickCb = onPlaceClick;
    onMapClickCb = onMapClick;
    onMoveEndCb = onMoveEnd;

    const cleanKey = (yandexApiKey || '').trim();
    const cleanSuggestKey = (window.APP_CONFIG?.yandexSuggestApiKey || '').trim();
    if (cleanKey) {
      try {
        await loadYandexScript(cleanKey, cleanSuggestKey);
        engine = 'yandex';
        map = new window.ymaps.Map(containerId, {
          center,
          zoom,
          controls: [],
        }, {
          suppressMapOpenBlock: true,
        });

        map.events.add('click', (e) => {
          const coords = e.get('coords');
          if (coords && onMapClickCb) onMapClickCb(coords[0], coords[1]);
        });

        map.events.add('actionend', () => {
          const c = map.getCenter();
          if (c && onMoveEndCb) onMoveEndCb(c[0], c[1]);
        });

        return { engine: 'yandex' };
      } catch (err) {
        console.warn('Переход на Carto превью из-за ошибки Яндекс Карт:', err);
      }
    }

    // Быстрая превью-карта OpenStreetMap с современной пастельной/тёмной цветокоррекцией
    engine = 'osm';
    map = window.L.map(containerId, {
      center,
      zoom,
      zoomControl: false,
      preferCanvas: true,
      inertiaDeceleration: 2800,
    });

    setDarkTheme(Boolean(isDark));

    map.on('click', (e) => {
      if (onMapClickCb) onMapClickCb(e.latlng.lat, e.latlng.lng);
    });

    map.on('moveend', () => {
      const c = map.getCenter();
      if (onMoveEndCb) onMoveEndCb(c.lat, c.lng);
    });

    return { engine: 'osm' };
  }

  // Быстрая подсветка выбранного пина без пересоздания маркеров
  function setSelected(selectedId) {
    if (currentSelectedId === selectedId) return;
    const prevId = currentSelectedId;
    currentSelectedId = selectedId;

    if (engine === 'osm') {
      [prevId, selectedId].forEach((id) => {
        if (!id) return;
        const entry = markerMap.get(id);
        const domEl = entry?.marker?.getElement()?.querySelector('.map-pin');
        if (domEl) domEl.classList.toggle('selected', id === selectedId);
        if (entry?.marker) entry.marker.setZIndexOffset(id === selectedId ? 1000 : 0);
      });
    } else if (engine === 'yandex') {
      [prevId, selectedId].forEach((id) => {
        if (!id) return;
        const domEl = document.querySelector(`[data-pin-id="${id}"]`);
        if (domEl) domEl.classList.toggle('selected', id === selectedId);
      });
    }
  }

  // Дифференциальный рендер: пересоздаём только реально добавленные/изменённые точки
  function renderPlaces(places, selectedId) {
    if (!map) return;

    const nextIds = new Set(places.map((p) => p.id));

    // Удаляем ушедшие маркеры
    for (const [id, entry] of markerMap.entries()) {
      if (!nextIds.has(id)) {
        if (engine === 'yandex') {
          map.geoObjects.remove(entry.marker);
        } else {
          entry.marker.remove();
        }
        markerMap.delete(id);
      }
    }

    // Добавляем новые или обновляем изменившиеся
    places.forEach((place) => {
      const sig = pinSignature(place);
      const existing = markerMap.get(place.id);
      if (existing && existing.signature === sig) {
        return;
      }

      if (existing) {
        if (engine === 'yandex') map.geoObjects.remove(existing.marker);
        else existing.marker.remove();
        markerMap.delete(place.id);
      }

      const isSel = place.id === selectedId;
      const html = buildPinHtml(place, isSel);

      if (engine === 'yandex') {
        const pid = place.id;
        const layout = window.ymaps.templateLayoutFactory.createClass(html, {
          build: function () {
            layout.superclass.build.call(this);
            const el = this.getParentElement();
            if (!el) return;
            let downX = 0;
            let downY = 0;
            this._onDown = (ev) => {
              const p = ev.touches ? ev.touches[0] : ev;
              downX = p.clientX;
              downY = p.clientY;
            };
            this._onClick = (ev) => {
              const p = ev.changedTouches ? ev.changedTouches[0] : ev;
              const dist = Math.hypot((p?.clientX ?? downX) - downX, (p?.clientY ?? downY) - downY);
              if (dist > 12) return;
              ev.stopPropagation();
              triggerPlaceClick(pid);
            };
            el.addEventListener('pointerdown', this._onDown, { passive: true });
            el.addEventListener('click', this._onClick);
          },
          clear: function () {
            const el = this.getParentElement();
            if (el && this._onClick) {
              el.removeEventListener('pointerdown', this._onDown);
              el.removeEventListener('click', this._onClick);
            }
            layout.superclass.clear.call(this);
          },
        });
        const placemark = new window.ymaps.Placemark(
          [place.lat, place.lng],
          { hintContent: place.name },
          {
            iconLayout: layout,
            iconShape: {
              type: 'Circle',
              coordinates: [0, -24],
              radius: 28,
            },
            zIndex: isSel ? 900 : 500,
          }
        );
        placemark.events.add('click', (e) => {
          e.stopPropagation();
          triggerPlaceClick(pid);
        });
        map.geoObjects.add(placemark);
        markerMap.set(place.id, { marker: placemark, signature: sig });
      } else {
        const icon = window.L.divIcon({
          className: 'leaflet-custom-pin-wrapper',
          html,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });
        const marker = window.L.marker([place.lat, place.lng], {
          icon,
          zIndexOffset: isSel ? 1000 : 0,
        }).addTo(map);
        marker.on('click', (e) => {
          window.L.DomEvent.stopPropagation(e);
          triggerPlaceClick(place.id);
        });
        markerMap.set(place.id, { marker, signature: sig });
      }
    });

    setSelected(selectedId);
  }

  // ---- Временный пин при клике на недобавленное место ----
  function clearTempPin() {
    if (!tempPinMarker || !map) {
      tempPinMarker = null;
      return;
    }
    if (engine === 'yandex') map.geoObjects.remove(tempPinMarker);
    else tempPinMarker.remove();
    tempPinMarker = null;
  }

  function setTempPin(lat, lng) {
    if (!map || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
    clearTempPin();
    const html = `
      <div class="temp-map-pin">
        <div class="temp-map-pin-pulse"></div>
        <div class="temp-map-pin-dot"></div>
      </div>
    `;
    if (engine === 'yandex') {
      const layout = window.ymaps.templateLayoutFactory.createClass(html);
      tempPinMarker = new window.ymaps.Placemark(
        [lat, lng],
        {},
        {
          iconLayout: layout,
          zIndex: 820,
          interactivityModel: 'default#transparent',
        }
      );
      map.geoObjects.add(tempPinMarker);
    } else {
      const icon = window.L.divIcon({
        className: 'leaflet-custom-pin-wrapper',
        html,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
      tempPinMarker = window.L.marker([lat, lng], {
        icon,
        interactive: false,
        zIndexOffset: 820,
      }).addTo(map);
    }
  }

  // ---- Временные пины результатов поиска (филиалы на карте) ----
  function clearSearchPins() {
    if (map && searchPinEntries.length) {
      searchPinEntries.forEach((entry) => {
        if (engine === 'yandex') map.geoObjects.remove(entry.marker);
        else entry.marker.remove();
      });
    }
    searchPinEntries = [];
    selectedSearchIdx = -1;
  }

  function setSelectedSearchPin(index) {
    selectedSearchIdx = index;
    if (engine === 'osm') {
      searchPinEntries.forEach((entry) => {
        const domEl = entry.marker?.getElement()?.querySelector('.search-map-pin');
        if (domEl) domEl.classList.toggle('selected', entry.index === index);
        entry.marker.setZIndexOffset(entry.index === index ? 1100 : 760);
      });
    } else if (engine === 'yandex') {
      document.querySelectorAll('.search-map-pin[data-search-pin-idx]').forEach((domEl) => {
        const idx = Number(domEl.dataset.searchPinIdx);
        domEl.classList.toggle('selected', idx === index);
      });
    }
  }

  function renderSearchPins(items, onClick) {
    clearSearchPins();
    if (!map || !Array.isArray(items) || !items.length) return;

    const triggerSearchPin = (idx) => {
      const now = Date.now();
      if (now - lastSearchPinClickAt < 220) return;
      lastSearchPinClickAt = now;
      setSelectedSearchPin(idx);
      if (onClick) onClick(idx);
    };

    items.forEach((item, idx) => {
      if (!Number.isFinite(item.lat) || !Number.isFinite(item.lng)) return;
      const html = `
        <div class="search-map-pin${idx === selectedSearchIdx ? ' selected' : ''}" data-search-pin-idx="${idx}">
          <div class="search-map-pin-core">${idx + 1}</div>
          <span class="search-map-pin-label">${escapeHtml(item.name)}</span>
        </div>
      `;

      if (engine === 'yandex') {
        const layout = window.ymaps.templateLayoutFactory.createClass(html, {
          build: function () {
            layout.superclass.build.call(this);
            const el = this.getParentElement();
            if (!el) return;
            let downX = 0;
            let downY = 0;
            this._onDown = (ev) => {
              const p = ev.touches ? ev.touches[0] : ev;
              downX = p.clientX;
              downY = p.clientY;
            };
            this._onClick = (ev) => {
              const p = ev.changedTouches ? ev.changedTouches[0] : ev;
              const dist = Math.hypot((p?.clientX ?? downX) - downX, (p?.clientY ?? downY) - downY);
              if (dist > 12) return;
              ev.stopPropagation();
              triggerSearchPin(idx);
            };
            el.addEventListener('pointerdown', this._onDown, { passive: true });
            el.addEventListener('click', this._onClick);
          },
          clear: function () {
            const el = this.getParentElement();
            if (el && this._onClick) {
              el.removeEventListener('pointerdown', this._onDown);
              el.removeEventListener('click', this._onClick);
            }
            layout.superclass.clear.call(this);
          },
        });
        const placemark = new window.ymaps.Placemark(
          [item.lat, item.lng],
          { hintContent: `${item.name}${item.address ? ' — ' + item.address : ''}` },
          {
            iconLayout: layout,
            iconShape: {
              type: 'Circle',
              coordinates: [0, -18],
              radius: 26,
            },
            zIndex: 760,
          }
        );
        placemark.events.add('click', (e) => {
          e.stopPropagation();
          triggerSearchPin(idx);
        });
        map.geoObjects.add(placemark);
        searchPinEntries.push({ marker: placemark, index: idx });
      } else {
        const icon = window.L.divIcon({
          className: 'leaflet-custom-pin-wrapper',
          html,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });
        const marker = window.L.marker([item.lat, item.lng], {
          icon,
          zIndexOffset: 760,
        }).addTo(map);
        marker.on('click', (e) => {
          window.L.DomEvent.stopPropagation(e);
          triggerSearchPin(idx);
        });
        searchPinEntries.push({ marker, index: idx });
      }
    });
  }

  function fitBounds(coordsList) {
    if (!map || !Array.isArray(coordsList)) return;
    const valid = coordsList.filter((c) => Array.isArray(c) && Number.isFinite(c[0]) && Number.isFinite(c[1]));
    if (!valid.length) return;
    if (valid.length === 1) {
      flyTo(valid[0][0], valid[0][1], 16);
      return;
    }
    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLng = Infinity;
    let maxLng = -Infinity;
    valid.forEach(([lat, lng]) => {
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
    });
    if (Math.abs(maxLat - minLat) < 0.0004 && Math.abs(maxLng - minLng) < 0.0004) {
      flyTo((minLat + maxLat) / 2, (minLng + maxLng) / 2, 16);
      return;
    }
    if (engine === 'yandex') {
      map.setBounds(
        [[minLat, minLng], [maxLat, maxLng]],
        { checkZoomRange: true, zoomMargin: [110, 44, 210, 44], duration: 300 }
      ).then(() => {
        if (map.getZoom() > 16) map.setZoom(16, { duration: 150 });
      }).catch(() => {});
    } else {
      map.fitBounds([[minLat, minLng], [maxLat, maxLng]], {
        paddingTopLeft: [36, 110],
        paddingBottomRight: [36, 210],
        maxZoom: 16,
        animate: true,
      });
    }
  }

  function flyTo(lat, lng, zoom = 15) {
    if (!map) return;
    // На десктопе слегка смещаем центр правее, если открыта левая карточка
    const isDesktop = window.innerWidth >= 780;
    if (engine === 'yandex') {
      map.setCenter([lat, lng], zoom, { duration: 280 });
    } else {
      const targetZoom = Math.max(map.getZoom(), zoom);
      if (isDesktop) {
        const pt = map.project([lat, lng], targetZoom);
        pt.x -= 140;
        const shifted = map.unproject(pt, targetZoom);
        map.flyTo(shifted, targetZoom, { duration: 0.35, easeLinearity: 0.35 });
      } else {
        map.flyTo([lat, lng], targetZoom, { duration: 0.35, easeLinearity: 0.35 });
      }
    }
  }

  function getCenter() {
    if (!map) return window.APP_CONFIG.defaultCenter;
    if (engine === 'yandex') return map.getCenter();
    const c = map.getCenter();
    return [c.lat, c.lng];
  }

  function parseCoordsFromQuery(q) {
    // 1. Прямые координаты: "56.8357, 60.5947"
    const direct = q.match(/^\s*(-?\d{1,2}\.\d{3,})[,\s]+(-?\d{1,3}\.\d{3,})\s*$/);
    if (direct) {
      return { lat: parseFloat(direct[1]), lng: parseFloat(direct[2]), label: 'Координаты' };
    }
    // 2. Ссылка Яндекс Карт (?ll=60.59,56.83 или pt=60.59,56.83 или whatshere[point]=60.59,56.83)
    const yaMatch = q.match(/(?:pt|ll|point%5D|point\])=([0-9.-]+)(?:%2C|,)([0-9.-]+)/i);
    if (yaMatch) {
      return { lat: parseFloat(yaMatch[2]), lng: parseFloat(yaMatch[1]), label: 'Точка из Яндекс Карт' };
    }
    // 3. Ссылка 2ГИС (/geo/60.59,56.83 или m=60.59%2C56.83)
    const gisMatch = q.match(/(?:geo\/|m=)([0-9.-]+)(?:%2C|,)([0-9.-]+)/i);
    if (gisMatch) {
      return { lat: parseFloat(gisMatch[2]), lng: parseFloat(gisMatch[1]), label: 'Точка из 2ГИС' };
    }
    return null;
  }

  function dedupeSearchItems(items) {
    const seen = new Set();
    const out = [];
    for (const item of items) {
      if (!item || !Number.isFinite(item.lat) || !Number.isFinite(item.lng)) continue;
      const key = `${(item.name || '').toLowerCase().trim()}|${item.lat.toFixed(3)}|${item.lng.toFixed(3)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
    return out;
  }

  function isInsideBbox(lat, lng, box) {
    return lat >= box.minLat && lat <= box.maxLat && lng >= box.minLng && lng <= box.maxLng;
  }

  function getSearchBbox() {
    const [cLat, cLng] = getCenter();
    // Строго в пределах текущего города и ближайшего пригорода (~45x40 км вокруг центра карты)
    return {
      cLat,
      cLng,
      minLng: cLng - 0.36,
      minLat: cLat - 0.24,
      maxLng: cLng + 0.36,
      maxLat: cLat + 0.24,
    };
  }

  function guessCategoryFromYandex(tags = [], subtitle = '', title = '') {
    const hay = `${tags.join(' ')} ${subtitle} ${title}`.toLowerCase();
    if (/фастфуд|быстрое питание|быстрого питания|бургер|шаурм|шаверм|донер|хот-?дог|кебаб|додо|kfc|rostic|ростикс|вкусно\s*[—–-]\s*и\s*точка|бургер\s*кинг|burger|shawarma|fast[\s_-]?food|kebab|street\s*food|стритфуд|чебурек/.test(hay)) return 'fastfood';
    if (/кофейн|coffee|пекарн|кондитер|bakery/.test(hay)) return 'coffee';
    if (/бар|паб|винотек|рюмочн|коктейл|пивн|винн|лаунж|кальян|bar|pub|wine|lounge/.test(hay)) return 'bar';
    if (/ресторан|кафе|пицц|суши|бистро|гастро|питани|restaurant|cafe/.test(hay)) return 'food';
    if (/парк|сквер|набережн|сад|лес|озер|пруд|park|garden|beach/.test(hay)) return 'walk';
    if (/кино|театр|музей|выставк|галере|квест|концерт|клуб|боулинг|cinema|theatre|museum/.test(hay)) return 'fun';
    return 'other';
  }

  async function searchYandexSuggest(q, suggestKey) {
    if (!suggestKey) return [];
    const box = getSearchBbox();
    const bboxStr = `${box.minLng.toFixed(4)},${box.minLat.toFixed(4)}~${box.maxLng.toFixed(4)},${box.maxLat.toFixed(4)}`;
    // Прямой Яндекс Геосаджест (types=biz,geo + strict_bounds=1):
    // находит все кафе, рестораны, кофейни и адреса строго внутри Екатеринбурга / текущей области карты!
    const url =
      `https://suggest-maps.yandex.ru/v1/suggest` +
      `?apikey=${encodeURIComponent(suggestKey)}` +
      `&text=${encodeURIComponent(q)}` +
      `&lang=ru&results=10&types=biz,geo` +
      `&bbox=${encodeURIComponent(bboxStr)}&strict_bounds=1` +
      `&attrs=uri&print_address=1`;

    const resp = await fetch(url);
    if (!resp.ok) return [];
    const data = await resp.json();

    return (data.results || []).map((r) => {
      const title = r.title?.text || q;
      const subtitle = r.subtitle?.text || '';
      const formatted = r.address?.formatted_address || '';
      const cleanFormatted = formatted
        .replace(/^Россия,\s*/i, '')
        .replace(/^Свердловская область,\s*/i, '')
        .replace(/^Екатеринбург,\s*/i, '')
        .trim();
      const displaySub = subtitle || cleanFormatted || formatted;
      const tags = r.tags || [];
      const isBiz = tags.includes('business');

      return {
        name: title,
        address: displaySub,
        cleanAddress: cleanFormatted || subtitle || formatted,
        fullAddress: formatted || title,
        uri: r.uri || '',
        category: guessCategoryFromYandex(tags, subtitle, title),
        lat: null,
        lng: null,
        priority: isBiz ? 5 : 3,
      };
    });
  }

  function fetchJsonp(url) {
    return new Promise((resolve, reject) => {
      const cbName = '__ymCb_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
      const script = document.createElement('script');
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error('JSONP timeout'));
      }, 6000);
      function cleanup() {
        clearTimeout(timer);
        delete window[cbName];
        script.remove();
      }
      window[cbName] = (data) => {
        cleanup();
        resolve(data);
      };
      script.onerror = () => {
        cleanup();
        reject(new Error('JSONP error'));
      };
      script.src = `${url}&callback=${cbName}`;
      document.head.appendChild(script);
    });
  }

  async function geocodeYandex(queryOrUri, geocoderKey, { isUri = false } = {}) {
    if (!geocoderKey) return null;
    const cacheKey = `ygeo:${isUri ? 'uri' : 'q'}:${queryOrUri}`;
    if (geocodeCache.has(cacheKey)) return geocodeCache.get(cacheKey);
    const box = getSearchBbox();
    const bboxStr = `${box.minLng.toFixed(4)},${box.minLat.toFixed(4)}~${box.maxLng.toFixed(4)},${box.maxLat.toFixed(4)}`;
    const param = isUri
      ? `uri=${encodeURIComponent(queryOrUri)}`
      : `geocode=${encodeURIComponent(queryOrUri)}&bbox=${encodeURIComponent(bboxStr)}&rspn=1`;
    const url = `https://geocode-maps.yandex.ru/1.x/?apikey=${encodeURIComponent(geocoderKey)}&${param}&format=json&results=1&lang=ru_RU`;

    let data = null;
    try {
      const resp = await fetch(url);
      if (resp.ok) data = await resp.json();
    } catch (_) {
      try {
        data = await fetchJsonp(url);
      } catch (_) {}
    }
    if (!data) return null;
    const member = data?.response?.GeoObjectCollection?.featureMember?.[0]?.GeoObject;
    if (!member) return null;
    const pos = member.Point?.pos;
    if (!pos) return null;
    const [lng, lat] = pos.split(' ').map(Number);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    const shortAddr = member.name || member.metaDataProperty?.GeocoderMetaData?.text || '';
    const res = { lat, lng, address: shortAddr };
    geocodeCache.set(cacheKey, res);
    return res;
  }

  async function resolveSearchItem(item, { yandexGeocoderApiKey = '' } = {}) {
    if (Number.isFinite(item.lat) && Number.isFinite(item.lng)) {
      return item;
    }

    const gKey = (yandexGeocoderApiKey || window.APP_CONFIG?.yandexGeocoderApiKey || '').trim();
    if (gKey) {
      if (item.uri) {
        try {
          const hit = await geocodeYandex(item.uri, gKey, { isUri: true });
          if (hit) {
            return {
              ...item,
              lat: hit.lat,
              lng: hit.lng,
              address: item.address || hit.address,
            };
          }
        } catch (e) {
          console.warn('Geocode by URI failed:', e);
        }
      }
      try {
        const hit = await geocodeYandex(item.fullAddress || item.address || item.name, gKey, { isUri: false });
        if (hit) {
          return { ...item, lat: hit.lat, lng: hit.lng };
        }
      } catch (e) {
        console.warn('Geocode by address failed:', e);
      }
    }

    // Фоллбэк координат, если геокодер Яндекса временно недоступен
    const fallback = await searchPhoton(item.fullAddress || item.address || item.name, true);
    if (fallback.length) {
      return { ...item, lat: fallback[0].lat, lng: fallback[0].lng };
    }
    const [cLat, cLng] = getCenter();
    return { ...item, lat: cLat, lng: cLng };
  }

  async function searchPhoton(q, bounded = true) {
    const { cLat, cLng, minLng, minLat, maxLng, maxLat } = getSearchBbox();
    const bboxParam = bounded ? `&bbox=${minLng.toFixed(4)},${minLat.toFixed(4)},${maxLng.toFixed(4)},${maxLat.toFixed(4)}` : '';
    const url = `https://photon.komoot.io/api/?lat=${cLat.toFixed(4)}&lon=${cLng.toFixed(4)}${bboxParam}&limit=10&q=${encodeURIComponent(q)}`;
    const resp = await fetch(url);
    if (!resp.ok) return [];
    const data = await resp.json();
    return (data.features || []).map((f) => {
      const [lng, lat] = f.geometry?.coordinates || [];
      const p = f.properties || {};
      const streetLine = [p.street, p.housenumber].filter(Boolean).join(', ');
      const title = p.name || streetLine || q;
      const subParts = [];
      if (p.name && streetLine) subParts.push(streetLine);
      if (p.city && p.city !== title) subParts.push(p.city);
      const isPoi = Boolean(p.osm_key && ['amenity', 'shop', 'tourism', 'leisure', 'historic', 'building'].includes(p.osm_key) && p.name);
      return {
        name: title,
        address: subParts.join(', ') || p.state || '',
        lat: Number(lat),
        lng: Number(lng),
        priority: isPoi ? 2 : 1,
      };
    });
  }

  async function searchNominatim(q, bounded = true) {
    const { minLng, minLat, maxLng, maxLat } = getSearchBbox();
    const viewbox = `${minLng.toFixed(4)},${maxLat.toFixed(4)},${maxLng.toFixed(4)},${minLat.toFixed(4)}`;
    const boundParam = bounded ? `&viewbox=${encodeURIComponent(viewbox)}&bounded=1` : `&viewbox=${encodeURIComponent(viewbox)}`;
    const url = `https://nominatim.openstreetmap.org/search?format=json&accept-language=ru&addressdetails=1&limit=6${boundParam}&q=${encodeURIComponent(q)}`;
    const resp = await fetch(url);
    if (!resp.ok) return [];
    const data = await resp.json();
    return data.map((item) => {
      const a = item.address || {};
      const streetLine = [a.road || a.pedestrian, a.house_number].filter(Boolean).join(', ');
      const parts = (item.display_name || '').split(',').map((s) => s.trim());
      const title = item.name || streetLine || parts[0] || q;
      const sub = [streetLine && streetLine !== title ? streetLine : '', a.city || a.town || ''].filter(Boolean).join(', ') || parts.slice(1, 3).join(', ');
      const isPoi = Boolean(item.class && ['amenity', 'shop', 'tourism', 'leisure', 'historic'].includes(item.class));
      return {
        name: title,
        address: sub,
        lat: parseFloat(item.lat),
        lng: parseFloat(item.lon),
        priority: isPoi ? 2 : 1,
      };
    });
  }

  async function search(query, { yandexSuggestApiKey = '', yandexGeocoderApiKey = '' } = {}) {
    const q = (query || '').trim();
    if (!q) return [];

    // 1. Вставленные координаты или ссылка из Яндекс Карт / 2ГИС
    const parsed = parseCoordsFromQuery(q);
    if (parsed) {
      const addr = await reverseGeocode(parsed.lat, parsed.lng);
      return [{
        name: addr || parsed.label,
        address: `${parsed.label} · ${parsed.lat.toFixed(5)}, ${parsed.lng.toFixed(5)}`,
        lat: parsed.lat,
        lng: parsed.lng,
      }];
    }

    const suggestKey = (yandexSuggestApiKey || window.APP_CONFIG?.yandexSuggestApiKey || '').trim();
    const geocoderKey = (yandexGeocoderApiKey || window.APP_CONFIG?.yandexGeocoderApiKey || '').trim();
    const box = getSearchBbox();
    const cacheKey = `${suggestKey ? 'ysug' : 'osm'}:${box.cLat.toFixed(2)},${box.cLng.toFixed(2)}:${q.toLowerCase()}`;
    if (geocodeCache.has(cacheKey)) return geocodeCache.get(cacheKey);

    let items = [];

    // 2. Главный поиск: Яндекс Геосаджест (все заведения и адреса строго в пределах Екатеринбурга)
    if (suggestKey) {
      try {
        const yaItems = await searchYandexSuggest(q, suggestKey);
        if (yaItems.length) {
          // Поднимаем заведения (бизнесы) чуть выше голых улиц, сохраняя релевантность Яндекса
          items = yaItems.slice(0, 8);
        }
      } catch (e) {
        console.warn('Ошибка Яндекс Геосаджеста:', e);
      }
    }

    // 3. Запасной поиск (только если Яндекс Геосаджест ничего не вернул или недоступен)
    if (!items.length) {
      const [phRes, nomRes] = await Promise.allSettled([
        searchPhoton(q, true),
        searchNominatim(q, true),
      ]);
      const combined = [
        ...(phRes.status === 'fulfilled' ? phRes.value.filter((i) => isInsideBbox(i.lat, i.lng, box)) : []),
        ...(nomRes.status === 'fulfilled' ? nomRes.value.filter((i) => isInsideBbox(i.lat, i.lng, box)) : []),
      ];
      combined.sort((a, b) => (b.priority || 0) - (a.priority || 0));
      items = dedupeSearchItems(combined).slice(0, 8);
    }

    geocodeCache.set(cacheKey, items);
    return items;
  }

  async function reverseGeocode(lat, lng) {
    const key = `rev:${lat.toFixed(4)},${lng.toFixed(4)}`;
    if (geocodeCache.has(key)) return geocodeCache.get(key);

    let addr = '';
    const gKey = (window.APP_CONFIG?.yandexGeocoderApiKey || '').trim();
    if (gKey) {
      try {
        const url = `https://geocode-maps.yandex.ru/1.x/?apikey=${encodeURIComponent(gKey)}&geocode=${lng.toFixed(6)},${lat.toFixed(6)}&format=json&results=1&lang=ru_RU`;
        const resp = await fetch(url);
        if (resp.ok) {
          const data = await resp.json();
          const member = data?.response?.GeoObjectCollection?.featureMember?.[0]?.GeoObject;
          if (member) addr = member.name || member.metaDataProperty?.GeocoderMetaData?.text || '';
        }
      } catch (_) {}
    }

    if (!addr) {
      try {
        const url = `https://nominatim.openstreetmap.org/reverse?format=json&accept-language=ru&lat=${lat}&lon=${lng}`;
        const resp = await fetch(url);
        if (resp.ok) {
          const data = await resp.json();
          const a = data.address || {};
          const street = a.road || a.pedestrian || a.park || a.suburb || '';
          const house = a.house_number ? `, ${a.house_number}` : '';
          addr = street ? `${street}${house}` : (data.display_name || '').split(',').slice(0, 2).join(', ');
        }
      } catch (_) {}
    }

    geocodeCache.set(key, addr);
    return addr;
  }

  function guessCategoryFromOsmTags(tags = {}) {
    const amenity = (tags.amenity || '').toLowerCase();
    const cuisine = (tags.cuisine || '').toLowerCase();
    const shop = (tags.shop || '').toLowerCase();
    const leisure = (tags.leisure || '').toLowerCase();
    const tourism = (tags.tourism || '').toLowerCase();
    const name = (tags.name || '').toLowerCase();
    if (amenity === 'fast_food' || /burger|kebab|shawarma|fast_food/.test(cuisine)) return 'fastfood';
    if (amenity === 'cafe' && /coffee|коф|пекар|кондитер/.test(cuisine + ' ' + name)) return 'coffee';
    if (shop === 'bakery' || shop === 'pastry' || shop === 'coffee') return 'coffee';
    if (['bar', 'pub', 'biergarten', 'nightclub'].includes(amenity)) return 'bar';
    if (['restaurant', 'cafe', 'food_court'].includes(amenity)) return 'food';
    if (['park', 'garden', 'nature_reserve', 'beach'].includes(leisure)) return 'walk';
    if (['cinema', 'theatre', 'arts_centre'].includes(amenity) || ['museum', 'gallery', 'attraction', 'viewpoint'].includes(tourism) || ['bowling_alley', 'escape_game', 'amusement_arcade'].includes(leisure)) return 'fun';
    return guessCategoryFromYandex([], `${amenity} ${cuisine} ${shop} ${leisure} ${tourism}`, name);
  }

  async function searchOverpassNearby(lat, lng, radius = 45) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2600);
    try {
      const ql =
        `[out:json][timeout:4];(` +
        `node(around:${radius},${lat.toFixed(6)},${lng.toFixed(6)})["name"]["amenity"];` +
        `node(around:${radius},${lat.toFixed(6)},${lng.toFixed(6)})["name"]["shop"];` +
        `node(around:${radius},${lat.toFixed(6)},${lng.toFixed(6)})["name"]["tourism"];` +
        `node(around:${radius},${lat.toFixed(6)},${lng.toFixed(6)})["name"]["leisure"];` +
        `way(around:${radius},${lat.toFixed(6)},${lng.toFixed(6)})["name"]["amenity"];` +
        `way(around:${radius},${lat.toFixed(6)},${lng.toFixed(6)})["name"]["leisure"];` +
        `);out center 10;`;
      const resp = await fetch(`https://overpass-api.de/api/interpreter?data=${encodeURIComponent(ql)}`, {
        signal: controller.signal,
      });
      if (!resp.ok) return [];
      const data = await resp.json();
      const out = [];
      for (const el of data.elements || []) {
        const tags = el.tags || {};
        const name = (tags.name || '').trim();
        if (!name) continue;
        const pLat = el.lat ?? el.center?.lat;
        const pLng = el.lon ?? el.center?.lon;
        if (!Number.isFinite(pLat) || !Number.isFinite(pLng)) continue;
        const cat = guessCategoryFromOsmTags(tags);
        // Отдаём приоритет гастро/досугу/прогулкам перед обычными бытовыми магазинами
        const priority = cat !== 'other' ? 4 : (tags.amenity || tags.tourism || tags.leisure ? 2 : 1);
        const dist = Math.hypot((pLat - lat) * 111000, (pLng - lng) * 60000);
        out.push({
          name,
          subtitle: tags.cuisine || tags.amenity || tags.tourism || tags.leisure || tags.shop || '',
          address: [tags['addr:street'], tags['addr:housenumber']].filter(Boolean).join(', '),
          lat: pLat,
          lng: pLng,
          category: cat,
          priority,
          dist,
          source: 'osm',
        });
      }
      out.sort((a, b) => (b.priority - a.priority) || (a.dist - b.dist));
      return out.slice(0, 6);
    } catch (_) {
      return [];
    } finally {
      clearTimeout(timer);
    }
  }

  async function searchYandexBusinessesNear(lat, lng, addressHint, suggestKey) {
    if (!suggestKey || !addressHint) return [];
    const cleanQ = addressHint
      .replace(/^Россия,\s*/i, '')
      .replace(/^Свердловская область,\s*/i, '')
      .replace(/^Екатеринбург,\s*/i, '')
      .trim();
    if (!cleanQ) return [];
    // Узкий bbox (~160x160м вокруг клика), чтобы получить заведения именно в этом доме/рядом
    const dLng = 0.0022;
    const dLat = 0.0014;
    const bboxStr = `${(lng - dLng).toFixed(5)},${(lat - dLat).toFixed(5)}~${(lng + dLng).toFixed(5)},${(lat + dLat).toFixed(5)}`;
    const url =
      `https://suggest-maps.yandex.ru/v1/suggest` +
      `?apikey=${encodeURIComponent(suggestKey)}` +
      `&text=${encodeURIComponent(cleanQ)}` +
      `&lang=ru&results=6&types=biz` +
      `&bbox=${encodeURIComponent(bboxStr)}&strict_bounds=1` +
      `&attrs=uri&print_address=1`;
    try {
      const resp = await fetch(url);
      if (!resp.ok) return [];
      const data = await resp.json();
      return (data.results || []).map((r) => {
        const title = r.title?.text || '';
        const subtitle = r.subtitle?.text || '';
        const formatted = r.address?.formatted_address || '';
        const cleanFormatted = formatted
          .replace(/^Россия,\s*/i, '')
          .replace(/^Свердловская область,\s*/i, '')
          .replace(/^Екатеринбург,\s*/i, '')
          .trim();
        const tags = r.tags || [];
        return {
          name: title,
          subtitle,
          address: cleanFormatted || addressHint,
          fullAddress: formatted || addressHint,
          uri: r.uri || '',
          category: guessCategoryFromYandex(tags, subtitle, title),
          lat,
          lng,
          priority: 5,
          source: 'yandex',
        };
      }).filter((x) => x.name);
    } catch (_) {
      return [];
    }
  }

  async function findNearbyPlaces(lat, lng, { yandexSuggestApiKey = '' } = {}) {
    const cacheKey = `near:${lat.toFixed(4)},${lng.toFixed(4)}`;
    if (geocodeCache.has(cacheKey)) return geocodeCache.get(cacheKey);

    const suggestKey = (yandexSuggestApiKey || window.APP_CONFIG?.yandexSuggestApiKey || '').trim();
    const [addr, osmList] = await Promise.all([
      reverseGeocode(lat, lng),
      searchOverpassNearby(lat, lng, 48),
    ]);

    const yaList = addr ? await searchYandexBusinessesNear(lat, lng, addr, suggestKey) : [];

    // Объединяем: сначала Яндекс (обычно самые актуальные заведения в этом доме), затем OSM
    const merged = [];
    const seenNames = new Set();
    const pushUnique = (item) => {
      const norm = (item.name || '').toLowerCase().replace(/[«»"']/g, '').trim();
      if (!norm || seenNames.has(norm)) return;
      seenNames.add(norm);
      merged.push({
        ...item,
        address: item.address || addr || '',
      });
    };

    // Сортируем: гастро/досуг выше прочего
    const rankItem = (it) => (it.category !== 'other' ? 10 : 0) + (it.source === 'yandex' ? 2 : 0);
    [...yaList, ...osmList]
      .sort((a, b) => rankItem(b) - rankItem(a))
      .forEach(pushUnique);

    const result = {
      address: addr || '',
      places: merged.slice(0, 5),
    };
    geocodeCache.set(cacheKey, result);
    return result;
  }

  function getEngine() {
    return engine;
  }

  return {
    init,
    renderPlaces,
    setSelected,
    setCurrentPartner,
    setDarkTheme,
    setTempPin,
    clearTempPin,
    renderSearchPins,
    setSelectedSearchPin,
    clearSearchPins,
    fitBounds,
    flyTo,
    getCenter,
    search,
    resolveSearchItem,
    reverseGeocode,
    findNearbyPlaces,
    getEngine,
    getCategorySvg,
  };
})();
