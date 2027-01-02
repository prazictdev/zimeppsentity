<template>
  <main class="flex min-h-dvh items-center justify-center bg-base-100 px-4 py-8 sm:bg-base-200 sm:px-6">
    <section aria-labelledby="login-title" class="w-full max-w-md bg-base-100 sm:rounded-2xl sm:border sm:border-base-300 sm:p-10 sm:shadow-sm">
      <header class="text-center">
        <img src="/img/logo.png" alt="Procurement Regulatory Authority of Zimbabwe" width="310" height="100" class="mx-auto h-auto w-64 max-w-full" />
        <h1 id="login-title" class="mt-5 text-2xl font-bold tracking-tight">Procurement entity sign in</h1>
      </header>

      <form class="mt-7 space-y-5" :aria-busy="submitting" @submit.prevent="handleLogin">
        <div>
          <label for="login-email" class="mb-2 block text-sm font-semibold">Email address</label>
          <input
            id="login-email"
            v-model.trim="form.email"
            name="email"
            type="email"
            autocomplete="username"
            required
            class="input h-12 w-full text-base"
            :class="{ 'input-error': errors.email }"
            :aria-invalid="!!errors.email"
            :aria-describedby="errors.email ? 'email-error' : undefined"
          />
          <p v-if="errors.email" id="email-error" role="alert" class="mt-1 text-sm text-error">{{ errors.email }}</p>
        </div>

        <div>
          <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
            <label for="login-password" class="text-sm font-semibold">Password</label>
            <NuxtLink to="/forgot-password" class="link link-hover text-sm font-medium text-primary">Forgot password?</NuxtLink>
          </div>
          <input
            id="login-password"
            v-model="form.password"
            name="password"
            type="password"
            autocomplete="current-password"
            required
            class="input h-12 w-full text-base"
            :class="{ 'input-error': errors.password }"
            :aria-invalid="!!errors.password"
            :aria-describedby="errors.password ? 'password-error' : undefined"
          />
          <p v-if="errors.password" id="password-error" role="alert" class="mt-1 text-sm text-error">{{ errors.password }}</p>
        </div>

        <TurnstileWidget
          v-if="turnstileSiteKey"
          :site-key="turnstileSiteKey"
          :reset-key="turnstileResetKey"
          @verified="handleTurnstileVerified"
          @expired="handleTurnstileExpired"
          @error="handleTurnstileError"
        />
        <p v-if="turnstileError" role="alert" class="text-sm text-error">{{ turnstileError }}</p>

        <button type="submit" class="btn btn-primary h-12 w-full text-base" :disabled="submitting || !turnstileToken">
          {{ submitting ? 'Signing in...' : 'Sign in' }}
        </button>
      </form>
    </section>
    <Loader :loading="submitting" />
  </main>
</template>

<script setup>
definePageMeta({
  layout: false,
  sanctum: {
      guestOnly: true,
    }
})

useHead({
  title: 'Procurement entity sign in',
});

const toast = useToast();
const config = useRuntimeConfig();
const authHelper = useAuthHelper();

const submitting = ref(false);
const turnstileSiteKey = config.public.turnstileSiteKey;
const turnstileToken = ref('');
const turnstileError = ref(turnstileSiteKey ? '' : 'Human verification is not configured.');
const turnstileResetKey = ref(0);
const errors = reactive({
  email: '',
  password: '',
});
const form = reactive({
  email: '',
  password: '',
});

const handleTurnstileVerified = (token) => {
  turnstileToken.value = token;
  turnstileError.value = '';
};

const handleTurnstileExpired = () => {
  turnstileToken.value = '';
  turnstileError.value = 'Human verification expired. Please verify again.';
};

const handleTurnstileError = () => {
  turnstileToken.value = '';
  turnstileError.value = 'Human verification could not load. Please refresh and try again.';
};

const resetTurnstile = () => {
  turnstileToken.value = '';
  turnstileResetKey.value += 1;
};

const handleLogin = async () => {
  if (!turnstileToken.value) {
    turnstileError.value = 'Complete the human verification before signing in.';
    return;
  }

  submitting.value = true;
  errors.email = '';
  errors.password = '';
  try {
    const validData = await AuthSchema.validate(form, { abortEarly: false });

    const { ok, error } = await authHelper.loginWithPassword({
      ...validData,
      turnstileToken: turnstileToken.value,
    });
    resetTurnstile();
    if (!ok) {
      toast.error({
        title: 'Login failed',
        message: error || 'Unable to sign in.',
        position: 'topRight',
        layout: 2,
      });
    }
    submitting.value = false;
  } catch (error) {
    if (error?.inner?.length) {
      error.inner.forEach((e) => {
        if (e.path && Object.prototype.hasOwnProperty.call(errors, e.path)) {
          errors[e.path] = e.message;
        }
      });
    } else if (error?.path && Object.prototype.hasOwnProperty.call(errors, error.path)) {
      errors[error.path] = error.message;
    }

    submitting.value = false;
    return;
  }
};
</script>
