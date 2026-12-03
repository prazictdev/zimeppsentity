export default defineNuxtPlugin(() => {
  const identity = useSanctumUser()
  const blocked = useState('single-tab-blocked', () => false)
  const tabId = crypto.randomUUID()

  const heartbeatIntervalMs = 5000
  const staleAfterMs = 15000
  let lockKey = null
  let acquiredAt = null
  let heartbeatTimer = null

  const currentUserId = () => identity.value?.data?.user?.id
    ?? identity.value?.user?.id
    ?? identity.value?.id
    ?? null

  const readLock = () => {
    if (!lockKey) return null
    try {
      const value = localStorage.getItem(lockKey)
      return value ? JSON.parse(value) : null
    } catch {
      return null
    }
  }

  const isFresh = lock => Boolean(lock?.heartbeat_at && Date.now() - Number(lock.heartbeat_at) < staleAfterMs)

  const writeHeartbeat = () => {
    if (!lockKey || blocked.value) return
    const lock = readLock()
    if (lock && lock.tab_id !== tabId && isFresh(lock)) {
      blocked.value = true
      clearInterval(heartbeatTimer)
      heartbeatTimer = null
      return
    }

    acquiredAt ??= Date.now()
    try {
      localStorage.setItem(lockKey, JSON.stringify({
        tab_id: tabId,
        acquired_at: acquiredAt,
        heartbeat_at: Date.now(),
      }))
    } catch {
      blocked.value = false
    }
  }

  const releaseLock = () => {
    clearInterval(heartbeatTimer)
    heartbeatTimer = null
    if (lockKey) {
      const lock = readLock()
      if (lock?.tab_id === tabId) {
        try { localStorage.removeItem(lockKey) } catch { /* Storage is best-effort. */ }
      }
    }
    lockKey = null
    acquiredAt = null
    blocked.value = false
  }

  const claimLock = (userId = currentUserId()) => {
    if (!userId) {
      releaseLock()
      return true
    }

    lockKey = `zimepps:active-tab:peclient:${userId}`
    const existing = readLock()
    if (existing && existing.tab_id !== tabId && isFresh(existing)) {
      blocked.value = true
      return false
    }

    blocked.value = false
    acquiredAt = Date.now()
    writeHeartbeat()
    clearInterval(heartbeatTimer)
    heartbeatTimer = setInterval(writeHeartbeat, heartbeatIntervalMs)
    return true
  }

  const checkAgain = () => {
    const existing = readLock()
    if (!existing || existing.tab_id === tabId || !isFresh(existing)) {
      claimLock()
      return
    }
    blocked.value = true
  }

  watch(currentUserId, (userId, previousUserId) => {
    if (userId === previousUserId && lockKey) return
    releaseLock()
    if (userId) claimLock(userId)
  }, { immediate: true })

  window.addEventListener('storage', (event) => {
    if (!lockKey || event.key !== lockKey) return
    const otherLock = readLock()
    if (!otherLock || otherLock.tab_id === tabId || !isFresh(otherLock)) return

    if (!blocked.value && acquiredAt && acquiredAt <= Number(otherLock.acquired_at || Date.now())) {
      writeHeartbeat()
      return
    }

    blocked.value = true
    clearInterval(heartbeatTimer)
    heartbeatTimer = null
  })

  window.addEventListener('pagehide', releaseLock)

  return {
    provide: {
      singleTab: { checkAgain },
    },
  }
})
