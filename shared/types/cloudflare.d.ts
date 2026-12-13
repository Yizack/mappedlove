import type { ExecutionContext, ExecutionContext, ImagesBinding, Request } from "@cloudflare/workers-types";

declare module "nuxt/server" {
  interface RequestEventContext {
    cloudflare: {
      request: Request;
      env: {
        IMAGES: ImagesBinding;
      };
      context: ExecutionContext;
    };
  }

  interface RequestEvent {
    waitUntil: (promise: Promise<unknown>) => void;
  }
}

export {};
