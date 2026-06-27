'use strict';

const tg = window.Telegram.WebApp;
const rawLang = tg.initDataUnsafe?.user?.language_code || 'uk';
const supportedLangs = ['uk', 'en', 'pl'];
let currentLang = supportedLangs.includes(rawLang) ? rawLang : 'en';

const uiTranslations = {
  uk: {
    tab_places: "Локації",
    tab_events: "Події",
    tab_routes: "Маршрути",
    search_placeholder: "Пошук локацій...",
    status_loading: "Завантаження...",
    status_error: "Помилка завантаження даних. Спробуйте пізніше.",
    status_empty: "Нічого не знайдено",
    filter_all: "Всі",
    btn_book_table: "Забронювати столик",
    btn_open_map: "Відкрити в Google Maps",
    btn_review: "Читати/Залишити відгук",
    btn_remind: "Нагадати мені",
    btn_im_here: "Я на місці",
    btn_completed: "Пройдено",
    btn_locked: "Заблоковано",
    lbl_menu: "Популярне меню",
    lbl_schedule: "Розклад",
    lbl_steps: "Етапів:",
    lbl_step: "Крок",
    lbl_fact: "Цікавий факт:",
    lbl_progress: "Пройдено:",
    greeting: "Вітаємо!",
    greeting_name: "Вітаємо, {name}!",
    err_auth: "Помилка авторизації. Неможливо ідентифікувати користувача.",
    err_server: "Помилка на сервері.",
    err_conn: "Помилка з'єднання.",
    msg_remind_ok: "Запит на нагадування відправлено!",
    msg_geo_ok: "Геолокацію підтверджено!",
    msg_geo_err: "Помилка отримання геолокації. Симуляція проходження успішна.",
    msg_geo_unsupported: "Геолокація не підтримується. Симуляція проходження."
  },
  en: {
    tab_places: "Places",
    tab_events: "Events",
    tab_routes: "Routes",
    search_placeholder: "Search places...",
    status_loading: "Loading...",
    status_error: "Error loading data. Try again later.",
    status_empty: "Nothing found",
    filter_all: "All",
    btn_book_table: "Book a Table",
    btn_open_map: "Open in Google Maps",
    btn_review: "Read/Leave a Review",
    btn_remind: "Remind Me",
    btn_im_here: "I'm Here",
    btn_completed: "Completed",
    btn_locked: "Locked",
    lbl_menu: "Popular Menu",
    lbl_schedule: "Schedule",
    lbl_steps: "Steps:",
    lbl_step: "Step",
    lbl_fact: "Interesting fact:",
    lbl_progress: "Completed:",
    greeting: "Welcome!",
    greeting_name: "Welcome, {name}!",
    err_auth: "Authorization error. User identity not found.",
    err_server: "Server error.",
    err_conn: "Connection error.",
    msg_remind_ok: "Reminder request sent!",
    msg_geo_ok: "Geolocation confirmed!",
    msg_geo_err: "Error getting geolocation. Simulation successful.",
    msg_geo_unsupported: "Geolocation not supported. Simulation successful."
  },
  pl: {
    tab_places: "Miejsca",
    tab_events: "Wydarzenia",
    tab_routes: "Trasy",
    search_placeholder: "Szukaj miejsc...",
    status_loading: "Ładowanie...",
    status_error: "Błąd ładowania danych. Spróbuj ponownie później.",
    status_empty: "Nic nie znaleziono",
    filter_all: "Wszystkie",
    btn_book_table: "Zarezerwuj stolik",
    btn_open_map: "Otwórz w Google Maps",
    btn_review: "Przeczytaj/Zostaw opinię",
    btn_remind: "Przypomnij mi",
    btn_im_here: "Jestem tutaj",
    btn_completed: "Zakończono",
    btn_locked: "Zablokowane",
    lbl_menu: "Popularne Menu",
    lbl_schedule: "Harmonogram",
    lbl_steps: "Kroki:",
    lbl_step: "Krok",
    lbl_fact: "Ciekawostka:",
    lbl_progress: "Ukończono:",
    greeting: "Witamy!",
    greeting_name: "Witamy, {name}!",
    err_auth: "Błąd autoryzacji. Nie można zidentyfikować użytkownika.",
    err_server: "Błąd serwera.",
    err_conn: "Błąd połączenia.",
    msg_remind_ok: "Żądanie przypomnienia wysłane!",
    msg_geo_ok: "Geolokalizacja potwierdzona!",
    msg_geo_err: "Błąd pobierania geolokalizacji. Symulacja pomyślna.",
    msg_geo_unsupported: "Geolokalizacja nieobsługiwana. Symulacja pomyślna."
  }
};

function t(key) {
  return uiTranslations[currentLang][key] || key;
}

function applyTranslations() {
  document.querySelectorAll('[data-i18n-key]').forEach(el => {
    const key = el.getAttribute('data-i18n-key');
    const text = t(key);
    if (el.tagName === 'INPUT' && el.type === 'text') {
      el.placeholder = text;
    } else {
      el.textContent = text;
    }
  });
}

function changeLanguage(lang) {
  if (supportedLangs.includes(lang)) {
    currentLang = lang;
    applyTranslations();
    
    if (appData.places.length > 0) {
      buildFilters();
      renderPlaces();
      renderEvents();
      renderRoutes();
    }
    
    const user = tg.initDataUnsafe?.user;
    const greetingEl = document.getElementById('greeting-text');
    if (user && user.first_name) {
      greetingEl.textContent = t('greeting_name').replace('{name}', user.first_name);
    } else {
      greetingEl.textContent = t('greeting');
    }
  }
}

(function initTelegramWebApp() {
  tg.ready();
  tg.expand();

  applyTranslations();

  const user = tg.initDataUnsafe?.user;
  const greetingEl = document.getElementById('greeting-text');
  if (user && user.first_name) {
    greetingEl.textContent = t('greeting_name').replace('{name}', user.first_name);
  } else {
    greetingEl.textContent = t('greeting');
  }

  const langSelect = document.getElementById('lang-select');
  if (langSelect) {
    langSelect.value = currentLang;
    langSelect.addEventListener('change', (e) => changeLanguage(e.target.value));
  }
})();

let appData = { places: [], events: [], routes: [] };
let activeCategory = 'All';
let globalSearchQuery = '';
let globalMap = null;

const placesGrid = document.getElementById('places-grid');
const eventsList = document.getElementById('events-list');
const routesList = document.getElementById('routes-list');
const filtersEl = document.getElementById('filters');
const searchInput = document.getElementById('search-input');
const modal = document.getElementById('app-modal');
const modalContent = document.getElementById('modal-dynamic-content');
const closeModalBtn = document.getElementById('close-modal');

const stateLoading = document.getElementById('status-loading');
const stateError = document.getElementById('status-error');
const stateEmpty = document.getElementById('status-empty');

function setPlacesState(state) {
  stateLoading.classList.toggle('hidden', state !== 'loading');
  stateError.classList.toggle('hidden', state !== 'error');
  stateEmpty.classList.toggle('hidden', state !== 'empty');
  placesGrid.classList.toggle('hidden', state !== 'data');
}

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', (e) => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.view-section').forEach(v => v.classList.remove('active'));

    const targetBtn = e.currentTarget;
    targetBtn.classList.add('active');
    document.getElementById(targetBtn.dataset.target).classList.add('active');
  });
});

async function fetchData() {
  setPlacesState('loading');
  try {
    const res = await fetch('/api/places');
    if (res.ok) {
      appData = await res.json();
      buildFilters();
      renderPlaces();
      renderEvents();
      renderRoutes();
    } else {
      setPlacesState('error');
    }
  } catch (err) {
    console.error("Error fetching data:", err);
    setPlacesState('error');
  }
}

searchInput.addEventListener('input', (e) => {
  globalSearchQuery = e.target.value.toLowerCase();
  renderPlaces();
});

function buildFilters() {
  const categoriesSet = new Set(appData.places.map(p => p.category['en']));
  const categories = ['All', ...categoriesSet];

  filtersEl.innerHTML = '';

  categories.forEach(cat => {
    const btn = document.createElement('button');
    btn.className = 'filter-btn' + (cat === activeCategory ? ' active' : '');

    if (cat === 'All') {
      btn.textContent = t('filter_all');
    } else {
      const samplePlace = appData.places.find(p => p.category['en'] === cat);
      btn.textContent = samplePlace.category[currentLang];
    }

    btn.addEventListener('click', () => {
      activeCategory = cat;
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.toggle('active', b === btn));
      renderPlaces();
    });
    filtersEl.appendChild(btn);
  });
}

function renderPlaces() {
  placesGrid.innerHTML = '';
  const filtered = appData.places.filter(p => {
    const matchesCat = activeCategory === 'All' || p.category['en'] === activeCategory;
    const nameMatch = p.name[currentLang].toLowerCase().includes(globalSearchQuery);
    const descMatch = p.description[currentLang].toLowerCase().includes(globalSearchQuery);
    return matchesCat && (nameMatch || descMatch);
  });

  if (filtered.length === 0) {
    setPlacesState('empty');
    return;
  }

  filtered.forEach(place => {
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <img src="${place.image_url}" alt="${place.name[currentLang]}" loading="lazy">
      <div class="card-body">
        <h3 class="card-title">${place.name[currentLang]}</h3>
        <p class="card-desc">${place.description[currentLang]}</p>
      </div>
    `;
    card.addEventListener('click', () => openPlaceModal(place));
    placesGrid.appendChild(card);
  });

  setPlacesState('data');
}

const clockIcon = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`;
const calIcon = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>`;
const locIcon = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`;
const starIcon = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
const phoneIcon = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`;
const mapIcon = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/></svg>`;
const bellIcon = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>`;
const backpackIcon = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m8 3 4 8 5-5 5 15H2L8 3z"/></svg>`;
const checkIcon = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`;
const lockIcon = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`;
const sparkleIcon = `<svg class="icon" style="color:#ffca28; margin-right:8px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>`;

function renderEvents() {
  eventsList.innerHTML = '';
  appData.events.forEach(event => {
    const dateObj = new Date(event.date);
    const dateStr = dateObj.toLocaleDateString(currentLang === 'uk' ? 'uk-UA' : (currentLang === 'pl' ? 'pl-PL' : 'en-US')) +
                    ' ' + dateObj.toLocaleTimeString(currentLang === 'uk' ? 'uk-UA' : (currentLang === 'pl' ? 'pl-PL' : 'en-US'), {hour: '2-digit', minute:'2-digit'});
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-body">
        <div class="event-date">${calIcon} ${dateStr}</div>
        <h3 class="card-title">${event.title[currentLang]}</h3>
        <p class="card-desc">${event.description[currentLang]}</p>
      </div>
    `;
    card.addEventListener('click', () => openEventModal(event));
    eventsList.appendChild(card);
  });
}

function renderRoutes() {
  routesList.innerHTML = '';
  appData.routes.forEach(route => {
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-body">
        <h3 class="card-title" style="display:flex; align-items:center; gap:8px;">
          ${backpackIcon}
          ${route.title[currentLang]}
        </h3>
        <p class="card-desc" style="margin-bottom:8px;">${route.description[currentLang]}</p>
        <div class="route-steps">${t('lbl_steps')} ${route.checkpoints.length}</div>
      </div>
    `;
    card.addEventListener('click', () => openRouteModal(route));
    routesList.appendChild(card);
  });
}

closeModalBtn.addEventListener('click', () => {
  modal.classList.remove('active');
  if (globalMap) {
    globalMap.remove();
    globalMap = null;
  }
});

function openPlaceModal(place) {
  let workingHoursHTML = '';
  if (place.working_hours) {
    workingHoursHTML = `<div class="detail-row">${clockIcon} <span>${place.working_hours[currentLang]}</span></div>`;
  }

  let phoneHTML = '';
  if (place.phone) {
    phoneHTML = `<div class="detail-row">${phoneIcon} <span>${place.phone}</span></div>`;
  }

  let extraHTML = '';
  if (place.menu && place.menu.length > 0) {
    extraHTML += `<div class="data-section"><h4 style="margin-top:0; margin-bottom:16px;">${t('lbl_menu')}</h4>`;
    place.menu.forEach(item => {
      extraHTML += `<div class="data-item"><span>${item.name[currentLang]}</span><span class="data-price">${item.price[currentLang]}</span></div>`;
    });
    extraHTML += `</div>`;
  }

  if (place.schedule && place.schedule[currentLang]) {
    extraHTML += `<div class="data-section"><h4 style="margin-top:0; margin-bottom:16px;">${t('lbl_schedule')}</h4>`;
    place.schedule[currentLang].forEach(item => {
      extraHTML += `<div class="data-item"><span>${item}</span></div>`;
    });
    extraHTML += `</div>`;
  }

  let actionBtns = `<a href="https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lon}" target="_blank" class="action-btn">${mapIcon} ${t('btn_open_map')}</a>`;

  if (place.booking_available && place.phone) {
    const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(place.name[currentLang] + ' Sambir')}`;
    actionBtns += `<a href="${searchUrl}" target="_blank" class="action-btn secondary">${phoneIcon} ${t('btn_book_table')}</a>`;
  }

  const queryName = encodeURIComponent(place.name[currentLang] + " Sambir");
  const reviewHTML = `
    <div style="margin-top: 16px;">
      <a href="https://www.google.com/maps/search/?api=1&query=${queryName}" target="_blank" class="action-btn secondary">${starIcon} ${t('btn_review')}</a>
    </div>
  `;

  modalContent.innerHTML = `
    <img src="${place.image_url}" class="modal-img" alt="${place.name[currentLang]}">
    <h2 class="modal-title">${place.name[currentLang]}</h2>
    ${workingHoursHTML}
    ${phoneHTML}
    <p class="modal-desc" style="margin-top:16px;">${place.description[currentLang]}</p>
    <div id="mini-map" style="height: 200px; width: 100%;"></div>
    ${extraHTML}
    ${actionBtns}
    ${reviewHTML}
  `;

  modal.classList.add('active');
  initMap(place.lat, place.lon);
}

function openEventModal(event) {
  const dateObj = new Date(event.date);
  const dateStr = dateObj.toLocaleDateString(currentLang === 'uk' ? 'uk-UA' : (currentLang === 'pl' ? 'pl-PL' : 'en-US')) +
                  ' ' + dateObj.toLocaleTimeString(currentLang === 'uk' ? 'uk-UA' : (currentLang === 'pl' ? 'pl-PL' : 'en-US'), {hour: '2-digit', minute:'2-digit'});
  const venue = appData.places.find(p => p.id === event.venue_id);
  const venueName = venue ? venue.name[currentLang] : 'Location';

  modalContent.innerHTML = `
    <h2 class="modal-title">${event.title[currentLang]}</h2>
    <div class="detail-row" style="color:var(--accent);">${calIcon} <span>${dateStr}</span></div>
    <div class="data-section" style="margin-top: 20px;">
      <div class="detail-row" style="margin-bottom:0;">${locIcon} <span>${venueName}</span></div>
    </div>
    <p class="modal-desc" style="margin-top: 20px;">${event.description[currentLang]}</p>
    <button class="action-btn" id="remind-btn" style="margin-top: 24px;">
      ${bellIcon}
      ${t('btn_remind')}
    </button>
  `;

  modal.classList.add('active');

  document.getElementById('remind-btn').addEventListener('click', async () => {
    const chatId = tg.initDataUnsafe?.user?.id;
    if (!chatId) {
      tg.showAlert(t('err_auth'));
      return;
    }

    try {
      const year = dateObj.getFullYear();
      const month = String(dateObj.getMonth() + 1).padStart(2, '0');
      const day = String(dateObj.getDate()).padStart(2, '0');
      const hours = String(dateObj.getHours()).padStart(2, '0');
      const minutes = String(dateObj.getMinutes()).padStart(2, '0');
      const formattedDateTime = `${year}-${month}-${day} ${hours}:${minutes}`;

      const response = await fetch('/api/remind', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          chat_id: chatId,
          title: event.title[currentLang] || event.title['uk'],
          datetime: formattedDateTime,
          place: venueName
        })
      });

      if (response.ok) {
        tg.showAlert(t('msg_remind_ok'));
      } else {
        tg.showAlert(t('err_server'));
      }
    } catch (error) {
      tg.showAlert(t('err_conn'));
    }
  });
}

function openRouteModal(route) {
  let currentStepIndex = 0;

  let stepsHTML = `
    <div class="progress-text">${t('lbl_progress')} <span id="route-progress">0</span>/${route.checkpoints.length}</div>
    <div class="progress-container">
      <div class="progress-fill" id="route-progress-fill" style="width: 0%;"></div>
    </div>
    <div class="data-section" style="padding: 24px 20px 4px;">
  `;

  route.checkpoints.forEach((cp, i) => {
    const place = appData.places.find(p => p.id === cp.place_id);
    const placeName = place ? place.name[currentLang] : 'Location';

    stepsHTML += `
      <div id="step-${i}" class="checkpoint-step">
        <div id="step-dot-${i}" class="step-dot"></div>
        <strong class="step-title" style="display:block; margin-bottom: 8px; font-size: 1.1rem;">${t('lbl_step')} ${cp.order}: ${placeName}</strong>
        <span class="step-desc" style="font-size:0.95rem; line-height: 1.5; display:block; margin-bottom: 12px;">${cp.task[currentLang]}</span>
        <button id="step-btn-${i}" class="action-btn" style="padding: 12px; font-size: 0.95rem; margin-bottom:0;"></button>
        <div id="lore-${i}" class="secret-lore">${sparkleIcon} <span>${t('lbl_fact')} ${cp.secret_fact[currentLang]}</span></div>
      </div>
    `;
  });
  stepsHTML += `</div>`;

  modalContent.innerHTML = `
    <h2 class="modal-title">${route.title[currentLang]}</h2>
    <p class="modal-desc">${route.description[currentLang]}</p>
    ${stepsHTML}
  `;

  modal.classList.add('active');

  function updateSteps() {
    const progressSpan = document.getElementById('route-progress');
    const progressFill = document.getElementById('route-progress-fill');
    if (progressSpan) progressSpan.textContent = currentStepIndex;
    if (progressFill) progressFill.style.width = `${(currentStepIndex / route.checkpoints.length) * 100}%`;

    route.checkpoints.forEach((cp, i) => {
      const stepEl = document.getElementById(`step-${i}`);
      const btnEl = document.getElementById(`step-btn-${i}`);
      const loreEl = document.getElementById(`lore-${i}`);

      stepEl.className = 'checkpoint-step';

      if (i < currentStepIndex) {
        stepEl.classList.add('step-completed');
        btnEl.innerHTML = `${checkIcon} ${t('btn_completed')}`;
        btnEl.disabled = true;
        btnEl.className = 'action-btn secondary';
        loreEl.classList.add('expanded');
      } else if (i === currentStepIndex) {
        stepEl.classList.add('step-active');
        btnEl.innerHTML = `${locIcon} ${t('btn_im_here')}`;
        btnEl.disabled = false;
        btnEl.className = 'action-btn';

        const newBtn = btnEl.cloneNode(true);
        btnEl.parentNode.replaceChild(newBtn, btnEl);

        newBtn.addEventListener('click', () => {
          currentStepIndex++;
          updateSteps();

          fetch('/api/action', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: "checkpoint",
              route_id: route.id,
              step: currentStepIndex
            })
          }).catch(err => console.error("Checkpoint sync failed", err));
        });

      } else {
        stepEl.classList.add('step-locked');
        btnEl.innerHTML = `${lockIcon} ${t('btn_locked')}`;
        btnEl.disabled = true;
        btnEl.className = 'action-btn secondary';
        loreEl.classList.remove('expanded');
      }
    });
  }

  updateSteps();
}

window.checkLocation = function(placeId) {
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        tg.showAlert(t('msg_geo_ok'));
        tg.sendData(JSON.stringify({action: "checkpoint_passed", place_id: placeId}));
      },
      (err) => {
        tg.showAlert(t('msg_geo_err'));
        tg.sendData(JSON.stringify({action: "checkpoint_passed", place_id: placeId}));
      }
    );
  } else {
    tg.showAlert(t('msg_geo_unsupported'));
    tg.sendData(JSON.stringify({action: "checkpoint_passed", place_id: placeId}));
  }
};

function initMap(lat, lon) {
  if (globalMap) {
    globalMap.remove();
    globalMap = null;
  }

  const mapContainer = document.getElementById('mini-map');
  if (!mapContainer) return;

  setTimeout(() => {
    globalMap = L.map('mini-map').setView([lat, lon], 16);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap'
    }).addTo(globalMap);
    L.marker([lat, lon]).addTo(globalMap);
  }, 250);
}

fetchData();