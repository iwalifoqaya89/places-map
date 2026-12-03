// Быстрый адаптер карты:
// - Основной движок: Яндекс Карты JS API 2.1 (при указании ключа)
// - Превью без ключа: Carto Voyager / Dark Matter через Leaflet (минималистично и быстро)
// - Оптимизация: дифференциальное обновление маркеров (без пересоздания всей карты при кликах)

window.MapAdapter = (() => {
  let engine = 'osm'; // 'yandex' | 'osm'
  let map = null;
  let tileLayer = null;
  let markerMap = new Map(); // id -> { marker, signature }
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
    walk: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22v-7"/><path d="M7 15h10l-3.5-6h2L12 3 8.5 9h2L7 15Z"/></svg>`,
    fun: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 4v16M17 4v16M2 12h20"/></svg>`,
    trip: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9L18 10l-2-4H8L6 10l-2.5 1.1C2.7 11.3 2 12.1 2 13v3c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/></svg>`,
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

  function getAvgRating(place) {
    const ratings = Object.values(place.reviews || {})
      .map((r) => Number(r?.rating || 0))
      .filter((v) => v > 0);
    if (!ratings.length) return null;
    const avg = ratings.reduce((a, b) => a + b, 0) / ratings.length;
    return Number.isInteger(avg) ? String(avg) : avg.toFixed(1);
  }

  function pinSignature(place) {
    return `${place.lat}|${place.lng}|${place.status}|${place.category}|${place.name}|${getAvgRating(place) || ''}`;
  }

  function buildPinHtml(place, isSelected) {
    const svg = getCategorySvg(place.category);
    const avg = getAvgRating(place);
    const ratingHtml = avg ? `<span class="map-pin-rating">★${avg}</span>` : '';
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

  function loadYandexScript(apiKey) {
    return new Promise((resolve, reject) => {
      if (window.ymaps && yandexReady) {
        resolve();
        return;
      }
      const existing = document.querySelector('script[data-ymaps-sdk]');
      if (existing) existing.remove();

      const script = document.createElement('script');
      script.dataset.ymapsSdk = 'true';
      script.src = `https://api-maps.yandex.ru/2.1/?apikey=${encodeURIComponent(apiKey)}&lang=ru_RU`;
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
    currentSelectedId = null;
  }

  async function init(containerId, { center, zoom, yandexApiKey, isDark, onPlaceClick, onMapClick, onMoveEnd }) {
    destroy();
    onPlaceClickCb = onPlaceClick;
    onMapClickCb = onMapClick;
    onMoveEndCb = onMoveEnd;

    const cleanKey = (yandexApiKey || '').trim();
    if (cleanKey) {
      try {
        await loadYandexScript(cleanKey);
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
        const layout = window.ymaps.templateLayoutFactory.createClass(html);
        const placemark = new window.ymaps.Placemark(
          [place.lat, place.lng],
          { hintContent: place.name },
          {
            iconLayout: layout,
            iconShape: { type: 'Rectangle', coordinates: [[-22, -46], [22, 4]] },
          }
        );
        placemark.events.add('click', (e) => {
          e.stopPropagation();
          if (onPlaceClickCb) onPlaceClickCb(place.id);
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
          if (onPlaceClickCb) onPlaceClickCb(place.id);
        });
        markerMap.set(place.id, { marker, signature: sig });
      }
    });

    setSelected(selectedId);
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

  async function search(query) {
    const q = (query || '').trim();
    if (!q) return [];

    const cacheKey = `${engine}:s:${q.toLowerCase()}`;
    if (geocodeCache.has(cacheKey)) return geocodeCache.get(cacheKey);

    let items = [];
    if (engine === 'yandex' && window.ymaps) {
      try {
        const bounds = map.getBounds();
        const res = await window.ymaps.geocode(q, { boundedBy: bounds, results: 6 });
        res.geoObjects.each((obj) => {
          const coords = obj.geometry.getCoordinates();
          items.push({
            name: obj.properties.get('name') || q,
            address: obj.properties.get('text') || obj.properties.get('description') || '',
            lat: coords[0],
            lng: coords[1],
          });
        });
      } catch (e) {
        console.warn('Яндекс Геокодер недоступен, используем фоллбэк поиска:', e);
      }
    }

    if (!items.length) {
      try {
        const [cLat, cLng] = getCenter();
        const viewbox = `${cLng - 0.35},${cLat + 0.25},${cLng + 0.35},${cLat - 0.25}`;
        const url = `https://nominatim.openstreetmap.org/search?format=json&accept-language=ru&limit=6&viewbox=${encodeURIComponent(viewbox)}&q=${encodeURIComponent(q)}`;
        const resp = await fetch(url);
        if (resp.ok) {
          const data = await resp.json();
          items = data.map((item) => {
            const parts = (item.display_name || '').split(',').map((s) => s.trim());
            return {
              name: item.name || parts[0] || q,
              address: parts.slice(0, 3).join(', '),
              lat: parseFloat(item.lat),
              lng: parseFloat(item.lon),
            };
          });
        }
      } catch (e) {
        console.warn('Ошибка поиска Nominatim:', e);
      }
    }

    geocodeCache.set(cacheKey, items);
    return items;
  }

  async function reverseGeocode(lat, lng) {
    const key = `${engine}:r:${lat.toFixed(4)},${lng.toFixed(4)}`;
    if (geocodeCache.has(key)) return geocodeCache.get(key);

    let addr = '';
    if (engine === 'yandex' && window.ymaps) {
      try {
        const res = await window.ymaps.geocode([lat, lng], { results: 1 });
        const first = res.geoObjects.get(0);
        if (first) addr = first.properties.get('name') || first.properties.get('text') || '';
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

  function getEngine() {
    return engine;
  }

  return {
    init,
    renderPlaces,
    setSelected,
    setDarkTheme,
    flyTo,
    getCenter,
    search,
    reverseGeocode,
    getEngine,
    getCategorySvg,
  };
})();
