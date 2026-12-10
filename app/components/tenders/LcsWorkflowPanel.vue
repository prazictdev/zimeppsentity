<template>
  <section v-if="workspace && evaluation.status !== 'COMMITTEE_SETUP'" class="mt-5 overflow-hidden rounded-xl border border-base-200 bg-base-100">
    <header class="flex flex-col gap-3 border-b border-base-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div>
        <div class="flex flex-wrap items-center gap-2">
          <h2 class="text-lg font-semibold">Evaluation workflow</h2>
          <span class="badge badge-outline badge-sm">{{ humanize(evaluation.status) }}</span>
        </div>
        <p class="mt-1 text-sm text-base-content/60">Individual assessments are completed in My Evaluations. Shortlisting and approvals continue here.</p>
      </div>
      <div class="flex flex-wrap gap-2 self-start sm:self-auto">
        <button v-if="canReviewResponses" type="button" class="btn btn-outline btn-sm" @click="bidderReviewDialog?.open()">
          <Icon name="lucide:scan-search" class="h-4 w-4" />Review bidder responses
        </button>
        <button v-if="workspace.minutes_url" type="button" class="btn btn-outline btn-sm" @click="openMinutes">
          <Icon name="lucide:file-text" class="h-4 w-4" />View committee minutes
        </button>
      </div>
    </header>

    <div class="space-y-4 p-4 sm:p-5">
      <div v-if="message" role="alert" class="alert py-2" :class="messageOk ? 'alert-success' : 'alert-error'">
        <Icon :name="messageOk ? 'lucide:circle-check' : 'lucide:triangle-alert'" class="h-4 w-4" />
        <span class="text-sm">{{ message }}</span>
      </div>

      <template v-if="evaluation.status === 'INDIVIDUAL_EVALUATION'">
        <div class="overflow-x-auto rounded-lg border border-base-200">
          <table class="table table-sm">
            <thead><tr><th>Voting member</th><th>Role</th><th>Completed evaluations</th><th>Status</th></tr></thead>
            <tbody>
              <tr v-for="member in votingMembers" :key="member.uuid">
                <td><p class="font-medium">{{ member.name }}</p><p class="text-xs text-base-content/50">{{ member.email }}</p></td>
                <td>{{ member.role }}</td>
                <td>{{ member.completed_bids }} of {{ workspace.bids.length }}</td>
                <td><span class="badge badge-sm" :class="member.completed_bids === workspace.bids.length ? 'badge-success' : 'badge-warning'">{{ member.completed_bids === workspace.bids.length ? 'Complete' : 'Pending action' }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
        <div role="alert" class="alert alert-info">
          <Icon name="lucide:clock-3" class="h-5 w-5" />
          <div><p class="font-semibold">Waiting for all voting members</p><p class="text-sm">Proceed to shortlisting becomes available here after every voting member commits an evaluation for every bidder.</p></div>
        </div>
      </template>

      <template v-else-if="evaluation.status === 'CHAIR_REVIEW'">
        <div class="flex flex-col gap-4 rounded-lg border border-success/30 bg-success/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><p class="font-semibold">All committee members have evaluated</p><p class="text-sm text-base-content/60">The chairperson can now review the committed decisions and prepare the shortlist.</p></div>
          <NuxtLink v-if="workspace.actors.is_chairperson" :to="`/tenders/${tender.uuid}/shortlisting`" class="btn btn-primary"><Icon name="lucide:list-checks" class="h-4 w-4" />Open shortlisting</NuxtLink>
          <span v-else class="badge badge-warning">Waiting for chairperson</span>
        </div>
      </template>

      <div v-else-if="workspace.actors.is_pmu_member && evaluation.status === 'PMU_REVIEW'" class="card border border-info/30 bg-base-100">
        <div class="card-body gap-4 p-4 sm:p-5">
          <div><h3 class="font-semibold">PMU financial review</h3><p class="text-sm text-base-content/60">Review the shortlisted recommendation before forwarding it to the Accounting Officer.</p></div>
          <LcsFinancialReview :review="workspace.financial_review" />
          <LcsCommentsThread v-if="workspace.comments_thread?.length" :comments="workspace.comments_thread" />
          <textarea v-model.trim="pmuComments" class="textarea min-h-28 w-full" placeholder="PMU review comments" />
          <div class="flex flex-wrap gap-2"><button class="btn btn-outline btn-warning" :disabled="saving || !pmuComments" @click="returnToChair"><Icon name="lucide:undo-2" class="h-4 w-4" />Return to chairperson</button><button class="btn btn-info" :disabled="saving || !pmuComments" @click="submitPmu">Send to Accounting Officer</button></div>
        </div>
      </div>

      <div v-else-if="workspace.actors.is_accounting_officer && evaluation.status === 'ACCOUNTING_OFFICER_REVIEW'" class="card border border-warning/30 bg-base-100">
        <div class="card-body gap-4 p-4 sm:p-5">
          <div><h3 class="font-semibold">Accounting Officer decision</h3><p class="text-sm text-base-content/60">Review the PMU recommendation and complete the applicable approval route.</p></div>
          <LcsFinancialReview :review="workspace.financial_review" />
          <LcsCommentsThread v-if="workspace.comments_thread?.length" :comments="workspace.comments_thread" />
          <div v-if="requiresSpoc" role="alert" class="alert alert-warning"><Icon name="lucide:landmark" class="h-5 w-5" /><span>SPOC review is mandatory for this tender.</span></div>
          <textarea v-model.trim="aoComments" class="textarea min-h-24 w-full" placeholder="Decision comments" />
          <div class="flex flex-wrap gap-2"><button class="btn btn-outline btn-warning" :disabled="saving || !aoComments" @click="returnToPmu"><Icon name="lucide:undo-2" class="h-4 w-4" />Return to PMU</button><button v-if="!requiresSpoc" class="btn btn-success" :disabled="saving" @click="submitAo('APPROVE')"><Icon name="lucide:badge-check" class="h-4 w-4" />Approve recommendation</button><button v-else class="btn btn-warning" :disabled="saving" @click="submitAo('SUBMIT_SPOC')"><Icon name="lucide:send" class="h-4 w-4" />Send for SPOC</button></div>
        </div>
      </div>

      <div v-else-if="evaluation.status === 'PMU_REVIEW'" role="alert" class="alert alert-info"><Icon name="lucide:clock-3" class="h-5 w-5" /><span>The shortlist is awaiting PMU review.</span></div>
      <div v-else-if="evaluation.status === 'ACCOUNTING_OFFICER_REVIEW'" role="alert" class="alert alert-info"><Icon name="lucide:clock-3" class="h-5 w-5" /><span>The recommendation is awaiting the Accounting Officer’s decision.</span></div>
      <div v-else-if="evaluation.status === 'SPOC_FEE_PENDING'" role="alert" class="alert alert-warning"><Icon name="lucide:receipt-text" class="h-5 w-5" /><span>SPOC fees are awaiting payment: {{ workspace.spoc_fees.paid }} of {{ workspace.spoc_fees.total }} bidders paid.</span></div>
      <div v-else-if="evaluation.status === 'SPOC_REVIEW'" role="alert" class="alert alert-info"><Icon name="lucide:landmark" class="h-5 w-5" /><span>The recommendation is awaiting SPOC review.</span></div>
      <div v-else-if="evaluation.status === 'SPOC_NOT_CERTIFIED'" role="alert" class="alert alert-error"><Icon name="lucide:circle-x" class="h-5 w-5" /><span>SPOC did not certify this recommendation. Award actions remain locked.</span></div>
      <div v-else-if="evaluation.status === 'APPROVED'" role="alert" class="alert alert-success"><Icon name="lucide:award" class="h-5 w-5" /><span>The award recommendation has been approved.</span></div>
    </div>

    <LcsBidderResponseReview
      ref="bidderReviewDialog"
      :tender-uuid="tender.uuid"
      :workspace="workspace"
    />
  </section>
</template>

<script setup>
import LcsCommentsThread from '~/components/LcsCommentsThread.vue'
import LcsFinancialReview from '~/components/LcsFinancialReview.vue'
import { useLeastCostSelectionApi } from '~/features/least-cost-selection/api'

const props = defineProps({ tender: { type: Object, required: true } })
const emit = defineEmits(['updated', 'status', 'requires-spoc'])
const api = useLeastCostSelectionApi()
const workspace = ref(null)
const saving = ref(false)
const message = ref('')
const messageOk = ref(false)
const pmuComments = ref('')
const aoComments = ref('')
const bidderReviewDialog = ref(null)
const evaluation = computed(() => workspace.value?.evaluation ?? null)
const votingMembers = computed(() => (workspace.value?.committee ?? []).filter(member => member.is_voting))
const canReviewResponses = computed(() => Boolean(
  workspace.value?.actors?.is_chairperson
  || workspace.value?.actors?.is_pmu_member
  || workspace.value?.actors?.is_accounting_officer,
))
const requiresSpoc = computed(() => workspace.value?.decision_route?.requires_spoc !== undefined
  ? Boolean(workspace.value.decision_route.requires_spoc)
  : Boolean(evaluation.value?.spoc_required_at_preparation || evaluation.value?.spoc_required_after_evaluation))
const humanize = value => String(value || '').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase())

async function load() {
  const result = await api.workspace(props.tender.uuid)
  if (result.ok) {
    workspace.value = result.data
    emit('status', result.data?.evaluation?.status || '')
    emit('requires-spoc', Boolean(result.data?.decision_route?.requires_spoc))
  }
}

async function run(action, success) {
  saving.value = true
  message.value = ''
  const result = await action()
  messageOk.value = result.ok
  message.value = result.ok ? success : result.error
  if (result.ok) { await load(); emit('updated') }
  saving.value = false
}

const submitPmu = () => run(() => api.pmuSubmit(props.tender.uuid, { comments: pmuComments.value }), 'Recommendation sent to the Accounting Officer.')
const returnToChair = () => run(() => api.pmuReturnToChair(props.tender.uuid, { comments: pmuComments.value }), 'Recommendation returned to the chairperson.')
const submitAo = action => run(() => api.accountingOfficerDecision(props.tender.uuid, { action, comments: aoComments.value || null }), action === 'APPROVE' ? 'Award recommendation approved.' : 'Recommendation submitted for SPOC review.')
const returnToPmu = () => run(() => api.accountingOfficerReturnToPmu(props.tender.uuid, { comments: aoComments.value }), 'Recommendation returned to the PMU.')
const openMinutes = () => window.open(workspace.value.minutes_url, '_blank', 'noopener,noreferrer')

watch(() => props.tender.uuid, load)
onMounted(load)
</script>
