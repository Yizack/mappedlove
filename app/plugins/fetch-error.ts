export default defineNuxtPlugin({
  name: "fetch-error",
  parallel: true,
  setup () {
    const nuxtApp = useNuxtApp();

    const fetch = $fetch.create({
      onResponseError: ({ response }) => {
        if (import.meta.server) return;
        const message = response.status === 500 ? t("error_any") : t(response._data.message);
        nuxtApp.$toasts.add({ message, success: false });
      }
    });

    return {
      provide: { fetch }
    };
  }
});
