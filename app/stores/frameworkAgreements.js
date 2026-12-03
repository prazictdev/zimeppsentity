import { defineStore } from 'pinia';

export const useFrameworkAgreementStore = defineStore('framework-agreements', () => {
  const api = useFrameworkAgreementHelper();
  const items = ref([]);
  const loading = ref(false);
  const error = ref('');
  const pagination = reactive({ currentPage: 1, lastPage: 1, total: 0 });

  const errorMessage = (exception) => {
    const data = exception?.data ?? exception?.response?._data;
    return Object.values(data?.errors ?? {}).flat().join(' ')
      || data?.message
      || exception?.message
      || 'Framework setups could not be loaded.';
  };

  const fetchAll = async (query = {}) => {
    loading.value = true;
    error.value = '';

    try {
      const response = await api.list(query);
      const payload = response?.data ?? response;
      const rows = payload?.data ?? payload;
      const meta = payload?.meta ?? payload;
      items.value = Array.isArray(rows) ? rows : [];
      pagination.currentPage = meta?.current_page ?? 1;
      pagination.lastPage = meta?.last_page ?? 1;
      pagination.total = meta?.total ?? items.value.length;
    } catch (exception) {
      items.value = [];
      error.value = errorMessage(exception);
    } finally {
      loading.value = false;
    }
  };

  return { items, loading, error, pagination, errorMessage, fetchAll };
});
