// Слой хранения и мгновенной синхронизации:
// 1. Supabase Postgres + Realtime (для двух телефонов в Telegram)
// 2. LocalStorage + BroadcastChannel (для мгновенного локального превью в двух вкладках)

window.PlacesStorage = (() => {
  const LS_PLACES_KEY = 'couple_places_map_v2';
  const LS_PREFS_KEY = 'couple_places_prefs_v2';
  const LS_STATE_KEY = 'couple_places_state_v1';

  let mode = 'local'; // 'supabase' | 'local'
  let sb = null;
  let bc = null;
  let listeners = [];
  let stateListeners = [];

  const DEMO_PLACES = [
    {
      id: 'demo-engels',
      name: 'Кофейня «Энгельс»',
      address: 'ул. Малышева, 21/4',
      lat: 56.8348,
      lng: 60.5912,
      status: 'loved',
      category: 'coffee',
      createdBy: 'partner1',
      createdAt: '2026-11-28T10:15:00Z',
      reviews: {
        partner1: { rating: 5, note: 'Вафли с лососем и раф просто топ! Утром уютнее всего.' },
        partner2: { rating: 5, note: 'Обожаю это место, надо вернуться на завтрак в субботу.' },
      },
    },
    {
      id: 'demo-gruzin',
      name: 'Большой грузинский',
      address: 'Олимпийская набережная, 7',
      lat: 56.8466,
      lng: 60.5959,
      status: 'wishlist',
      category: 'food',
      createdBy: 'partner2',
      createdAt: '2026-12-01T18:20:00Z',
      reviews: {
        partner2: { rating: 0, note: 'Все хвалят хинкали и вид на воду — давай сходим вечером!' },
      },
    },
    {
      id: 'demo-plotinka',
      name: 'Набережная Исети и Плотинка',
      address: 'Исторический сквер',
      lat: 56.8378,
      lng: 60.6054,
      status: 'loved',
      category: 'walk',
      createdBy: 'partner1',
      createdAt: '2026-11-20T16:40:00Z',
      reviews: {
        partner1: { rating: 5, note: 'Классный маршрут на закате с кофе навынос.' },
        partner2: { rating: 5, note: 'Очень красиво вечером, когда включают подсветку.' },
      },
    },
    {
      id: 'demo-dendro',
      name: 'Дендрологический парк',
      address: 'ул. 8 Марта, 37А',
      lat: 56.8278,
      lng: 60.6052,
      status: 'wishlist',
      category: 'walk',
      createdBy: 'partner1',
      createdAt: '2026-12-02T12:10:00Z',
      reviews: {
        partner1: { rating: 0, note: 'Погулять в тёплый выходной и поснимать портреты.' },
      },
    },
    {
      id: 'demo-test-nope',
      name: 'Шумный фудкорт в центре',
      address: 'пр. Ленина, 25',
      lat: 56.8404,
      lng: 60.5876,
      status: 'disliked',
      category: 'food',
      createdBy: 'partner2',
      createdAt: '2026-11-15T19:00:00Z',
      reviews: {
        partner1: { rating: 2, note: 'Слишком шумно и долго ждали заказ.' },
        partner2: { rating: 2, note: 'Неуютно, сюда больше не пойдём.' },
      },
    },
  ];

  function loadPrefs() {
    try {
      return JSON.parse(localStorage.getItem(LS_PREFS_KEY) || '{}');
    } catch (_) {
      return {};
    }
  }

  function savePrefs(patch) {
    const next = { ...loadPrefs(), ...patch };
    localStorage.setItem(LS_PREFS_KEY, JSON.stringify(next));
    return next;
  }

  function emitChange(places, meta = null) {
    listeners.forEach((fn) => fn(places, meta));
  }

  function readLocalPlaces() {
    try {
      const raw = localStorage.getItem(LS_PLACES_KEY);
      if (!raw) {
        localStorage.setItem(LS_PLACES_KEY, JSON.stringify(DEMO_PLACES));
        return structuredClone(DEMO_PLACES);
      }
      return JSON.parse(raw);
    } catch (_) {
      return structuredClone(DEMO_PLACES);
    }
  }

  function writeLocalPlaces(places, broadcastMeta = null) {
    localStorage.setItem(LS_PLACES_KEY, JSON.stringify(places));
    if (bc) {
      bc.postMessage({ type: 'places_updated', places, meta: broadcastMeta });
    }
  }

  function normalizeRow(row) {
    return {
      id: row.id,
      name: row.name,
      address: row.address || '',
      lat: Number(row.lat),
      lng: Number(row.lng),
      status: row.status || 'wishlist',
      category: row.category || 'other',
      createdBy: row.created_by || row.createdBy || 'partner1',
      createdAt: row.created_at || row.createdAt || new Date().toISOString(),
      reviews: row.reviews || {},
      reactions: row.reactions || {},
      comments: Array.isArray(row.comments) ? row.comments : [],
      photos: Array.isArray(row.photos) ? row.photos : [],
      favorites: Array.isArray(row.favorites) ? row.favorites : [],
    };
  }

  async function init() {
    const cfg = window.APP_CONFIG || {};
    if (cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase) {
      mode = 'supabase';
      sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);

      sb.channel('couple-places-live')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'places' }, async (payload) => {
          const fresh = await getAll();
          const action = payload.eventType === 'INSERT' ? 'add' : payload.eventType === 'UPDATE' ? 'review' : 'delete';
          emitChange(fresh, {
            source: 'realtime',
            eventType: payload.eventType,
            action,
            placeName: payload.new?.name || payload.old?.name || '',
            actorId: payload.new?.created_by || null,
          });
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'couple_state' }, (payload) => {
          if (payload.new?.key) {
            stateListeners.forEach((fn) => fn(payload.new.key, payload.new.value || {}));
          }
        })
        .subscribe();

      return { mode };
    }

    mode = 'local';
    if ('BroadcastChannel' in window) {
      bc = new BroadcastChannel('couple_places_channel_v2');
      bc.onmessage = (e) => {
        if (e.data?.type === 'places_updated') {
          emitChange(e.data.places, { source: 'broadcast', ...(e.data.meta || {}) });
        } else if (e.data?.type === 'couple_state_updated') {
          stateListeners.forEach((fn) => fn(e.data.key, e.data.value || {}));
        }
      };
    }

    window.addEventListener('storage', (e) => {
      if (e.key === LS_PLACES_KEY) {
        emitChange(readLocalPlaces(), { source: 'storage' });
      }
    });

    return { mode };
  }

  async function getAll() {
    if (mode === 'supabase' && sb) {
      const { data, error } = await sb
        .from('places')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) {
        console.error('Supabase getAll error:', error);
        return [];
      }
      return (data || []).map(normalizeRow);
    }
    return readLocalPlaces();
  }

  async function upsertPlace(place, meta = {}) {
    if (mode === 'supabase' && sb) {
      const payload = {
        id: place.id,
        name: place.name,
        address: place.address || '',
        lat: place.lat,
        lng: place.lng,
        status: place.status,
        category: place.category,
        created_by: place.createdBy,
        created_at: place.createdAt,
        reviews: place.reviews || {},
        reactions: place.reactions || {},
        comments: Array.isArray(place.comments) ? place.comments : [],
        photos: Array.isArray(place.photos) ? place.photos : [],
        favorites: Array.isArray(place.favorites) ? place.favorites : [],
      };
      const { error } = await sb.from('places').upsert(payload);
      if (error) throw error;
      return null;
    }

    const list = readLocalPlaces();
    const idx = list.findIndex((p) => p.id === place.id);
    if (idx >= 0) list[idx] = place;
    else list.unshift(place);
    writeLocalPlaces(list, meta);
    return list;
  }

  async function deletePlace(id, meta = {}) {
    if (mode === 'supabase' && sb) {
      const { error } = await sb.from('places').delete().eq('id', id);
      if (error) throw error;
      return null;
    }

    const list = readLocalPlaces().filter((p) => p.id !== id);
    writeLocalPlaces(list, meta);
    return list;
  }

  async function resetDemo() {
    const fresh = structuredClone(DEMO_PLACES);
    if (mode === 'supabase' && sb) {
      const rows = fresh.map((p) => ({
        id: p.id,
        name: p.name,
        address: p.address || '',
        lat: p.lat,
        lng: p.lng,
        status: p.status,
        category: p.category,
        created_by: p.createdBy,
        created_at: p.createdAt,
        reviews: p.reviews || {},
        reactions: p.reactions || {},
        comments: p.comments || [],
        photos: p.photos || [],
        favorites: p.favorites || [],
      }));
      await sb.from('places').upsert(rows);
      return await getAll();
    }
    writeLocalPlaces(fresh, { action: 'reset' });
    return fresh;
  }

  async function clearAll() {
    if (mode === 'supabase' && sb) {
      await sb.from('places').delete().neq('id', '');
      return [];
    }
    writeLocalPlaces([], { action: 'clear' });
    return [];
  }

  function sendTelegramNotification(payload) {
    const cfg = window.APP_CONFIG || {};
    if (mode === 'supabase' && cfg.enableTelegramNotify && sb) {
      const initData = window.Telegram?.WebApp?.initData || '';
      // Отправляем в фоне, не блокируя интерфейс
      sb.functions
        .invoke('notify-partner', { body: { initData, ...payload } })
        .catch((err) => console.warn('Telegram notify error:', err));
    }
  }

  async function getCoupleState(key) {
    if (mode === 'supabase' && sb) {
      try {
        const { data, error } = await sb.from('couple_state').select('value').eq('key', key).maybeSingle();
        if (error) return {};
        return data?.value || {};
      } catch (_) {
        return {};
      }
    }
    try {
      const all = JSON.parse(localStorage.getItem(LS_STATE_KEY) || '{}');
      return all[key] || {};
    } catch (_) {
      return {};
    }
  }

  async function setCoupleState(key, value) {
    if (mode === 'supabase' && sb) {
      const { error } = await sb.from('couple_state').upsert({
        key,
        value,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      return value;
    }
    try {
      const all = JSON.parse(localStorage.getItem(LS_STATE_KEY) || '{}');
      all[key] = value;
      localStorage.setItem(LS_STATE_KEY, JSON.stringify(all));
      if (bc) bc.postMessage({ type: 'couple_state_updated', key, value });
    } catch (_) {}
    return value;
  }

  function onCoupleStateChange(cb) {
    stateListeners.push(cb);
  }

  function onChange(cb) {
    listeners.push(cb);
  }

  function getMode() {
    return mode;
  }

  return {
    init,
    getAll,
    upsertPlace,
    deletePlace,
    resetDemo,
    clearAll,
    getCoupleState,
    setCoupleState,
    onCoupleStateChange,
    sendTelegramNotification,
    onChange,
    getMode,
    loadPrefs,
    savePrefs,
  };
})();
