<script setup lang="ts">
import type { Locale } from "#cookie-control/types";

const locale = t("lang_code") as Locale;

useSeo({
  title: SITE.name,
  name: SITE.name,
  description: t("seo_home_description")
});
</script>

<template>
  <div>
    <NuxtLoadingIndicator :throttle="0" />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
    <BsToasts />
    <ClientOnly>
      <CookieControl :locale="locale" />
    </ClientOnly>
  </div>
</template>
