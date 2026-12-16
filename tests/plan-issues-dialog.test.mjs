import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { compileScript, compileTemplate, parse } from '@vue/compiler-sfc';

const componentPath = new URL('../app/components/annualprocurementplans/detail.vue', import.meta.url);

test('shows unresolved issues as a top counter that opens a dialog', () => {
  const { descriptor } = parse(fs.readFileSync(componentPath, 'utf8'));
  const script = compileScript(descriptor, { id: 'plan-issues-dialog' });
  const compiled = compileTemplate({
    source: descriptor.template.content,
    filename: componentPath.pathname,
    id: 'plan-issues-dialog',
    compilerOptions: { bindingMetadata: script.bindings },
  });

  assert.deepEqual(compiled.errors, []);
  assert.match(descriptor.template.content, /v-if="unresolvedCount > 0"/);
  assert.match(descriptor.template.content, /@click="openIssuesDialog"/);
  assert.match(descriptor.template.content, /<dialog ref="issuesDialog"/);
  assert.match(descriptor.template.content, /<AnnualprocurementplansItemIssues/);
  assert.doesNotMatch(descriptor.template.content, /activeTab === 'issues'/);
  assert.match(descriptor.scriptSetup.content, /issuesDialog\.value\?\.showModal/);
  assert.match(descriptor.scriptSetup.content, /issuesPanelRef\.value\?\.reload/);
});
