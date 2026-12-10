import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { compileTemplate, parse } from '@vue/compiler-sfc';

const pageUrl = new URL('../app/pages/evaluations/index.vue', import.meta.url);
const source = fs.readFileSync(pageUrl, 'utf8');
const { descriptor } = parse(source);

test('My Evaluations table compiles', () => {
  const result = compileTemplate({ source: descriptor.template.content, filename: pageUrl.pathname, id: 'my-evaluations' });
  assert.deepEqual(result.errors, []);
});

test('shows only the tender title, assignment date and action', () => {
  assert.ok(source.includes('<table class="table">'));
  assert.ok(source.includes('<th>Tender title</th>'));
  assert.ok(source.includes('<th>Date assigned</th>'));
  assert.ok(source.includes('v-for="item in evaluations"'));
  assert.ok(source.includes('formatDate(item.assigned_at || item.updated_at)'));
  assert.ok(!source.includes('v-model="filters.'));
  assert.ok(source.includes('Open evaluation'));
  assert.ok(source.includes("item.evaluation_type === 'LCS' || methodCode === 'LCS'"));
  assert.ok(source.includes('`/evaluations/least-cost-selection/${item.uuid}`'));
});
