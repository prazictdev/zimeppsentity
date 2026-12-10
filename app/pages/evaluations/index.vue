<template>
  <div class="space-y-5 p-4 sm:p-6">
    <header>
      <h1 class="text-2xl font-bold">My Evaluations</h1>
    </header>

    <div v-if="errorMessage" class="alert alert-error">
      <Icon name="lucide:shield-alert" class="h-5 w-5" />
      <span>{{ errorMessage }}</span>
    </div>
    <div v-if="loading" class="flex items-center justify-center gap-2 py-16 text-base-content/55">
      <span class="loading loading-spinner" />
      Loading assigned evaluations…
    </div>
    <div v-else-if="evaluations.length === 0" class="rounded-2xl border border-dashed border-base-300 bg-base-100 p-12 text-center">
      <Icon name="lucide:clipboard-check" class="mx-auto h-10 w-10 text-base-content/30" />
      <h2 class="mt-3 font-semibold">No evaluations assigned</h2>
    </div>
    <section v-else class="overflow-hidden rounded-2xl border border-base-200 bg-base-100 shadow-sm">
      <div class="overflow-x-auto">
        <table class="table">
          <thead>
            <tr>
              <th>Tender title</th>
              <th>Assignment</th>
              <th class="text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in evaluations" :key="`${item.evaluation_type}-${item.uuid}`" class="hover:bg-base-200/40">
              <td class="font-semibold">{{ item.title || 'Untitled tender' }}</td>
              <td class="min-w-56">
                <div class="flex flex-col items-start gap-1.5">
                  <span class="badge badge-sm badge-soft" :class="evaluationStatus(item).badgeClass">
                    {{ evaluationStatus(item).label }}
                  </span>
                  <span
                    class="flex items-center gap-1.5 text-sm font-medium"
                    :class="assignmentAge(item.assigned_at || item.updated_at).textClass"
                    :title="formatDateTime(item.assigned_at || item.updated_at)"
                  >
                    <span class="status status-sm" :class="assignmentAge(item.assigned_at || item.updated_at).statusClass" />
                    Assigned {{ relativeAssignmentTime(item.assigned_at || item.updated_at) }}
                  </span>
                  <span class="text-xs text-base-content/55">{{ formatDate(item.assigned_at || item.updated_at) }}</span>
                </div>
              </td>
              <td class="text-right">
                <NuxtLink :to="evaluationUrl(item)" class="btn btn-primary whitespace-nowrap">
                  Open evaluation
                  <Icon name="lucide:arrow-right" class="h-4 w-4" />
                </NuxtLink>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<script setup>
definePageMeta({ layout: 'default', sanctum: { authOnly: true } })

const { getMyEvaluations } = useTenderHelper()
const loading = ref(true)
const evaluations = ref([])
const errorMessage = ref('')
const currentTime = ref(Date.now())
let ageingTimer

const completedStatuses = new Set(['APPROVED', 'AWARDED', 'CLOSED', 'COMPLETED', 'SUBMITTED'])
const inProgressStatuses = new Set([
  'ACCOUNTING_OFFICER_REVIEW',
  'COMMITTEE_CONSENSUS',
  'FINANCIAL_EVALUATION',
  'INDIVIDUAL_EVALUATION',
  'IN_PROGRESS',
  'PMU_REVIEW',
  'TECHNICAL_EVALUATION',
  'UNDER_EVALUATION',
])
const attentionStatuses = new Set(['CANCELLED', 'REJECTED', 'RETURNED'])

const evaluationUrl = (item) => {
  const methodCode = String(item.bidevaluationmethod?.code || '').toUpperCase()
  if (item.evaluation_type === 'LCS' || methodCode === 'LCS') return `/evaluations/least-cost-selection/${item.uuid}`
  return item.detail_url || `/evaluations/${item.uuid}`
}

const formatDate = (value) => {
  if (!value) return 'Not available'

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Not available'

  return new Intl.DateTimeFormat('en-ZW', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

const formatDateTime = (value) => {
  if (!value) return 'Assignment date is not available'

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Assignment date is not available'

  return new Intl.DateTimeFormat('en-ZW', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

const evaluationStatus = (item) => {
  const status = String(item.evaluation_status || '').toUpperCase()
  if (completedStatuses.has(status)) return { label: 'Completed', badgeClass: 'badge-success' }
  if (attentionStatuses.has(status)) return { label: 'Requires attention', badgeClass: 'badge-error' }
  if (inProgressStatuses.has(status)) return { label: 'In progress', badgeClass: 'badge-info' }

  return { label: 'Pending action', badgeClass: 'badge-warning' }
}

const elapsedMilliseconds = (value) => {
  const assignedAt = new Date(value).getTime()
  if (!value || Number.isNaN(assignedAt)) return null

  return Math.max(0, currentTime.value - assignedAt)
}

const assignmentAge = (value) => {
  const elapsed = elapsedMilliseconds(value)
  if (elapsed === null || elapsed >= 72 * 60 * 60 * 1000) {
    return { statusClass: 'status-error', textClass: 'text-error' }
  }
  if (elapsed >= 24 * 60 * 60 * 1000) {
    return { statusClass: 'status-warning', textClass: 'text-warning' }
  }

  return { statusClass: 'status-success', textClass: 'text-success' }
}

const relativeAssignmentTime = (value) => {
  const elapsed = elapsedMilliseconds(value)
  if (elapsed === null) return 'at an unknown time'

  const minutes = Math.floor(elapsed / (60 * 1000))
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`

  const days = Math.floor(hours / 24)
  return `${days} day${days === 1 ? '' : 's'} ago`
}

onMounted(async () => {
  ageingTimer = window.setInterval(() => {
    currentTime.value = Date.now()
  }, 60 * 1000)

  const response = await getMyEvaluations()
  if (response.status.value) evaluations.value = response.data.value?.data || []
  else errorMessage.value = response.error.value?.data?.message || response.error.value?.response?._data?.message || 'Your assigned evaluations could not be loaded.'
  loading.value = false
})

onBeforeUnmount(() => {
  window.clearInterval(ageingTimer)
})
</script>
