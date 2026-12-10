<template>
  <section class="overflow-hidden rounded-xl border border-base-200 bg-base-100">
    <header class="flex flex-col gap-4 border-b border-base-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div>
        <div class="flex flex-wrap items-center gap-2">
          <h2 class="text-lg font-semibold">Evaluation committee</h2>
          <span class="badge badge-ghost badge-sm">{{ committeeSource === 'APP' ? 'APP roster' : 'Entity users' }}</span>
        </div>
        <p class="mt-1 max-w-3xl text-sm text-base-content/60">{{ committeeSourceDescription }}</p>
      </div>
      <NuxtLink to="/evaluations" class="btn btn-ghost btn-sm self-start sm:self-auto"><Icon name="lucide:clipboard-list" class="h-4 w-4" />My evaluations</NuxtLink>
    </header>

    <div class="space-y-4 p-4 sm:p-5">

      <div v-if="message" class="alert py-2" :class="messageOk ? 'alert-success' : 'alert-error'"><Icon :name="messageOk ? 'lucide:check-circle-2' : 'lucide:alert-triangle'" class="h-4 w-4" /><span class="text-sm">{{ message }}</span></div>
      <div v-if="loading" class="flex items-center gap-2 text-sm text-base-content/50"><span class="loading loading-spinner loading-sm" />Loading eligible committee users…</div>

      <template v-else>
        <div v-if="configuration.demo_mode" role="alert" class="alert alert-soft alert-warning py-2 text-sm"><Icon name="lucide:flask-conical" class="h-4 w-4" /><span>Training mode: select one user, assign a voting role and mark that user as chairperson.</span></div>
        <div v-if="tender.status !== 'UNDER_EVALUATION'" class="alert alert-info"><Icon name="lucide:info" class="h-5 w-5" />Committee appointment becomes available at the Evaluation stage.</div>
        <div v-else-if="!eligibleMembers.length" class="alert alert-warning"><Icon name="lucide:user-x" class="h-5 w-5" />No eligible users were found for this tender.</div>

        <div v-if="eligibleMembers.length && !configuration.demo_mode" class="grid grid-cols-2 overflow-hidden rounded-lg border border-base-200 lg:grid-cols-4">
          <div class="border-b border-r border-base-200 p-3 lg:border-b-0"><p class="text-xs text-base-content/50">Voting members</p><p class="mt-1 text-sm font-medium">At least three</p></div>
          <div class="border-b border-base-200 p-3 lg:border-b-0 lg:border-r"><p class="text-xs text-base-content/50">Required expertise</p><p class="mt-1 text-sm font-medium">Technical and finance</p></div>
          <div class="border-r border-base-200 p-3"><p class="text-xs text-base-content/50">Adviser</p><p class="mt-1 text-sm font-medium">One non-voting PMU</p></div>
          <div class="p-3"><p class="text-xs text-base-content/50">Leadership</p><p class="mt-1 text-sm font-medium">One voting chairperson</p></div>
        </div>

        <div v-if="eligibleMembers.length" class="overflow-x-auto rounded-lg border border-base-200">
          <table class="table table-sm">
            <thead><tr><th class="w-14 text-center">Select</th><th>Member</th><th>Source</th><th class="min-w-72">Statutory role</th><th class="w-32 text-center">Chairperson</th></tr></thead>
            <tbody>
              <tr v-for="member in eligibleMembers" :key="member.key" :class="selectedMembers.includes(member.key) ? 'bg-primary/5' : ''">
                <td class="text-center"><input v-model="selectedMembers" type="checkbox" class="checkbox checkbox-primary checkbox-sm" :value="member.key" :disabled="!editable" :aria-label="`Select ${member.name}`"></td>
                <td><p class="font-medium">{{ member.name }}</p><p class="text-xs text-base-content/50">{{ member.email }}</p></td>
                <td><span class="badge badge-ghost badge-sm">{{ member.source === 'plan' ? 'Plan roster' : 'Entity user' }}</span></td>
                <td><select v-model="memberRoles[member.user_id]" class="select select-sm w-full" :disabled="!editable || !selectedMembers.includes(member.key)"><option value="" disabled>Select a role</option><option v-for="role in statutoryRoles" :key="role.value" :value="role.value">{{ role.label }}</option></select></td>
                <td class="text-center"><input v-model.number="chairpersonUserId" type="radio" class="radio radio-primary radio-sm" :value="member.user_id" :disabled="!editable || !selectedMembers.includes(member.key) || memberRoles[member.user_id] === 'PMU'" :aria-label="`Make ${member.name} chairperson`"></td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="evaluation && evaluation.status !== 'COMMITTEE_SETUP'" role="alert" class="alert alert-success"><Icon name="lucide:circle-check" class="h-5 w-5" /><div><p class="font-semibold">Committee appointed</p><p class="text-sm">Members were notified and this tender is now available on each member’s My Evaluations page.</p></div></div>

        <footer v-if="editable && eligibleMembers.length" class="flex flex-col gap-3 border-t border-base-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div><p class="text-sm font-medium">{{ selectedMembers.length }} member{{ selectedMembers.length === 1 ? '' : 's' }} selected</p><p class="text-xs" :class="committeeReady ? 'text-success' : 'text-base-content/50'">{{ committeeReadinessMessage }}</p></div>
          <button class="btn btn-primary sm:min-w-44" :disabled="saving || !committeeReady" @click="appoint"><span v-if="saving" class="loading loading-spinner loading-sm" /><Icon v-else name="lucide:user-check" class="h-4 w-4" />Appoint committee</button>
        </footer>
      </template>
    </div>
  </section>
</template>

<script setup>
import { useLeastCostSelectionApi } from '~/features/least-cost-selection/api'

const props = defineProps({ tender: { type: Object, required: true } })
const emit = defineEmits(['updated'])
const api = useLeastCostSelectionApi()
const { can } = useCheckPermission('petenders')
const loading = ref(true)
const saving = ref(false)
const eligibleMembers = ref([])
const selectedMembers = ref([])
const chairpersonUserId = ref(null)
const memberRoles = reactive({})
const evaluation = ref(null)
const configuration = ref({ demo_mode: false, minimum_committee_members: 4 })
const message = ref('')
const messageOk = ref(false)
const minimumMembers = computed(() => configuration.value.minimum_committee_members ?? 4)
const statutoryRoles = [
  { value: 'USER_DEPARTMENT', label: 'User department / requirements (voting)' },
  { value: 'TECHNICAL', label: 'Technical expert (voting)' },
  { value: 'FINANCE', label: 'Finance officer (voting)' },
  { value: 'LEGAL', label: 'Legal expertise (voting)' },
  { value: 'COMMERCIAL', label: 'Commercial expertise (voting)' },
  { value: 'PMU', label: 'PMU adviser (non-voting)' },
]
const committeeReady = computed(() => {
  if (!chairpersonUserId.value) return false
  const selected = eligibleMembers.value.filter(member => selectedMembers.value.includes(member.key))
  if (!selected.some(member => Number(member.user_id) === Number(chairpersonUserId.value))) return false
  const roles = selected.map(member => memberRoles[member.user_id])
  if (roles.some(role => !role)) return false
  if (configuration.value.demo_mode) return selected.length >= 1 && memberRoles[chairpersonUserId.value] !== 'PMU'
  if (selectedMembers.value.length < minimumMembers.value) return false
  return roles.filter(role => role === 'PMU').length === 1
    && roles.filter(role => role !== 'PMU').length >= 3
    && roles.includes('FINANCE')
    && roles.some(role => ['USER_DEPARTMENT', 'TECHNICAL'].includes(role))
    && memberRoles[chairpersonUserId.value] !== 'PMU'
})
const committeeReadinessMessage = computed(() => {
  if (committeeReady.value) return 'Composition is complete and ready to appoint.'
  if (!selectedMembers.value.length) return 'Select the users who will evaluate this tender.'
  if (selectedMembers.value.some(key => {
    const member = eligibleMembers.value.find(item => item.key === key)
    return member && !memberRoles[member.user_id]
  })) return 'Assign a statutory role to every selected user.'
  const chairpersonSelected = eligibleMembers.value.some(member => selectedMembers.value.includes(member.key) && Number(member.user_id) === Number(chairpersonUserId.value))
  if (!chairpersonUserId.value || !chairpersonSelected) return 'Choose one voting member as chairperson.'
  return configuration.value.demo_mode
    ? 'Select a voting chairperson to continue.'
    : 'Add the required voting members, expertise and PMU adviser.'
})
const editable = computed(() => can('can.assign.evaluationcommittees') && props.tender.status === 'UNDER_EVALUATION' && (!evaluation.value || ['COMMITTEE_SETUP', 'COMMITTEE_APPOINTED'].includes(evaluation.value.status)))
const committeeSource = ref('ENTITY')
const committeeSourceDescription = computed(() => committeeSource.value === 'APP'
  ? 'Select members from the evaluation committee attached to the approved Annual Procurement Plan.'
  : 'No approved Annual Procurement Plan roster is available, so active users from this entity account are listed.')

async function load() {
  loading.value = true
  const [eligible, workspace] = await Promise.all([api.eligibleCommittee(props.tender.uuid), api.workspace(props.tender.uuid)])
  if (eligible.ok) {
    const planMembers = (eligible.data?.members ?? []).map(member => ({ key: `roster:${member.id}`, source: 'plan', roster_id: member.id, user_id: member.user_id, name: member.name, email: member.user?.email || member.email }))
    const planUserIds = new Set(planMembers.map(member => member.user_id))
    const manualUsers = (eligible.data?.manual_users ?? []).filter(user => !planUserIds.has(user.id)).map(user => ({ key: `user:${user.id}`, source: 'manual', user_id: user.id, name: `${user.name || ''} ${user.lastname || ''}`.trim(), email: user.email }))
    eligibleMembers.value = [...planMembers, ...manualUsers]
    committeeSource.value = eligible.data?.committee_source ?? 'ENTITY'
    configuration.value = eligible.data?.configuration ?? configuration.value
  }
  if (workspace.ok) {
    evaluation.value = workspace.data?.evaluation ?? null
    configuration.value = workspace.data?.configuration ?? configuration.value
    selectedMembers.value = (workspace.data?.committee ?? []).map(member => member.evaluationcommittee_id ? `roster:${member.evaluationcommittee_id}` : `user:${member.user_id}`)
    chairpersonUserId.value = (workspace.data?.committee ?? []).find(member => member.is_chairperson)?.user_id ?? null
    for (const member of workspace.data?.committee ?? []) memberRoles[member.user_id] = member.expertise_area || ''
  }
  loading.value = false
}

async function appoint() {
  saving.value = true
  message.value = ''
  const selected = eligibleMembers.value.filter(member => selectedMembers.value.includes(member.key))
  const result = await api.assignCommittee(props.tender.uuid, {
    member_ids: selected.filter(member => member.source === 'plan').map(member => member.roster_id),
    user_ids: selected.filter(member => member.source === 'manual').map(member => member.user_id),
    chairperson_user_id: chairpersonUserId.value,
    member_roles: Object.fromEntries(selected.map(member => [member.user_id, memberRoles[member.user_id]])),
  })
  messageOk.value = result.ok
  message.value = result.ok ? 'Committee appointed and notification emails sent.' : result.error
  if (result.ok) { await load(); emit('updated') }
  saving.value = false
}

onMounted(load)
</script>
