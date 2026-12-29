export function planImportError(error) {
  const status = error?.response?.status ?? error?.statusCode ?? error?.status;
  const data = error?.data ?? error?.response?._data;
  if (status === 413) return 'The spreadsheet exceeds the server upload limit. Split it into smaller files and retry.';
  if (status === 504 || status === 408) return 'The import timed out. Try a smaller batch of rows.';
  if (data?.errors?.file?.length) return [data.errors.file].flat().join(' ');
  if (data?.message && status !== 500) return data.message;
  if (!status) return 'No response from the import service. Check your connection and retry.';
  return `The import service returned HTTP ${status}. Retry or contact support.`;
}

export const gridDraftKey = (userId, planUuid) => `app-item-grid:v1:${userId}:${planUuid}`;
export const exemptionGridDraftKey = (userId, exemptionUuid) => `exemption-item-grid:v1:${userId}:${exemptionUuid}`;
export const supplementGridDraftKey = (userId, supplementUuid) => `supplement-item-grid:v1:${userId}:${supplementUuid}`;
export function publicationQuarter(publicationDate) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(publicationDate || ''));
  const month = Number(match?.[2]);
  return month >= 1 && month <= 12 ? `Q${Math.ceil(month / 3)}` : null;
}
export function eoiMinimumDays() {
  return 15;
}
export function addWorkingDays(startDate, days, publicHolidays = []) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(startDate || ''));
  if (!match) return null;
  const date = new Date(`${match[1]}-${match[2]}-${match[3]}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  const exactHolidays = new Set();
  const recurringHolidays = new Set();
  for (const holiday of Array.isArray(publicHolidays) ? publicHolidays : []) {
    if (String(holiday?.status || 'ACTIVE').toUpperCase() !== 'ACTIVE') continue;
    const holidayDate = String(holiday?.holiday_date || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(holidayDate)) continue;
    (holiday?.is_recurring ? recurringHolidays : exactHolidays).add(holiday?.is_recurring ? holidayDate.slice(5) : holidayDate);
  }
  let remaining = Math.max(0, Number(days) || 0);
  while (remaining > 0) {
    date.setUTCDate(date.getUTCDate() + 1);
    const day = date.getUTCDay();
    const dateKey = date.toISOString().slice(0, 10);
    if (day !== 0 && day !== 6 && !exactHolidays.has(dateKey) && !recurringHolidays.has(dateKey.slice(5))) remaining--;
  }
  return date.toISOString().slice(0, 10);
}
export function eoiClosingDate(publicationDate, publicHolidays = []) {
  return addWorkingDays(publicationDate, eoiMinimumDays(), publicHolidays);
}
export function bidNoticeMinimumDate(eoiClosing, spoc = false, publicHolidays = []) {
  if (!eoiClosing) return null;
  return spoc ? addWorkingDays(eoiClosing, 10, publicHolidays) : String(eoiClosing).slice(0, 10);
}
export function dateAfter(date) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(date || ''));
  if (!match) return null;
  const next = new Date(`${match[1]}-${match[2]}-${match[3]}T00:00:00Z`);
  if (Number.isNaN(next.getTime())) return null;
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}
export function newGridRow(uuid) {
  return {
    uuid, reference_no: '', description: '', unspsc_id: null, unspsc_code: '', unspsc_label: '',
    procurementgroup_id: null, procurementmethod_id: null, competition_scope: 'DOMESTIC', sourceoffunds_id: null, unitofmeasure_id: null,
    quantity: 0, unit_cost: 0, expensecategory: 'MOOE', award_type: 'AWARD', quarter: null,
    pre_qualification: false, eoi: false, spoc: false, sustainable_procurement: false, affirmative_procurement: false,
    eoi_publication_date: '', eoi_closing_date: '',
    bid_notice_publication_date: '', lead_time_days: null, estimated_contract_negotiation_days: null,
    minimum_service_delivery_standard_id: null, comments: '',
  };
}
export function gridPayload(row) {
  return {
    ...Object.fromEntries(Object.keys(newGridRow(row.uuid)).filter(key => key !== 'unspsc_label' && key !== 'unspsc_id')
      .map(key => [key, row[key] === '' && key !== 'description' ? null : row[key]])),
    quarter: publicationQuarter(row.bid_notice_publication_date),
    eoi_closing_date: row.eoi ? eoiClosingDate(row.eoi_publication_date) : null,
  };
}
export function newExemptionGridRow(uuid) {
  return { ...newGridRow(uuid), grounds: [] };
}
export function exemptionGridPayload(row) {
  return {
    ...gridPayload(row),
    unspsc_id: row.unspsc_id,
    grounds: (row.grounds || []).map(({ exemption_type_id, justification, requested_terms }) => ({ exemption_type_id, justification, requested_terms })),
  };
}
export function loadGridDraft(storage, key) {
  const raw = storage.getItem(key);
  if (!raw) return [];
  const draft = JSON.parse(raw);
  if (draft.version !== 1 || !Array.isArray(draft.rows) || draft.rows.length > 5000
    || draft.rows.some(row => !row || typeof row.uuid !== 'string' || typeof row.description !== 'string')
    || new Set(draft.rows.map(row => row.uuid)).size !== draft.rows.length) throw new Error('Saved draft could not be read. It has been left unchanged.');
  return draft.rows;
}
export function saveGridDraft(storage, key, rows) {
  storage.setItem(key, JSON.stringify({ version: 1, rows }));
}
export async function uploadGridRows(rows, send, checkpoint, serialize = gridPayload) {
  let uploaded = 0;
  while (rows.length) {
    const batch = rows.slice(0, 100);
    batch.forEach(row => { row._sent = true; });
    checkpoint();
    let response;
    try { response = await send(batch.map(serialize)); }
    catch (error) {
      if ((error.statusCode || error.status || error.response?.status) === 422) {
        batch.forEach(row => { row._sent = false; }); checkpoint();
      }
      throw error;
    }
    const acknowledged = new Set(response.data.uploaded_uuids);
    if (!batch.every(row => acknowledged.has(row.uuid))) throw new Error('Upload confirmation incomplete. Retry to confirm these rows.');
    rows.splice(0, batch.length); uploaded += batch.length; checkpoint(uploaded);
  }
  return uploaded;
}
