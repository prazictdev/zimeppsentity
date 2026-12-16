<template>
  <tr class="group align-top transition-colors hover:bg-base-200/50" :class="{ 'bg-warning/5': isUnresolved }">
    <td>
      <div class="flex items-start gap-2.5">
        <span class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md" :class="isUnresolved ? 'bg-warning/10 text-warning' : 'bg-primary/10 text-primary'">
          <Icon :name="isUnresolved ? 'lucide:alert-triangle' : 'lucide:package'" class="h-3.5 w-3.5" />
        </span>
        <div class="min-w-0">
          <div class="font-mono text-xs font-semibold text-base-content/60">{{ item.reference_no || '—' }}</div>
          <div class="mt-0.5 line-clamp-2 font-medium" :title="item.description">{{ item.description }}</div>
          <div v-if="item.comments" class="mt-1 line-clamp-2 text-xs text-base-content/45" :title="item.comments">{{ item.comments }}</div>
        </div>
      </div>
    </td>
    <td>
      <div class="font-mono text-xs font-semibold">{{ item.unspsc?.code || '—' }}</div>
      <div class="mt-1 line-clamp-2 text-xs text-base-content/55" :title="item.unspsc?.name">{{ item.unspsc?.name || 'Not classified' }}</div>
    </td>
    <td>
      <div :class="['font-medium', groupWarn ? 'text-warning' : '']">{{ groupLabel }}</div>
      <div :class="['mt-1 text-xs', methodWarn ? 'text-warning' : 'text-base-content/55']">{{ methodLabel }}</div>
      <span class="badge badge-outline badge-xs mt-1">{{ item.competition_scope === 'INTERNATIONAL' ? 'International' : 'Domestic' }}</span>
    </td>
    <td>
      <div class="font-medium">{{ sourceOfFundsLabel }}</div>
      <div class="mt-1 text-xs text-base-content/55">{{ unitLabel }}</div>
    </td>
    <td>
      <div class="flex flex-wrap items-center gap-1.5">
        <span class="badge badge-ghost badge-sm whitespace-nowrap">{{ item.award_type === 'FRAMEWORK' ? 'Framework' : 'Award' }}</span>
        <span class="text-xs text-base-content/55">{{ item.quarter || 'No quarter' }}</span>
      </div>
      <div class="mt-1 text-xs text-base-content/55">{{ item.expensecategory || 'No expense category' }}</div>
    </td>
    <td class="text-right font-mono tabular-nums">{{ formatAmount(item.quantity) }}</td>
    <td class="text-right font-mono tabular-nums">{{ formatAmount(item.unit_cost) }}</td>
    <td class="text-right">
      <div class="font-mono font-semibold tabular-nums">{{ formatAmount(item.total_cost) }}</div>
      <div class="mt-1 text-xs text-base-content/50">Balance <span class="font-mono tabular-nums">{{ formatAmount(item.remaining_balance) }}</span></div>
    </td>
    <td>
      <div class="flex flex-wrap items-center gap-1">
        <span :class="['badge badge-sm whitespace-nowrap', item.is_utilized ? 'badge-success' : 'badge-warning']">{{ item.is_utilized ? 'Utilized' : 'Available' }}</span>
        <span v-for="flag in activeFlags" :key="flag" class="badge badge-outline badge-xs">{{ flag }}</span>
      </div>
      <div v-if="!activeFlags.length" class="mt-1 text-xs text-base-content/40">No procurement flags</div>
    </td>
    <td>
      <template v-if="item.eoi">
        <DateRange :start="item.eoi_publication_date" :end="item.eoi_closing_date" />
        <div class="mt-1 text-xs text-base-content/50">Pre-qualification window</div>
      </template>
      <span v-else class="text-xs text-base-content/40">Not required</span>
    </td>
    <td>
      <DateRange :start="item.bid_notice_publication_date" :end="item.bid_closing_date" />
      <div class="mt-1 text-xs text-base-content/50">Advertising: {{ formatDays(advertisingDays) }}</div>
    </td>
    <td>
      <div class="text-xs font-semibold">Evaluation: {{ formatDays(allowances.evaluation) }}</div>
      <div class="mt-1 text-xs" :class="item.spoc ? 'text-base-content/65' : 'text-base-content/40'">
        SPOC: {{ item.spoc ? formatDays(allowances.spoc) : 'Not required' }}
      </div>
      <div class="mt-1 text-xs text-base-content/50">From bid closing</div>
    </td>
    <td>
      <div class="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 text-xs">
        <span class="text-base-content/45">Award</span><span class="font-medium">{{ formatDate(item.publish_award_notice) }}</span>
        <span class="text-base-content/45">Standstill</span><span>{{ formatDays(allowances.standstill) }}</span>
        <span class="text-base-content/45">Negotiation</span><span>{{ formatDays(negotiationDays) }}</span>
        <span class="text-base-content/45">Contract</span><span class="font-medium">{{ formatDate(item.contract_signing) }}</span>
      </div>
    </td>
    <td>
      <div class="text-xs"><span class="text-base-content/45">Lead:</span> <span class="font-medium">{{ formatDays(item.lead_time_days) }}</span></div>
      <div class="mt-1 text-xs"><span class="text-base-content/45">Expected:</span> <span class="font-medium">{{ formatDate(item.expected_delivery_date) }}</span></div>
      <div class="mt-1 line-clamp-2 text-xs text-base-content/50" :title="item.minimum_service_delivery_standard?.name">
        {{ item.minimum_service_delivery_standard?.name || 'No service standard' }}
      </div>
    </td>
    <td>
      <div class="text-xs"><span class="text-base-content/45">Planned:</span> <span class="font-semibold">{{ formatDays(cycle.planned ?? item.cycle_days) }}</span></div>
      <div class="mt-1 text-xs"><span class="text-base-content/45">Required:</span> <span class="font-semibold">{{ formatDays(cycle.required) }}</span></div>
      <span class="badge badge-xs mt-1.5" :class="scheduleStatusClass">{{ scheduleStatusLabel }}</span>
    </td>
    <td class="w-36 min-w-36">
      <div class="flex items-center justify-end gap-1">
        <AnnualprocurementplansItemView :item="item" :plan-uuid="planUuid" :can-edit-schedule="canEdit && canEditPlan" />
        <AnnualprocurementplansItemAmend v-if="canEdit && canAmend" :plan-uuid="planUuid" :item="item" />
        <AnnualprocurementplansItemEdit v-if="canEdit && canEditPlan && !isApprovedExemptionItem" :plan-uuid="planUuid" :item="item" />
        <AnnualprocurementplansItemReferenceEdit
          v-if="canEdit && canCorrectReference && (isApprovedExemptionItem || !canEditPlan)"
          :plan-uuid="planUuid"
          :item="item"
        />
        <template v-if="canDelete && canEditPlan">
          <button v-if="isApprovedExemptionItem" class="btn btn-error btn-xs" disabled title="Approved exemption items cannot be deleted">
            <Icon name="lucide:trash-2" />
          </button>
          <AnnualprocurementplansItemDelete v-else :plan-uuid="planUuid" :item="item" />
        </template>
      </div>
    </td>
  </tr>
</template>

<script setup>
const DateRange = defineComponent({
  props: {
    start: { type: String, default: '' },
    end: { type: String, default: '' },
  },
  setup(rangeProps) {
    const format = value => {
      if (!value) return '—';
      const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
      return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
    };
    return () => h('div', { class: 'text-xs whitespace-nowrap' }, [
      h('div', { class: 'font-medium' }, format(rangeProps.start)),
      h('div', { class: 'my-0.5 text-base-content/35' }, '↓'),
      h('div', { class: 'font-medium' }, format(rangeProps.end)),
    ]);
  },
});

const props = defineProps({
  item: { type: Object, required: true },
  planUuid: { type: String, required: true },
  canEdit: { type: Boolean, default: false },
  canDelete: { type: Boolean, default: false },
  canEditPlan: { type: Boolean, default: false },
  canCorrectReference: { type: Boolean, default: false },
  planStatus: { type: String, default: '' },
});

const formatAmount = value => {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  return number.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const formatDate = value => {
  if (!value) return '—';
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
};

const formatDays = value => {
  if (value === null || value === undefined || value === '') return '—';
  const days = Number(value);
  return Number.isFinite(days) ? `${days} day${days === 1 ? '' : 's'}` : '—';
};

const requirements = computed(() => props.item.schedule_requirements ?? {});
const allowances = computed(() => requirements.value.allowance_days ?? {});
const cycle = computed(() => requirements.value.cycle_days ?? {});
const advertisingDays = computed(() => requirements.value.stages?.find(stage => stage.key === 'advertising')?.planned ?? null);
const negotiationDays = computed(() => allowances.value.negotiation ?? props.item.estimated_contract_negotiation_days);
const scheduleStatus = computed(() => String(requirements.value.status ?? 'NOT_ASSESSED').toUpperCase());
const scheduleStatusLabel = computed(() => scheduleStatus.value.split('_').map(word => word.charAt(0) + word.slice(1).toLowerCase()).join(' '));
const scheduleStatusClass = computed(() => ({
  COMPLIANT: 'badge-success',
  COMPLETE: 'badge-success',
  EXEMPTED: 'badge-info',
  NON_COMPLIANT: 'badge-error',
  INCOMPLETE: 'badge-warning',
  CONFIGURATION_MISSING: 'badge-warning',
}[scheduleStatus.value] ?? 'badge-ghost'));

const groupWarn = computed(() => !props.item.procurementgroup && !!props.item.raw_procurementgroup_code);
const methodWarn = computed(() => !props.item.procurementmethod && !!props.item.raw_procurementmethod_code);
const isApprovedExemptionItem = computed(() => props.item.exemption_request_item_id != null);
const canAmend = computed(() =>
  ['AUTHORIZED', 'ACTIVE'].includes(props.planStatus)
  && !props.item.is_locked
  && !props.item.is_utilized,
);

const groupLabel = computed(() => props.item.procurementgroup?.name || props.item.raw_procurementgroup_code || '—');
const methodLabel = computed(() => props.item.procurementmethod?.name || props.item.raw_procurementmethod_code || '—');
const sourceOfFundsLabel = computed(() => props.item.sourceoffunds?.name || props.item.raw_sourceoffunds_name || '—');
const unitLabel = computed(() => props.item.unitofmeasure?.name || props.item.raw_unitofmeasure_name || '—');

const activeFlags = computed(() => [
  props.item.pre_qualification && 'Pre-qual',
  props.item.eoi && 'EOI',
  props.item.spoc && 'SPOC',
  props.item.sustainable_procurement && 'Sustainable',
  props.item.affirmative_procurement && 'Affirmative',
  props.item.procurement_exemption && 'Exemption',
].filter(Boolean));

const isUnresolved = computed(() =>
  (props.item.raw_procurementmethod_code != null && !props.item.procurementmethod_id)
  || (props.item.raw_procurementgroup_code != null && !props.item.procurementgroup_id)
  || (props.item.raw_sourceoffunds_name != null && !props.item.sourceoffunds_id)
  || (props.item.raw_unitofmeasure_name != null && !props.item.unitofmeasure_id),
);
</script>
