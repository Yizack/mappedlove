import type { ModuleOptions } from "@dargmuesli/nuxt-cookie-control";
import en from "../locales/en.ts";
import es from "../locales/es.ts";

export default {
  isControlButtonEnabled: false,
  locales: ["en", "es"],
  localeTexts: {
    en: {
      bannerDescription: en.cookies_banner_description
    },
    es: {
      bannerDescription: es.cookies_banner_description
    }
  },
  cookies: {
    optional: [],
    necessary: [{
      id: "n",
      name: {
        en: en.cookies_necessary_title,
        es: es.cookies_necessary_title
      },
      description: {
        en: en.cookies_necessary_description,
        es: es.cookies_necessary_description
      },
      targetCookieIds: ["nuxt-session", "nuxt-color-mode"],
      links: {
        "/legal/cookies": {
          en: en.cookie_policy,
          es: es.cookie_policy
        },
        "/legal/privacy": {
          en: en.privacy_policy,
          es: es.privacy_policy
        },
        "/legal/terms": {
          en: en.terms_of_use,
          es: es.terms_of_use
        }
      }
    }]
  }
} satisfies ModuleOptions;
