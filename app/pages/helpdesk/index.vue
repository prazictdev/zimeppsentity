<template>
  <div class="mx-auto max-w-6xl space-y-5 pb-10">
    <header class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">Help &amp; Support</h1>
        <p class="mt-1 text-sm text-base-content/65">Find answers or ask the PRAZ support team for help.</p>
      </div>
      <button class="btn btn-primary btn-sm gap-2" :disabled="busy || !contact.email" @click="start">
        <Icon name="lucide:plus" class="size-4" /> Raise ticket
      </button>
    </header>

    <div class="rounded-box border border-base-300 bg-base-100">
      <nav class="flex items-center gap-5 border-b border-base-300 px-5" aria-label="Support pages">
        <button v-for="(label, i) in ['My tickets','Knowledge base']" :key="label" class="flex items-center gap-2 border-b-2 py-4 text-sm font-semibold"
          :class="tab === i ? 'border-primary text-primary' : 'border-transparent text-base-content/60'" :aria-pressed="tab === i" @click="switchTab(i)">
          <Icon :name="i ? 'lucide:book-open' : 'lucide:tickets'" class="size-4" />{{ label }}
        </button>
        <button class="btn btn-ghost btn-sm btn-square ml-auto" aria-label="Refresh" :disabled="loading || busy" @click="refresh">
          <Icon name="lucide:refresh-cw" class="size-4" :class="{ 'animate-spin': loading }" />
        </button>
      </nav>
      <p v-if="error" role="alert" class="m-4 rounded-lg bg-error/10 p-3 text-sm text-error">{{ error }}</p>
      <p v-if="notice" role="status" class="m-4 rounded-lg bg-primary/10 p-3 text-sm">{{ notice }}</p>
      <p v-if="offline && tab === 0" class="px-5 pt-4 text-sm">CRM is unavailable. Showing the last saved ticket statuses.</p>
      <div v-if="loading" class="flex justify-center p-14"><span class="loading loading-spinner" aria-label="Loading" /></div>

      <template v-else-if="tab === 1">
        <form class="flex flex-wrap items-center gap-3 p-5" @submit.prevent="searchArticles(1)">
          <input v-model.trim="query" class="input input-bordered min-w-44 flex-1" placeholder="Search the knowledge base" aria-label="Search articles" maxlength="120">
          <select v-model="category" class="select select-bordered w-auto max-w-full" aria-label="Article category" @change="searchArticles(1)">
            <option value="">All categories</option>
            <option v-for="item in categories" :key="item">{{ item }}</option>
          </select>
          <button class="btn btn-primary">Search</button>
        </form>
        <div class="divide-y divide-base-300 border-t border-base-300">
          <details v-for="article in articles" :key="article.id" class="group p-5">
            <summary class="flex cursor-pointer list-none items-center gap-3">
              <Icon :name="article.is_featured ? 'lucide:star' : 'lucide:file-text'" class="size-5 shrink-0 text-primary" />
              <div class="min-w-0 flex-1"><span class="text-xs text-base-content/60">{{ article.category }}</span><h2 class="font-semibold">{{ article.title }}</h2></div>
              <Icon name="lucide:chevron-down" class="size-4 group-open:rotate-180" />
            </summary>
            <div class="ml-8 mt-4 max-w-3xl whitespace-pre-line break-words text-sm leading-7">{{ articleText(article.content || article.excerpt) }}</div>
            <a v-if="/^https:\/\//i.test(article.external_url)" :href="article.external_url" target="_blank" rel="noopener noreferrer" class="link link-primary ml-8 text-sm">Open resource ↗</a>
          </details>
        </div>
        <p v-if="!articles.length && !error" class="p-10 text-center text-sm">No articles found. Try another search or raise a ticket.</p>
        <div v-if="pages > 1" class="flex items-center justify-end gap-3 p-4 text-sm">
          <button class="btn btn-sm" :disabled="page === 1" @click="searchArticles(page-1)">Previous</button>
          {{ page }} of {{ pages }}
          <button class="btn btn-sm" :disabled="page === pages" @click="searchArticles(page+1)">Next</button>
        </div>
      </template>

      <section v-else-if="detail" class="space-y-5 p-5">
        <button class="btn btn-ghost btn-sm -ml-3" @click="back"><Icon name="lucide:arrow-left" /> My tickets</button>
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0"><p class="font-mono text-xs text-base-content/60">{{ detail.number || 'Awaiting ticket number' }}</p>
            <h2 class="mt-1 break-words text-xl font-semibold">{{ detail.title }}</h2>
            <p class="mt-1 text-xs text-base-content/60">{{ date(detail.created_at) }} · {{ detail.priority }} priority</p>
          </div>
          <span class="badge badge-soft" :class="tone(detail)">{{ labelFor(detail) }}</span>
        </div>
        <p class="max-w-3xl whitespace-pre-wrap break-words text-sm leading-6">{{ detail.description }}</p>
        <button v-for="(file,i) in detail.attachments" :key="i" class="btn btn-outline btn-sm mr-2 max-w-full" :disabled="busy" @click="download(i)">
          <Icon name="lucide:download" /><span class="truncate">{{ file.name }}</span>
        </button>
        <div v-if="!detail.number" class="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-base-200 p-4 text-sm">
          {{ detail.last_error || 'Waiting for CRM confirmation.' }}
          <button class="btn btn-sm" :disabled="busy" @click="retry">Retry now</button>
        </div>
        <div v-else class="space-y-4 border-t border-base-300 pt-4">
          <h3 class="font-semibold">Conversation</h3>
          <p v-if="!detail.comments?.length" class="text-sm text-base-content/60">No replies yet.</p>
          <article v-for="(comment,i) in detail.comments" :key="i" class="max-w-3xl rounded-lg p-4" :class="comment.mine ? 'ml-auto bg-primary/10' : 'bg-base-200'">
            <p class="mb-1 text-xs font-semibold">{{ comment.mine ? 'You' : 'PRAZ support' }} · {{ date(comment.date) }}</p>
            <p class="whitespace-pre-wrap break-words text-sm">{{ comment.text }}</p>
          </article>
          <form v-if="detail.status !== 'closed'" class="space-y-3" @submit.prevent="sendReply">
            <textarea v-model="reply" class="textarea textarea-bordered w-full" required rows="3" aria-label="Reply" maxlength="4000" placeholder="Write a reply…" :disabled="busy" />
            <button class="btn btn-primary btn-sm" :disabled="busy || !reply.trim()">Send reply</button>
          </form>
        </div>
      </section>

      <template v-else>
        <div class="flex flex-wrap gap-2 p-5">
          <button v-for="filter in filters" :key="filter.key" class="btn btn-sm rounded-full" :class="active === filter.key ? 'btn-primary' : 'btn-outline border-base-300'" :aria-pressed="active === filter.key" @click="active=filter.key">
            {{ filter.label }} <span class="tabular-nums opacity-80">{{ filter.count }}</span>
          </button>
        </div>
        <div v-if="filtered.length" class="overflow-x-auto">
          <table class="table">
            <thead class="bg-base-200/70"><tr><th>Ticket</th><th>Priority</th><th>Raised</th><th>Status</th><th /></tr></thead>
            <tbody>
              <tr v-for="ticket in filtered" :key="ticket.uuid" class="hover:bg-base-200/50">
                <td class="min-w-44 max-w-sm"><button class="break-words text-left font-semibold hover:underline" @click="openTicket(ticket)">{{ ticket.title }}</button>
                  <div class="mt-1 font-mono text-xs text-base-content/60">{{ ticket.number || 'Awaiting ticket number' }}</div></td>
                <td :class="{ 'text-error': ticket.priority === 'High' }">{{ ticket.priority }}</td>
                <td class="whitespace-nowrap">{{ date(ticket.created_at) }}</td>
                <td><span class="badge badge-soft badge-sm whitespace-nowrap" :class="tone(ticket)">{{ labelFor(ticket) }}</span></td>
                <td class="text-right"><button class="btn btn-ghost btn-sm" @click="openTicket(ticket)">View <Icon name="lucide:chevron-right" /></button></td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else-if="!error" class="flex flex-col items-center gap-2 border-t border-base-300 px-5 py-16 text-center">
          <Icon name="lucide:messages-square" class="mb-2 size-9 text-primary" />
          <h2 class="text-lg font-semibold">{{ tickets.length ? 'No tickets in this view' : 'No support tickets yet' }}</h2>
          <p class="text-sm text-base-content/65">You can search for guidance before raising a ticket.</p>
          <button class="btn btn-outline btn-sm mt-3" @click="switchTab(1)">Browse knowledge base</button>
        </div>
      </template>
    </div>

    <dialog ref="modal" class="modal" aria-labelledby="ticket-title" @cancel="busy && $event.preventDefault()">
      <form class="modal-box w-11/12 max-w-xl space-y-4" @submit.prevent="submit">
        <div class="flex items-center justify-between">
          <h2 id="ticket-title" class="text-xl font-bold">Raise a ticket</h2>
          <button type="button" class="btn btn-ghost btn-sm btn-circle" aria-label="Close" :disabled="busy" @click="modal.close()">✕</button>
        </div>
        <div class="rounded-lg bg-base-200 px-4 py-3 text-sm">
          <p class="font-medium">{{ contact.name }} <span v-if="contact.regnumber">· {{ contact.regnumber }}</span></p>
          <p class="break-words text-base-content/70">{{ [contact.email,contact.phone].filter(Boolean).join(' · ') }}</p>
        </div>
        <p v-if="formError" role="alert" class="text-sm text-error">{{ formError }}</p>
        <p v-if="settings.offline" class="text-sm">CRM is unavailable. Your ticket will be queued for delivery.</p>
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="text-sm">Issue group
            <select v-model="draft.issuegroup_id" required class="select select-bordered mt-1 w-full">
              <option disabled value="">Select group</option><option v-for="g in settings.groups" :key="g.id" :value="g.id">{{ g.name }}</option>
            </select>
          </label>
          <label class="text-sm">Issue type
            <select v-model="draft.issuetype_id" required class="select select-bordered mt-1 w-full">
              <option disabled value="">Select type</option><option v-for="t in settings.types" :key="t.id" :value="t.id">{{ t.name }}</option>
            </select>
          </label>
        </div>
        <label class="block text-sm">Priority
          <select v-model="draft.priority" class="select select-bordered mt-1 w-full"><option>Low</option><option>Medium</option><option>High</option></select>
        </label>
        <label class="block text-sm">Subject
          <input v-model.trim="draft.title" class="input input-bordered mt-1 w-full" required maxlength="180" placeholder="Summarise your issue">
        </label>
        <label class="block text-sm">Description
          <textarea v-model.trim="draft.description" class="textarea textarea-bordered mt-1 w-full" required maxlength="6000" rows="4" placeholder="What happened? Include any relevant reference numbers." />
        </label>
        <label class="block text-sm">Attachments (optional)
          <input ref="files" type="file" multiple accept=".pdf,.jpg,.jpeg,.png" class="file-input file-input-bordered mt-1 w-full">
        </label>
        <p class="text-xs leading-5 text-base-content/65">Up to 3 PDF, JPG or PNG files, 1 MB each. Leave out passwords, payment credentials and confidential bid details.</p>
        <div class="flex justify-end gap-3">
          <button type="button" class="btn btn-ghost" :disabled="busy" @click="modal.close()">Cancel</button>
          <button class="btn btn-primary" :disabled="busy || !settings.groups?.length || !settings.types?.length"><span v-if="busy" class="loading loading-spinner loading-xs" /> Submit ticket</button>
        </div>
      </form>
    </dialog>
  </div>
</template>

<script setup>
useHead({ title: 'Help & Support' })
const client = useSanctumClient()
const api = async (path, opts = {}) => (await client('/api/v1/helpdesk/' + path, { retry: 0, ...opts })).data
const post = (path, body) => api(path, { method: 'POST', body })
const message = e => e?.data?.message || 'Could not reach the helpdesk. Try again.'
const date = value => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const labels = { all: 'All', open: 'Open', in_progress: 'In progress', resolved: 'Resolved', closed: 'Closed', PENDING_SYNC: 'Queued', FAILED: 'Failed' }
const status = t => t.sync_status === 'SYNCED' ? t.status : t.sync_status
const labelFor = t => labels[status(t)] || status(t)
const tone = t => ({ open: 'badge-info', in_progress: 'badge-warning', resolved: 'badge-success', FAILED: 'badge-error', PENDING_SYNC: 'badge-warning' })[status(t)] || 'badge-neutral'
const tab = ref(0), active = ref('all'), loading = ref(false), busy = ref(false), offline = ref(false)
const tickets = ref([]), contact = ref({}), detail = ref(null), reply = ref('')
const modal = ref(), files = ref(), draft = ref({}), settings = ref({})
const error = ref(''), notice = ref(''), formError = ref('')
const query = ref(''), category = ref(''), articles = ref([]), categories = ref([]), page = ref(1), pages = ref(1)
const filters = computed(() => Object.entries(labels).map(([key,label]) => ({
  key, label, count: key === 'all' ? tickets.value.length : tickets.value.filter(t => status(t) === key).length,
})).filter(f => f.count || !['FAILED','PENDING_SYNC'].includes(f.key) || active.value === f.key))
const filtered = computed(() => tickets.value.filter(t => active.value === 'all' || status(t) === active.value))
const articleText = html => {
  if (!html || !import.meta.client) return ''
  const el = document.createElement('template')
  el.innerHTML = html.replace(/<br\s*\/?>|<\/(?:p|li|div|h[1-6])>/gi, '\n')
  return el.content.textContent.trim()
}

let version = 0
async function load(fetchData, apply) {
  const current = ++version
  loading.value = true
  error.value = ''
  try {
    const data = await fetchData()
    if (current === version) apply(data)
  } catch (e) {
    if (current === version) error.value = message(e)
  } finally {
    if (current === version) loading.value = false
  }
}
function list() {
  return load(() => api('tickets'), data => {
    tickets.value = data.tickets
    contact.value = data.contact
    offline.value = data.offline
  })
}
function searchArticles(n) {
  return load(() => api('articles', { query: { q: query.value, category: category.value, page: n } }), data => {
    articles.value = data.articles
    categories.value = data.categories
    pages.value = data.pages
    page.value = n
  })
}
function openTicket(ticket) {
  return load(() => api('tickets/' + ticket.uuid), data => { detail.value = data })
}
function refresh() {
  notice.value = ''
  if (tab.value) return searchArticles(page.value)
  return detail.value ? openTicket(detail.value) : list()
}
function switchTab(index) {
  if (busy.value) return
  tab.value = index
  detail.value = null
  reply.value = ''
  refresh()
}
function back() { switchTab(0) }
onMounted(list)

async function start() {
  notice.value = formError.value = ''
  draft.value = { uuid: crypto.randomUUID(), title: '', description: '', issuegroup_id: '', issuetype_id: '', priority: 'Medium' }
  files.value.value = ''
  settings.value = {}
  modal.value.showModal()
  busy.value = true
  try {
    settings.value = await api('settings')
    if (!settings.value.groups?.length || !settings.value.types?.length) formError.value = 'Issue categories are unavailable. Please try again later.'
  } catch (e) { formError.value = message(e) }
  finally { busy.value = false }
}

async function submit() {
  const selected = Array.from(files.value.files)
  if (selected.length > 3 || selected.some(file => file.size > 1048576)) {
    formError.value = 'Choose up to three files of 1 MB or less each.'
    return
  }
  busy.value = true
  formError.value = ''
  try {
    const body = new FormData()
    for (const [key,value] of Object.entries(draft.value)) body.append(key,value)
    for (const file of selected) body.append('attachments[]',file)
    const ticket = await post('tickets', body)
    modal.value.close()
    active.value = 'all'
    tab.value = 0
    detail.value = null
    notice.value = ticket.number ? 'Ticket ' + ticket.number + ' submitted.' : ticket.last_error
    await list()
  } catch (e) { formError.value = message(e) }
  finally { busy.value = false }
}

async function act(fn) {
  if (busy.value) return
  busy.value = true
  error.value = notice.value = ''
  try { await fn() }
  catch (e) { error.value = message(e) }
  finally { busy.value = false }
}
let pendingReply
function sendReply() {
  return act(async () => {
    const comment = reply.value.trim()
    const path = 'tickets/' + detail.value.uuid + '/replies'
    if (pendingReply?.comment !== comment || pendingReply.path !== path) pendingReply = { path, comment, uuid: crypto.randomUUID() }
    const result = await post(path, { uuid: pendingReply.uuid, comment })
    detail.value = { ...detail.value, ...result }
    pendingReply = null
    reply.value = ''
  })
}
function retry() {
  return act(async () => {
    await post('tickets/' + detail.value.uuid + '/retry', {})
    await openTicket(detail.value)
  })
}
function download(index) {
  return act(async () => {
    const file = await api('tickets/' + detail.value.uuid + '/attachments/' + index)
    const bytes = Uint8Array.from(atob(file.data), char => char.charCodeAt(0))
    const a = document.createElement('a')
    a.download = file.name
    a.href = URL.createObjectURL(new Blob([bytes], { type: file.type }))
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  })
}
</script>
