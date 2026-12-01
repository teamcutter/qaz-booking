const masters = [
  { id: 'aigerim', name: 'Айгерим', initials: 'А', color: 'lilac' },
  { id: 'dana', name: 'Дана', initials: 'Д', color: 'peach' },
];
const clients = [
  { id: 'alina', name: 'Алина К.', initials: 'АК', note: 'Предпочитает утреннее время' },
  { id: 'madina', name: 'Мадина С.', initials: 'МС', note: 'Обычно приходит на стрижку' },
  { id: 'aliya', name: 'Алия Т.', initials: 'АТ', note: 'Интересуется укладкой' },
  { id: 'diana', name: 'Диана Б.', initials: 'ДБ', note: 'Первый визит в примере' },
  { id: 'saule', name: 'Сауле Р.', initials: 'СР', note: 'Выбирает дневные окна' },
];
const initialServices = [
  { id: 'manicure', name: 'Маникюр', duration: 60, price: 8000, enabled: true, icon: '✳' },
  { id: 'haircut', name: 'Стрижка', duration: 45, price: 6500, enabled: true, icon: '✂' },
  { id: 'styling', name: 'Укладка', duration: 60, price: 7000, enabled: true, icon: '✦' },
  { id: 'brows', name: 'Оформление бровей', duration: 40, price: 4500, enabled: true, icon: '◌' },
];
const initialBookings = [
  { id: 1, day: 0, time: '09:00', master: 'aigerim', client: 'alina', service: 'manicure', status: 'confirmed' },
  { id: 2, day: 0, time: '10:30', master: 'dana', client: 'madina', service: 'haircut', status: 'confirmed' },
  { id: 3, day: 0, time: '14:00', master: 'aigerim', client: 'aliya', service: 'styling', status: 'confirmed' },
  { id: 4, day: 1, time: '10:30', master: 'aigerim', client: 'saule', service: 'brows', status: 'confirmed' },
  { id: 5, day: 1, time: '15:30', master: 'dana', client: 'diana', service: 'manicure', status: 'confirmed' },
  { id: 6, day: 2, time: '12:00', master: 'dana', client: 'alina', service: 'haircut', status: 'confirmed' },
];
const times = ['09:00', '10:30', '12:00', '14:00', '15:30', '17:00'];
const formatMoney = value => `${new Intl.NumberFormat('ru-RU').format(value)} ₸`;
const byId = id => document.getElementById(id);
const getMaster = id => masters.find(item => item.id === id);
const getClient = id => clients.find(item => item.id === id);
const getService = id => services.find(item => item.id === id);
const element = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

let services = structuredClone(initialServices);
let bookings = structuredClone(initialBookings);
let nextBookingId = 7;
let activeView = 'overview';
let activeDay = 0;
let activeMaster = 'all';
let activeClient = clients[0].id;
let toastTimer;

function dateFor(day) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + day);
  return date;
}

function dateLabel(day, options = { day: 'numeric', month: 'long' }) {
  return new Intl.DateTimeFormat('ru-RU', options).format(dateFor(day));
}

function activeBookings() {
  return bookings.filter(item => item.status !== 'cancelled');
}

function visitsLabel(count) {
  if (count % 100 >= 11 && count % 100 <= 14) return 'визитов';
  if (count % 10 === 1) return 'визит';
  if (count % 10 >= 2 && count % 10 <= 4) return 'визита';
  return 'визитов';
}

function bookingAt(day, master, time) {
  return activeBookings().find(item => item.day === day && item.master === master && item.time === time);
}

function notify(message) {
  const toast = byId('crm-toast');
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 4000);
}

const viewMeta = {
  overview: ['РАБОЧЕЕ ПРОСТРАНСТВО', 'Обзор студии', 'Записи, команда и ближайшие визиты в одном месте.'],
  calendar: ['РАСПИСАНИЕ', 'Календарь записей', 'Выберите день и мастера, чтобы увидеть свободные окна.'],
  clients: ['КЛИЕНТЫ', 'База гостей', 'История примерных визитов и заметки рядом с записью.'],
  services: ['УСЛУГИ', 'Каталог услуг', 'Настройте, какие услуги доступны при создании записи.'],
};

function showView(view) {
  if (!viewMeta[view]) return;
  activeView = view;
  document.querySelectorAll('[data-view]').forEach(button => {
    const selected = button.dataset.view === view;
    button.classList.toggle('is-active', selected);
    if (selected) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  document.querySelectorAll('.crm-view').forEach(section => {
    section.hidden = section.id !== `view-${view}`;
  });
  byId('view-kicker').textContent = viewMeta[view][0];
  byId('view-title').textContent = viewMeta[view][1];
  byId('view-description').textContent = viewMeta[view][2];
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderOverview() {
  const current = activeBookings();
  byId('stat-bookings').textContent = String(current.length);
  byId('stat-today').textContent = String(current.filter(item => item.day === 0 && item.status === 'confirmed').length);
  byId('stat-revenue').textContent = formatMoney(current.reduce((sum, item) => sum + getService(item.service).price, 0));

  const upcoming = current.filter(item => item.status === 'confirmed')
    .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time)).slice(0, 5);
  const list = byId('upcoming-list');
  list.replaceChildren();
  if (!upcoming.length) list.append(element('p', 'crm-empty', 'Предстоящих записей пока нет. Добавьте визит в календаре.'));
  upcoming.forEach(item => {
    const row = element('div', 'crm-upcoming-item');
    const date = element('div', 'crm-upcoming-date');
    date.append(element('strong', '', dateLabel(item.day, { day: 'numeric' })), element('span', '', dateLabel(item.day, { month: 'short' })));
    const info = element('div', 'crm-upcoming-info');
    info.append(element('strong', '', getClient(item.client).name), element('span', '', `${getService(item.service).name} · ${getMaster(item.master).name}`));
    row.append(date, info, element('time', '', item.time));
    list.append(row);
  });

  const load = byId('master-load');
  load.replaceChildren();
  masters.forEach(master => {
    const count = current.filter(item => item.master === master.id).length;
    const row = element('div', 'crm-load-row');
    const label = element('div', 'crm-load-label');
    label.append(element('span', `crm-avatar ${master.color}`, master.initials), element('strong', '', master.name), element('small', '', `${count} из ${times.length * 3} окон`));
    const meter = element('div', 'crm-meter');
    const fill = element('span');
    fill.style.width = `${Math.round(count / (times.length * 3) * 100)}%`;
    meter.append(fill);
    row.append(label, meter);
    load.append(row);
  });
}

function renderCalendar() {
  byId('calendar-date-title').textContent = `${activeDay === 0 ? 'Сегодня' : activeDay === 1 ? 'Завтра' : 'Через два дня'}, ${dateLabel(activeDay)}`;
  document.querySelectorAll('[data-day]').forEach(button => {
    const selected = Number(button.dataset.day) === activeDay;
    button.classList.toggle('is-active', selected);
    button.setAttribute('aria-pressed', String(selected));
    button.querySelector('small')?.remove();
    button.append(element('small', '', dateLabel(Number(button.dataset.day), { day: 'numeric', month: 'short' })));
  });
  const visibleMasters = activeMaster === 'all' ? masters : masters.filter(item => item.id === activeMaster);
  const grid = byId('calendar-grid');
  grid.style.setProperty('--master-count', String(visibleMasters.length));
  grid.replaceChildren();
  grid.append(element('div', 'crm-grid-corner', 'ВРЕМЯ'));
  visibleMasters.forEach(master => {
    const heading = element('div', 'crm-grid-master');
    heading.append(element('span', `crm-avatar ${master.color}`, master.initials), element('strong', '', master.name));
    grid.append(heading);
  });
  times.forEach(time => {
    grid.append(element('div', 'crm-grid-time', time));
    visibleMasters.forEach(master => {
      const cell = element('div', 'crm-grid-cell');
      const booking = bookingAt(activeDay, master.id, time);
      if (booking) {
        const card = element('div', `crm-appointment ${master.color}`);
        card.append(element('strong', '', getService(booking.service).name), element('span', '', getClient(booking.client).name));
        const badge = element('small', '', booking.status === 'completed' ? 'Завершено' : 'Подтверждено');
        card.append(badge);
        const actions = element('div', 'crm-appointment-actions');
        if (booking.status === 'confirmed') {
          const complete = element('button', '', 'Завершить');
          complete.type = 'button'; complete.dataset.action = 'complete'; complete.dataset.id = String(booking.id);
          actions.append(complete);
        }
        const cancel = element('button', '', 'Отменить');
        cancel.type = 'button'; cancel.dataset.action = 'cancel'; cancel.dataset.id = String(booking.id);
        actions.append(cancel);
        card.append(actions);
        cell.append(card);
      } else {
        const add = element('button', 'crm-free-slot', `Добавить на ${time}`);
        add.type = 'button'; add.dataset.slot = time; add.dataset.master = master.id;
        cell.append(add);
      }
      grid.append(cell);
    });
  });
}

function renderClients() {
  const query = byId('client-search').value.trim().toLocaleLowerCase('ru-RU');
  const filtered = clients.filter(client => client.name.toLocaleLowerCase('ru-RU').includes(query));
  if (!filtered.some(client => client.id === activeClient)) activeClient = filtered[0]?.id;
  byId('client-count').textContent = String(filtered.length);
  const list = byId('client-list');
  list.replaceChildren();
  if (!filtered.length) list.append(element('p', 'crm-empty', 'Клиенты не найдены. Попробуйте другое имя.'));
  filtered.forEach(client => {
    const count = activeBookings().filter(item => item.client === client.id).length;
    const button = element('button', `crm-client-row${activeClient === client.id ? ' is-active' : ''}`);
    button.type = 'button'; button.dataset.client = client.id;
    button.setAttribute('aria-pressed', String(activeClient === client.id));
    const info = element('span', 'crm-client-row-info');
    info.append(element('strong', '', client.name), element('small', '', `${count} ${visitsLabel(count)} в расписании`));
    button.append(element('span', 'crm-avatar lilac', client.initials), info);
    list.append(button);
  });
  const detail = byId('client-detail');
  detail.replaceChildren();
  if (!activeClient) {
    detail.append(element('p', 'crm-empty', 'Выберите клиента из списка, чтобы увидеть историю визитов.'));
    return;
  }
  const client = getClient(activeClient);
  const top = element('div', 'crm-detail-top');
  top.append(element('span', 'crm-avatar lilac large', client.initials), element('span', 'crm-detail-label', 'КАРТОЧКА КЛИЕНТА'));
  detail.append(top, element('h3', '', client.name), element('p', 'crm-client-note', client.note));
  const history = bookings.filter(item => item.client === client.id)
    .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
  detail.append(element('h4', '', 'История визитов'));
  if (!history.length) detail.append(element('p', 'crm-empty', 'Пока нет визитов в примере.'));
  history.forEach(item => {
    const row = element('div', 'crm-history-row');
    const info = element('span');
    info.append(element('strong', '', getService(item.service).name), element('small', '', `${dateLabel(item.day)} · ${item.time} · ${getMaster(item.master).name}`));
    const status = item.status === 'cancelled' ? 'Отменено' : item.status === 'completed' ? 'Завершено' : 'Ожидается';
    row.append(info, element('em', `crm-status ${item.status}`, status));
    detail.append(row);
  });
}

function renderServices() {
  byId('service-count').textContent = `${services.filter(item => item.enabled).length} из ${services.length} включены`;
  const list = byId('service-list');
  list.replaceChildren();
  services.forEach(service => {
    const row = element('div', 'crm-service-row');
    const info = element('div', 'crm-service-info');
    const title = element('span');
    title.append(element('strong', '', service.name), element('small', '', `${service.duration} мин · ${formatMoney(service.price)}`));
    info.append(element('span', 'crm-service-icon', service.icon), title);
    const toggle = element('button', `crm-service-toggle${service.enabled ? ' is-on' : ''}`, service.enabled ? 'Доступна' : 'Выключена');
    toggle.type = 'button'; toggle.dataset.service = service.id;
    toggle.setAttribute('aria-pressed', String(service.enabled));
    toggle.setAttribute('aria-label', `${service.name}: ${service.enabled ? 'выключить' : 'включить'} услугу`);
    row.append(info, toggle);
    list.append(row);
  });
}

function render() {
  renderOverview();
  renderCalendar();
  renderClients();
  renderServices();
}

const dialog = byId('booking-dialog');
const form = byId('booking-form');

function fillSelect(select, items, label) {
  select.replaceChildren();
  if (!items.length) {
    const option = new Option(label, '');
    select.add(option);
    return;
  }
  items.forEach(item => select.add(new Option(item.label, item.value)));
}

function refreshTimes(preferredTime) {
  const day = Number(byId('booking-day').value);
  const master = byId('booking-master').value;
  const free = times.filter(time => !bookingAt(day, master, time));
  fillSelect(byId('booking-time'), free.map(time => ({ label: time, value: time })), 'Нет свободных окон');
  if (free.includes(preferredTime)) byId('booking-time').value = preferredTime;
  byId('save-booking').disabled = !free.length || !services.some(item => item.enabled);
  byId('booking-error').hidden = true;
}

function openBooking(preferred = {}) {
  fillSelect(byId('booking-client'), clients.map(client => ({ label: client.name, value: client.id })), 'Нет клиентов');
  fillSelect(byId('booking-service'), services.filter(item => item.enabled)
    .map(service => ({ label: `${service.name} · ${formatMoney(service.price)}`, value: service.id })), 'Нет доступных услуг');
  fillSelect(byId('booking-day'), [0, 1, 2].map(day => ({ label: `${dateLabel(day)} · ${day === 0 ? 'сегодня' : day === 1 ? 'завтра' : 'через два дня'}`, value: String(day) })), 'Нет дней');
  byId('booking-master').value = preferred.master || 'aigerim';
  byId('booking-day').value = String(preferred.day ?? activeDay);
  refreshTimes(preferred.time);
  dialog.showModal();
}

document.querySelectorAll('[data-view], [data-open-view]').forEach(button => button.addEventListener('click', () => showView(button.dataset.view || button.dataset.openView)));
document.querySelectorAll('[data-day]').forEach(button => button.addEventListener('click', () => { activeDay = Number(button.dataset.day); renderCalendar(); }));
byId('calendar-master').addEventListener('change', event => { activeMaster = event.target.value; renderCalendar(); });
byId('client-search').addEventListener('input', renderClients);
byId('client-list').addEventListener('click', event => {
  const button = event.target.closest('[data-client]');
  if (!button) return;
  activeClient = button.dataset.client;
  renderClients();
});
byId('service-list').addEventListener('click', event => {
  const button = event.target.closest('[data-service]');
  if (!button) return;
  const service = getService(button.dataset.service);
  service.enabled = !service.enabled;
  renderServices();
  notify(`${service.name}: ${service.enabled ? 'доступна' : 'выключена'} для новых записей.`);
});
byId('calendar-grid').addEventListener('click', event => {
  const action = event.target.closest('[data-action]');
  if (action) {
    const booking = bookings.find(item => item.id === Number(action.dataset.id));
    if (!booking || booking.status === 'cancelled') return;
    booking.status = action.dataset.action === 'complete' ? 'completed' : 'cancelled';
    render();
    notify(booking.status === 'completed' ? 'Визит отмечен как завершённый.' : 'Пример записи отменён. Окно снова свободно.');
    return;
  }
  const slot = event.target.closest('[data-slot]');
  if (slot) openBooking({ day: activeDay, master: slot.dataset.master, time: slot.dataset.slot });
});
byId('open-booking').addEventListener('click', () => openBooking());
byId('booking-master').addEventListener('change', () => refreshTimes());
byId('booking-day').addEventListener('change', () => refreshTimes());
byId('close-dialog').addEventListener('click', () => dialog.close());
byId('cancel-dialog').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
form.addEventListener('submit', event => {
  event.preventDefault();
  const day = Number(byId('booking-day').value);
  const master = byId('booking-master').value;
  const time = byId('booking-time').value;
  const service = byId('booking-service').value;
  if (!time || !getService(service)?.enabled || bookingAt(day, master, time)) {
    byId('booking-error').textContent = 'Это окно или услуга уже недоступны. Выберите другой вариант.';
    byId('booking-error').hidden = false;
    refreshTimes();
    return;
  }
  bookings.push({ id: nextBookingId++, day, time, master, client: byId('booking-client').value, service, status: 'confirmed' });
  activeDay = day;
  activeMaster = master;
  byId('calendar-master').value = master;
  dialog.close();
  form.reset();
  render();
  showView('calendar');
  notify(`Пример записи на ${time} добавлен. Обзор студии обновлён.`);
});
byId('reset-demo').addEventListener('click', () => {
  services = structuredClone(initialServices);
  bookings = structuredClone(initialBookings);
  nextBookingId = 7;
  activeDay = 0;
  activeMaster = 'all';
  activeClient = clients[0].id;
  byId('calendar-master').value = 'all';
  byId('client-search').value = '';
  render();
  notify('Демо возвращено к исходному состоянию.');
});

render();
