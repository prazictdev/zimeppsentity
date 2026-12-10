<template>
  <section class="card border border-base-200 bg-base-100 shadow-sm">
    <div class="card-body gap-5 p-4 sm:p-5">
      <header class="flex items-center justify-between gap-3 border-b border-base-200 pb-4">
        <div class="flex items-center gap-3">
          <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-warning/10 text-warning">
            <Icon name="lucide:award" class="h-5 w-5" />
          </div>
          <h2 class="text-lg font-semibold">{{ hideAwardSummary ? 'Award actions' : 'Recommend Award' }}</h2>
        </div>
        <span v-if="isLcs" class="badge badge-success badge-soft shrink-0"><Icon name="lucide:calculator" class="h-3.5 w-3.5" />System evaluated</span>
      </header>

      <div v-if="message" class="alert py-2" :class="messageOk ? 'alert-success' : 'alert-error'">
        <Icon :name="messageOk ? 'lucide:check-circle-2' : 'lucide:alert-triangle'" class="h-4 w-4" />
        <span class="text-sm">{{ message }}</span>
      </div>

      <div v-if="loading" class="flex items-center gap-2 text-sm text-base-content/50"><span class="loading loading-spinner loading-sm" /> Loading award record…</div>
      <template v-else>
        <section v-if="isLcs && !hideAwardSummary" class="space-y-4">
          <div v-if="lcsReviewError" role="alert" class="alert alert-error alert-soft">
            <Icon name="lucide:triangle-alert" class="h-5 w-5" />
            <span>{{ lcsReviewError }}</span>
          </div>
          <LcsFinancialReview v-else :review="lcsFinancialReview" :show-summary="false" />

          <div v-if="lcsFinancialReview && !award" role="alert" class="alert alert-warning alert-soft">
            <Icon name="lucide:clock-3" class="h-5 w-5" />
            <span>The winning response has been calculated. The award record is created when the Accounting Officer or SPOC approval is completed.</span>
          </div>
        </section>

        <form v-if="canDraftAward && canCreateAward && !isLcs" class="grid gap-4 rounded-lg border border-base-200 p-4 sm:grid-cols-2" @submit.prevent="saveAward">
          <div v-if="recommendedResult" class="alert alert-success alert-soft items-start sm:col-span-2">
            <Icon name="lucide:badge-check" class="mt-0.5 h-5 w-5 shrink-0" />
            <div class="min-w-0">
              <p class="font-semibold">Current evaluation recommendation</p>
              <p class="text-sm">
                {{ resultBidderName(recommendedResult) }}
                <span v-if="recommendedResult.evaluated_amount != null"> · {{ formatMoney(recommendedResult.evaluated_amount, recommendedResult.currency_code || awardForm.currency_code) }}</span>
              </p>
              <p class="mt-1 text-xs opacity-70">This bidder was recommended by the completed evaluation. Confirm the amount and justification before recording the award recommendation.</p>
            </div>
          </div>

          <label class="fieldset sm:col-span-2"><span class="fieldset-legend">Recommended responsive bidder</span><select v-model.number="awardForm.supplier_bid_id" class="select w-full" required @change="selectBidder"><option :value="null" disabled>Select a passed evaluated bid</option><option v-for="result in passedResults" :key="result.supplier_bid_id" :value="result.supplier_bid_id">#{{ result.rank }} — {{ resultBidderName(result) }} ({{ result.consensus_total_score }} points){{ result.recommended ? ' — Evaluation recommendation' : '' }}</option></select></label>
          <label class="fieldset"><span class="fieldset-legend">Evaluated amount</span><input v-model.number="awardForm.amount" type="number" min="0" step="0.01" class="input input-bordered w-full" required></label>
          <label class="fieldset"><span class="fieldset-legend">Currency</span><input v-model.trim="awardForm.currency_code" maxlength="3" class="input input-bordered w-full uppercase" required></label>
          <label class="fieldset sm:col-span-2"><span class="fieldset-legend">Evaluation recommendation and justification</span><textarea v-model.trim="awardForm.justification" class="textarea textarea-bordered min-h-28 w-full" required /></label>
          <div class="flex justify-end sm:col-span-2"><button class="btn btn-primary" type="submit" :disabled="saving"><span v-if="saving" class="loading loading-spinner loading-sm" /><Icon v-else name="lucide:save" class="h-4 w-4" /> Save Award Recommendation</button></div>
        </form>

        <div v-if="award && !hideAwardSummary" class="rounded-lg border border-base-200 bg-base-200/20 p-4">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div><p class="text-sm font-semibold">Recommend Award</p><p class="mt-1 text-lg font-semibold">{{ award.supplier_name }}</p><p class="font-mono text-sm">{{ formatMoney(award.amount, award.currency_code) }}</p></div>
            <span class="badge badge-lg" :class="awardStatusClass">{{ pretty(award.status) }}</span>
          </div>
          <p class="mt-3 whitespace-pre-line text-sm">{{ award.justification }}</p>
          <div v-if="award.standstill_ends_at" class="mt-3 flex items-center gap-2 text-sm"><Icon name="lucide:calendar-clock" class="h-4 w-4 text-warning" /> Standstill ends {{ formatDate(award.standstill_ends_at) }}</div>
          <div class="mt-4 flex flex-wrap justify-end gap-2">
            <button v-if="award.status === 'DRAFT' && canApproveAward" type="button" class="btn btn-warning" :disabled="saving" @click="publishAward"><Icon name="lucide:file-badge" class="h-4 w-4" /> Create official award notice</button>
            <button v-if="['PUBLISHED', 'STANDSTILL'].includes(award.status) && canFinalizeAward" type="button" class="btn btn-success" :disabled="saving || hasOpenChallenge" @click="finalizeAward"><Icon name="lucide:badge-check" class="h-4 w-4" /> Confirm final award</button>
          </div>
        </div>

        <div v-if="hideAwardSummary && award && (canPublishAward || canConfirmFinalAward)" class="flex flex-wrap justify-end gap-2">
          <button v-if="canPublishAward" type="button" class="btn btn-warning btn-sm" :disabled="saving" @click="publishAward"><Icon name="lucide:file-badge" class="h-4 w-4" />Create official award notice</button>
          <button v-if="canConfirmFinalAward" type="button" class="btn btn-success btn-sm" :disabled="saving || hasOpenChallenge" @click="finalizeAward"><Icon name="lucide:badge-check" class="h-4 w-4" />Confirm final award</button>
        </div>

        <div>
          <div class="mb-2 flex items-center justify-between"><h3 class="text-sm font-semibold">Challenges and reviews</h3><span class="badge badge-ghost">{{ challenges.length }}</span></div>
          <div v-if="challenges.length === 0" class="rounded-lg border border-dashed border-base-300 p-5 text-center text-sm text-base-content/50">No challenge has been lodged.</div>
          <div v-else class="space-y-3">
            <article v-for="challenge in challenges" :key="challenge.uuid || challenge.id" class="rounded-lg border border-base-200 p-4">
              <div class="flex flex-wrap items-start justify-between gap-2"><div><p class="font-medium">Challenge {{ challenge.uuid || `#${challenge.id}` }}</p><p class="text-xs text-base-content/50">Lodged {{ formatDate(challenge.lodged_at) }}</p></div><span class="badge" :class="['LODGED', 'UNDER_REVIEW', 'REFERRED'].includes(challenge.status) ? 'badge-warning' : 'badge-neutral'">{{ pretty(challenge.status) }}</span></div>
              <p class="mt-3 whitespace-pre-line text-sm">{{ challenge.grounds }}</p>
              <div v-if="challenge.decision" class="mt-3 rounded bg-base-200/50 p-3 text-sm"><strong>Decision:</strong> {{ challenge.decision }}<p v-if="challenge.remedy"><strong>Remedy:</strong> {{ challenge.remedy }}</p></div>
              <form v-if="canDecideAwardChallenges && ['LODGED', 'UNDER_REVIEW', 'REFERRED'].includes(challenge.status)" class="mt-4 grid gap-2 sm:grid-cols-2" @submit.prevent="decide(challenge)">
                <select v-model="challenge.decision_status" class="select select-sm select-bordered" required><option value="CONCEDED">Concede challenge</option><option value="REJECTED">Reject challenge</option><option value="REFERRED">Refer to PPRA</option><option value="UPHELD">Uphold and order remedy</option></select>
                <input v-model.trim="challenge.decision_text" class="input input-sm input-bordered" placeholder="Decision reasons" required>
                <input v-model.trim="challenge.remedy_text" class="input input-sm input-bordered sm:col-span-2" placeholder="Remedy, where applicable">
                <div class="flex justify-end sm:col-span-2"><button class="btn btn-sm btn-primary" type="submit" :disabled="saving">Record decision</button></div>
              </form>
            </article>
          </div>
        </div>
      </template>
    </div>
  </section>
</template>

<script setup>
import LcsFinancialReview from '~/components/LcsFinancialReview.vue'
import { useLeastCostSelectionApi } from '~/features/least-cost-selection/api'

const props = defineProps({
  tender: { type: Object, required: true },
  hideAwardSummary: { type: Boolean, default: false },
})
const emit = defineEmits(['updated'])
const { can, guardAction } = useCheckPermission()
const { getTenderAward, saveTenderAward, publishTenderAward, finalizeTenderAward, getTenderChallenges, decideTenderChallenge, getTenderEvaluationResults } = useTenderHelper()
const lcsApi = useLeastCostSelectionApi()
const loading = ref(true)
const saving = ref(false)
const award = ref(null)
const challenges = ref([])
const evaluationResults = ref([])
const lcsFinancialReview = ref(null)
const lcsReviewError = ref('')
const message = ref('')
const messageOk = ref(true)
const awardForm = reactive({ supplier_bid_id: null, supplier_company_id: null, supplier_name: '', amount: null, currency_code: 'USD', justification: '' })

const canCreateAward = computed(() => can('can.create.award'))
const canApproveAward = computed(() => can('can.approve.award'))
const canFinalizeAward = computed(() => can('can.finalize.award'))
const canDecideAwardChallenges = computed(() => can('can.decide.awardchallenges'))
const canDraftAward = computed(() => ['EVALUATED', 'INTENTION_TO_AWARD'].includes(props.tender.status) && !award.value)
const hasOpenChallenge = computed(() => challenges.value.some(challenge => ['LODGED', 'UNDER_REVIEW', 'REFERRED'].includes(challenge.status)))
const canPublishAward = computed(() => award.value?.status === 'DRAFT' && canApproveAward.value)
const canConfirmFinalAward = computed(() => ['PUBLISHED', 'STANDSTILL'].includes(award.value?.status) && canFinalizeAward.value)
const awardStatusClass = computed(() => award.value?.status === 'FINALIZED' ? 'badge-success' : award.value?.status === 'DRAFT' ? 'badge-warning' : 'badge-info')
const passedResults = computed(() => evaluationResults.value.filter(result => result.passed))
const recommendedResult = computed(() => passedResults.value.find(result => result.recommended) ?? null)
const isLcs = computed(() => ['LCS', 'LEAST_COST_SELECTION'].includes(String(props.tender?.bidevaluationmethod?.code || props.tender?.evaluationcriterion?.code || '').toUpperCase()))

function pretty(value) { return String(value || '—').replaceAll('_', ' ') }
function formatDate(value) { return value ? new Date(value).toLocaleString('en-ZW', { dateStyle: 'medium', timeStyle: value.includes?.('T') ? 'short' : undefined }) : '—' }
function formatMoney(value, currency) { const amount = Number(value); return Number.isFinite(amount) ? `${currency || 'USD'} ${amount.toLocaleString('en-ZW', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—' }
function resultBidderName(result) { return result?.supplier_bid?.company?.name || `Bid ${result?.supplier_bid_id || '—'}` }

function hydrateAward(value) {
  award.value = value
  if (value) Object.assign(awardForm, { supplier_company_id: value.supplier_company_id, supplier_name: value.supplier_name || '', amount: Number(value.amount), currency_code: value.currency_code || 'USD', justification: value.justification || '' })
}

function selectBidder() {
  const result = evaluationResults.value.find(candidate => Number(candidate.supplier_bid_id) === Number(awardForm.supplier_bid_id))
  awardForm.supplier_company_id = result?.supplier_bid?.company?.id ?? null
  awardForm.supplier_name = result?.supplier_bid?.company?.name ?? ''
  if (result?.evaluated_amount != null) awardForm.amount = Number(result.evaluated_amount)
}

function applyEvaluationRecommendation() {
  const result = recommendedResult.value
  if (!result || award.value) return

  awardForm.supplier_bid_id = result.supplier_bid_id
  selectBidder()
  if (!awardForm.justification) {
    awardForm.justification = result.consensus_notes || result.recommendation || 'Recommended following the completed evaluation and approved ranking.'
  }
}

async function load() {
  loading.value = true
  lcsReviewError.value = ''
  try {
    const [awardResult, challengeResult, resultsResult, lcsResult] = await Promise.all([
      getTenderAward(props.tender.uuid),
      getTenderChallenges(props.tender.uuid),
      getTenderEvaluationResults(props.tender.uuid),
      isLcs.value && !props.hideAwardSummary ? lcsApi.awardReview(props.tender.uuid) : Promise.resolve(null),
    ])
    hydrateAward(awardResult.data.value?.data ?? null)
    challenges.value = (challengeResult.data.value?.data ?? []).map(challenge => ({ ...challenge, decision_status: 'CONCEDED', decision_text: '', remedy_text: '' }))
    evaluationResults.value = resultsResult.data.value?.data ?? []
    if (isLcs.value) {
      lcsFinancialReview.value = lcsResult?.ok ? lcsResult.data : null
      lcsReviewError.value = lcsResult?.ok ? '' : lcsResult?.error || 'The least-cost award comparison could not be loaded.'
    } else {
      lcsFinancialReview.value = null
    }
    if (award.value?.supplier_company_id) awardForm.supplier_bid_id = evaluationResults.value.find(result => Number(result.supplier_bid?.company?.id) === Number(award.value.supplier_company_id))?.supplier_bid_id ?? null
    applyEvaluationRecommendation()
  } finally { loading.value = false }
}

async function perform(operation, successMessage) {
  saving.value = true
  message.value = ''
  let succeeded = false
  try {
    const { data, status, error } = await operation()
    messageOk.value = status.value
    message.value = status.value ? data.value?.message || successMessage : error.value?.data?.message || 'The award action failed.'
    if (status.value) {
      succeeded = true
      await load()
      emit('updated')
    }
  } finally { saving.value = false }

  return succeeded
}

async function saveAward() {
  if (!guardAction('can.create.award', 'You do not have permission to create award recommendations.')) return
  const { supplier_bid_id: _supplierBidId, ...payload } = awardForm
  await perform(() => saveTenderAward(props.tender.uuid, { ...payload, supplier_company_id: awardForm.supplier_company_id || null }), 'Award recommendation saved.')
}
async function publishAward() {
  if (!guardAction('can.approve.award', 'You do not have permission to approve award notices.')) return
  await perform(() => publishTenderAward(props.tender.uuid), 'Official award notice created and standstill started.')
}
async function finalizeAward() {
  if (!guardAction('can.finalize.award', 'You do not have permission to finalize awards.')) return
  await perform(() => finalizeTenderAward(props.tender.uuid), 'Final award confirmed.')
}
async function decide(challenge) {
  if (!guardAction('can.decide.awardchallenges', 'You do not have permission to decide award challenges.')) return
  await perform(() => decideTenderChallenge(props.tender.uuid, challenge.uuid || challenge.id, { status: challenge.decision_status, decision: challenge.decision_text, remedy: challenge.remedy_text || null }), 'Challenge decision recorded.')
}

onMounted(load)
</script>
