import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { compileTemplate, parse } from '@vue/compiler-sfc';

const itemsStepUrl = new URL('../app/components/tenders/AppItemsStep.vue', import.meta.url);
const modalUrl = new URL('../app/components/tenders/ItemFormModal.vue', import.meta.url);
const itemsStepSource = fs.readFileSync(itemsStepUrl, 'utf8');
const modalSource = fs.readFileSync(modalUrl, 'utf8');

test('consultancy APP lines open the editable budget form instead of title-only mode', () => {
  assert.ok(itemsStepSource.includes("formModalTitle.value = isConsultancy.value ? 'Edit consultancy budget' : 'Edit lot'"));
  assert.equal(
    itemsStepSource.match(/formTitleOnly\.value = !isConsultancy\.value/g)?.length,
    2,
    'Both individual and consolidated APP lines must expose consultancy budget editing.',
  );
  assert.equal(
    itemsStepSource.match(/formDescriptionReadonly\.value = isConsultancy\.value/g)?.length,
    2,
    'The APP description must remain read-only while its consultancy allocation is edited.',
  );
});

test('budget form submits the consultancy allocation through budget_amount', () => {
  assert.ok(modalSource.includes("? { budget_amount: Number(form.total) }"));
  assert.ok(modalSource.includes('v-if="budgetOnly && !titleOnly"'));
});

for (const [url, source, id] of [
  [itemsStepUrl, itemsStepSource, 'consultancy-budget-items'],
  [modalUrl, modalSource, 'consultancy-budget-modal'],
]) {
  test(`${id} template compiles`, () => {
    const { descriptor } = parse(source);
    const result = compileTemplate({ source: descriptor.template.content, filename: url.pathname, id });
    assert.deepEqual(result.errors, []);
  });
}
