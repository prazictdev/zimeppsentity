import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { compileScript, compileTemplate, parse } from '@vue/compiler-sfc';

const compileVue = relativePath => {
  const source = readFileSync(new URL(`../${relativePath}`, import.meta.url), 'utf8');
  const { descriptor } = parse(source, { filename: relativePath });
  const script = compileScript(descriptor, { id: relativePath });
  const template = compileTemplate({
    source: descriptor.template.content,
    id: relativePath,
    filename: relativePath,
    compilerOptions: { bindingMetadata: script.bindings },
  });
  assert.deepEqual(template.errors, []);
  return source;
};

test('the plan ledger exposes the full procurement cycle and Excel export', () => {
  const detail = compileVue('app/components/annualprocurementplans/detail.vue');
  const itemRow = compileVue('app/components/annualprocurementplans/planItemRow.vue');
  const consolidatedRow = compileVue('app/components/annualprocurementplans/consolidatedPlanItemRow.vue');
  const helper = readFileSync(new URL('../app/composables/useAnnualprocurementplanHelper.js', import.meta.url), 'utf8');

  for (const heading of ['Classification', 'EOI window', 'Bid window', 'Evaluation &amp; SPOC', 'Award to contract', 'Delivery', 'Cycle time']) {
    assert.match(detail, new RegExp(heading));
  }
  assert.match(detail, /Export Excel/);
  assert.match(itemRow, /schedule_requirements/);
  assert.match(itemRow, /allowances\.evaluation/);
  assert.match(itemRow, /allowances\.spoc/);
  assert.match(itemRow, /cycle\.required/);
  assert.match(consolidatedRow, /colspan="16"/);
  assert.match(helper, /\$\{base\}\/\$\{planUuid\}\/export/);
  assert.match(helper, /responseType: 'blob'/);
});
