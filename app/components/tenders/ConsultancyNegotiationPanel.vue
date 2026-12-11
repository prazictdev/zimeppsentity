<template>
  <section class="card border border-base-200 bg-base-100 shadow-sm" aria-labelledby="consultancy-negotiation-title">
    <div class="card-body gap-5 p-4 sm:p-5">
      <header class="flex flex-col gap-3 border-b border-base-200 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div class="flex items-start gap-3">
          <span class="rounded-xl bg-primary/10 p-2.5 text-primary"><Icon name="lucide:handshake" class="block h-5 w-5" /></span>
          <div>
            <p class="text-xs font-semibold uppercase tracking-wide text-primary">Consultancy workflow</p>
            <h2 id="consultancy-negotiation-title" class="text-lg font-bold">Contract negotiation</h2>
            <p class="mt-1 max-w-3xl text-sm text-base-content/65">Record each negotiation in ranked order. A failed negotiation unlocks the next-ranked qualified consultant; a successful negotiation unlocks award recommendation.</p>
          </div>
        </div>
        <span class="badge" :class="successfulNegotiation ? 'badge-success' : 'badge-warning'">
          {{ successfulNegotiation ? 'Negotiation completed' : 'Action required' }}
        </span>
      </header>

      <div v-if="message" class="alert border" :class="messageOk ? 'alert-success border-success/30' : 'alert-error border-error/30'" role="status">
        <Icon :name="messageOk ? 'lucide:check-circle-2' : 'lucide:triangle-alert'" class="h-5 w-5 shrink-0" />
        <span>{{ message }}</span>
      </div>

      <div v-if="loading" class="flex items-center gap-2 py-6 text-sm text-base-content/55">
        <span class="loading loading-spinner loading-sm" /> Loading negotiation record…
      </div>

      <template v-else>
        <div class="overflow-x-auto rounded-xl border border-base-200">
          <table class="table table-sm">
            <thead><tr><th>Rank</th><th>Consultant</th><th>Evaluation result</th><th>Negotiation status</th></tr></thead>
            <tbody>
              <tr v-for="result in qualifiedResults" :key="result.id">
                <td class="font-mono">{{ result.rank ?? '—' }}</td>
                <td class="font-semibold">{{ bidderName(result) }}</td>
                <td><span class="badge badge-success badge-outline badge-sm">Qualified</span></td>
                <td>
                  <span v-if="negotiationFor(result.supplier_bid_id)" class="badge badge-sm" :class="negotiationBadge(negotiationFor(result.supplier_bid_id).status)">
                    {{ prettyStatus(negotiationFor(result.supplier_bid_id).status) }}
                  </span>
                  <span v-else class="text-base-content/45">Not started</span>
                </td>
              </tr>
              <tr v-if="!qualifiedResults.length"><td colspan="4" class="py-6 text-center text-base-content/50">No qualified ranked consultant is available for negotiation.</td></tr>
            </tbody>
          </table>
        </div>

        <form v-if="canReview && !successfulNegotiation && qualifiedResults.length" class="grid gap-4 rounded-xl border border-primary/20 bg-primary/5 p-4 sm:grid-cols-2" @submit.prevent="save">
          <label class="fieldset sm:col-span-2">
            <span class="fieldset-legend">Consultant *</span>
            <select v-model.number="form.supplier_bid_id" class="select w-full" required>
              <option :value="null" disabled>Select the next ranked consultant</option>
              <option v-for="result in availableResults" :key="result.id" :value="result.supplier_bid_id">#{{ result.rank }} — {{ bidderName(result) }}</option>
            </select>
          </label>
          <label class="fieldset">
            <span class="fieldset-legend">Outcome *</span>
            <select v-model="form.status" class="select w-full" required>
              <option value="INVITED">Invited</option>
              <option value="IN_PROGRESS">In progress</option>
              <option value="FAILED">Failed</option>
              <option value="SUCCESSFUL">Successful</option>
            </select>
          </label>
          <label class="fieldset">
            <span class="fieldset-legend">Proposed amount</span>
            <input v-model.number="form.proposed_amount" type="number" min="0" step="0.01" class="input w-full" />
          </label>
          <template v-if="form.status === 'SUCCESSFUL'">
            <label class="fieldset">
              <span class="fieldset-legend">Agreed amount *</span>
              <input v-model.number="form.agreed_amount" type="number" min="0" step="0.01" class="input w-full" required />
            </label>
            <label class="fieldset">
              <span class="fieldset-legend">Currency *</span>
              <input v-model.trim="form.currency_code" maxlength="3" class="input w-full uppercase" required />
            </label>
            <label class="fieldset sm:col-span-2">
              <span class="fieldset-legend">Negotiation minutes / agreed terms *</span>
              <textarea v-model.trim="form.minutes" class="textarea min-h-28 w-full" required />
            </label>
          </template>
          <label v-if="form.status === 'FAILED'" class="fieldset sm:col-span-2">
            <span class="fieldset-legend">Reason negotiation failed *</span>
            <textarea v-model.trim="form.outcome_reason" class="textarea min-h-24 w-full" required />
          </label>
          <div class="flex justify-end sm:col-span-2">
            <button type="submit" class="btn btn-primary" :disabled="saving || !form.supplier_bid_id">
              <span v-if="saving" class="loading loading-spinner loading-sm" />
              <Icon v-else name="lucide:save" class="h-4 w-4" />
              Save negotiation outcome
            </button>
          </div>
        </form>

        <div v-if="successfulNegotiation" class="alert alert-success border border-success/30">
          <Icon name="lucide:badge-check" class="h-5 w-5" />
          <span>The negotiation is successful. Use <strong>Complete consultancy evaluation</strong> above to generate the award recommendation.</span>
        </div>
      </template>
    </div>
  </section>
</template>

<script setup>
const props = defineProps({ tender: { type: Object, required: true } })
const emit = defineEmits(['updated'])
const { can } = useCheckPermission('petenders')
const { getTenderEvaluationResults, getTenderConsultancyNegotiations, saveTenderConsultancyNegotiation } = useTenderHelper()

const loading = ref(true)
const saving = ref(false)
const message = ref('')
const messageOk = ref(false)
const results = ref([])
const negotiations = ref([])
const form = reactive({ supplier_bid_id: null, status: 'INVITED', proposed_amount: null, agreed_amount: null, currency_code: 'USD', minutes: '', outcome_reason: '' })

const canReview = computed(() => can('can.review.petenders'))
const qualifiedResults = computed(() => results.value.filter(result => result.passed).sort((a, b) => Number(a.rank || 999) - Number(b.rank || 999)))
const successfulNegotiation = computed(() => negotiations.value.find(item => item.status === 'SUCCESSFUL') || null)
const availableResults = computed(() => {
  const failedIds = new Set(negotiations.value.filter(item => item.status === 'FAILED').map(item => Number(item.supplier_bid_id)))
  const active = negotiations.value.find(item => ['INVITED', 'IN_PROGRESS'].includes(item.status))
  if (active) return qualifiedResults.value.filter(result => Number(result.supplier_bid_id) === Number(active.supplier_bid_id))
  const next = qualifiedResults.value.find(result => !failedIds.has(Number(result.supplier_bid_id)))
  return next ? [next] : []
})

function bidderName(result) { return result?.supplier_bid?.company?.name || `Bid ${result?.supplier_bid_id || ''}` }
function negotiationFor(supplierBidId) { return negotiations.value.find(item => Number(item.supplier_bid_id) === Number(supplierBidId)) }
function prettyStatus(value) { return String(value || '').replaceAll('_', ' ').toLowerCase().replace(/^\w/, char => char.toUpperCase()) }
function negotiationBadge(status) { return status === 'SUCCESSFUL' ? 'badge-success' : status === 'FAILED' ? 'badge-error' : status === 'IN_PROGRESS' ? 'badge-info' : 'badge-warning' }

function hydrateForm() {
  const active = negotiations.value.find(item => ['INVITED', 'IN_PROGRESS'].includes(item.status))
  const candidate = active || availableResults.value[0]
  form.supplier_bid_id = candidate?.supplier_bid_id ?? null
  form.status = active?.status ?? 'INVITED'
  form.proposed_amount = active?.proposed_amount == null ? null : Number(active.proposed_amount)
  form.agreed_amount = null
  form.currency_code = active?.currency_code || 'USD'
  form.minutes = ''
  form.outcome_reason = ''
}

async function load() {
  loading.value = true
  const [resultResponse, negotiationResponse] = await Promise.all([
    getTenderEvaluationResults(props.tender.uuid),
    getTenderConsultancyNegotiations(props.tender.uuid),
  ])
  results.value = resultResponse.data.value?.data ?? []
  negotiations.value = negotiationResponse.data.value?.data ?? []
  hydrateForm()
  loading.value = false
}

async function save() {
  saving.value = true
  message.value = ''
  const payload = {
    supplier_bid_id: form.supplier_bid_id,
    status: form.status,
    proposed_amount: form.proposed_amount || null,
    agreed_amount: form.status === 'SUCCESSFUL' ? form.agreed_amount : null,
    currency_code: form.status === 'SUCCESSFUL' ? form.currency_code.toUpperCase() : null,
    minutes: form.status === 'SUCCESSFUL' ? form.minutes : null,
    outcome_reason: form.status === 'FAILED' ? form.outcome_reason : null,
  }
  const response = await saveTenderConsultancyNegotiation(props.tender.uuid, payload)
  messageOk.value = response.status.value
  message.value = response.status.value ? 'Negotiation outcome saved.' : (response.error.value?.data?.message || 'The negotiation outcome could not be saved.')
  if (response.status.value) {
    await load()
    emit('updated')
  }
  saving.value = false
}

onMounted(load)
</script>
