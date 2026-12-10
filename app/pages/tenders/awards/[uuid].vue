<script setup>
definePageMeta({ layout: 'default', sanctum: { authOnly: true } })
const route = useRoute()
await navigateTo(`/awards/${route.params.uuid}`, { replace: true })
</script>
