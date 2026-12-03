export const useFrameworkAgreementHelper = () => {
  const client = usePeClient();
  const base = '/api/v1/framework-setups';

  return {
    list: (query = {}) => client(base, { query }),
    show: uuid => client(`${base}/${uuid}`),
  };
};
