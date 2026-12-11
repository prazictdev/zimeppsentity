<template>
  <div class="mx-auto w-full max-w-[100rem] space-y-5 p-4 sm:p-6">
    <!-- Header -->
    <header class="card overflow-hidden border border-primary/20 bg-base-100 shadow-sm">
      <div class="card-body gap-4 border-l-4 border-primary bg-linear-to-r from-primary/8 to-base-100 p-4 sm:p-6">
        <nav class="breadcrumbs max-w-full py-0 text-xs text-base-content/70" aria-label="Breadcrumb">
          <ul>
            <li><NuxtLink to="/dashboard">Home</NuxtLink></li>
            <li><NuxtLink to="/tenders">Tenders</NuxtLink></li>
            <li aria-current="page">Tender details</li>
          </ul>
        </nav>
        <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <p v-if="tender?.tendernumber" class="font-mono text-xs font-semibold text-base-content/65">{{ tender.tendernumber }}</p>
              <span v-if="tender" class="badge badge-sm" :class="statusBadgeClass(tender.status)">
                {{ prettyStatus(tender.status) }}
              </span>
            </div>
            <h1 class="mt-2 break-words text-2xl font-bold tracking-tight sm:text-3xl">{{ tender?.title ?? 'Tender' }}</h1>
            <p v-if="tender?.procurementmethod?.name" class="mt-2 text-sm text-base-content/70">{{ tender.procurementmethod.name }}</p>
          </div>
          <div class="flex shrink-0 flex-wrap items-center gap-2">
            <NuxtLink
              v-if="canContinueRfp"
              :to="`/tenders/new?draft=${uuid}`"
              class="btn btn-primary btn-sm"
            >
              <Icon name="lucide:file-pen-line" class="h-4 w-4" />
              Continue RFP preparation
            </NuxtLink>
            <NuxtLink
              v-else-if="['DRAFT', 'METHOD_DETERMINED'].includes(tender?.status) && canEdit"
              :to="`/tenders/${uuid}/edit`"
              class="btn btn-ghost btn-sm"
            >
              <Icon name="lucide:pencil" class="h-4 w-4" />
              Edit
            </NuxtLink>
            <NuxtLink to="/tenders" class="btn btn-ghost btn-sm">
              <Icon name="lucide:arrow-left" class="h-4 w-4" />
              All tenders
            </NuxtLink>
          </div>
        </div>
      </div>
    </header>

    <div v-if="loadError" class="alert alert-error border border-error/30">
      <Icon name="lucide:alert-triangle" class="h-5 w-5 shrink-0" />
      <span>{{ loadError }}</span>
    </div>

    <div v-if="loading" class="card border border-base-200 bg-base-100 shadow-sm">
      <div class="card-body flex-row items-center gap-2 text-base-content/50">
        <span class="loading loading-spinner loading-sm" />
        <span class="text-sm">Loading tender…</span>
      </div>
    </div>

    <template v-else-if="tender">
      <!-- Feedback -->
      <div v-if="actionMessage" class="alert border" :class="actionOk ? 'alert-success border-success/30' : 'alert-error border-error/30'">
        <Icon :name="actionOk ? 'lucide:check-circle-2' : 'lucide:alert-triangle'" class="h-5 w-5 shrink-0" />
        <div>
          <p>{{ actionMessage }}</p>
          <ul v-if="actionErrors.length" class="mt-1 list-disc pl-5 text-sm">
            <li v-for="(e, i) in actionErrors" :key="i">{{ e }}</li>
          </ul>
        </div>
      </div>

      <div v-if="cancellation" class="alert border border-warning/30 bg-warning/10">
        <Icon name="lucide:file-warning" class="h-5 w-5 shrink-0 text-warning" />
        <div class="min-w-0">
          <p class="font-semibold">Cancellation {{ prettyStatus(cancellation.status) }}</p>
          <p class="text-sm">{{ cancellation.public_notice }}</p>
          <p class="mt-1 text-xs text-base-content/60">Ground: {{ prettyStatus(cancellation.statutory_ground) }}</p>
        </div>
      </div>

      <!-- Workflow panel -->
      <section class="card border border-base-200 bg-base-100 shadow-sm" aria-labelledby="tender-workflow-title">
        <div class="card-body gap-4 p-4 sm:p-5">
          <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div class="flex items-start gap-3">
              <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon :name="currentStage.icon" class="h-5 w-5" /></div>
              <div>
                <p class="text-xs font-semibold text-primary">Current stage</p>
                <h2 id="tender-workflow-title" class="text-lg font-bold">{{ currentStage.label }}</h2>
                <p class="mt-1 max-w-2xl text-sm text-base-content/70">{{ currentStage.summary }}</p>
              </div>
            </div>
            <span class="badge badge-outline self-start sm:self-auto">{{ lifecycleProfile.name }}</span>
          </div>

          <!-- Stage tracker -->
          <ul class="steps steps-horizontal w-full overflow-x-auto rounded-xl bg-base-200/55 py-2 text-xs" aria-label="Tender lifecycle">
            <li
              v-for="stage in stageTrack"
              :key="stage.key"
              class="step min-w-24 px-1"
              :class="stage.reached || stage.current ? 'step-primary' : ''"
              :data-content="stage.completed ? '✓' : stage.current ? currentStageNumber : ''"
              :aria-current="stage.current ? 'step' : undefined"
            >
              {{ stage.label }}
            </li>
          </ul>

          <div v-if="isEvaluationWorkspaceStage" class="flex flex-col gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4 sm:flex-row sm:items-center">
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Icon name="lucide:list-checks" class="h-5 w-5" />
            </div>
            <div class="min-w-0 flex-1">
              <p class="text-xs font-semibold uppercase tracking-wide text-base-content/50">Evaluation method</p>
              <p class="mt-0.5 font-semibold">{{ evaluationMethodName }}</p>
              <p v-if="evaluationMethodCode" class="text-xs text-base-content/60">{{ evaluationMethodCode }}</p>
              <p class="mt-1 text-xs text-base-content/65">{{ evaluationStructureReason }}</p>
            </div>
            <button type="button" class="btn btn-outline btn-sm shrink-0" @click="evaluationLawDialog?.showModal()">
              <Icon name="lucide:scale" class="h-4 w-4" />
              Why this structure?
            </button>
          </div>

          <div v-if="openingRecord" class="overflow-x-auto rounded-xl border border-success/25 bg-success/5">
            <table class="table table-sm">
              <thead>
                <tr>
                  <th>Opened by</th>
                  <th>Email</th>
                  <th>Opening time</th>
                  <th class="text-right">Responses opened</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td class="font-semibold"><Icon name="lucide:user-check" class="mr-2 inline h-4 w-4 text-success" />{{ openerName }}</td>
                  <td>{{ openingRecord.opener?.email || '—' }}</td>
                  <td><Icon name="lucide:calendar-clock" class="mr-2 inline h-4 w-4 text-success" />{{ formatDateTime(openingRecord.opened_at) }}</td>
                  <td class="text-right font-semibold tabular-nums">{{ openingRecord.submission_count ?? 0 }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <dl v-if="publicationMonitor?.is_open" class="stats stats-vertical w-full rounded-xl border border-info/25 bg-info/5 sm:stats-horizontal">
            <div class="stat min-w-0 px-4 py-3">
              <dt class="stat-title flex items-center gap-2 text-sm text-base-content/70">
                <Icon name="lucide:clock" class="h-4 w-4 text-info" /> Submissions close in
              </dt>
              <dd class="stat-value mt-1 whitespace-normal text-2xl font-semibold tabular-nums" role="timer">{{ closingCountdown }}</dd>
              <dd v-if="publicationMonitor.closes_at" class="stat-desc mt-1 text-sm">{{ formatDateTime(publicationMonitor.closes_at) }}</dd>
            </div>
            <div class="stat min-w-0 px-4 py-3">
              <dt class="stat-title flex items-center gap-2 text-sm text-base-content/70">
                <Icon name="lucide:inbox" class="h-4 w-4 text-info" /> Responses received
              </dt>
              <dd class="stat-value mt-1 text-2xl font-semibold tabular-nums">{{ publicationMonitor.response_count ?? '—' }}</dd>
            </div>
          </dl>

          <div v-if="primaryActions.length || publicationMonitor?.can_proceed_to_opening || currentStage.key === 'AWARD'" class="rounded-lg border border-base-200 bg-base-200/25 p-3"><p class="mb-2 text-xs font-semibold uppercase tracking-wide text-base-content/45">Actions for this stage</p><div class="flex flex-wrap gap-2">
            <NuxtLink v-if="publicationMonitor?.can_proceed_to_opening" :to="`/tenders/${uuid}/bid-opening`" class="btn btn-primary btn-sm">
              <Icon name="lucide:folder-open" class="h-4 w-4" /> Proceed to Opening
            </NuxtLink>
            <NuxtLink v-if="currentStage.key === 'AWARD' && canAccessAwards" :to="`/awards/${uuid}`" class="btn btn-primary btn-sm">
              <Icon name="lucide:award" class="h-4 w-4" /> Manage award
            </NuxtLink>
            <button
              v-for="action in primaryActions"
              :key="action"
              type="button"
              class="btn btn-sm"
              :class="actionMeta[action]?.btnClass ?? 'btn-neutral'"
              :disabled="submitting"
              @click="openActionDialog(action)"
            >
              <Icon :name="actionMeta[action]?.icon ?? 'lucide:arrow-right'" class="h-4 w-4" />
              {{ actionMeta[action]?.label ?? action }}
            </button>
          </div></div>
          <p v-else-if="!isEvaluationWorkspaceStage" class="text-sm text-base-content/50">
            No lifecycle actions are available to you at this stage.
          </p>
        </div>
      </section>

      <div v-if="!isEvaluationWorkspaceStage" class="overflow-x-auto rounded-xl border border-base-200 bg-base-100 px-1">
        <div role="tablist" aria-label="Tender workspace" class="tabs tabs-border w-max min-w-full flex-nowrap">
          <button
            v-for="tab in detailTabs"
            :key="tab.key"
            type="button"
            role="tab"
            class="tab h-11 gap-2 whitespace-nowrap px-4"
            :class="activeTab === tab.key ? 'tab-active font-semibold text-primary' : ''"
            :aria-selected="activeTab === tab.key"
            @click="activeTab = tab.key"
          >
            <Icon :name="tab.icon" class="h-4 w-4" />
            {{ tab.label }}
          </button>
        </div>
      </div>

      <section
        v-if="isEvaluationWorkspaceStage || activeTab === 'evaluation-committee'"
        aria-label="Evaluation committee assignment"
      >
        <template v-if="isLcs">
          <TendersLcsCommitteePanel
            :tender="tender"
            @updated="refresh"
          />
          <TendersLcsWorkflowPanel
            :tender="tender"
            @updated="refresh"
            @status="lcsEvaluationStatus = $event"
            @requires-spoc="lcsRequiresSpoc = $event"
          />
        </template>

        <TendersCommitteePanel
          v-else-if="!usesRfqOfficerWorkflow"
          :tender="tender"
        />

        <TendersRfqCommitteePanel
          v-else
          :tender="tender"
        />
      </section>

      <TendersClarificationsPanel
        v-if="activeTab === 'clarifications'"
        :tender-uuid="uuid"
      />

      <TendersConsultancyEoiPanel
        v-if="activeTab === 'eoi' && isConsultancy"
        :tender-uuid="uuid"
        :tender="tender"
        @updated="refresh"
      />

      <TendersEvaluationScoringPanel
        v-if="activeTab === 'evaluation' && isRfpEvaluationStage"
        :tender="tender"
        @updated="refresh"
      />

      <TendersConsultancyNegotiationPanel
        v-if="activeTab === 'evaluation' && currentStage.key === 'NEGOTIATION'"
        :tender="tender"
        @updated="refresh"
      />

      <!-- Invited suppliers for invitation-only procurement methods -->
      <div v-if="activeTab === 'overview' && invitationMode" class="card border border-warning/30 bg-base-100 shadow-sm">
        <div class="card-body gap-4 p-4 sm:p-5">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="flex items-start gap-3">
              <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-warning/15 text-warning">
                <Icon name="lucide:users-round" class="h-5 w-5" />
              </div>
              <div>
                <h2 class="text-sm font-semibold">{{ invitationMode === 'DIRECT' ? 'Direct procurement supplier' : 'Invited suppliers' }}</h2>
                <p class="mt-1 text-xs text-base-content/60">
                  {{ invitationMode === 'DIRECT' ? 'Only this supplier may participate in the tender.' : 'Only the suppliers listed below may participate in this restricted tender.' }}
                </p>
              </div>
            </div>
            <span class="badge badge-warning badge-outline">{{ invitedSuppliers.length }} {{ invitedSuppliers.length === 1 ? 'supplier' : 'suppliers' }}</span>
          </div>

          <div v-if="invitedSuppliers.length" class="overflow-x-auto rounded-xl border border-base-200">
            <table class="table table-sm">
              <thead>
                <tr><th>Supplier</th><th>Registration number</th><th>Email</th></tr>
              </thead>
              <tbody>
                <tr v-for="supplier in invitedSuppliers" :key="supplier.id">
                  <td class="font-medium">{{ supplier.name }}</td>
                  <td class="font-mono text-xs">{{ supplier.regnumber || '—' }}</td>
                  <td>{{ supplier.email || '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-else class="alert alert-warning py-3 text-sm">
            <Icon name="lucide:triangle-alert" class="h-4 w-4" />
            <span>No supplier has been selected. Add the required supplier before submitting or publishing this tender.</span>
          </div>
        </div>
      </div>

      <div v-if="activeTab === 'overview'" class="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(17rem,22rem)]">
        <section class="card min-w-0 border border-base-200 bg-base-100 shadow-sm" aria-labelledby="tender-content-title" :aria-busy="detailsLoading">
          <div class="card-body gap-4 p-4 sm:p-5">
            <header class="flex flex-wrap items-center justify-between gap-3 border-b border-base-200 pb-4">
              <div class="flex items-center gap-3">
                <span class="rounded-xl bg-primary/10 p-2.5 text-primary"><Icon name="lucide:files" class="block h-5 w-5" /></span>
                <h2 id="tender-content-title" class="text-lg font-bold">Tender content</h2>
                <span v-if="detailsLoading" class="loading loading-spinner loading-xs" aria-label="Loading tender content" />
              </div>
              <button
                type="button"
                class="btn btn-outline btn-sm"
                :disabled="detailsLoading || sbdDownloading || (!sbdHasPdf && !canGenerateSbd)"
                @click="downloadSbd"
              >
                <span v-if="sbdDownloading" class="loading loading-spinner loading-xs" />
                <Icon v-else :name="sbdHasPdf ? 'lucide:download' : 'lucide:file-plus-2'" class="h-4 w-4" />
                {{ sbdHasPdf ? 'Download bidding document' : canGenerateSbd ? 'Generate and download' : 'Bidding document pending' }}
              </button>
              <p v-if="sbdError" class="w-full text-sm text-error" role="alert">{{ sbdError }}</p>
            </header>

            <!-- Items -->
            <details class="collapse collapse-arrow border border-base-300 bg-base-100" open>
              <summary class="collapse-title flex flex-wrap items-center justify-between gap-2 bg-base-200/55 pr-12 text-sm font-semibold">
                <span class="flex items-center gap-2">Items &amp; products <span class="badge badge-sm">{{ items.length }}</span></span>
                <span class="text-xs font-medium text-base-content/70">Total <strong class="font-mono text-base-content">{{ formatMoney(itemsTotal) }}</strong></span>
              </summary>
              <div class="collapse-content space-y-4">
                <p v-if="!detailsLoading && items.length === 0" class="py-2 text-sm text-base-content/50">
                  No items have been added.
                </p>
                <article v-for="item in items" :key="item.id" class="overflow-hidden rounded-xl border border-base-300 first:mt-4">
                  <div class="flex flex-wrap items-start justify-between gap-3 px-4 pt-4">
                    <div class="min-w-0">
                      <h3 class="text-base font-semibold">{{ item.description }}</h3>
                      <div class="mt-1 flex flex-wrap gap-4 text-xs text-base-content/70">
                        <template v-if="!isAppTenderItem(item)">
                          <span>Qty: <strong class="font-mono">{{ item.quantity }}</strong></span>
                          <span>Unit: <strong class="font-mono">{{ formatMoney(item.unit_price) }}</strong></span>
                        </template>
                        <span>{{ isAppTenderItem(item) ? 'Budget consumed' : 'Total' }}: <strong class="font-mono">{{ formatMoney(item.total) }}</strong></span>
                      </div>
                    </div>
                    <span class="badge badge-ghost badge-sm">
                      {{ tenderItemSourceLabel(item) }}
                    </span>
                  </div>

                  <div class="flex flex-wrap items-center gap-2 px-4 py-3 text-xs">
                    <span class="font-medium text-base-content/70">Supplier categories</span>
                    <span v-if="!item.supplier_categories?.length" class="text-base-content/50">Open to all</span>
                    <template v-else>
                      <span v-for="category in item.supplier_categories" :key="category.id" class="badge badge-info badge-soft h-auto max-w-full px-2 py-1 text-left">
                        {{ category.code }} · {{ category.name }}
                      </span>
                    </template>
                  </div>

                  <table v-if="item.products?.length" class="table table-sm border-t border-base-200">
                    <thead class="bg-base-200/60 text-base-content/70">
                      <tr><th scope="col" class="pl-4">Product</th><th scope="col" class="w-24 pr-4 text-right">Quantity</th></tr>
                    </thead>
                    <tbody>
                      <tr v-for="product in item.products" :key="product.id">
                        <td class="py-3 pl-4">
                          <p class="font-medium">{{ product.description }}</p>
                          <details v-if="product.specifications?.length" class="mt-1.5">
                            <summary class="w-fit cursor-pointer text-xs font-medium text-primary">Specifications ({{ product.specifications.length }})</summary>
                            <dl class="mt-2 space-y-2 rounded-lg bg-base-200/55 p-3 text-xs">
                              <div v-for="spec in product.specifications" :key="spec.id" class="grid gap-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                                <dt class="break-words font-semibold">{{ spec.label }}</dt>
                                <dd class="whitespace-pre-line break-words">{{ spec.value || '—' }}</dd>
                              </div>
                            </dl>
                          </details>
                        </td>
                        <td class="pr-4 text-right align-top font-mono tabular-nums">{{ product.quantity }}</td>
                      </tr>
                    </tbody>
                  </table>
                  <p v-else class="border-t border-base-200 px-4 py-3 text-xs text-base-content/60">No products defined.</p>
                </article>
              </div>
            </details>

            <!-- Document requirements -->
            <details class="collapse collapse-arrow border border-base-300 bg-base-100">
              <summary class="collapse-title flex items-center gap-2 bg-base-200/55 text-sm font-semibold">
                Document requirements <span class="badge badge-sm">{{ documentRequirements.length }}</span>
              </summary>
              <div class="collapse-content">
                <p v-if="!detailsLoading && documentRequirements.length === 0" class="py-2 text-sm text-base-content/50">
                  No document requirements set.
                </p>
                <ul class="space-y-2">
                  <li
                    v-for="row in documentRequirements"
                    :key="row.id ?? (row.tender_document ?? row.tenderDocument)?.uuid"
                    class="flex flex-wrap items-center gap-2 rounded border border-base-200 p-2 text-sm"
                  >
                    <span class="font-medium">{{ (row.tender_document ?? row.tenderDocument)?.name ?? '—' }}</span>
                    <span
                      class="badge badge-sm"
                      :class="(row.tender_document ?? row.tenderDocument)?.type === 'REQUEST' ? 'badge-warning' : 'badge-info'"
                    >
                      {{ (row.tender_document ?? row.tenderDocument)?.type ?? '—' }}
                    </span>
                    <span v-if="row.original_filename" class="text-xs text-success">
                      ✓ {{ row.original_filename }}
                    </span>
                  </li>
                </ul>
              </div>
            </details>

            <!-- Eligibility questions -->
            <details class="collapse collapse-arrow border border-base-300 bg-base-100">
              <summary class="collapse-title flex items-center gap-2 bg-base-200/55 text-sm font-semibold">
                Eligibility questions <span class="badge badge-sm">{{ eligibilityQuestions.length }}</span>
              </summary>
              <div class="collapse-content">
                <p v-if="!detailsLoading && eligibilityQuestions.length === 0" class="py-2 text-sm text-base-content/50">
                  No commercial eligibility questions.
                </p>
                <div v-if="eligibilityQuestionGroups.length" class="space-y-3">
                  <section v-for="group in eligibilityQuestionGroups" :key="group.key" class="overflow-hidden rounded-xl border border-base-200">
                    <div class="flex items-center justify-between gap-3 border-b border-base-200 bg-base-200/50 px-4 py-3"><h4 class="font-semibold">{{ group.title }}</h4><span class="badge badge-ghost badge-sm">{{ group.questions.length }} question{{ group.questions.length === 1 ? '' : 's' }}</span></div>
                    <ol class="list-decimal space-y-2 p-4 pl-9"><li v-for="q in group.questions" :key="q.id" class="text-sm"><span>{{ q.question }}</span><span class="ml-2 badge badge-ghost badge-xs">{{ prettyType(q.response_type) }}</span></li></ol>
                  </section>
                </div>
              </div>
            </details>

            <!-- Technical eligibility -->
            <details class="collapse collapse-arrow border border-base-300 bg-base-100">
              <summary class="collapse-title flex items-center gap-2 bg-base-200/55 text-sm font-semibold">
                Technical eligibility <span v-if="detailsLoaded" class="badge badge-sm">{{ technicalRequirementCount }}</span>
              </summary>
              <div class="collapse-content">
                <p v-if="!detailsLoading && technicalQuestions.length === 0 && technicalProducts.length === 0" class="py-2 text-sm text-base-content/50">
                  No technical requirements have been added.
                </p>
                <div v-if="technicalLegacyGroups.length" class="mb-3 space-y-3">
                  <section v-for="group in technicalLegacyGroups" :key="group.key" class="overflow-hidden rounded-xl border border-base-200"><div class="border-b border-base-200 bg-base-200/50 px-4 py-3 font-semibold">{{ group.title }}</div><ol class="list-decimal space-y-2 p-4 pl-9"><li v-for="q in group.questions" :key="q.id" class="text-sm">{{ q.question }}<span class="ml-2 badge badge-ghost badge-xs">{{ prettyType(q.response_type) }}</span></li></ol></section>
                </div>
                <div v-if="technicalProducts.length" class="space-y-4">
                  <article v-for="product in technicalProducts" :key="product.id" class="overflow-hidden rounded-xl border border-primary/25">
                    <div class="flex flex-wrap items-center gap-2 border-b border-primary/20 bg-primary/5 px-4 py-3"><span v-if="technicalIsMultipleLot" class="badge badge-primary badge-sm">Lot {{ product.lot_number }}</span><div><h4 class="font-bold">{{ product.description }}</h4><p class="text-xs text-base-content/55">{{ product.lot_description }}</p></div></div>
                    <div class="space-y-3 p-4">
                      <section class="overflow-hidden rounded-lg border border-primary/20"><div class="flex items-center gap-2 border-b border-primary/15 bg-primary/5 px-3 py-2"><Icon name="lucide:settings-2" class="h-4 w-4 text-primary" /><h5 class="text-sm font-semibold">1. Product specifications</h5></div><div v-if="product.specifications?.length" class="overflow-x-auto"><table class="table table-sm"><thead><tr><th>Specification</th><th>Requirement</th><th>Acceptance</th></tr></thead><tbody><tr v-for="specification in product.specifications" :key="specification.id"><td class="font-medium">{{ specification.label }}</td><td>{{ specification.value || '—' }}</td><td><span class="badge badge-ghost badge-sm">{{ specification.acceptance_policy === 'MANDATORY' ? 'EXACT MATCH' : 'Minimum to SPEC' }}</span></td></tr></tbody></table></div><p v-else class="p-4 text-sm text-base-content/50">No product specifications.</p></section>
                      <section v-for="(group, groupIndex) in technicalGroupsForProduct(product)" :key="group.key" class="overflow-hidden rounded-lg border border-base-200"><div class="flex items-center justify-between border-b border-base-200 bg-base-200/50 px-3 py-2"><h5 class="text-sm font-semibold">{{ groupIndex + 2 }}. {{ group.title }}</h5><span class="badge badge-ghost badge-xs">{{ group.questions.length }}</span></div><ol class="list-decimal space-y-2 p-3 pl-8"><li v-for="q in group.questions" :key="q.id" class="text-sm">{{ q.question }}<span class="ml-2 badge badge-ghost badge-xs">{{ prettyType(q.response_type) }}</span></li></ol></section>
                      <p v-if="!technicalGroupsForProduct(product).length" class="rounded-lg border border-dashed border-base-300 p-4 text-center text-sm text-base-content/50">No additional eligibility groups.</p>
                    </div>
                  </article>
                </div>
              </div>
            </details>
          </div>
        </section>

        <aside class="card min-w-0 border border-base-200 bg-base-100 shadow-sm" aria-labelledby="tender-overview-title">
          <div class="card-body gap-4 p-4 sm:p-5">
            <div class="flex items-center gap-3">
              <span class="rounded-xl bg-base-200 p-2.5 text-base-content/70"><Icon name="lucide:clipboard-list" class="block h-5 w-5" /></span>
              <h2 id="tender-overview-title" class="text-lg font-bold">Overview</h2>
            </div>
            <div v-if="tender.description" class="rounded-xl bg-base-200/55 p-3">
              <h3 class="text-sm font-semibold">Description</h3>
              <p class="mt-1 whitespace-pre-line break-words text-sm text-base-content/80">{{ tender.description }}</p>
            </div>
            <dl class="grid grid-cols-1 gap-x-5 sm:grid-cols-2 xl:grid-cols-1">
              <div v-for="field in overviewFields" :key="field.label" class="border-b border-base-200 py-2.5 last:border-b-0">
                <dt class="text-xs font-medium text-base-content/65">{{ field.label }}</dt>
                <dd class="mt-0.5 break-words text-sm font-medium">{{ field.value }}</dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>

      <!-- Addenda (only once the tender is live) -->
      <template v-if="activeTab === 'addenda'">
        <TendersAddendaPanel v-if="addendaAvailable" :tender-uuid="uuid" />
        <div v-else class="card border border-dashed border-base-300 bg-base-100">
          <div class="card-body items-center py-12 text-center">
            <Icon name="lucide:file-plus-2" class="h-10 w-10 text-base-content/25" />
            <h2 class="font-semibold">Addenda are not available yet</h2>
            <p class="max-w-lg text-sm text-base-content/55">Addenda and amendments become available after the tender has been published.</p>
          </div>
        </div>
      </template>

      <!-- History timeline -->
      <div v-if="activeTab === 'history'" class="card border border-base-200 bg-base-100 shadow-sm">
        <div class="card-body gap-3 p-4 sm:p-5">
          <div class="flex items-center gap-2">
            <Icon name="lucide:history" class="h-4 w-4 text-base-content/60" />
            <h2 class="text-sm font-semibold">History</h2>
          </div>
          <p v-if="transitions.length === 0" class="text-sm text-base-content/50">
            No workflow activity yet.
          </p>
          <ul v-else class="timeline timeline-vertical timeline-compact">
            <li v-for="(t, i) in transitions" :key="t.uuid ?? i">
              <hr v-if="i > 0" />
              <div class="timeline-middle">
                <Icon :name="actionMeta[t.action]?.icon ?? 'lucide:dot'" class="h-4 w-4 text-primary" />
              </div>
              <div class="timeline-end mb-4 ml-1">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-sm font-medium">{{ actionMeta[t.action]?.label ?? t.action }}</span>
                  <span class="badge badge-ghost badge-xs">
                    {{ prettyStatus(t.from_status) }} → {{ prettyStatus(t.to_status) }}
                  </span>
                </div>
                <p class="text-xs text-base-content/50">
                  {{ userName(t.user) }} · {{ formatDateTime(t.created_at) }}
                </p>
                <p v-if="t.comment" class="mt-1 text-sm text-base-content/70">“{{ t.comment }}”</p>
              </div>
              <hr v-if="i < transitions.length - 1" />
            </li>
          </ul>
        </div>
      </div>

      <!-- Procurement controls -->
      <div v-if="activeTab === 'controls'" class="card border border-error/30 bg-base-100 shadow-sm">
        <div class="card-body gap-3 p-4 sm:p-5">
          <div class="flex items-start gap-3">
            <Icon name="lucide:triangle-alert" class="mt-0.5 h-5 w-5 shrink-0 text-error" />
            <div>
              <h2 class="text-sm font-semibold">Procurement controls</h2>
              <p class="mt-1 text-sm text-base-content/60">
                These actions interrupt or end the procurement process and require a reason.
              </p>
            </div>
          </div>
          <div v-if="destructiveActions.length" class="flex flex-wrap gap-2">
            <button
              v-for="action in destructiveActions"
              :key="action"
              type="button"
              class="btn btn-outline btn-error btn-sm"
              :disabled="submitting"
              @click="openActionDialog(action)"
            >
              <Icon :name="actionMeta[action]?.icon ?? 'lucide:triangle-alert'" class="h-4 w-4" />
              {{ actionMeta[action]?.label ?? action }}
            </button>
          </div>
          <p v-else class="rounded-lg border border-dashed border-base-300 p-4 text-sm text-base-content/55">No interrupting or terminating procurement controls are available at this stage.</p>
        </div>
      </div>
    </template>

    <dialog ref="evaluationLawDialog" class="modal">
      <div class="modal-box max-w-3xl">
        <div class="flex items-start gap-3">
          <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon name="lucide:scale" class="h-5 w-5" />
          </div>
          <div>
            <h3 class="text-lg font-bold">Why this evaluation structure?</h3>
            <p class="mt-1 text-sm text-base-content/65">The structure follows Zimbabwe's public procurement legislation and the approved procurement method for this requirement.</p>
          </div>
        </div>

        <div class="alert mt-5 border border-primary/20 bg-primary/5">
          <Icon :name="requiresFormalEvaluationCommittee ? 'lucide:users' : 'lucide:user-check'" class="h-5 w-5" />
          <div>
            <p class="font-semibold">{{ requiresFormalEvaluationCommittee ? 'Formal evaluation committee' : 'Single PMU evaluation' }}</p>
            <p class="text-sm">{{ evaluationStructureReason }}</p>
          </div>
        </div>

        <div class="mt-5 grid gap-5 lg:grid-cols-2">
          <section>
            <h4 class="font-semibold">Legal basis</h4>
            <ul class="mt-3 space-y-3 text-sm text-base-content/75">
              <li class="rounded-lg border border-base-200 p-3">
                <strong class="text-base-content">PPDPA Act, section 16(3)(h)</strong>
                <p class="mt-1">The PMU prepares evaluation reports and recommendations where the procurement value is below the prescribed threshold.</p>
              </li>
              <li class="rounded-lg border border-base-200 p-3">
                <strong class="text-base-content">PPDPA Act, section 18</strong>
                <p class="mt-1">Procurement above the prescribed threshold must be evaluated by a committee with the required expertise and a non-voting PMU adviser.</p>
              </li>
              <li class="rounded-lg border border-base-200 p-3">
                <strong class="text-base-content">PPDPA Act, section 34 and SI 5 of 2018, section 10</strong>
                <p class="mt-1">RFQ is ordinarily a below-threshold method. An approved exemption to use RFQ above its threshold does not remove the requirement for a formal evaluation committee.</p>
              </li>
            </ul>
          </section>

          <section>
            <h4 class="font-semibold">Who does what?</h4>
            <div v-if="requiresFormalEvaluationCommittee" class="mt-3 space-y-3 text-sm">
              <div class="rounded-lg bg-base-200/60 p-3"><strong>PMU adviser</strong><p class="mt-1 text-base-content/65">Guides the procurement process and advises the committee, but does not vote.</p></div>
              <div class="rounded-lg bg-base-200/60 p-3"><strong>User department or technical expert</strong><p class="mt-1 text-base-content/65">Assesses whether bids meet the operational requirements and technical specifications.</p></div>
              <div class="rounded-lg bg-base-200/60 p-3"><strong>Finance officer</strong><p class="mt-1 text-base-content/65">Assesses prices, arithmetic, affordability and financial matters.</p></div>
              <div class="rounded-lg bg-base-200/60 p-3"><strong>Additional expert</strong><p class="mt-1 text-base-content/65">Provides suitable technical, legal, financial or commercial expertise for the procurement.</p></div>
            </div>
            <div v-else class="alert alert-info mt-3">
              <Icon name="lucide:user-check" class="h-5 w-5" />
              <p class="text-sm">An authorised PMU member may perform the RFQ evaluation. The reviewer and approver stages still preserve oversight and separation of duties.</p>
            </div>
          </section>
        </div>

        <div class="modal-action">
          <form method="dialog"><button class="btn">Close</button></form>
        </div>
      </div>
      <form method="dialog" class="modal-backdrop"><button>close</button></form>
    </dialog>

    <!-- Action dialog -->
    <dialog ref="actionDialog" class="modal">
      <div class="modal-box">
        <h3 class="text-lg font-bold">{{ actionMeta[pendingAction]?.label ?? 'Confirm' }}</h3>
        <p class="py-2 text-sm text-base-content/70">{{ actionMeta[pendingAction]?.prompt }}</p>
        <div v-if="pendingAction === 'request_cancellation'" class="space-y-3">
          <label class="form-control w-full">
            <span class="label-text text-xs font-medium">Statutory ground <span class="text-error">*</span></span>
            <select v-model="cancellationForm.statutory_ground" class="select select-bordered w-full">
              <option disabled value="">Select the section 42 ground</option>
              <option v-for="ground in cancellationGrounds" :key="ground.value" :value="ground.value">{{ ground.label }}</option>
            </select>
          </label>
          <label class="form-control w-full">
            <span class="label-text text-xs font-medium">Detailed reason <span class="text-error">*</span></span>
            <textarea v-model="cancellationForm.reason" rows="4" class="textarea textarea-bordered w-full" placeholder="Record the facts and supporting rationale…" />
          </label>
          <label class="form-control w-full">
            <span class="label-text text-xs font-medium">Public cancellation notice <span class="text-error">*</span></span>
            <textarea v-model="cancellationForm.public_notice" rows="3" class="textarea textarea-bordered w-full" placeholder="Message that affected bidders will receive…" />
          </label>
          <label class="form-control w-full">
            <span class="label-text text-xs font-medium">Next step</span>
            <select v-model="cancellationForm.reprocurement_intent" class="select select-bordered w-full">
              <option value="UNDECIDED">Not yet decided</option>
              <option value="RETENDER">Re-tender the requirement</option>
              <option value="ABANDON">Abandon the requirement</option>
            </select>
          </label>
          <label v-if="cancellationForm.statutory_ground === 'INSUFFICIENT_OR_NO_RESPONSIVE_BIDS'" class="form-control w-full">
            <span class="label-text text-xs font-medium">Unsuccessful-procurement investigation <span class="text-error">*</span></span>
            <textarea v-model="cancellationForm.investigation_summary" rows="4" class="textarea textarea-bordered w-full" placeholder="Summarise the Regulation 24 investigation and corrective action…" />
          </label>
        </div>
        <label v-else class="form-control w-full">
          <span class="label-text text-xs font-medium">
            Comment
            <span v-if="actionMeta[pendingAction]?.commentRequired" class="text-error">*</span>
            <span v-else class="text-base-content/40">(optional)</span>
          </span>
          <textarea
            v-model="actionComment"
            rows="3"
            class="textarea textarea-bordered w-full"
            placeholder="Add a note…"
          />
        </label>
        <div class="modal-action">
          <button type="button" class="btn" :disabled="submitting" @click="closeActionDialog">Cancel</button>
          <button
            type="button"
            class="btn"
            :class="actionMeta[pendingAction]?.btnClass ?? 'btn-primary'"
            :disabled="submitting || actionConfirmationDisabled"
            @click="confirmAction"
          >
            <span v-if="submitting" class="loading loading-spinner loading-sm" />
            Confirm
          </button>
        </div>
      </div>
      <form method="dialog" class="modal-backdrop"><button>close</button></form>
    </dialog>
  </div>
</template>

<script setup>
import { useLeastCostSelectionApi } from '~/features/least-cost-selection/api'

definePageMeta({ layout: 'default', sanctum: { authOnly: true } })
useHead({ title: 'Tender' })

const { can, canEdit, guardPage } = useCheckPermission('petenders')
const canAccessAwards = computed(() => can('can.access.awards'))
const {
  getTender,
  getTenderWorkflowActions,
  getTenderTransitions,
  transitionTender,
  requestTenderCancellation,
  approveTenderCancellation,
  rejectTenderCancellation,
  getTenderItems,
  getTenderDocumentRequirements,
  getTenderEligibilityQuestions,
  getTenderTechnicalEligibilityQuestions,
  getTenderSbd,
  generateTenderSbd,
  downloadTenderSbd,
} = useTenderHelper()
const lcsApi = useLeastCostSelectionApi()

const route = useRoute()
const uuid = String(route.params.uuid)

const loading = ref(true)
const loadError = ref('')
const tender = ref(null)
const evaluationLawDialog = ref(null)
const publicationMonitor = ref(null)
const countdownNow = ref(Date.now())
const closingDeadline = computed(() => {
  const closesAt = publicationMonitor.value?.closes_at
  return closesAt ? Date.parse(closesAt) : NaN
})
const closingCountdown = computed(() => {
  if (!Number.isFinite(closingDeadline.value)) return 'No deadline set'

  const seconds = Math.ceil((closingDeadline.value - countdownNow.value) / 1000)
  if (seconds <= 0) return 'Deadline reached'

  const days = Math.floor(seconds / 86400)
  const hours = Math.floor(seconds / 3600) % 24
  const minutes = Math.floor(seconds / 60) % 60
  const clock = [hours, minutes, seconds % 60].map(value => String(value).padStart(2, '0')).join(':')
  return days ? `${days}d ${clock}` : clock
})
const isConsultancy = computed(() => String(tender.value?.procurementgroup?.code ?? '').toUpperCase() === 'CONSULTANCY')
const canContinueRfp = computed(() => isConsultancy.value
  && tender.value?.status === 'DRAFT'
  && Boolean(tender.value?.eoi_evidence_reference)
  && Boolean(tender.value?.shortlist_approved_at)
  && canEdit.value)
const isRfq = computed(() => {
  const method = tender.value?.procurementmethod
  const identity = `${method?.code || ''} ${method?.name || ''}`.toUpperCase()
  return identity.includes('RFQ') || identity.includes('REQUEST FOR QUOT')
})
const evaluationStructure = computed(() => tender.value?.evaluation_structure ?? {})
const requiresFormalEvaluationCommittee = computed(() => Boolean(evaluationStructure.value.requires_formal_committee ?? !isRfq.value))
const usesRfqOfficerWorkflow = computed(() => isRfq.value && !requiresFormalEvaluationCommittee.value)
const evaluationStructureReason = computed(() => evaluationStructure.value.reason
  || (usesRfqOfficerWorkflow.value
    ? 'This below-threshold RFQ may be evaluated by one authorised PMU member.'
    : 'This procurement requires the statutory evaluation committee.'))
const isLcs = computed(() => !usesRfqOfficerWorkflow.value && ['LCS', 'LEAST_COST_SELECTION'].includes(String(tender.value?.bidevaluationmethod?.code || tender.value?.evaluationcriterion?.code || '').toUpperCase()))
const lcsEvaluationStatus = ref('')
const lcsRequiresSpoc = ref(false)
const evaluationMethodName = computed(() => tender.value?.bidevaluationmethod?.name || tender.value?.evaluationcriterion?.name || 'Not specified')
const evaluationMethodCode = computed(() => tender.value?.bidevaluationmethod?.code || tender.value?.evaluationcriterion?.code || '')
const consultancyWorkflow = computed(() => tender.value?.consultancy_workflow ?? {})
const eoiRequired = computed(() => Boolean(tender.value?.consultancy_eoi?.required))
const consultancySpocRequired = computed(() => {
  const status = String(consultancyWorkflow.value.recommendation_status || '')
  if (consultancyWorkflow.value.spoc_required || status.startsWith('SPOC_')) return true
  if (status === 'APPROVED_FOR_NEGOTIATION') return false
  return null
})
const lifecycleProfile = computed(() => resolveTenderLifecycle({
  procurementMethodCode: tender.value?.procurementmethod?.code,
  procurementMethodName: tender.value?.procurementmethod?.name,
  evaluationMethodCode: evaluationMethodCode.value,
  eoiRequired: eoiRequired.value,
  spocRequired: consultancySpocRequired.value,
}))
const stageDefinitions = computed(() => lifecycleProfile.value.stages.filter(stage => !(
  isLcs.value && stage.key === 'SPOC_REVIEW' && !lcsRequiresSpoc.value
)))
const openingRecord = computed(() => tender.value?.bid_opening_record ?? null)
const openerName = computed(() => userName(openingRecord.value?.opener))
const canEvaluate = computed(() => can('can.evaluate.petenders'))
const canAssignEvaluationCommittee = computed(() => can('can.assign.evaluationcommittees'))
const isRfpEvaluationStage = computed(() => isConsultancy.value
  && String(tender.value?.procurementmethod?.code || '').toUpperCase() === 'RFP'
  && tender.value?.status === 'UNDER_EVALUATION')
const availableActions = ref([])
const cancellation = ref(null)
const destructiveActionNames = ['suspend', 'request_cancellation', 'approve_cancellation']
const canCompleteConsultancyEvaluation = computed(() => isConsultancy.value
  && currentStage.value.key === 'NEGOTIATION'
  && Boolean(consultancyWorkflow.value.negotiation_completed))
const primaryActions = computed(() => availableActions.value.filter(action => !destructiveActionNames.includes(action)
  && (action !== 'complete_evaluation' || canCompleteConsultancyEvaluation.value)
  && (action !== 'start_evaluation' || canEvaluate.value)))
const destructiveActions = computed(() => availableActions.value.filter(action => destructiveActionNames.includes(action)))
const transitions = ref([])
const requestedTab = ['overview', 'eoi', 'clarifications', 'addenda', 'history', 'controls', 'evaluation-committee', 'evaluation'].includes(String(route.query.tab)) ? String(route.query.tab) : ''
const activeTab = ref(requestedTab)

const overviewTab = { key: 'overview', label: 'Tender information', icon: 'lucide:layout-dashboard' }
const clarificationsTab = { key: 'clarifications', label: 'Clarifications', icon: 'lucide:messages-square' }
const addendaTab = { key: 'addenda', label: 'Addenda', icon: 'lucide:file-pen-line' }
const historyTab = { key: 'history', label: 'Audit history', icon: 'lucide:history' }
const controlsTab = { key: 'controls', label: 'Procurement controls', icon: 'lucide:shield-alert' }
const detailTabs = computed(() => {
  const committee = { key: 'evaluation-committee', label: 'Evaluation committee', icon: 'lucide:users' }
  if (['EOI', 'EOI_SHORTLIST'].includes(currentStage.value.key)) return [{ key: 'eoi', label: 'EOI workflow', icon: 'lucide:clipboard-list' }, overviewTab, historyTab, controlsTab]
  if (['PREPARATION', 'RFP_PREPARATION'].includes(currentStage.value.key)) return [overviewTab, historyTab, controlsTab]
  if (['GOVERNANCE', 'RFP_GOVERNANCE'].includes(currentStage.value.key)) return [overviewTab, historyTab, controlsTab]
  if (['MARKET', 'RFP_MARKET'].includes(currentStage.value.key) || publicationMonitor.value?.is_open === false) return [overviewTab, clarificationsTab, addendaTab, historyTab, controlsTab]
  if (['OPENING', 'RFP_OPENING'].includes(currentStage.value.key)) return [overviewTab, historyTab, controlsTab]
  if (isEvaluationWorkspaceStage.value) return [{ key: 'evaluation', label: currentStage.value.key === 'NEGOTIATION' ? 'Negotiation' : 'RFP evaluation', icon: currentStage.value.key === 'NEGOTIATION' ? 'lucide:handshake' : 'lucide:list-checks' }, ...(canAssignEvaluationCommittee.value ? [committee] : []), overviewTab, historyTab, controlsTab]
  if (currentStage.value.key === 'AWARD') return [overviewTab, historyTab, controlsTab]
  return [overviewTab, historyTab, controlsTab]
})
const defaultStageTab = computed(() => detailTabs.value[0]?.key || 'overview')

const detailsLoading = ref(false)
const detailsLoaded = ref(false)
const items = ref([])
const documentRequirements = ref([])
const eligibilityQuestions = ref([])
const technicalQuestions = ref([])
const technicalProducts = ref([])
const technicalRequirementCount = computed(() =>
  technicalProducts.value.reduce(
    (count, product) => count + (product.specifications?.length ?? 0),
    technicalQuestions.value.length,
  ),
)
const technicalIsMultipleLot = ref(false)
const sbdDetails = ref(null)
const sbdDownloading = ref(false)
const sbdError = ref('')

function isAppTenderItem(item) {
  return Boolean(item?.annualprocurementplanitem_id || item?.annualprocurementplan_consolidation_id)
}

function tenderItemSourceLabel(item) {
  if (item?.annualprocurementplan_consolidation_id) return 'APP consolidated line'
  if (item?.annualprocurementplanitem_id) return 'APP line'
  return 'Manual line'
}

function groupQuestions(rows, fallbackTitle) {
  const groups = new Map()
  for (const question of rows ?? []) {
    const title = question.group_title || fallbackTitle
    const order = Number(question.group_sort_order ?? 0)
    const key = `${order}:${title}`
    if (!groups.has(key)) groups.set(key, { key, title, order, questions: [] })
    groups.get(key).questions.push(question)
  }
  return [...groups.values()].sort((left, right) => left.order - right.order)
}

const eligibilityQuestionGroups = computed(() => groupQuestions(eligibilityQuestions.value, 'General eligibility'))
const technicalLegacyGroups = computed(() => groupQuestions(
  technicalQuestions.value.filter(question => !question.procurementrequestitem_product_id),
  'General technical eligibility',
))
const technicalGroupsForProduct = product => groupQuestions(product.questions ?? [], 'General technical eligibility')

const submitting = ref(false)
const actionMessage = ref('')
const actionOk = ref(true)
const actionErrors = ref([])

const actionDialog = ref(null)
const pendingAction = ref('')
const actionComment = ref('')
const cancellationForm = reactive({
  statutory_ground: '',
  reason: '',
  public_notice: '',
  reprocurement_intent: 'UNDECIDED',
  investigation_summary: '',
})
const cancellationGrounds = [
  { value: 'NEED_CEASED_OR_CHANGED', label: 'Need ceased or changed significantly' },
  { value: 'INSUFFICIENT_FUNDING', label: 'Insufficient funding' },
  { value: 'MATERIAL_REQUIREMENT_CHANGE', label: 'Material requirement or bidding-condition change' },
  { value: 'INSUFFICIENT_OR_NO_RESPONSIVE_BIDS', label: 'Insufficient or no responsive bids' },
  { value: 'COLLUSION', label: 'Evidence of bidder collusion' },
  { value: 'PUBLIC_INTEREST', label: 'Otherwise in the public interest' },
]
const actionConfirmationDisabled = computed(() => {
  if (pendingAction.value === 'request_cancellation') {
    return !cancellationForm.statutory_ground
      || cancellationForm.reason.trim().length < 20
      || cancellationForm.public_notice.trim().length < 20
      || (cancellationForm.statutory_ground === 'INSUFFICIENT_OR_NO_RESPONSIVE_BIDS'
        && cancellationForm.investigation_summary.trim().length < 20)
  }
  return Boolean(actionMeta[pendingAction.value]?.commentRequired && !actionComment.value.trim())
})

const actionMeta = {
  submit_for_approval: {
    label: 'Submit for approval',
    icon: 'lucide:send',
    btnClass: 'btn-primary',
    commentRequired: false,
    prompt: 'Submit this tender directly for approval. It will no longer be editable unless it is sent back.',
  },
  submit_for_review: {
    label: 'Submit for review',
    icon: 'lucide:send',
    btnClass: 'btn-primary',
    commentRequired: false,
    prompt: 'Submit this tender for review. It will no longer be editable until it is sent back.',
  },
  review_approve: {
    label: 'Recommend tender',
    icon: 'lucide:check',
    btnClass: 'btn-success',
    commentRequired: true,
    prompt: 'Record your review comment and recommendation. The tender advances only after every assigned reviewer has recommended it.',
  },
  review_send_back: {
    label: 'Send back',
    icon: 'lucide:undo-2',
    btnClass: 'btn-warning',
    commentRequired: true,
    prompt: 'Return the tender to the creator. A comment explaining the required changes is mandatory.',
  },
  approve: {
    label: 'Approve',
    icon: 'lucide:check-check',
    btnClass: 'btn-success',
    commentRequired: true,
    prompt: 'Record your approval comment. The tender is approved only after every assigned approver has acted.',
  },
  approve_send_back: {
    label: 'Send back to reviewer',
    icon: 'lucide:undo-2',
    btnClass: 'btn-warning',
    commentRequired: true,
    prompt: 'Return the tender to the reviewer. A comment is mandatory.',
  },
  publish: {
    label: 'Publish tender',
    icon: 'lucide:megaphone',
    btnClass: 'btn-primary',
    commentRequired: false,
    prompt: 'Publish the tender. It will become live for the publication window you configured.',
  },
  open_bids: {
    label: 'Record bid opening',
    icon: 'lucide:folder-open',
    btnClass: 'btn-primary',
    commentRequired: true,
    prompt: 'Record the public bid opening and its minutes before evaluation begins.',
  },
  start_evaluation: {
    label: 'Proceed for evaluation',
    icon: 'lucide:clipboard-list',
    btnClass: 'btn-primary',
    commentRequired: false,
    prompt: 'Start the confidential method-specific evaluation with the appointed committee.',
  },
  complete_evaluation: {
    label: 'Complete consultancy evaluation',
    icon: 'lucide:badge-check',
    btnClass: 'btn-success',
    commentRequired: false,
    prompt: 'Close the successful negotiation, generate the award recommendation and move this tender to the Award workspace.',
  },
  issue_intention: {
    label: 'Issue intention to award',
    icon: 'lucide:award',
    btnClass: 'btn-warning',
    commentRequired: false,
    prompt: 'Issue the proposed award notice. This does not yet create the final contract award.',
  },
  begin_standstill: {
    label: 'Begin standstill',
    icon: 'lucide:calendar-clock',
    btnClass: 'btn-warning',
    commentRequired: false,
    prompt: 'Begin the statutory standstill period for challenges and debrief requests.',
  },
  finalize_award: {
    label: 'Confirm award',
    icon: 'lucide:badge-check',
    btnClass: 'btn-success',
    commentRequired: false,
    prompt: 'Confirm the award after the standstill period and any challenge suspensions have ended.',
  },
  sign_contract: {
    label: 'Record contract signature',
    icon: 'lucide:file-signature',
    btnClass: 'btn-success',
    commentRequired: true,
    prompt: 'Record that the authorised contract has been signed.',
  },
  suspend: {
    label: 'Suspend process',
    icon: 'lucide:pause-circle',
    btnClass: 'btn-error',
    commentRequired: true,
    prompt: 'Suspend the procurement. A legal or operational reason is required.',
  },
  resume: {
    label: 'Resume procurement',
    icon: 'lucide:play-circle',
    btnClass: 'btn-success',
    commentRequired: true,
    prompt: 'Resume the procurement at the stage held before suspension. Confirm that the suspension ground has been resolved.',
  },
  request_cancellation: {
    label: 'Request cancellation',
    icon: 'lucide:x-circle',
    btnClass: 'btn-error',
    commentRequired: false,
    prompt: 'Submit a legally grounded cancellation request for approval. The tender will be held while the request is reviewed.',
  },
  approve_cancellation: {
    label: 'Approve cancellation',
    icon: 'lucide:badge-x',
    btnClass: 'btn-error',
    commentRequired: false,
    prompt: 'Approve this cancellation, notify affected bidders, release bid securities, and create settlement elections for paid fees.',
  },
  reject_cancellation: {
    label: 'Reject cancellation',
    icon: 'lucide:undo-2',
    btnClass: 'btn-warning',
    commentRequired: true,
    prompt: 'Reject the cancellation request and restore the tender to its previous stage. A reason is required.',
  },
}

const lcsWorkflowStage = {
  CHAIR_REVIEW: 'SHORTLISTING',
  PMU_REVIEW: 'PMU_REVIEW',
  ACCOUNTING_OFFICER_REVIEW: 'ACCOUNTING_OFFICER_REVIEW',
  SPOC_FEE_PENDING: 'SPOC_REVIEW',
  SPOC_REVIEW: 'SPOC_REVIEW',
  SPOC_NOT_CERTIFIED: 'SPOC_REVIEW',
}
const consultancyStageOverride = computed(() => {
  if (!isConsultancy.value || String(tender.value?.procurementmethod?.code || '').toUpperCase() !== 'RFP') return ''
  return resolveConsultancyLifecycleStage({
    tenderStatus: tender.value?.status === 'PUBLISHED' && publicationMonitor.value?.is_open === false ? 'SUBMISSIONS_CLOSED' : tender.value?.status,
    eoiRequired: eoiRequired.value,
    eoiStatus: consultancyWorkflow.value.eoi_status,
    eoiEvaluationStatus: consultancyWorkflow.value.eoi_evaluation_status,
    recommendationStatus: consultancyWorkflow.value.recommendation_status,
  })
})
const lifecycleStageOverride = computed(() => isLcs.value
  && lcsWorkflowStage[lcsEvaluationStatus.value]
  ? lcsWorkflowStage[lcsEvaluationStatus.value]
  : consultancyStageOverride.value)
const currentStage = computed(() => stageDefinitions.value.find(stage => stage.key === lifecycleStageOverride.value)
  || stageDefinitions.value.find(stage => stage.statuses.includes(
    tender.value?.status === 'PUBLISHED' && publicationMonitor.value?.is_open === false ? 'SUBMISSIONS_CLOSED' : tender.value?.status,
  )) || {
  key: 'EXCEPTION', label: prettyStatus(tender.value?.status || 'Tender'), icon: 'lucide:triangle-alert', statuses: [], summary: 'Review the current tender status and available recovery or control actions.',
})
const isEvaluationWorkspaceStage = computed(() => [
  'EVALUATION',
  'SHORTLISTING',
  'PMU_REVIEW',
  'ACCOUNTING_OFFICER_REVIEW',
  'SPOC_REVIEW',
  'NEGOTIATION',
].includes(currentStage.value.key))
const currentStageNumber = computed(() => Math.max(1, stageDefinitions.value.findIndex(stage => stage.key === currentStage.value.key) + 1))
const stageTrack = computed(() => {
  const activeStageIndex = stageDefinitions.value.findIndex(stage => stage.key === currentStage.value.key)
  return stageDefinitions.value.map((stage, index) => ({
    ...stage,
    current: index === activeStageIndex,
    completed: activeStageIndex >= 0 && index < activeStageIndex,
    reached: activeStageIndex >= 0 && index <= activeStageIndex,
  }))
})

const overviewFields = computed(() => {
  const t = tender.value
  if (!t) return []
  return [
    { label: 'Procurement method', value: t.procurementmethod?.name ?? '—' },
    ...(t.rfq_type ? [{ label: 'RFQ type', value: prettyType(t.rfq_type) }] : []),
    { label: 'Procurement group', value: t.procurementgroup?.name ?? '—' },
    { label: 'Evaluation criterion', value: t.evaluationcriterion?.name ?? '—' },
    { label: 'Contract type', value: prettyType(t.contracttype) || '—' },
    { label: 'Participants', value: t.allowed_participants ?? '—' },
    { label: 'APP linkage', value: t.app_status ?? '—' },
    { label: 'Publication start', value: formatDate(t.publication_start_date) },
    { label: 'Closing date', value: formatDate(t.closing_date) },
    { label: 'Opening', value: formatDateTime(t.opening_at) },
    { label: 'Bid bond', value: t.required_bid_bond === 'Y' ? `Required · ${t.bid_validity_period ?? '—'} day validity` : 'Not required' },
    {
      label: 'Pre-qualification',
      value: t.require_prequalification === 'Y'
        ? `${formatDateTime(t.prequalification_at)}${t.prequalification_venue ? ` · ${t.prequalification_venue}` : ''}`
        : 'Not required',
    },
    { label: 'Submitted', value: stamp(t.submitted_by_user ?? t.submittedBy, t.submitted_at) },
    { label: 'Reviewed', value: stamp(t.reviewed_by_user ?? t.reviewedBy, t.reviewed_at) },
    { label: 'Approved', value: stamp(t.approved_by_user ?? t.approvedBy, t.approved_at) },
    { label: 'Published', value: stamp(t.published_by_user ?? t.publishedBy, t.published_at) },
  ]
})

const itemsTotal = computed(() =>
  items.value.reduce((sum, it) => sum + Number(it.total ?? 0), 0),
)

const invitationMode = computed(() => {
  const t = tender.value
  if (String(t?.consultancy_participation_mode ?? '').toUpperCase() === 'RESTRICTED') return 'RESTRICTED'
  if (String(t?.consultancy_participation_mode ?? '').toUpperCase() === 'OPEN') return null
  if (String(t?.rfq_type ?? '').toUpperCase() === 'RESTRICTED') return 'RESTRICTED'

  const method = tender.value?.procurementmethod
  const identity = `${method?.code ?? ''} ${method?.name ?? ''}`.toUpperCase()
  if (identity.includes('DIRECT')) return 'DIRECT'
  if (identity.includes('RESTRICT')) return 'RESTRICTED'
  if ((t?.invited_suppliers?.length ?? 0) > 0) return 'RESTRICTED'
  return null
})
const invitedSuppliers = computed(() => tender.value?.invited_suppliers ?? [])
const addendaAvailable = computed(() => ![
  'DRAFT',
  'METHOD_DETERMINED',
  'PENDING_REVIEW',
  'PENDING_APPROVAL',
  'APPROVED',
].includes(tender.value?.status))
const sbdHasPdf = computed(() => Boolean(sbdDetails.value?.sbd?.has_pdf))
const canGenerateSbd = computed(() => tender.value?.status === 'DRAFT' && canEdit.value)

function prettyStatus(status) {
  return String(status ?? '').replaceAll('_', ' ')
}

function prettyType(value) {
  return String(value ?? '').replaceAll('_', ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase())
}

function formatMoney(value) {
  const n = Number(value ?? 0)
  if (!Number.isFinite(n)) return '—'
  return n.toLocaleString('en-ZW', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function statusBadgeClass(status) {
  const s = String(status ?? '').toUpperCase()
  if (s === 'DRAFT') return 'badge-warning'
  if (s.includes('PENDING')) return 'badge-info'
  if (s === 'PUBLISHED') return 'badge-success'
  if (s === 'APPROVED') return 'badge-success'
  if (s === 'REJECTED' || s === 'CANCELLED') return 'badge-error'
  return 'badge-neutral'
}

function userName(user) {
  if (!user) return 'System'
  return [user.name, user.lastname].filter(Boolean).join(' ') || user.email || 'User'
}

function formatDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-ZW', { year: 'numeric', month: 'short', day: 'numeric' })
}

function formatDateTime(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-ZW', {
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

function stamp(user, iso) {
  if (!iso) return '—'
  return `${userName(user)} · ${formatDateTime(iso)}`
}

async function loadTender() {
  const { data, error } = await getTender(uuid)
  if (error.value) {
    loadError.value = 'Failed to load tender.'
    return
  }
  tender.value = data.value?.data ?? null
  if (!activeTab.value || !detailTabs.value.some(tab => tab.key === activeTab.value)) activeTab.value = defaultStageTab.value
}

async function loadActions() {
  const { data, error } = await getTenderWorkflowActions(uuid)
  if (error.value) return
  const workflow = data.value?.data
  availableActions.value = workflow?.actions ?? []
  cancellation.value = workflow?.cancellation ?? null
  publicationMonitor.value = workflow?.publication_monitor ?? null
  return workflow?.status
}

async function loadLcsWorkflowState() {
  if (!isLcs.value) {
    lcsEvaluationStatus.value = ''
    lcsRequiresSpoc.value = false
    return
  }

  const result = await lcsApi.workspace(uuid)
  if (!result.ok) return
  lcsEvaluationStatus.value = result.data?.evaluation?.status || ''
  lcsRequiresSpoc.value = Boolean(result.data?.decision_route?.requires_spoc)
  if (result.data?.evaluation?.status && tender.value?.status === 'EVALUATED' && result.data.evaluation.status !== 'APPROVED') {
    tender.value = { ...tender.value, status: 'UNDER_EVALUATION' }
    if (!detailTabs.value.some(tab => tab.key === activeTab.value)) activeTab.value = defaultStageTab.value
  }
}

async function loadTransitions() {
  const { data, error } = await getTenderTransitions(uuid)
  if (error.value) return
  transitions.value = data.value?.data ?? []
}

async function loadDetails() {
  detailsLoading.value = true
  try {
    const [it, docs, elig, tech, sbd] = await Promise.all([
      getTenderItems(uuid),
      getTenderDocumentRequirements(uuid),
      getTenderEligibilityQuestions(uuid),
      getTenderTechnicalEligibilityQuestions(uuid),
      getTenderSbd(uuid),
    ])
    items.value = it.data.value?.data ?? []
    documentRequirements.value = docs.data.value?.data ?? []
    eligibilityQuestions.value = elig.data.value?.data?.questions ?? []
    const technicalPayload = tech.data.value?.data ?? {}
    technicalQuestions.value = technicalPayload.questions ?? []
    technicalProducts.value = technicalPayload.products ?? []
    technicalIsMultipleLot.value = Boolean(technicalPayload.is_multiple_lot)
    sbdDetails.value = sbd.data.value?.data ?? null
    detailsLoaded.value = true
  } finally {
    detailsLoading.value = false
  }
}

async function downloadSbd() {
  sbdDownloading.value = true
  sbdError.value = ''
  try {
    if (!sbdHasPdf.value && canGenerateSbd.value) {
      const generated = await generateTenderSbd(uuid)
      if (!generated.status.value) {
        sbdError.value = generated.error.value?.data?.message || 'The bidding document could not be generated.'
        return
      }

      const generatedUrl = generated.data.value?.data?.download_url
      if (generatedUrl) {
        sbdDetails.value = {
          ...(sbdDetails.value ?? {}),
          sbd: {
            ...(sbdDetails.value?.sbd ?? {}),
            has_pdf: true,
            status: generated.data.value?.data?.status,
            generated_at: generated.data.value?.data?.generated_at,
          },
        }
        window.open(generatedUrl, '_blank')
        return
      }
    }

    const { data, status, error } = await downloadTenderSbd(uuid)
    if (!status.value) {
      sbdError.value = error.value?.data?.message || 'The bidding document is not available yet.'
      return
    }
    const url = data.value?.data?.url
    if (url) window.open(url, '_blank')
    else sbdError.value = 'No bidding document has been generated for this tender.'
  } finally {
    sbdDownloading.value = false
  }
}

async function refresh() {
  await loadTender()
  await loadLcsWorkflowState()
  await Promise.all([loadActions(), loadTransitions()])
}

const publicationPollInterval = 20_000
let publicationTimer
let lastPublicationPoll = 0
let pollingPublication = false

async function tickPublicationMonitor() {
  const previousTime = countdownNow.value
  const now = Date.now()
  countdownNow.value = now

  if (!publicationMonitor.value?.is_open || pollingPublication || submitting.value) return

  const deadlineReached = previousTime < closingDeadline.value && now >= closingDeadline.value
  if (!deadlineReached && now - lastPublicationPoll < publicationPollInterval) return

  lastPublicationPoll = now
  pollingPublication = true
  try {
    const status = await loadActions()
    if (status && status !== tender.value?.status) await Promise.all([loadTender(), loadTransitions()])
  } finally {
    pollingPublication = false
  }
}

watch(() => publicationMonitor.value?.is_open, (isOpen) => {
  window.clearInterval(publicationTimer)
  if (!isOpen) return

  countdownNow.value = Date.now()
  lastPublicationPoll = countdownNow.value
  publicationTimer = window.setInterval(tickPublicationMonitor, 1000)
})

watch(activeTab, (tab) => {
  if (tab === 'overview' && !detailsLoaded.value && !detailsLoading.value) loadDetails()
})

function openActionDialog(action) {
  if (action === 'submit_for_approval') {
    navigateTo(`/tenders/new?draft=${uuid}`)
    return
  }
  if (action === 'open_bids') {
    navigateTo(`/tenders/${uuid}/bid-opening`)
    return
  }
  pendingAction.value = action
  actionComment.value = ''
  Object.assign(cancellationForm, {
    statutory_ground: '', reason: '', public_notice: '', reprocurement_intent: 'UNDECIDED', investigation_summary: '',
  })
  actionMessage.value = ''
  actionDialog.value?.showModal?.()
}

function closeActionDialog() {
  pendingAction.value = ''
  actionComment.value = ''
  actionDialog.value?.close?.()
}

async function confirmAction() {
  if (!pendingAction.value) return
  const completedAction = pendingAction.value
  const meta = actionMeta[pendingAction.value]
  const comment = actionComment.value.trim()
  if (meta?.commentRequired && !comment) return

  submitting.value = true
  actionErrors.value = []
  try {
    let result
    if (pendingAction.value === 'request_cancellation') {
      result = await requestTenderCancellation(uuid, { ...cancellationForm })
    } else if (pendingAction.value === 'approve_cancellation') {
      result = await approveTenderCancellation(uuid, comment || null)
    } else if (pendingAction.value === 'reject_cancellation') {
      result = await rejectTenderCancellation(uuid, comment)
    } else {
      result = await transitionTender(uuid, pendingAction.value, comment || null)
    }
    const { data, status, error } = result
    if (!status.value) {
      actionOk.value = false
      const body = error.value?.data
      actionMessage.value = body?.message ?? 'The action could not be completed.'
      actionErrors.value = body?.data?.errors ?? []
      return
    }
    actionOk.value = true
    actionMessage.value = data.value?.message ?? 'Done.'
    closeActionDialog()
    if (completedAction === 'start_evaluation' && usesRfqOfficerWorkflow.value) {
      await navigateTo(`/evaluations/${uuid}`)
      return
    }
    await refresh()
    if (completedAction === 'start_evaluation' && canAssignEvaluationCommittee.value) activeTab.value = 'evaluation-committee'
    if (completedAction === 'start_evaluation' && isRfpEvaluationStage.value) activeTab.value = 'evaluation'
  } finally {
    submitting.value = false
  }
}

onMounted(async () => {
  await guardPage('can.access.petenders', 'You do not have permission to view tenders.')
  loading.value = true
  try {
    await refresh()
  } finally {
    loading.value = false
  }
  if (activeTab.value === 'overview') loadDetails()
})
onBeforeUnmount(() => window.clearInterval(publicationTimer))
</script>
