import { join } from "node:path";
import { readFile } from "node:fs/promises";
import { createError, defineEventHandler, getRouterParams } from "nuxt/server";
import { parseMarkdown } from "comark";

export default defineEventHandler(async (event) => {
  if (!import.meta.dev && !import.meta.prerender) {
    throw createError({
      status: ErrorCode.NOT_FOUND,
      message: "Page not found"
    });
  }

  const params = getRouterParams(event);
  const filePath = join(process.cwd(), "content", "legal", `${params.slug}.md`);
  try {
    const content = await readFile(filePath, "utf-8");
    return parseMarkdown(content);
  }
  catch {
    throw createError({
      status: ErrorCode.NOT_FOUND,
      message: `Content not found: ${params.slug}`
    });
  }
});
