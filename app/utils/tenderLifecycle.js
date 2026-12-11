const STAGE_STATUS = {
  PREPARATION: ['DRAFT', 'METHOD_DETERMINED'],
  EOI: ['DRAFT', 'PENDING_REVIEW', 'PENDING_APPROVAL', 'APPROVED', 'PUBLISHED'],
  EOI_SHORTLIST: ['SUBMISSIONS_CLOSED', 'OPENED', 'UNDER_EVALUATION'],
  RFP_PREPARATION: ['DRAFT', 'METHOD_DETERMINED'],
  RFP_GOVERNANCE: ['PENDING_REVIEW', 'PENDING_APPROVAL', 'APPROVED'],
  RFP_MARKET: ['PUBLISHED'],
  RFP_OPENING: ['SUBMISSIONS_CLOSED', 'OPENED'],
  GOVERNANCE: ['PENDING_REVIEW', 'PENDING_APPROVAL', 'APPROVED'],
  MARKET: ['PUBLISHED'],
  OPENING: ['SUBMISSIONS_CLOSED', 'OPENED'],
  EVALUATION: ['UNDER_EVALUATION'],
  SHORTLISTING: ['UNDER_EVALUATION'],
  PMU_REVIEW: ['UNDER_EVALUATION'],
  ACCOUNTING_OFFICER_REVIEW: ['UNDER_EVALUATION'],
  SPOC_REVIEW: ['UNDER_EVALUATION'],
  NEGOTIATION: ['UNDER_EVALUATION'],
  AWARD: ['EVALUATED', 'INTENTION_TO_AWARD', 'STANDSTILL', 'AWARDED'],
  CONTRACT: ['CONTRACTED', 'COMPLETED'],
}

const icon = {
  PREPARATION: 'lucide:file-pen-line',
  EOI: 'lucide:megaphone',
  EOI_SHORTLIST: 'lucide:list-filter',
  RFP_PREPARATION: 'lucide:file-pen-line',
  RFP_GOVERNANCE: 'lucide:badge-check',
  RFP_MARKET: 'lucide:send',
  RFP_OPENING: 'lucide:folder-open',
  GOVERNANCE: 'lucide:badge-check',
  MARKET: 'lucide:megaphone',
  OPENING: 'lucide:folder-open',
  EVALUATION: 'lucide:list-checks',
  SHORTLISTING: 'lucide:list-filter',
  PMU_REVIEW: 'lucide:clipboard-check',
  ACCOUNTING_OFFICER_REVIEW: 'lucide:badge-check',
  SPOC_REVIEW: 'lucide:landmark',
  NEGOTIATION: 'lucide:handshake',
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

export function resolveConsultancyLifecycleStage({ tenderStatus, eoiRequired = false, eoiStatus, eoiEvaluationStatus, recommendationStatus } = {}) {
  const status = identity(tenderStatus)
  const noticeStatus = identity(eoiStatus)
  const shortlistStatus = identity(eoiEvaluationStatus)
  const reportStatus = identity(recommendationStatus)

  if (eoiRequired && noticeStatus !== 'EVALUATED') {
    return shortlistStatus || ['CLOSED', 'EVALUATED'].includes(noticeStatus) ? 'EOI_SHORTLIST' : 'EOI'
  }
  if (['DRAFT', 'METHOD_DETERMINED'].includes(status)) return 'RFP_PREPARATION'
  if (['PENDING_REVIEW', 'PENDING_APPROVAL', 'APPROVED'].includes(status)) return 'RFP_GOVERNANCE'
  if (status === 'PUBLISHED') return 'RFP_MARKET'
  if (['SUBMISSIONS_CLOSED', 'OPENED'].includes(status)) return 'RFP_OPENING'
  if (status === 'UNDER_EVALUATION') {
    if (reportStatus === 'PMU_REVIEW') return 'PMU_REVIEW'
    if (reportStatus === 'ACCOUNTING_OFFICER_REVIEW') return 'ACCOUNTING_OFFICER_REVIEW'
    if (reportStatus.startsWith('SPOC_')) return 'SPOC_REVIEW'
    if (reportStatus === 'APPROVED_FOR_NEGOTIATION') return 'NEGOTIATION'
    return 'EVALUATION'
  }
  if (['EVALUATED', 'INTENTION_TO_AWARD', 'STANDSTILL', 'AWARDED'].includes(status)) return 'AWARD'
  if (['CONTRACTED', 'COMPLETED'].includes(status)) return 'CONTRACT'
  return ''
}

export function resolveTenderLifecycle({ procurementMethodCode, procurementMethodName, evaluationMethodCode, eoiRequired = false, spocRequired = null } = {}) {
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

    const stages = [
      ...(eoiRequired ? [
        stage('EOI', 'Expression of interest', 'Publish the EOI, receive responses and close the submission window before qualification.'),
        stage('EOI_SHORTLIST', 'EOI shortlist', 'Evaluate EOI responses and obtain the required PMU, Accounting Officer and SPOC approval for the shortlist.'),
      ] : []),
      stage('RFP_PREPARATION', 'RFP preparation', 'Prepare the terms of reference, proposal data sheet, selection method and shortlisted participation route.'),
      stage('RFP_GOVERNANCE', 'RFP review & approval', 'Reviewers and approvers validate the RFP and its selection structure before issue.'),
      stage('RFP_MARKET', 'RFP issued', 'Issue the RFP to eligible consultants and manage clarifications and addenda before closing.'),
      stage('RFP_OPENING', evaluationCode === 'QBS' ? 'Technical proposal opening' : 'Proposal opening', evaluationCode === 'QBS' ? 'Open technical proposals through the controlled opening workflow.' : 'Open proposals using the envelope sequence required by the selection method.'),
      stage('EVALUATION', evaluationLabel, evaluationSummary),
      stage('PMU_REVIEW', 'PMU review', 'The PMU reviews the evaluation record, ranking, signed minutes and recommendation.'),
      stage('ACCOUNTING_OFFICER_REVIEW', 'Accounting Officer', 'The Accounting Officer decides the recommendation and the applicable oversight route.'),
      ...(spocRequired !== false ? [stage('SPOC_REVIEW', spocRequired ? 'SPOC review' : 'SPOC (if required)', 'Complete statutory oversight when the value and applicable rules require SPOC certification.')] : []),
      stage('NEGOTIATION', 'Contract negotiation', 'Negotiate with the method-compliant ranked consultant and record a successful or failed outcome.'),
      stage('AWARD', 'Award', 'Create and approve the award, issue notices, complete standstill and confirm the final award.'),
      stage('CONTRACT', 'Consultancy contract', 'Record the negotiated consultancy contract and monitor the assignment.'),
    ]

    return {
      code: evaluationCode || 'RFP',
      name: consultancyName ? `${consultancyName} RFP` : 'Request for Proposals',
      stages,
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
