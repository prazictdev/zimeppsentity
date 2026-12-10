<template>
  <div class="w-full space-y-5 p-4 sm:p-6">
    <header class="card border border-base-200 bg-base-100 shadow-sm">
      <div class="card-body gap-3 p-4 sm:p-5">
        <div class="breadcrumbs text-sm">
          <ul>
            <li><NuxtLink to="/tenders">Tenders</NuxtLink></li>
            <li><NuxtLink :to="`/tenders/${tenderUuid}`">Tender workflow</NuxtLink></li>
            <li>Shortlisting</li>
          </ul>
        </div>
        <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div class="min-w-0">
            <h1 class="text-2xl font-bold">Chairperson shortlisting</h1>
            <p class="mt-1 text-sm text-base-content/60">Review the committee’s committed decisions and confirm the responsive bidders.</p>
            <p v-if="workspace?.tender" class="mt-3 font-medium">{{ workspace.tender.title }}</p>
            <p v-if="workspace?.tender?.reference" class="font-mono text-xs text-base-content/50">{{ workspace.tender.reference }}</p>
          </div>
          <div class="flex flex-wrap gap-2 self-start">
            <button v-if="workspace?.actors?.is_chairperson" type="button" class="btn btn-outline btn-sm" @click="bidderReviewDialog?.open()">
              <Icon name="lucide:scan-search" class="h-4 w-4" />
              Review bidder responses
            </button>
            <NuxtLink :to="`/tenders/${tenderUuid}`" class="btn btn-ghost btn-sm">
              <Icon name="lucide:arrow-left" class="h-4 w-4" />
              Back to tender
            </NuxtLink>
          </div>
        </div>
      </div>
    </header>

    <div v-if="loading" class="card border border-base-200 bg-base-100">
      <div class="card-body flex-row items-center gap-2 p-6">
        <span class="loading loading-spinner loading-sm" />
        Loading shortlisting workspace…
      </div>
    </div>

    <div v-else-if="errorMessage" role="alert" class="alert alert-error">
      <Icon name="lucide:triangle-alert" class="h-5 w-5" />
      <div class="flex-1"><p class="font-semibold">Shortlisting is unavailable</p><p class="text-sm">{{ errorMessage }}</p></div>
      <NuxtLink :to="`/tenders/${tenderUuid}`" class="btn btn-sm">Open tender</NuxtLink>
    </div>

    <div v-else-if="!workspace?.actors?.is_chairperson" role="alert" class="alert alert-error">
      <Icon name="lucide:shield-alert" class="h-5 w-5" />
      <div class="flex-1"><p class="font-semibold">Chairperson access required</p><p class="text-sm">Only the appointed evaluation committee chairperson can complete shortlisting.</p></div>
      <NuxtLink :to="`/tenders/${tenderUuid}`" class="btn btn-sm">Open tender</NuxtLink>
    </div>

    <div v-else-if="workspace?.evaluation?.status !== 'CHAIR_REVIEW'" role="alert" class="alert alert-info">
      <Icon name="lucide:circle-info" class="h-5 w-5" />
      <div class="flex-1"><p class="font-semibold">Shortlisting is not awaiting action</p><p class="text-sm">The tender is currently at {{ humanize(workspace?.evaluation?.status) }}.</p></div>
      <NuxtLink :to="`/tenders/${tenderUuid}`" class="btn btn-sm">Open tender workflow</NuxtLink>
    </div>

    <LcsChairShortlist
      v-else
      :tender-uuid="tenderUuid"
      :workspace="workspace"
      @back="navigateTo(`/tenders/${tenderUuid}`)"
      @submitted="handleSubmitted"
    />

    <LcsBidderResponseReview
      v-if="workspace"
      ref="bidderReviewDialog"
      :tender-uuid="tenderUuid"
      :workspace="workspace"
    />
  </div>
</template>

<script setup>
import LcsChairShortlist from '~/components/LcsChairShortlist.vue'
import { useLeastCostSelectionApi } from '~/features/least-cost-selection/api'

definePageMeta({ layout: 'default', sanctum: { authOnly: true } })
useHead({ title: 'Tender Shortlisting' })

const route = useRoute()
const tenderUuid = String(route.params.uuid)
const api = useLeastCostSelectionApi()
const loading = ref(true)
const errorMessage = ref('')
const workspace = ref(null)
const bidderReviewDialog = ref(null)
const humanize = value => String(value || 'unknown stage').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase())

async function load() {
  loading.value = true
  errorMessage.value = ''
  const result = await api.workspace(tenderUuid)
  if (result.ok) workspace.value = result.data
  else errorMessage.value = result.error
  loading.value = false
}

async function handleSubmitted() {
  await navigateTo(`/tenders/${tenderUuid}`)
}

onMounted(load)
</script>
