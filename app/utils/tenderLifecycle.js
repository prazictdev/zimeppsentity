const STAGE_STATUS = {
  PREPARATION: ['DRAFT', 'METHOD_DETERMINED'],
  GOVERNANCE: ['PENDING_REVIEW', 'PENDING_APPROVAL', 'APPROVED'],
  MARKET: ['PUBLISHED'],
  OPENING: ['SUBMISSIONS_CLOSED', 'OPENED'],
  EVALUATION: ['UNDER_EVALUATION'],
  SHORTLISTING: ['UNDER_EVALUATION'],
  PMU_REVIEW: ['UNDER_EVALUATION'],
  ACCOUNTING_OFFICER_REVIEW: ['UNDER_EVALUATION'],
  SPOC_REVIEW: ['UNDER_EVALUATION'],
  AWARD: ['EVALUATED', 'INTENTION_TO_AWARD', 'STANDSTILL', 'AWARDED'],
  CONTRACT: ['CONTRACTED', 'COMPLETED'],
}

const icon = {
  PREPARATION: 'lucide:file-pen-line',
  GOVERNANCE: 'lucide:badge-check',
  MARKET: 'lucide:megaphone',
  OPENING: 'lucide:folder-open',
  EVALUATION: 'lucide:list-checks',
  SHORTLISTING: 'lucide:list-filter',
  PMU_REVIEW: 'lucide:clipboard-check',
  ACCOUNTING_OFFICER_REVIEW: 'lucide:badge-check',
  SPOC_REVIEW: 'lucide:landmark',
  AWARD: 'lucide:trophy',
  CONTRACT: 'lucide:file-signature',
}

const stage = (key, label, summary) => ({ key, label, icon: icon[key], statuses: STAGE_STATUS[key] ?? [], summary })

const standardStages = ({ market = 'Published tender', opening = 'Bid opening', evaluation = 'Bid evaluation', award = 'Award process' } = {}) => [
  stage('PREPARATION', 'Preparation', 'Define the procurement method, requirements, bidding document, participation route and evaluation approach.'),
  stage('GOVERNANCE', 'Review & approval', 'Reviewers and approvers validate the tender before it is released to the market.'),
  stage('MARKET', market, 'Manage bidder clarifications and addenda while submissions are open.'),
  stage('OPENING', opening, 'Open sealed responses through the controlled opening workflow.'),
  stage('EVALUATION', evaluation, 'Complete the evaluation steps required by the selected method and record the recommendation.'),
  stage('AWARD', award, 'Complete approvals, the intention to award, standstill and the final award decision.'),
  stage('CONTRACT', 'Contract', 'Record the resulting contract and follow the procurement through completion.'),
]

const consultancyNames = {
  QCBS: 'Quality and Cost Based Selection',
  QBS: 'Quality Based Selection',
  FBS: 'Fixed Budget Selection',
  CQS: 'Consultants Qualifications Selection',
  SSS: 'Single Source Selection',
}

function identity(value) {
  return String(value || '').trim().toUpperCase()
}

export function resolveTenderLifecycle({ procurementMethodCode, procurementMethodName, evaluationMethodCode } = {}) {
  const procurementCode = identity(procurementMethodCode)
  const procurementIdentity = `${procurementCode} ${identity(procurementMethodName)}`
  const evaluationCode = identity(evaluationMethodCode)
  const isRfq = procurementIdentity.includes('RFQ') || procurementIdentity.includes('REQUEST FOR QUOT')
  const isRfp = procurementCode === 'RFP' || procurementIdentity.includes('REQUEST FOR PROPOS')
  const isDirect = procurementIdentity.includes('DIRECT') || evaluationCode === 'SSS'
  const consultancyName = consultancyNames[evaluationCode]

  if (isRfq) {
    return {
      code: 'RFQ',
      name: 'Request for Quotations',
      stages: [
        stage('PREPARATION', 'RFQ preparation', 'Define the requirement, quotation conditions, invited suppliers and compliance checks.'),
        stage('GOVERNANCE', 'RFQ authorization', 'Confirm the RFQ route, threshold position, exemption where applicable and approving authority.'),
        stage('MARKET', 'Request quotations', 'Issue the request and manage supplier questions until the quotation deadline.'),
        stage('OPENING', 'Quotation opening', 'Open submitted quotations and record the controlled opening.'),
        stage('EVALUATION', 'Quotation evaluation', 'The authorised evaluator checks compliance and compares evaluated quotation amounts.'),
        stage('AWARD', 'Selection & award', 'Approve the recommended responsive quotation and record the award.'),
        stage('CONTRACT', 'Purchase contract', 'Record the purchase order or contract and monitor delivery.'),
      ],
    }
  }

  if (isRfp || consultancyName) {
    const evaluationLabel = consultancyName ? `${evaluationCode} evaluation` : 'Proposal evaluation'
    const evaluationSummary = evaluationCode === 'QBS'
      ? 'Rank technical quality, identify the highest-ranked consultant and proceed to negotiation without comparative financial scoring.'
      : evaluationCode === 'QCBS'
        ? 'Complete technical evaluation first, open qualified financial proposals and combine quality and cost scores.'
        : evaluationCode === 'FBS'
          ? 'Complete technical evaluation, then select the highest-ranked qualified proposal within the fixed budget.'
          : evaluationCode === 'CQS'
            ? 'Compare consultant qualifications, select the best-qualified firm and proceed to negotiation.'
            : evaluationCode === 'SSS'
              ? 'Assess the approved single-source consultant and document the negotiation and value-for-money decision.'
              : 'Evaluate technical proposals and, where the selected method requires it, open and assess financial proposals.'

    return {
      code: evaluationCode || 'RFP',
      name: consultancyName ? `${consultancyName} RFP` : 'Request for Proposals',
      stages: [
        stage('PREPARATION', 'RFP preparation', 'Prepare the terms of reference, proposal data sheet, selection method and shortlisted participation route.'),
        stage('GOVERNANCE', 'RFP review & approval', 'Reviewers and approvers validate the RFP and its selection structure before issue.'),
        stage('MARKET', 'RFP issued', 'Issue the RFP and manage consultant clarifications and addenda before closing.'),
        stage('OPENING', evaluationCode === 'QBS' ? 'Technical proposal opening' : 'Proposal opening', evaluationCode === 'QBS' ? 'Open technical proposals through the controlled opening workflow.' : 'Open proposals using the envelope sequence required by the selection method.'),
        stage('EVALUATION', evaluationLabel, evaluationSummary),
        stage('AWARD', isDirect || ['QBS', 'CQS', 'SSS'].includes(evaluationCode) ? 'Negotiation & award' : 'Recommendation & award', 'Complete the recommendation, required negotiation or approvals, standstill where applicable, and final award.'),
        stage('CONTRACT', 'Consultancy contract', 'Record the negotiated consultancy contract and monitor the assignment.'),
      ],
    }
  }

  if (isDirect) {
    return {
      code: 'DIRECT',
      name: 'Direct Procurement',
      stages: standardStages({ market: 'Supplier engagement', opening: 'Offer opening', evaluation: 'Offer assessment', award: 'Negotiation & award' }),
    }
  }

  if (['LCS', 'LEAST_COST_SELECTION'].includes(evaluationCode)) {
    return {
      code: 'LCS',
      name: 'Competitive bidding · Least Cost Selection',
      stages: [
        stage('PREPARATION', 'Preparation', 'Define the procurement method, requirements, bidding document, participation route and evaluation approach.'),
        stage('GOVERNANCE', 'Review & approval', 'Reviewers and approvers validate the tender before it is released to the market.'),
        stage('MARKET', 'Published tender', 'Manage bidder clarifications and addenda while submissions are open.'),
        stage('OPENING', 'Bid opening', 'Open sealed responses through the controlled opening workflow.'),
        stage('EVALUATION', 'Least-cost evaluation', 'Voting committee members complete and commit their individual compliance evaluations.'),
        stage('SHORTLISTING', 'Shortlisting', 'The chairperson reviews the committed decisions, confirms responsive bidders and submits the shortlist.'),
        stage('PMU_REVIEW', 'PMU review', 'The Procurement Management Unit verifies the evaluation process and recommendation.'),
        stage('ACCOUNTING_OFFICER_REVIEW', 'Accounting Officer', 'The Accounting Officer reviews the PMU recommendation and determines the required approval route.'),
        stage('SPOC_REVIEW', 'SPOC review', 'The Special Procurement Oversight Committee reviews tenders that require statutory oversight.'),
        stage('AWARD', 'Recommendation & award', 'Complete approvals, the intention to award, standstill and the final award decision.'),
        stage('CONTRACT', 'Contract', 'Record the resulting contract and follow the procurement through completion.'),
      ],
    }
  }

  if (['LREB', 'LOWEST_EVALUATED_RESPONSIVE_BID'].includes(evaluationCode)) {
    return { code: 'LREB', name: 'Competitive bidding · Lowest Evaluated Responsive Bid', stages: standardStages({ evaluation: 'Responsiveness & price evaluation' }) }
  }

  return { code: evaluationCode || procurementCode || 'STANDARD', name: 'Competitive procurement', stages: standardStages() }
}
