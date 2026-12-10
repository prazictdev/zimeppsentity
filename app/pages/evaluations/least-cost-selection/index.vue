<template>
  <div class="space-y-5 p-4 sm:p-6">
    <header class="flex flex-col gap-3 border-b border-base-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold sm:text-3xl">My Evaluations</h1>
        <p v-if="!loading" class="mt-1 text-sm text-base-content/55">{{ evaluations.length }} least-cost {{ evaluations.length === 1 ? 'assignment' : 'assignments' }}</p>
      </div>
      <NuxtLink to="/evaluations" class="btn btn-ghost btn-sm self-start sm:self-auto"><Icon name="lucide:arrow-left" class="h-4 w-4" />All evaluations</NuxtLink>
    </header>

    <div v-if="errorMessage" class="alert alert-error"><Icon name="lucide:shield-alert" class="h-5 w-5" /><span>{{ errorMessage }}</span></div>
    <div v-if="loading" class="flex items-center justify-center gap-2 py-16 text-base-content/55"><span class="loading loading-spinner" /> Loading least-cost evaluations…</div>
    <div v-else-if="evaluations.length === 0" class="rounded-xl border border-dashed border-base-300 bg-base-100 p-12 text-center">
      <Icon name="lucide:badge-dollar-sign" class="mx-auto h-10 w-10 text-base-content/30" />
      <h2 class="mt-3 font-semibold">No least-cost evaluations assigned</h2>
      <p class="mt-1 text-sm text-base-content/55">An evaluation will appear here when you are assigned to its LCS workflow.</p>
    </div>
    <section v-else class="overflow-hidden rounded-xl border border-base-200 bg-base-100">
      <div class="overflow-x-auto">
        <table class="table table-zebra">
          <thead>
            <tr>
              <th>Tender</th>
              <th>Assigned role</th>
              <th>Procurement method</th>
              <th>Status</th>
              <th>Recommended bidder</th>
              <th class="text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in evaluations" :key="item.uuid" class="hover:bg-base-200/50">
              <td class="min-w-72">
                <p class="text-xs font-medium text-base-content/50">{{ item.tendernumber || 'No reference' }}</p>
                <NuxtLink :to="evaluationUrl(item)" class="link-hover font-semibold hover:text-primary">{{ item.title || 'Untitled tender' }}</NuxtLink>
              </td>
              <td class="min-w-56 text-sm">{{ item.assignment_role || 'Committee member' }}</td>
              <td class="min-w-48 text-sm">{{ item.procurementmethod?.name || 'Not specified' }}</td>
              <td><span class="badge badge-sm whitespace-nowrap" :class="statusStyle(item.evaluation_status)">{{ pretty(item.evaluation_status) }}</span></td>
              <td class="min-w-48 text-sm"><span v-if="item.recommended_bidder" class="text-success">{{ item.recommended_bidder }}</span><span v-else class="text-base-content/40">Not yet selected</span></td>
              <td class="text-right"><NuxtLink :to="evaluationUrl(item)" class="btn btn-primary btn-sm whitespace-nowrap">Open evaluation<Icon name="lucide:arrow-right" class="h-4 w-4" /></NuxtLink></td>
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
const pretty = value => String(value || 'Not started').replaceAll('_', ' ').toLowerCase().replace(/(^|\s)\S/g, letter => letter.toUpperCase())
const statusStyle = status => ['COMPLETED', 'APPROVED', 'SUBMITTED'].includes(String(status || '').toUpperCase()) ? 'badge-success badge-outline' : ['RETURNED', 'REJECTED', 'CANCELLED'].includes(String(status || '').toUpperCase()) ? 'badge-error badge-outline' : ['INDIVIDUAL_EVALUATION', 'IN_PROGRESS', 'UNDER_EVALUATION', 'OPEN'].includes(String(status || '').toUpperCase()) ? 'badge-info badge-outline' : 'badge-ghost'
const evaluationUrl = item => item.detail_url || `/evaluations/least-cost-selection/${item.uuid}`

useHead({ title: 'My Evaluations | ZePPS' })

onMounted(async () => {
  const response = await getMyEvaluations()
  if (response.status.value) {
    evaluations.value = (response.data.value?.data || []).filter(item => item.evaluation_type === 'LCS')
  } else {
    errorMessage.value = response.error.value?.data?.message || response.error.value?.response?._data?.message || 'Your least-cost evaluations could not be loaded.'
  }
  loading.value = false
})
</script>
