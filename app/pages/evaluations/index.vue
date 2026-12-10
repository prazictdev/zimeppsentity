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
              <th>Date assigned</th>
              <th class="text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in evaluations" :key="`${item.evaluation_type}-${item.uuid}`" class="hover:bg-base-200/40">
              <td class="font-semibold">{{ item.title || 'Untitled tender' }}</td>
              <td class="whitespace-nowrap">{{ formatDate(item.assigned_at || item.updated_at) }}</td>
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

onMounted(async () => {
  const response = await getMyEvaluations()
  if (response.status.value) evaluations.value = response.data.value?.data || []
  else errorMessage.value = response.error.value?.data?.message || response.error.value?.response?._data?.message || 'Your assigned evaluations could not be loaded.'
  loading.value = false
})
</script>
