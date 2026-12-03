<template>
  <div class="mx-auto w-full max-w-[1600px] space-y-5 p-4 sm:p-6 lg:p-8">
    <div class="breadcrumbs text-sm text-base-content/60">
      <ul>
        <li><NuxtLink to="/dashboard">Home</NuxtLink></li>
        <li>Framework agreements</li>
      </ul>
    </div>

    <section class="border-l-4 border-primary bg-base-100 px-5 py-6 sm:px-7">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div class="max-w-3xl">
          <h1 class="text-2xl font-bold sm:text-3xl">Framework agreements</h1>
          <p class="mt-2 text-sm leading-6 text-base-content/65">
            Review your entity’s framework setup records and their regulatory readiness before tender establishment.
          </p>
        </div>
        <span class="badge badge-info badge-soft">Foundation rollout</span>
      </div>
    </section>

    <div role="status" class="alert alert-info alert-soft">
      <Icon name="lucide:shield-check" class="h-5 w-5" />
      <div>
        <p class="font-semibold">Controlled setup is active</p>
        <p class="text-sm">Every framework requires SPOC scrutiny. Operational call-offs remain unavailable until their rollout gate is approved.</p>
      </div>
    </div>

    <div v-if="store.error" role="alert" class="alert alert-error">
      <Icon name="lucide:circle-alert" class="h-5 w-5" />
      <span>{{ store.error }}</span>
      <button type="button" class="btn btn-sm" @click="load">Try again</button>
    </div>

    <section class="rounded-box border border-base-300 bg-base-100">
      <div class="flex flex-col gap-3 border-b border-base-200 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 class="font-semibold">Setup register</h2>
          <p class="mt-1 text-sm text-base-content/55">{{ store.pagination.total }} setup record{{ store.pagination.total === 1 ? '' : 's' }}</p>
        </div>
        <input
          v-model.trim="search"
          type="search"
          class="input w-full sm:w-80"
          placeholder="Search justification or status…"
          aria-label="Search framework setups"
        />
      </div>

      <div v-if="store.loading" class="grid min-h-64 place-items-center">
        <span class="loading loading-spinner loading-lg" aria-label="Loading framework setups" />
      </div>

      <div v-else-if="!filteredItems.length" class="grid min-h-64 place-items-center px-6 text-center text-base-content/55">
        <div class="max-w-md">
          <Icon name="lucide:files" class="mx-auto mb-3 h-10 w-10" />
          <p class="font-semibold text-base-content">No framework setups found</p>
          <p class="mt-1 text-sm">Approved procurement-plan items will appear here as framework setup work begins.</p>
        </div>
      </div>

      <div v-else class="overflow-x-auto">
        <table class="table table-zebra">
          <thead>
            <tr>
              <th>Setup</th>
              <th>APP item</th>
              <th>Estimated ceiling</th>
              <th>SPOC</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="setup in filteredItems" :key="setup.uuid">
              <td class="min-w-72">
                <p class="font-semibold">{{ setup.justification || 'Framework setup' }}</p>
                <p class="mt-1 text-xs text-base-content/50">{{ shortReference(setup.uuid) }}</p>
              </td>
              <td>{{ setup.annual_procurement_plan_item?.reference ?? setup.annualprocurementplanitem_id ?? '—' }}</td>
              <td>{{ formatMoney(setup.estimated_ceiling, setup.currency?.code) }}</td>
              <td><span class="badge badge-success badge-soft">Required</span></td>
              <td><span :class="statusClass(setup.status)">{{ formatStatus(setup.status) }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="store.pagination.lastPage > 1" class="flex items-center justify-between border-t border-base-200 p-4">
        <button type="button" class="btn btn-sm" :disabled="page <= 1 || store.loading" @click="changePage(page - 1)">Previous</button>
        <span class="text-sm text-base-content/60">Page {{ page }} of {{ store.pagination.lastPage }}</span>
        <button type="button" class="btn btn-sm" :disabled="page >= store.pagination.lastPage || store.loading" @click="changePage(page + 1)">Next</button>
      </div>
    </section>
  </div>
</template>

<script setup>
definePageMeta({ layout: 'default', sanctum: { authOnly: true } });
useHead({ title: 'Framework agreements' });

const store = useFrameworkAgreementStore();
const { canAccess, guardPage } = useCheckPermission('frameworkagreements');
const search = ref('');
const page = ref(1);

const filteredItems = computed(() => {
  const query = search.value.toLowerCase();
  if (!query) return store.items;

  return store.items.filter(setup => `${setup.justification ?? ''} ${setup.status ?? ''} ${setup.uuid ?? ''}`.toLowerCase().includes(query));
});

const formatStatus = status => String(status ?? 'DRAFT').toLowerCase().replaceAll('_', ' ').replace(/^./, character => character.toUpperCase());
const statusClass = (status) => {
  const color = {
    APPROVED: 'badge-success',
    PENDING_APPROVAL: 'badge-warning',
    RETURNED: 'badge-info',
    REJECTED: 'badge-error',
    CONVERTED: 'badge-neutral',
  }[status] ?? 'badge-ghost';

  return ['badge', 'badge-soft', color];
};
const shortReference = uuid => uuid ? `Setup ${uuid.slice(0, 8)}` : 'Setup reference pending';
const formatMoney = (value, currency = null) => {
  if (value === null || value === undefined || value === '') return '—';
  const options = currency
    ? { style: 'currency', currency }
    : { minimumFractionDigits: 2, maximumFractionDigits: 2 };
  return new Intl.NumberFormat('en-ZW', options).format(Number(value));
};
const load = () => store.fetchAll({ page: page.value, per_page: 20 });
const changePage = async (nextPage) => {
  page.value = nextPage;
  await load();
};

onMounted(async () => {
  if (!canAccess.value) {
    await guardPage(null, 'You are not permitted to access framework agreements.');
    return;
  }
  await load();
});
</script>
