import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { compileTemplate, parse } from '@vue/compiler-sfc'

const read = path => fs.readFileSync(new URL(path, import.meta.url), 'utf8')
const individualPage = read('../app/pages/evaluations/least-cost-selection/[uuid]/index.vue')
const workflowPanel = read('../app/components/tenders/LcsWorkflowPanel.vue')
const committeePanel = read('../app/components/tenders/LcsCommitteePanel.vue')
const tenderPage = read('../app/pages/tenders/[uuid]/index.vue')

for (const [name, source] of [['individual evaluation', individualPage], ['tender workflow', workflowPanel], ['committee status', committeePanel]]) {
  test(`${name} template compiles`, () => {
    const { descriptor } = parse(source)
    const result = compileTemplate({ source: descriptor.template.content, filename: name, id: name.replaceAll(' ', '-') })
    assert.deepEqual(result.errors, [])
  })
}

test('personal workspace stops after the individual evaluation', () => {
  assert.ok(individualPage.includes('Individual evaluation'))
  assert.ok(individualPage.includes('commitEvaluation'))
  assert.equal(individualPage.includes('LcsChairShortlist'), false)
  assert.equal(individualPage.includes('PMU financial review'), false)
  assert.equal(individualPage.includes('Accounting Officer decision'), false)
})

test('shortlisting and later decisions live in the tender workflow', () => {
  assert.ok(workflowPanel.includes('Proceed to shortlisting'))
  assert.ok(workflowPanel.includes('LcsChairShortlist'))
  assert.ok(workflowPanel.includes('PMU financial review'))
  assert.ok(workflowPanel.includes('Accounting Officer decision'))
  assert.ok(tenderPage.includes('<TendersLcsWorkflowPanel'))
  assert.ok(workflowPanel.includes("defineEmits(['updated', 'status'])"))
  assert.ok(workflowPanel.includes("emit('status'"))
  assert.ok(tenderPage.includes("@status=\"lcsEvaluationStatus = $event\""))
  assert.ok(tenderPage.includes("'SHORTLISTING'"))
})

test('committee roles show whether the assigned voting user has evaluated', () => {
  assert.ok(committeePanel.includes('memberHasEvaluated(slot)'))
  assert.ok(committeePanel.includes('Evaluated'))
  assert.ok(committeePanel.includes('Not evaluated'))
  assert.ok(committeePanel.includes('Not required'))
  assert.ok(committeePanel.includes('progress.completed_bids >= progress.total_bids'))
})
