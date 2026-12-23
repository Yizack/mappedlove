import type { ImagesBinding } from "@cloudflare/workers-types";

declare module "srvx" {
  interface CloudflareEnv {
    IMAGES: ImagesBinding;
  }
}

declare module "nuxt/server" {
  interface RequestEvent {
    waitUntil: (promise: Promise<unknown>) => void;
  }
}

export {};
