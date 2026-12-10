<script setup>
definePageMeta({ layout: 'default', sanctum: { authOnly: true } })
await navigateTo('/awards', { replace: true })
</script>
