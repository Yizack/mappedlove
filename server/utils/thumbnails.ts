import type { RequestEvent } from "nuxt/server";
import type { ServerRequest } from "srvx";
import type { ReadableStream } from "@cloudflare/workers-types";

export const createThumbnail = async (event: RequestEvent, file: File, options: { name: string, metadata?: Record<string, string> }) => {
  if (import.meta.dev) return;
  const formData = new FormData();
  formData.append("file", file);

  const stream = file.stream() as unknown as ReadableStream<Uint8Array>;
  const req: ServerRequest = event.req;
  const images = req.runtime?.cloudflare?.env.IMAGES;

  if (!images) throw new Error("Cloudflare Images binding is unavailable");

  const imageBinding = await images.input(stream)
    .transform({
      fit: "cover",
      height: 75,
      width: 75
    })
    .output({
      format: "image/webp"
    }).catch(() => null);

  if (!imageBinding) return;

  const blob = await imageBinding.response().blob() as unknown as Blob;

  return uploadImage(blob, {
    name: options.name,
    folder: "thumbnails",
    type: "image/webp",
    customMetadata: options.metadata
  });
};
