const supabaseSettings = window.QAZ_SUPABASE || {};
const supabaseUrl = String(supabaseSettings.url || '').replace(/\/$/, '');
const supabaseKey = String(supabaseSettings.publishableKey || '');

async function supabaseDataFetch(table, path = '', options = {}) {
  const response = await fetch(`${supabaseUrl}/rest/v1/${table}${path}`, {
    ...options,
    headers: {
      apikey: supabaseKey,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });
  const body = await response.text();
  if (!response.ok) {
    let details;
    try { details = JSON.parse(body); } catch { details = null; }
    const error = new Error(details?.message || `Supabase HTTP ${response.status}`);
    error.status = response.status;
    error.code = details?.code;
    throw error;
  }
  return body ? JSON.parse(body) : null;
}

window.qazBookingApi = {
  async createRequest(booking) {
    await supabaseDataFetch('booking_requests', '', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify(booking),
    });
  },
  async listRequests() {
    const columns = 'id,customer_name,customer_phone,business_type,service_name,duration_minutes,price_tenge,appointment_date,appointment_time';
    try {
      return await supabaseDataFetch('booking_requests', `?select=${columns},status,source,master_id,created_at&source=eq.website&order=created_at.desc&limit=30`);
    } catch (error) {
      if (error.status !== 400) throw error;
      try {
        const requests = await supabaseDataFetch('booking_requests', `?select=${columns},status,created_at&order=created_at.desc&limit=30`);
        return requests.map(request => ({ ...request, statusUnavailable: true }));
      } catch (olderError) {
        if (olderError.status !== 400) throw olderError;
        const requests = await supabaseDataFetch('booking_requests', `?select=${columns},created_at&order=created_at.desc&limit=30`);
        return requests.map(request => ({ ...request, status: 'new', statusUnavailable: true }));
      }
    }
  },
  async listCalendarBookings(fromDate, toDate) {
    const columns = 'id,source,customer_name,service_name,duration_minutes,price_tenge,appointment_date,appointment_time,master_id,status';
    return supabaseDataFetch('booking_requests', `?select=${columns}&status=in.(confirmed,completed)&appointment_date=gte.${fromDate}&appointment_date=lte.${toDate}&order=appointment_date.asc,appointment_time.asc&limit=500`);
  },
  async confirmRequest(id, previousStatus, masterId) {
    const path = `?id=eq.${encodeURIComponent(id)}&status=eq.${encodeURIComponent(previousStatus)}&source=eq.website&select=id,status,master_id`;
    const updated = await supabaseDataFetch('booking_requests', path, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ status: 'confirmed', master_id: masterId }),
    });
    if (!updated?.length) throw new Error('Request changed');
    return updated[0];
  },
  async createCalendarBooking(booking) {
    await supabaseDataFetch('booking_requests', '', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ ...booking, source: 'crm', status: 'confirmed', is_demo: true }),
    });
  },
  async updateRequestStatus(id, previousStatus, status) {
    const path = `?id=eq.${encodeURIComponent(id)}&status=eq.${encodeURIComponent(previousStatus)}&select=id,status`;
    const updated = await supabaseDataFetch('booking_requests', path, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ status }),
    });
    if (!updated?.length) throw new Error('Request changed');
    return updated[0];
  },
};
