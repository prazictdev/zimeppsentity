import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { compileTemplate, parse } from '@vue/compiler-sfc';
import { resolveConsultancyLifecycleStage, resolveTenderLifecycle } from '../app/utils/tenderLifecycle.js';

const pageUrl = new URL('../app/pages/tenders/[uuid]/index.vue', import.meta.url);
const pageSource = fs.readFileSync(pageUrl, 'utf8');
const { descriptor } = parse(pageSource);
const awardPanelUrl = new URL('../app/components/tenders/AwardChallengePanel.vue', import.meta.url);
const awardPanelSource = fs.readFileSync(awardPanelUrl, 'utf8');
const { descriptor: awardPanelDescriptor } = parse(awardPanelSource);
const awardWorkspaceUrl = new URL('../app/pages/awards/[uuid].vue', import.meta.url);
const awardWorkspaceSource = fs.readFileSync(awardWorkspaceUrl, 'utf8');
const { descriptor: awardWorkspaceDescriptor } = parse(awardWorkspaceSource);
const lcsApiSource = fs.readFileSync(new URL('../app/features/least-cost-selection/api.js', import.meta.url), 'utf8');
const negotiationPanelUrl = new URL('../app/components/tenders/ConsultancyNegotiationPanel.vue', import.meta.url);
const negotiationPanelSource = fs.readFileSync(negotiationPanelUrl, 'utf8');
const { descriptor: negotiationPanelDescriptor } = parse(negotiationPanelSource);

test('tender detail template compiles', () => {
  const result = compileTemplate({ source: descriptor.template.content, filename: pageUrl.pathname, id: 'tender-stage-workspace' });
  assert.deepEqual(result.errors, []);
});

test('organizes tender detail into stage-specific workspaces', () => {
  const stages = resolveTenderLifecycle().stages;
  assert.deepEqual(stages.map(stage => stage.key), ['PREPARATION', 'GOVERNANCE', 'MARKET', 'OPENING', 'EVALUATION', 'AWARD', 'CONTRACT']);
  assert.ok(pageSource.includes('Current stage'));
  assert.ok(pageSource.includes('Actions for this stage'));
  assert.ok(pageSource.includes('defaultStageTab'));
  assert.ok(pageSource.includes('if (isEvaluationWorkspaceStage.value)'));
  assert.deepEqual(stages.find(stage => stage.key === 'EVALUATION').statuses, ['UNDER_EVALUATION']);
  assert.deepEqual(stages.find(stage => stage.key === 'AWARD').statuses, ['EVALUATED', 'INTENTION_TO_AWARD', 'STANDSTILL', 'AWARDED']);
  assert.equal(pageSource.includes("const awardTab = { key: 'award'"), false);
  assert.equal(pageSource.includes('TendersAwardChallengePanel'), false);
  assert.ok(pageSource.includes('`/awards/${uuid}`'));
  assert.ok(pageSource.includes("can('can.access.awards')"));
  assert.ok(pageSource.includes("const controlsTab = { key: 'controls', label: 'Procurement controls'"));
  assert.ok(pageSource.includes('historyTab, controlsTab'));
  assert.ok(pageSource.includes("activeTab === 'controls'"));
});

test('derives lifecycle labels from procurement and evaluation methods', () => {
  const rfq = resolveTenderLifecycle({ procurementMethodCode: 'RFQ', evaluationMethodCode: 'RFQ-COMPLIANCE' });
  assert.equal(rfq.stages.find(stage => stage.key === 'MARKET').label, 'Request quotations');
  assert.equal(rfq.stages.find(stage => stage.key === 'EVALUATION').label, 'Quotation evaluation');

  const qcbs = resolveTenderLifecycle({ procurementMethodCode: 'RFP', evaluationMethodCode: 'QCBS' });
  assert.equal(qcbs.stages.find(stage => stage.key === 'RFP_OPENING').label, 'Proposal opening');
  assert.equal(qcbs.stages.find(stage => stage.key === 'EVALUATION').label, 'QCBS evaluation');
  assert.match(qcbs.stages.find(stage => stage.key === 'EVALUATION').summary, /quality and cost scores/i);
  assert.deepEqual(qcbs.stages.map(stage => stage.key), ['RFP_PREPARATION', 'RFP_GOVERNANCE', 'RFP_MARKET', 'RFP_OPENING', 'EVALUATION', 'PMU_REVIEW', 'ACCOUNTING_OFFICER_REVIEW', 'SPOC_REVIEW', 'NEGOTIATION', 'AWARD', 'CONTRACT']);

  const qbs = resolveTenderLifecycle({ procurementMethodCode: 'RFP', evaluationMethodCode: 'QBS' });
  assert.equal(qbs.stages.find(stage => stage.key === 'RFP_OPENING').label, 'Technical proposal opening');
  assert.equal(qbs.stages.find(stage => stage.key === 'NEGOTIATION').label, 'Contract negotiation');

  const competitive = resolveTenderLifecycle({ procurementMethodName: 'Competitive Bidding', evaluationMethodCode: 'LCS' });
  assert.equal(competitive.stages.find(stage => stage.key === 'EVALUATION').label, 'Least-cost evaluation');
  assert.deepEqual(competitive.stages.map(stage => stage.key), ['PREPARATION', 'GOVERNANCE', 'MARKET', 'OPENING', 'EVALUATION', 'SHORTLISTING', 'PMU_REVIEW', 'ACCOUNTING_OFFICER_REVIEW', 'SPOC_REVIEW', 'AWARD', 'CONTRACT']);
  assert.equal(competitive.stages.find(stage => stage.key === 'SHORTLISTING').label, 'Shortlisting');
  assert.match(competitive.stages.find(stage => stage.key === 'SHORTLISTING').summary, /chairperson/i);
  assert.equal(competitive.stages.find(stage => stage.key === 'PMU_REVIEW').label, 'PMU review');
  assert.equal(competitive.stages.find(stage => stage.key === 'ACCOUNTING_OFFICER_REVIEW').label, 'Accounting Officer');
  assert.equal(competitive.stages.find(stage => stage.key === 'SPOC_REVIEW').label, 'SPOC review');

  for (const code of ['FBS', 'CQS', 'SSS']) {
    const profile = resolveTenderLifecycle({ procurementMethodCode: 'RFP', evaluationMethodCode: code });
    assert.equal(profile.stages.find(stage => stage.key === 'EVALUATION').label, `${code} evaluation`);
    assert.equal(profile.stages.find(stage => stage.key === 'AWARD').label, 'Award');
  }
});

test('models the complete consultancy EOI to award lifecycle', () => {
  const profile = resolveTenderLifecycle({ procurementMethodCode: 'RFP', evaluationMethodCode: 'QCBS', eoiRequired: true, spocRequired: true });
  assert.deepEqual(profile.stages.map(stage => stage.key), [
    'EOI', 'EOI_SHORTLIST', 'RFP_PREPARATION', 'RFP_GOVERNANCE', 'RFP_MARKET', 'RFP_OPENING',
    'EVALUATION', 'PMU_REVIEW', 'ACCOUNTING_OFFICER_REVIEW', 'SPOC_REVIEW', 'NEGOTIATION', 'AWARD', 'CONTRACT',
  ]);
  assert.equal(resolveConsultancyLifecycleStage({ tenderStatus: 'PUBLISHED', eoiRequired: true, eoiStatus: 'PUBLISHED' }), 'EOI');
  assert.equal(resolveConsultancyLifecycleStage({ tenderStatus: 'UNDER_EVALUATION', eoiRequired: true, eoiStatus: 'CLOSED', eoiEvaluationStatus: 'PMU_REVIEW' }), 'EOI_SHORTLIST');
  assert.equal(resolveConsultancyLifecycleStage({ tenderStatus: 'DRAFT', eoiRequired: true, eoiStatus: 'EVALUATED' }), 'RFP_PREPARATION');
  assert.equal(resolveConsultancyLifecycleStage({ tenderStatus: 'UNDER_EVALUATION', recommendationStatus: 'PMU_REVIEW' }), 'PMU_REVIEW');
  assert.equal(resolveConsultancyLifecycleStage({ tenderStatus: 'UNDER_EVALUATION', recommendationStatus: 'ACCOUNTING_OFFICER_REVIEW' }), 'ACCOUNTING_OFFICER_REVIEW');
  assert.equal(resolveConsultancyLifecycleStage({ tenderStatus: 'UNDER_EVALUATION', recommendationStatus: 'SPOC_SUBMITTED' }), 'SPOC_REVIEW');
  assert.equal(resolveConsultancyLifecycleStage({ tenderStatus: 'UNDER_EVALUATION', recommendationStatus: 'APPROVED_FOR_NEGOTIATION' }), 'NEGOTIATION');
  assert.equal(resolveConsultancyLifecycleStage({ tenderStatus: 'EVALUATED' }), 'AWARD');
  assert.ok(pageSource.includes('TendersConsultancyNegotiationPanel'));
  assert.ok(pageSource.includes("label: 'Complete consultancy evaluation'"));
});

test('provides an actionable ranked consultancy negotiation workspace', () => {
  const result = compileTemplate({ source: negotiationPanelDescriptor.template.content, filename: negotiationPanelUrl.pathname, id: 'consultancy-negotiation-panel' });
  assert.deepEqual(result.errors, []);
  assert.ok(negotiationPanelSource.includes('getTenderEvaluationResults'));
  assert.ok(negotiationPanelSource.includes('getTenderConsultancyNegotiations'));
  assert.ok(negotiationPanelSource.includes('saveTenderConsultancyNegotiation'));
  assert.ok(negotiationPanelSource.includes('Save negotiation outcome'));
  assert.ok(negotiationPanelSource.includes('Complete consultancy evaluation'));
});

test('loads the large tender specification only when its information tab is opened', () => {
  assert.ok(pageSource.includes("if (tab === 'overview' && !detailsLoaded.value"));
  assert.ok(pageSource.includes("if (activeTab.value === 'overview') loadDetails()"));
});

test('only exposes completion after a successful consultancy negotiation', () => {
  assert.ok(pageSource.includes("action !== 'complete_evaluation' || canCompleteConsultancyEvaluation.value"));
  assert.ok(pageSource.includes('consultancyWorkflow.value.negotiation_completed'));
  assert.ok(pageSource.includes("label: 'Complete consultancy evaluation'"));
});

test('implements the evaluated award recommendation on the award page', () => {
  const result = compileTemplate({ source: awardPanelDescriptor.template.content, filename: awardPanelUrl.pathname, id: 'award-challenge-panel' });
  assert.deepEqual(result.errors, []);
  assert.ok(awardPanelSource.includes('Current evaluation recommendation'));
  assert.ok(awardPanelSource.includes('result => result.recommended'));
  assert.ok(awardPanelSource.includes('applyEvaluationRecommendation()'));
  assert.ok(awardPanelSource.includes('Save Award Recommendation'));
  assert.ok(awardPanelSource.includes("&& !award.value"));
  assert.ok(awardPanelSource.includes('<LcsFinancialReview'));
  assert.ok(awardPanelSource.includes(':show-summary="false"'));
  assert.ok(awardPanelSource.includes('canDraftAward && canCreateAward && !isLcs'));
  assert.ok(awardPanelSource.includes('lcsApi.awardReview(props.tender.uuid)'));
  assert.ok(lcsApiSource.includes('/lcs/award-review'));
  assert.ok(awardPanelSource.includes('>Recommend Award</h2>'));
  assert.ok(awardPanelSource.includes('Create official award notice'));
  assert.ok(awardPanelSource.includes('publishTenderAward(props.tender.uuid)'));
  assert.equal(awardPanelSource.includes('Award actions'), false);
  assert.equal(awardPanelSource.includes('System evaluated'), false);
  assert.equal(awardPanelSource.includes('Issue proposed award'), false);
  assert.equal(awardPanelSource.includes('Award, standstill and challenges'), false);
  assert.equal(awardPanelSource.includes('Current award recommendation'), false);
});

test('award queue displays tenders in a compact register', () => {
  const awardQueueSource = fs.readFileSync(new URL('../app/pages/awards/index.vue', import.meta.url), 'utf8');

  assert.ok(awardQueueSource.includes('tender.award_queue_status'));
  assert.ok(awardQueueSource.includes("AWAITING_AWARD_GENERATION: 'badge-warning'"));
  assert.ok(awardQueueSource.includes('`/awards/${tender.uuid}`'));
  assert.ok(awardQueueSource.includes('<table class="table">'));
  assert.ok(awardQueueSource.includes('<th>Tender number</th><th>Title</th><th>Recommended on</th><th>Waiting time</th><th>Status</th>'));
  assert.ok(awardQueueSource.includes('tender.award?.recommended_at'));
  assert.ok(awardQueueSource.includes('waitingTime(tender.award?.recommended_at)'));
  assert.ok(awardQueueSource.includes('>View</NuxtLink>'));
  assert.equal(awardQueueSource.includes('Manage award'), false);
  assert.equal(awardQueueSource.includes('tender.scoped_awards'), false);
  assert.ok(awardQueueSource.includes("can('can.access.awards')"));
});

test('award management is a standalone workspace', () => {
  const result = compileTemplate({ source: awardWorkspaceDescriptor.template.content, filename: awardWorkspaceUrl.pathname, id: 'award-management-workspace' });

  assert.deepEqual(result.errors, []);
  assert.ok(awardWorkspaceSource.includes('<TendersAwardChallengePanel'));
  assert.ok(awardWorkspaceSource.includes('hide-award-summary'));
  assert.ok(awardWorkspaceSource.includes('Award details'));
  assert.ok(awardWorkspaceSource.includes('Award details'));
  assert.ok(awardWorkspaceSource.includes('tender.value?.scoped_awards'));
  assert.ok(awardWorkspaceSource.includes('tender.value?.response_rules'));
  assert.ok(awardWorkspaceSource.includes("=== 'SELECTED'"));
  assert.ok(awardWorkspaceSource.includes('Product / service awards'));
  assert.ok(awardWorkspaceSource.includes('Lot awards'));
  assert.ok(awardWorkspaceSource.includes('<th>Product / service</th>'));
  assert.ok(awardWorkspaceSource.includes('<th class="text-right">Quantity</th>'));
  assert.ok(awardWorkspaceSource.includes('<th class="text-right">Unit price</th>'));
  assert.ok(awardWorkspaceSource.includes('award.items'));
  assert.equal(awardWorkspaceSource.includes('View awarded products'), false);
  assert.ok(awardWorkspaceSource.includes('Create official award notice'));
  assert.ok(awardWorkspaceSource.includes('Confirm final award'));
  assert.ok(awardWorkspaceSource.includes('publishTenderAward(tender.value.uuid)'));
  assert.ok(awardWorkspaceSource.includes('finalizeTenderAward(tender.value.uuid)'));
  assert.ok(awardWorkspaceSource.includes('@challenge-state="setChallengeState"'));
  assert.ok(awardPanelSource.includes('shouldShowChallenges'));
  assert.ok(awardWorkspaceSource.includes("can('can.reverse.award')"));
  assert.ok(awardWorkspaceSource.includes('reverseTenderAward(tender.value.uuid'));
  assert.ok(awardWorkspaceSource.includes('Reverse award'));
  assert.ok(awardWorkspaceSource.includes("guardPage('can.access.awards'"));
});

test('award actions use dedicated permissions', () => {
  assert.ok(awardPanelSource.includes("can('can.create.award')"));
  assert.ok(awardPanelSource.includes("can('can.approve.award')"));
  assert.ok(awardPanelSource.includes("can('can.finalize.award')"));
  assert.ok(awardPanelSource.includes("can('can.decide.awardchallenges')"));
});
