import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { compileTemplate, parse } from '@vue/compiler-sfc'

const read = path => fs.readFileSync(new URL(path, import.meta.url), 'utf8')
const individualPage = read('../app/pages/evaluations/least-cost-selection/[uuid]/index.vue')
const workflowPanel = read('../app/components/tenders/LcsWorkflowPanel.vue')
const committeePanel = read('../app/components/tenders/LcsCommitteePanel.vue')
const tenderPage = read('../app/pages/tenders/[uuid]/index.vue')
const shortlistingPage = read('../app/pages/tenders/[uuid]/shortlisting.vue')
const bidderReview = read('../app/components/LcsBidderResponseReview.vue')
const responseTable = read('../app/components/lcs/ResponseTable.vue')

for (const [name, source] of [['individual evaluation', individualPage], ['tender workflow', workflowPanel], ['committee status', committeePanel], ['standalone shortlisting', shortlistingPage], ['bidder response review', bidderReview], ['response table', responseTable]]) {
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

test('authorised workflow actors can review every bidder response and committee evaluation', () => {
  assert.ok(workflowPanel.includes('Review bidder responses'))
  assert.ok(workflowPanel.includes('workspace.value?.actors?.is_chairperson'))
  assert.ok(workflowPanel.includes('workspace.value?.actors?.is_pmu_member'))
  assert.ok(workflowPanel.includes('workspace.value?.actors?.is_accounting_officer'))
  assert.ok(workflowPanel.includes('<LcsBidderResponseReview'))
  assert.ok(shortlistingPage.includes('Review bidder responses'))
  assert.ok(shortlistingPage.includes('<LcsBidderResponseReview'))
  assert.ok(bidderReview.includes('api.chairResponses'))
  assert.ok(bidderReview.includes('api.documents'))
  assert.ok(bidderReview.includes('Committee evaluations'))
  assert.ok(bidderReview.includes('Submitted bidder response'))
  assert.ok(bidderReview.includes('Not evaluated'))
})

test('shortlisting has a standalone workspace while later decisions remain in the tender workflow', () => {
  assert.ok(workflowPanel.includes('Open shortlisting'))
  assert.equal(workflowPanel.includes('LcsChairShortlist'), false)
  assert.ok(workflowPanel.includes(`/shortlisting`))
  assert.ok(shortlistingPage.includes('<LcsChairShortlist'))
  assert.ok(shortlistingPage.includes('Chairperson access required'))
  assert.ok(shortlistingPage.includes("workspace?.evaluation?.status !== 'CHAIR_REVIEW'"))
  assert.ok(workflowPanel.includes('PMU financial review'))
  assert.ok(workflowPanel.includes('Accounting Officer decision'))
  assert.ok(tenderPage.includes('<TendersLcsWorkflowPanel'))
  assert.ok(workflowPanel.includes("defineEmits(['updated', 'status', 'requires-spoc'])"))
  assert.ok(workflowPanel.includes("emit('status'"))
  assert.ok(workflowPanel.includes("emit('requires-spoc'"))
  assert.ok(tenderPage.includes("@status=\"lcsEvaluationStatus = $event\""))
  assert.ok(tenderPage.includes("@requires-spoc=\"lcsRequiresSpoc = $event\""))
  assert.ok(tenderPage.includes("'SHORTLISTING'"))
  assert.ok(tenderPage.includes("PMU_REVIEW: 'PMU_REVIEW'"))
  assert.ok(tenderPage.includes("ACCOUNTING_OFFICER_REVIEW: 'ACCOUNTING_OFFICER_REVIEW'"))
  assert.ok(tenderPage.includes("SPOC_REVIEW: 'SPOC_REVIEW'"))
  assert.ok(tenderPage.includes('const lcsApi = useLeastCostSelectionApi()'))
  assert.ok(tenderPage.includes("import { useLeastCostSelectionApi } from '~/features/least-cost-selection/api'"))
  assert.ok(tenderPage.includes('await loadLcsWorkflowState()'))
  assert.equal(tenderPage.includes("isLcs.value\n  && tender.value?.status === 'UNDER_EVALUATION'"), false)
  assert.ok(tenderPage.includes("result.data.evaluation.status !== 'APPROVED'"))
})

test('committee roles show whether the assigned voting user has evaluated', () => {
  assert.ok(committeePanel.includes('memberHasEvaluated(slot)'))
  assert.ok(committeePanel.includes('Evaluated'))
  assert.ok(committeePanel.includes('Not evaluated'))
  assert.ok(committeePanel.includes('Not required'))
  assert.ok(committeePanel.includes('progress.completed_bids >= progress.total_bids'))
})
