// Настройки приложения «Наши места» (Женя и Викуля)

window.APP_CONFIG = {
  appTitle: 'Наши места',

  // Центр карты по умолчанию (центр Екатеринбурга)
  defaultCenter: [56.8378, 60.6005],
  defaultZoom: 14,

  // Бесплатные ключи Яндекс Карт (0 ₽):
  // 1. JavaScript API — сама карта
  yandexMapsApiKey: '652ef7ee-0d98-43e8-97c3-32039deb47f1',
  // 2. API Геосаджеста — поиск кафе, ресторанов, парков и адресов строго по текущему городу
  yandexSuggestApiKey: 'b92d7553-813b-4c61-b97e-fa3600523a7c',
  // 3. API Геокодера — точные координаты найденных мест и автоопределение адреса по клику
  yandexGeocoderApiKey: 'd5a3baa6-b370-45b3-99e0-ac1adf05fa33',

  // Пара: в Telegram Mini App пользователь определяется автоматически по telegramId или username
  partners: {
    partner1: {
      id: 'partner1',
      name: 'Женя',
      initial: 'Ж',
      color: '#2563EB',
      username: 'makarovfoto',
      telegramId: 220972117,
    },
    partner2: {
      id: 'partner2',
      name: 'Викуля',
      initial: 'В',
      color: '#E11D48',
      username: 'victorinya',
      telegramId: null, // заполним числовым ID после /start от Викули в боте
    },
  },

  // Подключение к Supabase Realtime (общая база в реальном времени)
  supabaseUrl: 'https://dsrcuudftdghddxkrcdi.supabase.co',
  supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRzcmN1dWRmdGRnaGRkeGtyY2RpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYyOTA2OTYsImV4cCI6MjExMTg2NjY5Nn0.Jw17_TdsEtaJwsPVaPLKsZIma0OazujY8Vd1fDW10bM',

  // Реальные уведомления партнёру через Supabase Edge Function (notify-partner)
  enableTelegramNotify: false,
};
