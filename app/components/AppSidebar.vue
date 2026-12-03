<template>
  <div class="flex h-full flex-col">
    <!-- Sidebar header -->
    <div :class="['flex min-h-20 items-center border-b border-base-300 py-3', collapsed ? 'justify-center px-2' : 'justify-between px-4']">
      <NuxtLink to="/dashboard" :class="['flex min-w-0 items-center', collapsed ? 'justify-center' : 'gap-3']" :title="collapsed ? 'ZEPPS' : undefined" @click="$emit('close')">
        <img
          v-if="showLogoImage"
          :src="imgUrl"
          alt="Zimbabwe national emblem"
          class="h-10 w-10 rounded-lg border border-base-300 bg-base-100 object-contain p-0.5"
          @error="onLogoError"
        />
        <div v-if="!collapsed" class="flex min-w-0 flex-col leading-tight">
          <span class="truncate text-sm font-bold text-base-content">ZEPPS</span>
          <span class="truncate text-xs font-medium text-base-content/55">Entity portal</span>
        </div>
      </NuxtLink>

      <!-- Close button -->
      <button
        class="btn btn-ghost btn-circle btn-sm lg:hidden"
        aria-label="Close sidebar"
        @click="$emit('close')"
      >
        <Icon name="lucide:x" class="h-4 w-4" />
      </button>
    </div>

    <!-- Nav links -->
    <nav :class="['flex-1 overflow-y-auto py-4', collapsed ? 'px-2' : 'px-3']">
      <p v-if="!collapsed" class="px-3 pb-2 text-[0.7rem] font-bold uppercase tracking-[0.14em] text-base-content/40">Workspace</p>
      <ul class="menu w-full gap-1 p-0">
        <li>
          <NuxtLink
            to="/dashboard"
            :class="['rounded-lg', collapsed ? 'tooltip tooltip-right justify-center px-0' : 'gap-2', route.path === '/dashboard' ? 'bg-primary font-semibold text-primary-content' : '']"
            :data-tip="collapsed ? 'Home' : undefined"
            @click="$emit('close')"
          >
            <Icon name="lucide:home" class="h-4 w-4 shrink-0" />
            <span v-if="!collapsed">Home</span>
          </NuxtLink>
        </li>

        <template v-if="collapsed">
          <template v-for="module in modules" :key="module.uuid">
            <li class="menu-title mt-2 px-0 py-1"><span class="tooltip tooltip-right flex justify-center px-0" :data-tip="module.name" :title="module.name"><Icon :name="module.icon" class="h-4 w-4" /></span></li>
            <li v-for="submodule in module.submodules" :key="submodule.uuid">
              <NuxtLink :to="submodule.url" :class="['tooltip tooltip-right justify-center rounded-lg px-0', route.path === submodule.url ? 'bg-primary font-semibold text-primary-content' : '']" :data-tip="submodule.name" :title="submodule.name" @click="$emit('close')"><Icon :name="submodule.icon" class="h-4 w-4 shrink-0" /><span class="sr-only">{{ submodule.name }}</span></NuxtLink>
            </li>
          </template>
        </template>

        <li v-for="module in collapsed ? [] : modules" :key="module.uuid" class="mt-1">
          <details open>
            <summary class="gap-2 rounded-lg font-medium">
              <Icon :name="module.icon" class="h-4 w-4 shrink-0" />
              {{ module.name }}
            </summary>
            <ul class="mt-1">
              <li v-for="submodule in module.submodules" :key="submodule.uuid">
                <NuxtLink
                  :to="submodule.url"
                  :class="['gap-2 rounded-lg text-sm', route.path === submodule.url ? 'bg-primary font-semibold text-primary-content' : '']"
                  @click="$emit('close')"
                >
                  <Icon :name="submodule.icon" class="h-4 w-4 shrink-0" />
                  {{ submodule.name }}
                </NuxtLink>
              </li>
            </ul>
          </details>
        </li>
      </ul>
    </nav>

    <!-- Sidebar footer -->
    <div :class="['border-t border-base-300 py-3', collapsed ? 'px-2' : 'px-3']">
      <button :class="['btn btn-ghost btn-sm w-full text-error', collapsed ? 'tooltip tooltip-right justify-center px-0' : 'justify-start gap-2']" :data-tip="collapsed ? 'Sign out' : undefined" @click="logout">
        <Icon name="lucide:log-out" class="h-4 w-4" />
        <span v-if="!collapsed">Sign out</span>
      </button>
    </div>
  </div>
</template>

<script setup>
defineProps({ collapsed: { type: Boolean, default: false } })
defineEmits(['close'])

const route = useRoute()
const { user } = useSanctumAuth()
const { logoutUser } = useAuthHelper()
const modules = computed(() => user.value?.data?.modules ?? [])

const imgUrl = ref('/img/nationalemblem.png')
const showLogoImage = ref(true)

const onLogoError = () => {
  showLogoImage.value = false
}

const logout = async () => {
  const { ok } = await logoutUser()
  if (ok) {
    await navigateTo('/login')
  }
}
</script>
