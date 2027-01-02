import { planImportError } from '../app/utils/planItemGrid.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { parse, compileScript, compileTemplate } from '@vue/compiler-sfc';
import { AnnualprocurementplanItemSchema } from '../app/utils/AnnualprocurementplanItemSchema.js';
import { bidNoticeMinimumDate, dateAfter, eoiClosingDate, gridDraftKey, newGridRow, gridPayload, loadGridDraft, publicationQuarter, saveGridDraft, uploadGridRows } from '../app/utils/planItemGrid.js';

test('explains failed spreadsheet imports even without a JSON response', () => {
  assert.match(planImportError({ response: { status: 413 }, data: '<html>' }), /upload limit/);
  assert.match(planImportError(new TypeError('fetch failed')), /connection/);
  assert.equal(planImportError({ status: 503, data: { message: 'S3 unavailable' } }), 'S3 unavailable');
  assert.equal(planImportError({ status: 422, data: { errors: { file: ['Missing column'] } } }), 'Missing column');
});

function storage() {
  const values = new Map();
  return { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
}
const row = id => ({ ...newGridRow(`row-${id}`), description: 'Office laptop', unspsc_id: 9 });

test('calculates quarter from the bid notice publication date', () => {
  assert.equal(publicationQuarter('2027-01-15'), 'Q1');
  assert.equal(publicationQuarter('2027-06-30'), 'Q2');
  assert.equal(publicationQuarter('2027-07-01'), 'Q3');
  assert.equal(publicationQuarter('2027-12-31'), 'Q4');
  assert.equal(publicationQuarter(''), null);

  const payload = gridPayload({ ...row(1), quarter: 'Q1', bid_notice_publication_date: '2027-10-02' });
  assert.equal(payload.quarter, 'Q4');
});

test('calculates EOI closing and requires the bid notice to follow it', () => {
  assert.equal(eoiClosingDate('2027-01-01'), '2027-01-22');
  assert.equal(eoiClosingDate('2027-01-01', [{ holiday_date: '2027-01-11', is_recurring: false, status: 'ACTIVE' }]), '2027-01-25');
  assert.equal(dateAfter('2027-01-22'), '2027-01-23');
  assert.equal(bidNoticeMinimumDate('2027-01-22', false), '2027-01-22');
  assert.equal(bidNoticeMinimumDate('2027-01-22', true), '2027-02-05');
  assert.equal(eoiClosingDate('', 'DOMESTIC'), null);

  const payload = gridPayload({ ...row(1), eoi: true, competition_scope: 'INTERNATIONAL', eoi_publication_date: '2027-02-01', eoi_closing_date: '2027-02-02' });
  assert.equal(payload.eoi_closing_date, '2027-02-22');

  const formSource = fs.readFileSync(new URL('../app/components/annualprocurementplans/itemForm.vue', import.meta.url), 'utf8');
  const viewSource = fs.readFileSync(new URL('../app/components/annualprocurementplans/itemView.vue', import.meta.url), 'utf8');
  const gridSource = fs.readFileSync(new URL('../app/components/annualprocurementplans/itemAdd.vue', import.meta.url), 'utf8');
  assert.match(formSource, /EOI Closing Date <span[^>]*>\(auto\)<\/span>/);
  assert.doesNotMatch(formSource, /15 working days after EOI publication/);
  assert.doesNotMatch(gridSource, /working days \(auto\)/);
  assert.match(gridSource, /bidNoticeMinimumDate\(row\.eoi_closing_date, row\.spoc, publicHolidays\)/);
  assert.doesNotMatch(formSource, /v-model="form\.eoi_closing_date"/);
  assert.doesNotMatch(viewSource, /endEditor: \{ field: 'eoi_closing_date'/);
});

test('editing the publication date sends inputs without stale calculated milestones', async () => {
  const fields = {
    description: 'Office laptop',
    quantity: 1,
    unit_cost: 10,
    bid_notice_publication_date: '2027-02-01',
    bid_closing_date: '2027-01-15',
    publish_award_notice: '2027-01-25',
    contract_signing: '2027-02-09',
    expected_delivery_date: '2027-02-14',
    cycle_days: 27,
    lead_time_days: 5,
  };

  const payload = await AnnualprocurementplanItemSchema.validate(fields);
  assert.equal(payload.bid_notice_publication_date, '2027-02-01');
  assert.equal(payload.lead_time_days, 5);
  for (const key of ['bid_closing_date', 'publish_award_notice', 'contract_signing', 'expected_delivery_date', 'cycle_days']) {
    assert.equal(Object.hasOwn(payload, key), false);
  }
});

test('restores local rows and UNSPSC selections only for their user and plan', () => {
  const local = storage(), key = gridDraftKey(1, 'plan1');
  const rows = [{ ...row(1), unspsc_label: '43211503 · Notebook computers' }];
  saveGridDraft(local, key, rows);
  assert.deepEqual(loadGridDraft(local, key), rows);
  assert.deepEqual(loadGridDraft(local, gridDraftKey(2, 'plan1')), []);
  assert.deepEqual(loadGridDraft(local, gridDraftKey(1, 'plan2')), []);
  local.setItem(key, '{broken');
  assert.throws(() => loadGridDraft(local, key));
  assert.equal(local.getItem(key), '{broken');
});

test('serializes the selected service standard and optional comments without a free-text MSDS field', () => {
  const payload = gridPayload({
    ...row(1),
    minimum_service_delivery_standard_id: 14,
    comments: 'Deliver support within four business hours.',
  });
  assert.equal(payload.minimum_service_delivery_standard_id, 14);
  assert.equal(payload.comments, 'Deliver support within four business hours.');
  assert.equal('msds' in payload, false);
});

test('uploads 250 rows in batches and removes only acknowledged rows from local storage', async () => {
  const rows = Array.from({ length: 250 }, (_, i) => row(i)), local = storage(), batches = [];
  const uploaded = await uploadGridRows(rows, async items => {
    batches.push(items.length);
    assert.ok(loadGridDraft(local, 'draft').slice(0, items.length).every(row => row._sent));
    assert.ok(items.every(item => !('_sent' in item) && !('unspsc_label' in item)));
    return { data: { uploaded_uuids: items.map(item => item.uuid) } };
  }, () => saveGridDraft(local, 'draft', rows));
  assert.equal(uploaded, 250); assert.deepEqual(batches, [100, 100, 50]); assert.deepEqual(loadGridDraft(local, 'draft'), []);
});

test('retains interrupted batches with identical UUIDs and payload for safe retries', async () => {
  const rows = [row(1)], local = storage();
  await assert.rejects(uploadGridRows(rows, async () => { throw new Error('Connection lost'); }, () => saveGridDraft(local, 'draft', rows)));
  const restored = loadGridDraft(local, 'draft');
  assert.equal(restored[0]._sent, true); assert.deepEqual(gridPayload(restored[0]), gridPayload(row(1)));
  await uploadGridRows(restored, async items => ({ data: { uploaded_uuids: items.map(item => item.uuid) } }), () => {});
  assert.equal(restored.length, 0);
});

test('validation failures unlock rows for correction and storage failures prevent sending', async () => {
  const rows = [row(1)]; let sent = false;
  await assert.rejects(uploadGridRows(rows, async () => { throw { statusCode: 422 }; }, () => {}));
  assert.equal(rows[0]._sent, false);
  await assert.rejects(uploadGridRows(rows, async () => { sent = true; }, () => { throw new Error('Storage full'); }));
  assert.equal(sent, false); assert.equal(rows.length, 1);
});

test('grid component compiles and adds local rows, uploads Excel codes without matching, and restores draft', async () => {
  const componentSource = fs.readFileSync(new URL('../app/components/annualprocurementplans/itemAdd.vue', import.meta.url), 'utf8');
  const { descriptor } = parse(componentSource);
  const script = compileScript(descriptor, { id: 'grid' });
  const template = compileTemplate({ source: descriptor.template.content, id: 'grid', filename: 'itemAdd.vue', compilerOptions: { bindingMetadata: script.bindings } });
  assert.deepEqual(template.errors, []);
  assert.doesNotMatch(componentSource, /Item upload progress|workflowStep/);
  assert.match(componentSource, /Rows per page/);
  assert.match(componentSource, /Show errors only/);
  assert.match(componentSource, /ref="addItemsDialog" class="modal"/);
  assert.match(componentSource, /<button class="btn btn-primary btn-sm"[^>]+@click="openAddItems"[\s\S]*?<AnnualprocurementplansItemImport/);
  const addItemsDialog = componentSource.match(/<dialog ref="addItemsDialog"[\s\S]*?<\/dialog>/)?.[0] ?? '';
  assert.doesNotMatch(addItemsDialog, /AnnualprocurementplansItemImport/);
  assert.match(addItemsDialog, /Create blank rows for manual entry/);
  assert.match(componentSource, /ref="uploadDialog" class="modal"/);
  assert.match(componentSource, /ref="fullscreenDialog" class="modal"/);
  assert.match(componentSource, /<Teleport :to="fullscreenGridHost" :disabled="!fullscreenOpen">/);
  assert.match(componentSource, /'Full screen'/);
  assert.doesNotMatch(componentSource, /await runLocalMatching\(prepared\)/);
  assert.doesNotMatch(componentSource, /loadUnspscCatalogue|unspsc-catalogue/);
  assert.match(componentSource, /unspsc-search/);
  assert.match(componentSource, /unspsc-match/);
  assert.match(componentSource, /v-model\.trim="row\.unspsc_code"/);
  assert.match(componentSource, /v-model="row.minimum_service_delivery_standard_id"/);
  assert.match(componentSource, /v-model="row.comments"/);
  assert.match(componentSource, /Quarter \(auto\)/);
  assert.doesNotMatch(componentSource, /v-model="row.quarter"/);
  assert.doesNotMatch(componentSource, /\.item-grid tr > :nth-child\(2\)/);
  assert.doesNotMatch(componentSource, /v-model="row.msds"/);
  assert.doesNotMatch(componentSource, /Add and complete the items you plan to procure/);
  assert.doesNotMatch(componentSource, /Add or import items, then complete their procurement details/);
  assert.doesNotMatch(componentSource, /Complete each item below/);
  const code = `
    import { ref, computed, nextTick } from '${import.meta.resolve('vue')}';
    export const local = new Map();
    export const requests = [];
    const window = { localStorage: { getItem: key => local.get(key), setItem: (key, value) => local.set(key, value) } };
    export let leaveGuard;
    const onMounted = () => {}, onBeforeUnmount = () => {}, onBeforeRouteLeave = guard => { leaveGuard = guard; }, watch = () => {};
    export const session = ref({ data: { user: { id: 3 }, permissions: [] } });
    const useSanctumUser = () => session;
    const useAnnualprocurementplanStore = () => ({
      fetchItemLookups: async () => {},
      procurementmethods: [{ id: 11, code: 'RFP', name: 'Request for proposals' }, { id: 12, code: 'DP', name: 'Direct Procurement' }],
      procurementgroups: [{ id: 22, code: 'CONSULTANCY', name: 'Consultancy' }],
    });
    const useExemptionStore = () => ({});
    const usePeClient = () => async (url, options = {}) => {
      requests.push({ url, options });
      if (url.includes('/unspsc-search?')) return { data: { data: [{ id: 9, code: '43211503', name: 'Notebook computers' }], current_page: 1, last_page: 1 } };
      if (url.endsWith('/unspsc-match')) return { data: options.body.items.map(item => ({ uuid: item.uuid, candidates: [{ id: 9, code: '43211503', name: 'Notebook computers' }] })) };
      return { data: {} };
    };
    ${script.content
      .replace("'../../utils/planItemGrid'", JSON.stringify(new URL('../app/utils/planItemGrid.js', import.meta.url).href))
      .replace("'../../utils/unspscBrowserCatalogue'", JSON.stringify(new URL('../app/utils/unspscBrowserCatalogue.js', import.meta.url).href))}
  `;
  const module = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
  const vm = module.default.setup({ planUuid: 'plan1' }, { expose() {} });
  vm.searchDialog.value = { showModal() {}, close() {} };
  await vm.initializeDraft();
  assert.equal(vm.ready.value, true);
  assert.equal(vm.errorMessage.value, '');
  await vm.importRows([{ uuid: 'from-excel', unspsc_code: '01234567' }]);
  assert.equal(vm.rows.value[0].unspsc_label, '01234567');
  assert.equal(vm.rows.value[0].unspsc_id, null);
  assert.ok(module.requests.every(request => !request.url.includes('/unspsc-')));
  vm.rowCount.value = 2; vm.addRows();
  assert.ok(module.local.has(gridDraftKey(3, 'plan1')));
  assert.equal(vm.rows.value.length, 3);
  assert.equal(vm.canUpload.value, false);
  vm.rows.value.forEach((draftRow, index) => {
    draftRow.description = `Office laptop ${index + 1}`;
    if (index) draftRow.unspsc_code = '43211503';
    draftRow.lead_time_days = 30;
  });
  assert.equal(vm.canUpload.value, true);
  vm.rows.value[0].procurementmethod_id = 12;
  vm.rows.value[0].award_type = 'FRAMEWORK';
  assert.equal(vm.canUpload.value, false);
  vm.rows.value[0].award_type = 'AWARD';
  assert.equal(vm.canUpload.value, true);
  assert.equal(vm.showMatching.value, false);
  assert.equal(gridPayload(vm.rows.value[0]).unspsc_code, '01234567');
  assert.ok(!('unspsc_id' in gridPayload(vm.rows.value[0])));
  vm.rows.value[0].unspsc_code = '123';
  assert.equal(vm.canUpload.value, false);
  vm.rows.value[0].unspsc_code = '01234567';
  assert.equal(vm.canUpload.value, true);
  vm.rows.value[0].unit_cost = 25;
  assert.equal(vm.canUpload.value, true);
  assert.equal(module.leaveGuard(), true);
  vm.submitting.value = true;
  assert.equal(module.leaveGuard(), false);
  vm.submitting.value = false;
  vm.rows.value[0].description = 'Office laptop';
  assert.ok(module.requests.every(request => !request.url.includes('/unspsc-')));
  vm.saveDraft();
  await vm.initializeDraft(); assert.equal(vm.rows.value[0].unspsc_code, '01234567'); assert.equal(vm.rows.value.length, 3);
  const keptIds = [vm.rows.value[0].uuid, vm.rows.value[2].uuid];
  vm.removeRow(vm.rows.value[1]);
  await vm.initializeDraft();
  assert.deepEqual(vm.rows.value.map(row => row.uuid), keptIds);
  assert.equal(vm.rows.value[0].unspsc_code, '01234567');
  vm.rows.value[0]._sent = true;
  vm.removeRow(vm.rows.value[0]);
  assert.equal(vm.rows.value.length, 2);
  const eoiRow = vm.rows.value[0];
  eoiRow.procurementmethod_id = 11;
  eoiRow.procurementgroup_id = 22;
  eoiRow.quantity = 1;
  eoiRow.unit_cost = 50000;
  eoiRow.eoi_publication_date = '';
  eoiRow.bid_notice_publication_date = '';
  vm.reconcilePlanningApplicability(eoiRow);
  assert.equal(eoiRow.eoi, true);
  assert.ok(vm.detailIncompleteRows.value > 0);
  assert.equal(vm.canUpload.value, false);
  eoiRow.eoi_publication_date = '2027-01-01';
  vm.reconcilePlanningApplicability(eoiRow);
  assert.equal(eoiRow.eoi_closing_date, '2027-01-22');
  eoiRow.bid_notice_publication_date = '2027-01-23';
  assert.equal(vm.detailIncompleteRows.value, 0);
  vm.pageSize.value = 10;
  vm.rows.value = Array.from({ length: 31 }, (_, i) => ({ ...vm.rows.value[0], uuid: String(i), lead_time_days: i % 2 ? '' : 10 }));
  vm.rows.value[0].import_warnings = ["Row 2: minimum service delivery standard 'TEST STANDARD' was not found. Select it before uploading."];
  vm.rows.value[0].minimum_service_delivery_standard_id = null;
  vm.rowErrors.value['2'] = 'Server rejected this item.';
  assert.equal(vm.lastPage.value, 4);
  vm.errorsOnly.value = true;
  assert.equal(vm.issueCount.value, 17);
  assert.match(vm.issueRows.value[0].warnings[0], /TEST STANDARD/);
  assert.equal(vm.issueRows.value[2].number, 3);
  assert.equal(vm.issueRows.value[2].row.uuid, '2');
  const lastIssue = vm.issueRows.value.at(-1);
  assert.equal(lastIssue.number, 30);
  assert.match(lastIssue.errors.lead_time_days, /delivery days/);
  let closed = false;
  vm.issuesDialog.value = { close() { closed = true; } };
  await vm.goToIssue(lastIssue);
  assert.equal(closed, true);
  assert.equal(vm.page.value, 2);
  assert.ok(vm.visibleRows.value.includes(lastIssue.row));
  vm.errorsOnly.value = false;
  await vm.goToIssue(lastIssue);
  assert.equal(vm.page.value, 3);
  vm.errorsOnly.value = true;
  vm.page.value = 1;
  assert.equal(vm.lastPage.value, 2);
  assert.equal(vm.visibleRows.value.length, 10);
  assert.match(vm.issues.value.get('1').errors.lead_time_days, /delivery days/);
  vm.page.value = 2;
  assert.equal(vm.visibleRows.value.length, 7);
  vm.page.value = 1;
  vm.rows.value[0].minimum_service_delivery_standard_id = 12;
  assert.equal(vm.issueCount.value, 16);
  assert.equal(vm.rowNumber(vm.visibleRows.value[0]), 2);
  vm.editingRow.value = '1';
  vm.rows.value[1].lead_time_days = 20;
  assert.equal(vm.visibleRows.value[0].uuid, '1');
  vm.editingRow.value = null;
  assert.equal(vm.visibleRows.value[0].uuid, '2');
  assert.equal(vm.rows.value.length, 31);
  module.session.value = { data: { user: { id: 4 } } };
  await vm.initializeDraft(); assert.equal(vm.rows.value.length, 0);
  module.session.value = null;
  await vm.initializeDraft(); assert.equal(vm.ready.value, false);
  assert.equal(vm.errorMessage.value, 'Sign in before preparing a draft.');
});

test('downloads the Excel template for the current plan so entity lookups stay scoped', () => {
  const source = fs.readFileSync(new URL('../app/components/annualprocurementplans/itemImport.vue', import.meta.url), 'utf8');
  assert.match(source, /annual-procurement-plans\/\$\{props\.planUuid\}\/items\/template/);
  assert.doesNotMatch(source, /client\('\/api\/v1\/annual-procurement-plans\/items\/template'/);
});

test('uses exemption-scoped import and UNSPSC helpers and keeps upload visible until ready', () => {
  const gridSource = fs.readFileSync(new URL('../app/components/annualprocurementplans/itemAdd.vue', import.meta.url), 'utf8');
  const importSource = fs.readFileSync(new URL('../app/components/annualprocurementplans/itemImport.vue', import.meta.url), 'utf8');

  assert.match(gridSource, /exemptions\/\$\{props\.exemptionUuid\}\/items\/\$\{action\}/);
  assert.match(gridSource, /:exemption-uuid="exemptionUuid"/);
  assert.match(gridSource, /:disabled="submitting \|\| !ready \|\| !canUpload"/);
  assert.doesNotMatch(gridSource, /v-if="workflowStep === 3" class="btn btn-primary btn-sm"/);
  assert.match(importSource, /exemptions\/\$\{props\.exemptionUuid\}\/items\/import-preview/);
  assert.match(importSource, /exemptions\/\$\{props\.exemptionUuid\}\/items\/template/);
});

test('does not render exemption-dependent dialogs before the application loads', () => {
  const source = fs.readFileSync(new URL('../app/pages/exemptions/[uuid]/index.vue', import.meta.url), 'utf8');
  const storeSource = fs.readFileSync(new URL('../app/stores/exemptions.js', import.meta.url), 'utf8');
  const { descriptor } = parse(source);
  const script = compileScript(descriptor, { id: 'exemption-detail' });
  const template = compileTemplate({ source: descriptor.template.content, id: 'exemption-detail', filename: 'index.vue', compilerOptions: { bindingMetadata: script.bindings } });

  assert.deepEqual(template.errors, []);
  assert.match(source, /<dialog v-if="exemption" ref="addItemsDialog"/);
  assert.match(storeSource, /loading\.value = true;\s+current\.value = null;/);
});

test('submits an exemption with the selected internal approval route', () => {
  const pageSource = fs.readFileSync(new URL('../app/pages/exemptions/[uuid]/index.vue', import.meta.url), 'utf8');
  const helperSource = fs.readFileSync(new URL('../app/composables/useExemptionHelper.js', import.meta.url), 'utf8');

  assert.match(pageSource, /SINGLE_REVIEWER_SINGLE_APPROVER/);
  assert.match(pageSource, /MULTIPLE_REVIEWERS_MULTIPLE_APPROVERS/);
  assert.match(pageSource, /reviewer_ids: selectedReviewerIds\.value/);
  assert.match(pageSource, /approver_ids: selectedApproverIds\.value/);
  assert.match(helperSource, /body: \{ action, comment, \.\.\.context \}/);
});
