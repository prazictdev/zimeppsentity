export const useEvaluationExtensionHelper = () => {
  const client = usePeClient()

  const requestExtension = async (tenderUuid, payload) => {
    try {
      const data = await client(`/api/v1/me/tenders/${tenderUuid}/evaluation-extension-requests`, {
        method: 'POST',
        body: payload,
      })
      return { ok: true, data, error: null }
    } catch (error) {
      return { ok: false, data: null, error }
    }
  }

  return { requestExtension }
}
