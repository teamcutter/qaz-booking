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
let bookings = [];
let calendarReady = false;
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

function dateKeyFor(day) {
  const date = dateFor(day);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function dayForDate(date) {
  return Math.round((new Date(`${date}T12:00:00`) - dateFor(0)) / 86400000);
}

function minutes(time) {
  const [hour, minute] = String(time).split(':').map(Number);
  return hour * 60 + minute;
}

function bookingClientName(item) {
  return item.customer_name || getClient(item.client)?.name || 'Клиент';
}

function bookingServiceName(item) {
  return item.service_name || getService(item.service)?.name || 'Услуга';
}

function activeBookings() {
  return bookings;
}

function visitsLabel(count) {
  if (count % 100 >= 11 && count % 100 <= 14) return 'визитов';
  if (count % 10 === 1) return 'визит';
  if (count % 10 >= 2 && count % 10 <= 4) return 'визита';
  return 'визитов';
}

function bookingAt(day, master, time, duration = 60) {
  const start = minutes(time);
  return activeBookings().find(item => item.day === day && item.master === master
    && start < minutes(item.time) + item.duration_minutes
    && minutes(item.time) < start + duration);
}

async function loadCalendarBookings() {
  const status = byId('calendar-sync-status');
  try {
    const rows = await window.qazBookingApi.listCalendarBookings(dateKeyFor(-30), dateKeyFor(30));
    bookings = rows.map(row => ({
      ...row,
      day: dayForDate(row.appointment_date),
      time: String(row.appointment_time).slice(0, 5),
      master: row.master_id,
      client: clients.find(client => client.name === row.customer_name)?.id,
    }));
    calendarReady = true;
    status.textContent = 'Подтверждённые записи сохраняются в общей базе и видны после обновления страницы.';
  } catch (error) {
    bookings = [];
    calendarReady = false;
    status.textContent = 'Для общего календаря выполните обновлённый SQL в Supabase.';
  }
  byId('open-booking').disabled = !calendarReady;
  render();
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

const businessNames = {
  salon: 'Салон красоты',
  barber: 'Барбершоп',
  nail: 'Nail-студия',
  solo: 'Частный мастер',
};
const requestStatusNames = {
  new: 'Новая',
  in_progress: 'В работе',
  handled: 'Обработана',
  rejected: 'Отклонена',
  confirmed: 'Подтверждена',
  completed: 'Завершена',
};

function showRequestInCalendar(request) {
  activeDay = dayForDate(request.appointment_date);
  activeMaster = request.master_id;
  byId('calendar-master').value = activeMaster;
  render();
  showView('calendar');
}

async function loadWebsiteRequests() {
  const list = byId('website-requests-list');
  const status = byId('website-requests-status');
  status.textContent = 'Загружаем заявки...';
  try {
    const requests = await window.qazBookingApi.listRequests();
    list.replaceChildren();
    if (!requests.length) {
      status.textContent = 'Заявок пока нет. Отправьте первую с главной страницы.';
      return;
    }
    status.textContent = requests.some(request => request.statusUnavailable)
      ? `Последние заявки: ${requests.length}. Для изменения статусов выполните обновлённый SQL.`
      : `Последние заявки: ${requests.length}`;
    requests.forEach(request => {
      const row = element('article', 'crm-request-item');
      const info = element('div', 'crm-request-info');
      info.append(
        element('strong', '', request.customer_name || 'Контакт не указан'),
        element('span', '', request.customer_phone || 'Телефон не указан'),
        element('span', '', `${request.service_name} · ${businessNames[request.business_type] || request.business_type} · ${request.duration_minutes} мин · ${formatMoney(request.price_tenge)}`),
      );
      const date = new Date(`${request.appointment_date}T12:00:00`);
      const when = element('time', '', `${new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).format(date)} · ${String(request.appointment_time).slice(0, 5)}`);
      when.dateTime = `${request.appointment_date}T${request.appointment_time}`;
      const controls = element('div', 'crm-request-controls');
      controls.append(when);
      if (request.status === 'confirmed' || request.status === 'completed') {
        controls.append(element('span', 'crm-request-confirmed', `${requestStatusNames[request.status]} · ${getMaster(request.master_id)?.name || 'Мастер'}`));
        const show = element('button', 'crm-request-link', 'Показать в календаре');
        show.type = 'button';
        show.addEventListener('click', () => showRequestInCalendar(request));
        controls.append(show);
        if (request.status === 'confirmed') {
          const cancel = element('button', 'crm-request-link', 'Отменить визит');
          cancel.type = 'button';
          cancel.addEventListener('click', async () => {
            cancel.disabled = true;
            try {
              await window.qazBookingApi.updateRequestStatus(request.id, 'confirmed', 'rejected');
              await Promise.all([loadCalendarBookings(), loadWebsiteRequests()]);
              notify('Визит отменён, время снова свободно.');
            } catch (error) {
              cancel.disabled = false;
              notify('Не удалось отменить визит. Обновите заявки и попробуйте ещё раз.');
            }
          });
          controls.append(cancel);
        }
      } else {
        const statusLabel = element('label', 'crm-request-status-label');
        statusLabel.append(element('span', '', 'Статус'));
        const select = element('select', 'crm-request-status-select');
        select.setAttribute('aria-label', `Статус заявки: ${request.customer_name || 'клиент не указан'}`);
        Object.entries(requestStatusNames).filter(([value]) => !['confirmed', 'completed'].includes(value)).forEach(([value, label]) => {
          const option = element('option', '', label);
          option.value = value;
          select.append(option);
        });
        select.value = request.status;
        select.disabled = Boolean(request.statusUnavailable);
        select.addEventListener('change', async () => {
          const previousStatus = request.status;
          select.disabled = true;
          try {
            await window.qazBookingApi.updateRequestStatus(request.id, previousStatus, select.value);
            await loadWebsiteRequests();
            notify('Статус учебной заявки обновлён.');
          } catch (error) {
            select.value = previousStatus;
            notify(error.message === 'Request changed'
              ? 'Статус уже изменился. Обновите список заявок.'
              : 'Не удалось изменить статус. Проверьте, что новый SQL выполнен в Supabase.');
          } finally {
            select.disabled = false;
          }
        });
        statusLabel.append(select);
        controls.append(statusLabel);
        if (!request.statusUnavailable && ['new', 'in_progress'].includes(request.status)) {
          const confirmGroup = element('div', 'crm-request-confirm-group');
          const masterSelect = element('select', 'crm-request-status-select');
          masterSelect.setAttribute('aria-label', `Мастер для заявки: ${request.customer_name}`);
          masters.forEach(master => {
            const option = element('option', '', master.name);
            option.value = master.id;
            masterSelect.append(option);
          });
          const confirm = element('button', 'crm-request-confirm', 'Подтвердить');
          confirm.type = 'button';
          confirm.addEventListener('click', async () => {
            confirm.disabled = true;
            masterSelect.disabled = true;
            try {
              await window.qazBookingApi.confirmRequest(request.id, request.status, masterSelect.value);
              await Promise.all([loadCalendarBookings(), loadWebsiteRequests()]);
              notify('Визит подтверждён и добавлен в общий календарь.');
              showRequestInCalendar({ ...request, master_id: masterSelect.value });
            } catch (error) {
              confirm.disabled = false;
              masterSelect.disabled = false;
              notify(error.code === '23P01' || error.status === 409
                ? 'У этого мастера время занято. Выберите другого мастера.'
                : 'Не удалось подтвердить заявку. Обновите список и проверьте SQL.');
            }
          });
          confirmGroup.append(masterSelect, confirm);
          controls.append(confirmGroup);
        }
      }
      row.append(info, controls);
      list.append(row);
    });
  } catch (error) {
    status.textContent = 'Не удалось загрузить заявки. Выполните обновлённый SQL в Supabase.';
  }
}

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
  const current = activeBookings().filter(item => item.day >= 0 && item.day <= 2);
  byId('stat-bookings').textContent = String(current.length);
  byId('stat-today').textContent = String(current.filter(item => item.day === 0 && item.status === 'confirmed').length);
  byId('stat-revenue').textContent = formatMoney(current.reduce((sum, item) => sum + item.price_tenge, 0));

  const upcoming = activeBookings().filter(item => item.day >= 0 && item.status === 'confirmed')
    .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time)).slice(0, 5);
  const list = byId('upcoming-list');
  list.replaceChildren();
  if (!upcoming.length) list.append(element('p', 'crm-empty', 'Предстоящих записей пока нет. Добавьте визит в календаре.'));
  upcoming.forEach(item => {
    const row = element('div', 'crm-upcoming-item');
    const date = element('div', 'crm-upcoming-date');
    date.append(element('strong', '', dateLabel(item.day, { day: 'numeric' })), element('span', '', dateLabel(item.day, { month: 'short' })));
    const info = element('div', 'crm-upcoming-info');
    info.append(element('strong', '', bookingClientName(item)), element('span', '', `${bookingServiceName(item)} · ${getMaster(item.master)?.name || 'Мастер'}`));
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
    fill.style.width = `${Math.min(100, Math.round(count / (times.length * 3) * 100))}%`;
    meter.append(fill);
    row.append(label, meter);
    load.append(row);
  });
}

function renderCalendar() {
  byId('calendar-date-title').textContent = `${activeDay === 0 ? 'Сегодня, ' : activeDay === 1 ? 'Завтра, ' : ''}${dateLabel(activeDay, { day: 'numeric', month: 'long', year: 'numeric' })}`;
  byId('calendar-date').min = dateKeyFor(-30);
  byId('calendar-date').max = dateKeyFor(30);
  byId('calendar-date').value = dateKeyFor(activeDay);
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
  const visibleTimes = [...new Set([...times, ...activeBookings().filter(item => item.day === activeDay).map(item => item.time)])]
    .sort((a, b) => a.localeCompare(b));
  visibleTimes.forEach(time => {
    grid.append(element('div', 'crm-grid-time', time));
    visibleMasters.forEach(master => {
      const cell = element('div', 'crm-grid-cell');
      const booking = activeBookings().find(item => item.day === activeDay && item.master === master.id && item.time === time);
      if (booking) {
        const card = element('div', `crm-appointment ${master.color}`);
        card.append(element('strong', '', bookingServiceName(booking)), element('span', '', bookingClientName(booking)));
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
      } else if (bookingAt(activeDay, master.id, time)) {
        cell.append(element('div', 'crm-busy-slot', 'Занято пересекающейся записью'));
      } else {
        const add = element('button', 'crm-free-slot', `Добавить на ${time}`);
        add.type = 'button'; add.disabled = !calendarReady || activeDay < 0;
        add.dataset.slot = time; add.dataset.master = master.id;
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
    info.append(element('strong', '', bookingServiceName(item)), element('small', '', `${dateLabel(item.day)} · ${item.time} · ${getMaster(item.master)?.name || 'Мастер'}`));
    const status = item.status === 'completed' ? 'Завершено' : 'Ожидается';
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
  const duration = getService(byId('booking-service').value)?.duration || 60;
  const free = times.filter(time => !bookingAt(day, master, time, duration));
  fillSelect(byId('booking-time'), free.map(time => ({ label: time, value: time })), 'Нет свободных окон');
  if (free.includes(preferredTime)) byId('booking-time').value = preferredTime;
  byId('save-booking').disabled = !free.length || !services.some(item => item.enabled);
  byId('booking-error').hidden = true;
}

function openBooking(preferred = {}) {
  fillSelect(byId('booking-client'), clients.map(client => ({ label: client.name, value: client.id })), 'Нет клиентов');
  fillSelect(byId('booking-service'), services.filter(item => item.enabled)
    .map(service => ({ label: `${service.name} · ${formatMoney(service.price)}`, value: service.id })), 'Нет доступных услуг');
  fillSelect(byId('booking-day'), Array.from({ length: 31 }, (_, day) => ({ label: dateLabel(day, { day: 'numeric', month: 'long', year: 'numeric' }), value: String(day) })), 'Нет дней');
  byId('booking-master').value = preferred.master || 'aigerim';
  byId('booking-day').value = String(Math.max(0, Math.min(30, preferred.day ?? activeDay)));
  refreshTimes(preferred.time);
  dialog.showModal();
}

document.querySelectorAll('[data-view], [data-open-view]').forEach(button => button.addEventListener('click', () => showView(button.dataset.view || button.dataset.openView)));
document.querySelectorAll('[data-day]').forEach(button => button.addEventListener('click', () => { activeDay = Number(button.dataset.day); renderCalendar(); }));
byId('calendar-date').addEventListener('change', event => { if (event.target.value) { activeDay = dayForDate(event.target.value); renderCalendar(); } });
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
byId('calendar-grid').addEventListener('click', async event => {
  const action = event.target.closest('[data-action]');
  if (action) {
    const booking = bookings.find(item => item.id === action.dataset.id);
    if (!booking) return;
    action.disabled = true;
    try {
      await window.qazBookingApi.updateRequestStatus(booking.id, booking.status,
        action.dataset.action === 'complete' ? 'completed' : 'rejected');
      await Promise.all([loadCalendarBookings(), loadWebsiteRequests()]);
      notify(action.dataset.action === 'complete' ? 'Визит завершён в общем календаре.' : 'Визит отменён, время снова свободно.');
    } catch (error) {
      action.disabled = false;
      notify('Не удалось изменить визит. Обновите календарь и попробуйте ещё раз.');
    }
    return;
  }
  const slot = event.target.closest('[data-slot]');
  if (slot) openBooking({ day: activeDay, master: slot.dataset.master, time: slot.dataset.slot });
});
byId('open-booking').addEventListener('click', () => openBooking());
byId('booking-master').addEventListener('change', () => refreshTimes());
byId('booking-day').addEventListener('change', () => refreshTimes());
byId('booking-service').addEventListener('change', () => refreshTimes());
byId('close-dialog').addEventListener('click', () => dialog.close());
byId('cancel-dialog').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
form.addEventListener('submit', async event => {
  event.preventDefault();
  const day = Number(byId('booking-day').value);
  const master = byId('booking-master').value;
  const time = byId('booking-time').value;
  const service = byId('booking-service').value;
  const selectedService = getService(service);
  if (!calendarReady || !time || !selectedService?.enabled || bookingAt(day, master, time, selectedService.duration)) {
    byId('booking-error').textContent = 'Это окно или услуга уже недоступны. Выберите другой вариант.';
    byId('booking-error').hidden = false;
    return;
  }
  const save = byId('save-booking');
  save.disabled = true;
  try {
    await window.qazBookingApi.createCalendarBooking({
      business_type: 'salon',
      service_name: selectedService.name,
      duration_minutes: selectedService.duration,
      price_tenge: selectedService.price,
      appointment_date: dateKeyFor(day),
      appointment_time: time,
      customer_name: getClient(byId('booking-client').value).name,
      customer_phone: '+7 000 000 00 00',
      master_id: master,
    });
    await loadCalendarBookings();
  } catch (error) {
    byId('booking-error').textContent = error.code === '23P01' || error.status === 409
      ? 'Это время уже занято у выбранного мастера. Выберите другое.'
      : 'Не удалось сохранить запись. Проверьте SQL и попробуйте ещё раз.';
    byId('booking-error').hidden = false;
    save.disabled = false;
    return;
  }
  activeDay = day;
  activeMaster = master;
  byId('calendar-master').value = master;
  dialog.close();
  form.reset();
  render();
  showView('calendar');
  notify(`Учебная запись на ${time} сохранена в общем календаре.`);
});
byId('reset-demo').addEventListener('click', () => {
  services = structuredClone(initialServices);
  activeDay = 0;
  activeMaster = 'all';
  activeClient = clients[0].id;
  byId('calendar-master').value = 'all';
  byId('client-search').value = '';
  render();
  notify('Локальные настройки сброшены. Общие записи сохранены.');
});

render();
loadCalendarBookings();
loadWebsiteRequests();
byId('refresh-requests').addEventListener('click', () => { loadWebsiteRequests(); loadCalendarBookings(); });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { loadWebsiteRequests(); loadCalendarBookings(); }
});
setInterval(() => {
  if (document.visibilityState === 'visible') {
    loadCalendarBookings();
    if (activeView === 'overview') loadWebsiteRequests();
  }
}, 30000);
