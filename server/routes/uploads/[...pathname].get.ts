import { createError, defineEventHandler, getRouterParams } from "nuxt/server";

export default defineEventHandler(async (event) => {
  if (!import.meta.dev) throw createError({
    status: ErrorCode.NOT_FOUND,
    message: "Not found"
  });
  const { pathname } = getRouterParams(event);
  return blob.serve(event, "uploads/" + pathname);
});
