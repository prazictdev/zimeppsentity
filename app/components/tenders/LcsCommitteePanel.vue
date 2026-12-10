<template>
  <section class="card border border-base-200 bg-base-100 shadow-sm">
    <div class="card-body gap-5 p-4 sm:p-5">
      <header class="flex flex-wrap items-start justify-between gap-3">
        <div class="flex gap-3">
          <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-info/10 text-info"><Icon name="lucide:users" class="h-5 w-5" /></div>
          <div><h2 class="font-semibold">Tender evaluation committee</h2><p class="text-sm text-base-content/60">{{ committeeSourceDescription }}</p></div>
        </div>
        <NuxtLink to="/evaluations" class="btn btn-outline btn-sm"><Icon name="lucide:clipboard-list" class="h-4 w-4" />My evaluations</NuxtLink>
      </header>

      <div v-if="message" class="alert py-2" :class="messageOk ? 'alert-success' : 'alert-error'"><Icon :name="messageOk ? 'lucide:check-circle-2' : 'lucide:alert-triangle'" class="h-4 w-4" /><span class="text-sm">{{ message }}</span></div>
      <div v-if="loading" class="flex items-center gap-2 text-sm text-base-content/50"><span class="loading loading-spinner loading-sm" />Loading eligible committee users…</div>

      <template v-else>
        <div v-if="configuration.demo_mode" class="alert alert-warning py-2 text-sm"><Icon name="lucide:flask-conical" class="h-4 w-4" />Demo mode permits one chairperson to perform all evaluation roles.</div>
        <div v-if="tender.status !== 'UNDER_EVALUATION'" class="alert alert-info"><Icon name="lucide:info" class="h-5 w-5" />Committee appointment becomes available at the Evaluation stage.</div>
        <div v-else-if="!eligibleMembers.length" class="alert alert-warning"><Icon name="lucide:user-x" class="h-5 w-5" />No eligible users were found for this tender.</div>

        <div v-if="eligibleMembers.length" class="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <label v-for="member in eligibleMembers" :key="member.key" class="rounded-xl border p-3" :class="selectedMembers.includes(member.key) ? 'border-primary bg-primary/5' : 'border-base-200'">
            <div class="flex items-start gap-3">
              <input v-model="selectedMembers" type="checkbox" class="checkbox checkbox-primary mt-1" :value="member.key" :disabled="!editable">
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2"><p class="truncate font-medium">{{ member.name }}</p><span class="badge badge-ghost badge-xs">{{ member.source === 'plan' ? 'Plan roster' : 'Entity user' }}</span></div>
                <p class="truncate text-xs text-base-content/50">{{ member.email }}</p>
                <template v-if="selectedMembers.includes(member.key)">
                  <select v-model="memberRoles[member.user_id]" class="select select-sm mt-3 w-full" :disabled="!editable">
                    <option value="" disabled>Select statutory role</option>
                    <option v-for="role in statutoryRoles" :key="role.value" :value="role.value">{{ role.label }}</option>
                  </select>
                  <label v-if="memberRoles[member.user_id] !== 'PMU'" class="mt-2 flex items-center gap-2 text-xs"><input v-model.number="chairpersonUserId" type="radio" class="radio radio-primary radio-xs" :value="member.user_id" :disabled="!editable">Chairperson</label>
                </template>
              </div>
            </div>
          </label>
        </div>

        <div role="alert" class="alert alert-info text-sm"><Icon name="lucide:scale" class="h-5 w-5" /><span>Required composition: one non-voting PMU adviser and at least three voting members, including user department or technical expertise, finance, and one additional appropriate expert.</span></div>

        <div v-if="evaluation && evaluation.status !== 'COMMITTEE_SETUP'" role="alert" class="alert alert-success"><Icon name="lucide:circle-check" class="h-5 w-5" /><div><p class="font-semibold">Committee appointed</p><p class="text-sm">Members were notified and this tender is now available on each member’s My Evaluations page.</p></div></div>

        <div v-if="editable && eligibleMembers.length" class="flex justify-end"><button class="btn btn-primary" :disabled="saving || !committeeReady" @click="appoint"><span v-if="saving" class="loading loading-spinner loading-sm" /><Icon v-else name="lucide:user-check" class="h-4 w-4" />Appoint committee</button></div>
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
  if (selectedMembers.value.length < minimumMembers.value || !chairpersonUserId.value) return false
  const selected = eligibleMembers.value.filter(member => selectedMembers.value.includes(member.key))
  const roles = selected.map(member => memberRoles[member.user_id])
  if (roles.some(role => !role)) return false
  if (configuration.value.demo_mode) return true
  return roles.filter(role => role === 'PMU').length === 1
    && roles.filter(role => role !== 'PMU').length >= 3
    && roles.includes('FINANCE')
    && roles.some(role => ['USER_DEPARTMENT', 'TECHNICAL'].includes(role))
    && memberRoles[chairpersonUserId.value] !== 'PMU'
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
