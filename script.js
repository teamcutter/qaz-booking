const menuToggle = document.querySelector('.menu-toggle');
const mobileNav = document.querySelector('.mobile-nav');

function closeMenu() {
  menuToggle.setAttribute('aria-expanded', 'false');
  menuToggle.setAttribute('aria-label', 'Открыть меню');
  mobileNav.hidden = true;
}

menuToggle.addEventListener('click', () => {
  const willOpen = menuToggle.getAttribute('aria-expanded') !== 'true';
  menuToggle.setAttribute('aria-expanded', String(willOpen));
  menuToggle.setAttribute('aria-label', willOpen ? 'Закрыть меню' : 'Открыть меню');
  mobileNav.hidden = !willOpen;
});
mobileNav.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenu(); });

function trackGoal(name) {
  if (typeof window.ym === 'function') {
    window.ym(113593239, 'reachGoal', name);
  }
}

document.querySelectorAll('a[href="#demo"]').forEach(link => {
  link.addEventListener('click', () => trackGoal('demo_click'));
});

const scenarioButtons = [...document.querySelectorAll('[data-scenario]')];
const scenarioPanels = [...document.querySelectorAll('[data-scenario-panel]')];
const scenarioLabel = document.querySelector('#scenario-phone-label');
const comparisonSummaryTitle = document.querySelector('#comparison-summary-title');
const comparisonSummaryText = document.querySelector('#comparison-summary-text');

scenarioButtons.forEach(button => button.addEventListener('click', () => {
  const isChat = button.dataset.scenario === 'chat';
  scenarioButtons.forEach(item => {
    const selected = item === button;
    item.classList.toggle('is-active', selected);
    item.setAttribute('aria-pressed', String(selected));
  });
  scenarioPanels.forEach(panel => { panel.hidden = panel.dataset.scenarioPanel !== button.dataset.scenario; });
  scenarioLabel.textContent = isChat ? 'ПЕРЕПИСКА' : 'ОНЛАЙН-ЗАПИСЬ';
  comparisonSummaryTitle.textContent = isChat ? 'Нужно дождаться ответа' : 'Гость видит свободное время';
  comparisonSummaryText.textContent = isChat
    ? 'В примере администратор уточняет график, а клиент задаёт следующий вопрос.'
    : 'Он выбирает услугу и подходящее окно в одном интерфейсе.';
}));

const previewTimes = [...document.querySelectorAll('[data-preview-time]')];
previewTimes.forEach(button => button.addEventListener('click', () => {
  previewTimes.forEach(item => {
    const selected = item === button;
    item.classList.toggle('is-selected', selected);
    item.setAttribute('aria-pressed', String(selected));
  });
  document.querySelector('#scenario-selection').textContent = `Выбрано ${button.dataset.previewTime} · без переписки`;
}));

const calculatorRequests = document.querySelector('#calc-requests');
const calculatorMinutes = document.querySelector('#calc-minutes');
const calculatorNumberFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });

function requestWord(count) {
  if (count % 100 >= 11 && count % 100 <= 14) return 'запросов';
  if (count % 10 === 1) return 'запрос';
  if (count % 10 >= 2 && count % 10 <= 4) return 'запроса';
  return 'запросов';
}

function updateCalculator() {
  const requests = Number(calculatorRequests.value);
  const minutes = Number(calculatorMinutes.value);
  const totalMinutes = requests * minutes * 22;
  document.querySelector('#calc-requests-value').textContent = String(requests);
  document.querySelector('#calc-minutes-value').textContent = String(minutes);
  document.querySelector('#calc-hours').textContent = calculatorNumberFormat.format(totalMinutes / 60);
  document.querySelector('#calc-workdays').textContent = calculatorNumberFormat.format(totalMinutes / 480);
  document.querySelector('#calc-formula').textContent = `${requests} ${requestWord(requests)} × ${minutes} мин × 22 рабочих дня ÷ 60`;
  [calculatorRequests, calculatorMinutes].forEach(input => {
    const fill = (Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min)) * 100;
    input.style.setProperty('--fill', `${fill}%`);
  });
}

calculatorRequests.addEventListener('input', updateCalculator);
calculatorMinutes.addEventListener('input', updateCalculator);
updateCalculator();

let demoStarted = false;
let demoCompleted = false;
function recordDemoStart() {
  if (demoStarted) return;
  demoStarted = true;
  trackGoal('demo_start');
}

function makeSingleSelect(selector, onSelect) {
  const buttons = [...document.querySelectorAll(selector)];
  buttons.forEach(button => button.addEventListener('click', () => {
    buttons.forEach(item => {
      const selected = item === button;
      item.classList.toggle('selected', selected);
      item.setAttribute('aria-pressed', String(selected));
    });
    onSelect?.(button);
  }));
  return buttons;
}

const services = makeSingleSelect('.service-option', recordDemoStart);
const days = makeSingleSelect('.day-option', recordDemoStart);
const firstDemoDay = new Date();
firstDemoDay.setHours(12, 0, 0, 0);
firstDemoDay.setDate(firstDemoDay.getDate() + 1);
days.forEach((button, index) => {
  const date = new Date(firstDemoDay);
  date.setDate(firstDemoDay.getDate() + index);
  const weekday = new Intl.DateTimeFormat('ru-RU', { weekday: 'short' }).format(date).replace('.', '').toUpperCase();
  const displayDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
  button.querySelector('small').textContent = weekday;
  button.querySelector('strong').textContent = String(date.getDate());
  button.dataset.day = displayDate;
  button.dataset.date = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  button.setAttribute('aria-label', displayDate);
});
const submit = document.querySelector('#booking-submit');
const times = makeSingleSelect('.time-options button', () => {
  recordDemoStart();
  submit.disabled = false;
  submit.innerHTML = 'Проверить детали записи <span aria-hidden="true">↗</span>';
});

const demoPersonas = {
  salon: {
    label: 'САЛОН КРАСОТЫ',
    message: 'Пример записи для салона красоты',
    services: [
      { name: 'Маникюр', duration: '60 мин', price: '8 000 ₸', icon: '✳' },
      { name: 'Стрижка', duration: '45 мин', price: '6 000 ₸', icon: '✦' }
    ],
    times: ['10:00', '11:30', '14:00', '16:30']
  },
  barber: {
    label: 'БАРБЕРШОП',
    message: 'Пример записи в барбершоп',
    services: [
      { name: 'Мужская стрижка', duration: '45 мин', price: '7 000 ₸', icon: '✂' },
      { name: 'Оформление бороды', duration: '30 мин', price: '4 000 ₸', icon: '◆' }
    ],
    times: ['09:30', '12:00', '15:00', '18:00']
  },
  nail: {
    label: 'NAIL-СТУДИЯ',
    message: 'Пример записи в nail-студию',
    services: [
      { name: 'Маникюр', duration: '60 мин', price: '8 000 ₸', icon: '✳' },
      { name: 'Педикюр', duration: '90 мин', price: '11 000 ₸', icon: '◇' }
    ],
    times: ['10:30', '13:00', '15:30', '17:00']
  },
  solo: {
    label: 'ЧАСТНЫЙ МАСТЕР',
    message: 'Пример записи к частному мастеру',
    services: [
      { name: 'Макияж', duration: '60 мин', price: '10 000 ₸', icon: '♡' },
      { name: 'Укладка', duration: '45 мин', price: '7 000 ₸', icon: '✦' }
    ],
    times: ['09:00', '11:00', '14:30', '17:30']
  }
};

let pendingBooking = null;

function resetDemoFlow() {
  pendingBooking = null;
  document.querySelector('#booking-customer-name').value = '';
  document.querySelector('#booking-customer-phone').value = '';
  document.querySelector('#booking-review-error').hidden = true;
  document.querySelector('#booking-review').hidden = true;
  document.querySelector('#booking-result').hidden = true;
  document.querySelector('#booking-flow').hidden = false;
  document.querySelector('#result-details').textContent = '';
  times.forEach(button => {
    button.classList.remove('selected');
    button.setAttribute('aria-pressed', 'false');
  });
  submit.disabled = true;
  submit.innerHTML = 'Выберите время <span aria-hidden="true">↗</span>';
}

const personaButtons = [...document.querySelectorAll('[data-persona]')];
personaButtons.forEach(button => button.addEventListener('click', () => {
  recordDemoStart();
  if (button.classList.contains('is-active')) return;

  const persona = demoPersonas[button.dataset.persona];
  personaButtons.forEach(item => {
    const selected = item === button;
    item.classList.toggle('is-active', selected);
    item.setAttribute('aria-pressed', String(selected));
  });
  document.querySelector('#persona-message').textContent = persona.message;
  document.querySelector('#booking-context').textContent = `${persona.label} • ПРИМЕР`;

  services.forEach((serviceButton, index) => {
    const service = persona.services[index];
    serviceButton.dataset.service = service.name;
    serviceButton.dataset.duration = service.duration;
    serviceButton.dataset.price = service.price;
    serviceButton.querySelector('.service-symbol').textContent = service.icon;
    serviceButton.querySelector('strong').textContent = service.name;
    serviceButton.querySelector('small').textContent = `${service.duration} · ${service.price}`;
    serviceButton.classList.toggle('selected', index === 0);
    serviceButton.setAttribute('aria-pressed', String(index === 0));
  });
  days.forEach((dayButton, index) => {
    dayButton.classList.toggle('selected', index === 0);
    dayButton.setAttribute('aria-pressed', String(index === 0));
  });
  times.forEach((timeButton, index) => {
    timeButton.dataset.time = persona.times[index];
    timeButton.textContent = persona.times[index];
  });
  resetDemoFlow();
}));

submit.addEventListener('click', () => {
  const service = services.find(button => button.classList.contains('selected'));
  const day = days.find(button => button.classList.contains('selected'));
  const time = times.find(button => button.classList.contains('selected'));
  if (!service || !day || !time) return;
  pendingBooking = {
    businessType: personaButtons.find(button => button.classList.contains('is-active')).dataset.persona,
    service: service.dataset.service,
    duration: service.dataset.duration,
    price: service.dataset.price,
    day: day.dataset.day,
    date: day.dataset.date,
    time: time.dataset.time,
  };
  document.querySelector('#review-service').textContent = pendingBooking.service;
  document.querySelector('#review-duration').textContent = pendingBooking.duration;
  document.querySelector('#review-day').textContent = pendingBooking.day;
  document.querySelector('#review-time').textContent = pendingBooking.time;
  document.querySelector('#review-price').textContent = pendingBooking.price;
  document.querySelector('#booking-flow').hidden = true;
  document.querySelector('#booking-review').hidden = false;
  document.querySelector('#review-title').focus();
});

document.querySelector('#review-back').addEventListener('click', () => {
  pendingBooking = null;
  document.querySelector('#booking-review-error').hidden = true;
  document.querySelector('#booking-review').hidden = true;
  document.querySelector('#booking-flow').hidden = false;
  submit.focus();
});

const customerNameInput = document.querySelector('#booking-customer-name');
const customerPhoneInput = document.querySelector('#booking-customer-phone');
[customerNameInput, customerPhoneInput].forEach(input => {
  input.addEventListener('input', () => input.setCustomValidity(''));
});

document.querySelector('#review-confirm').addEventListener('click', async () => {
  if (!pendingBooking) return;
  const customerName = customerNameInput.value.trim();
  const customerPhone = customerPhoneInput.value.trim();
  customerNameInput.setCustomValidity(customerName.length >= 2 ? '' : 'Укажите имя не короче двух символов.');
  if (!customerNameInput.reportValidity()) return;
  const phoneDigits = customerPhone.replace(/\D/g, '');
  customerPhoneInput.setCustomValidity(
    /^[+0-9 ()-]{10,24}$/.test(customerPhone) && phoneDigits.length >= 10 && phoneDigits.length <= 15
      ? '' : 'Введите телефон с 10–15 цифрами.',
  );
  if (!customerPhoneInput.reportValidity()) return;
  const confirm = document.querySelector('#review-confirm');
  const back = document.querySelector('#review-back');
  const errorMessage = document.querySelector('#booking-review-error');
  const { businessType, service, duration, price, day, date, time } = pendingBooking;
  confirm.disabled = true;
  back.disabled = true;
  personaButtons.forEach(button => { button.disabled = true; });
  errorMessage.hidden = true;
  try {
    await window.qazBookingApi.createRequest({
      business_type: businessType,
      service_name: service,
      duration_minutes: Number.parseInt(duration, 10),
      price_tenge: Number(price.replace(/\D/g, '')),
      appointment_date: date,
      appointment_time: time,
      customer_name: customerName,
      customer_phone: customerPhone,
      is_demo: true,
    });
  } catch (error) {
    errorMessage.hidden = false;
    return;
  } finally {
    confirm.disabled = false;
    back.disabled = false;
    personaButtons.forEach(button => { button.disabled = false; });
  }
  document.querySelector('#result-details').textContent = `${service} · ${duration} · ${price} · ${day}, ${time}`;
  document.querySelector('#booking-review').hidden = true;
  document.querySelector('#booking-result').hidden = false;
  trackGoal('booking_request_sent');
  if (!demoCompleted) {
    demoCompleted = true;
    trackGoal('demo_complete');
  }
  document.querySelector('#start-over').focus();
});

document.querySelector('#start-over').addEventListener('click', () => {
  resetDemoFlow();
  times[0].focus();
});

const calendarMasters = { aigerim: 'Айгерим', dana: 'Дана' };
const calendarTimes = ['09:00', '10:30', '12:00', '14:00', '15:30', '17:00'];
const calendarBooked = new Set([
  'aigerim:0:09:00', 'aigerim:0:14:00',
  'aigerim:1:10:30', 'aigerim:1:15:30',
  'aigerim:2:12:00',
  'dana:0:10:30', 'dana:0:17:00',
  'dana:1:09:00', 'dana:1:12:00',
  'dana:2:14:00', 'dana:2:15:30'
]);
const calendarDemoBookings = new Set();
const calendarMasterButtons = [...document.querySelectorAll('[data-calendar-master]')];
const calendarDayButtons = [...document.querySelectorAll('[data-calendar-day]')];
const calendarDates = calendarDayButtons.map((_, index) => {
  const date = new Date(firstDemoDay);
  date.setDate(firstDemoDay.getDate() + index);
  return date;
});
let activeCalendarMaster = 'aigerim';
let activeCalendarDay = 0;

calendarDayButtons.forEach((button, index) => {
  const date = calendarDates[index];
  const weekday = new Intl.DateTimeFormat('ru-RU', { weekday: 'short' }).format(date).replace('.', '').toUpperCase();
  button.textContent = `${weekday} ${date.getDate()}`;
  button.setAttribute('aria-label', new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' }).format(date));
});

function renderTeamCalendar(statusText) {
  const dateText = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' }).format(calendarDates[activeCalendarDay]);
  calendarMasterButtons.forEach(button => {
    const active = button.dataset.calendarMaster === activeCalendarMaster;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  calendarDayButtons.forEach(button => {
    const active = Number(button.dataset.calendarDay) === activeCalendarDay;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  document.querySelector('#team-calendar-date').textContent = dateText;

  let busyCount = 0;
  const slotButtons = calendarTimes.map(time => {
    const key = `${activeCalendarMaster}:${activeCalendarDay}:${time}`;
    const occupied = calendarBooked.has(key);
    const demo = calendarDemoBookings.has(key);
    if (occupied || demo) busyCount += 1;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = `team-calendar-slot${occupied ? ' is-busy' : demo ? ' is-demo' : ''}`;
    button.dataset.calendarTime = time;
    button.disabled = occupied;
    button.setAttribute('aria-label', `${time}: ${occupied ? 'занято' : demo ? 'демо-запись, нажмите для отмены' : 'свободно, нажмите для добавления записи'}`);

    const timeLabel = document.createElement('span');
    timeLabel.className = 'team-calendar-slot-time';
    timeLabel.textContent = time;
    const detail = document.createElement('span');
    detail.className = 'team-calendar-slot-detail';
    const title = document.createElement('strong');
    title.textContent = occupied ? 'Занято' : demo ? 'Демо-запись' : 'Свободное окно';
    const hint = document.createElement('small');
    hint.textContent = occupied ? 'Уже в расписании' : demo ? 'Нажмите, чтобы отменить' : 'Нажмите, чтобы добавить';
    detail.append(title, hint);
    const action = document.createElement('span');
    action.className = 'team-calendar-slot-action';
    action.setAttribute('aria-hidden', 'true');
    action.textContent = occupied ? '✓' : demo ? '×' : '+';
    button.append(timeLabel, detail, action);

    if (!occupied) {
      button.addEventListener('click', () => {
        if (demo) {
          calendarDemoBookings.delete(key);
          renderTeamCalendar(`Демо-запись на ${time} отменена.`);
        } else {
          calendarDemoBookings.add(key);
          renderTeamCalendar(`Демо-запись на ${time} добавлена для мастера ${calendarMasters[activeCalendarMaster]}.`);
        }
        [...document.querySelectorAll('#team-calendar-slots button')]
          .find(item => item.dataset.calendarTime === time)?.focus();
      });
    }
    return button;
  });

  document.querySelector('#team-calendar-slots').replaceChildren(...slotButtons);
  document.querySelector('#team-calendar-busy').textContent = String(busyCount);
  document.querySelector('#team-calendar-free').textContent = String(calendarTimes.length - busyCount);
  if (statusText) document.querySelector('#team-calendar-status').textContent = statusText;
}

calendarMasterButtons.forEach(button => button.addEventListener('click', () => {
  activeCalendarMaster = button.dataset.calendarMaster;
  renderTeamCalendar(`Показано расписание мастера ${calendarMasters[activeCalendarMaster]}.`);
}));
calendarDayButtons.forEach(button => button.addEventListener('click', () => {
  activeCalendarDay = Number(button.dataset.calendarDay);
  const dateText = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' }).format(calendarDates[activeCalendarDay]);
  renderTeamCalendar(`Показано расписание на ${dateText}.`);
}));
document.querySelector('#team-calendar-reset').addEventListener('click', () => {
  calendarDemoBookings.clear();
  renderTeamCalendar('Пример расписания сброшен.');
});
renderTeamCalendar();
