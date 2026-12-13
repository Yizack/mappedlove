import { createError, defineEventHandler, useRuntimeConfig } from "nuxt/server";

export default defineEventHandler(async (event): Promise<MappedLoveStory> => {
  const { user } = await requireUserSession(event);

  const formData = await event.req.formData();
  const file = formData.get("file") as File;

  if (!(file instanceof File) || !user.bond) {
    throw createError({
      status: ErrorCode.BAD_REQUEST,
      message: "bad_request"
    });
  }

  ensureBlob(file, {
    types: ["image/jpeg", "image/png", "image/gif", "image/webp"]
  });

  const fileSizeMaxMB = user.bond?.premium ? Quota.PREMIUM_IMAGE_FILESIZE : Quota.FREE_IMAGE_FILESIZE;
  if (!isValidFileSize(file, fileSizeMaxMB)) {
    if (!user.bond?.premium) throw createError({ status: ErrorCode.PAYMENT_REQUIRED, message: "check_file_size_free" });
    throw createError({ status: ErrorCode.PAYMENT_REQUIRED, message: "check_file_size" });
  }

  const today = Date.now();

  const form = z.object({
    marker: z.coerce.number().int(),
    description: z.string().nullable(),
    year: z.coerce.number().int().positive(),
    month: z.coerce.number().int().min(1).max(12)
  }).parse({
    marker: formData.get("marker"),
    description: formData.get("description"),
    year: formData.get("year"),
    month: formData.get("month")
  });

  const story = await db.insert(tables.stories).values({
    marker: Number(form.marker),
    bond: user.bond.id,
    user: user.id,
    description: form.description || null,
    year: Number(form.year),
    month: Number(form.month),
    createdAt: today,
    updatedAt: today
  }).returning().get();

  const { secure } = useRuntimeConfig();
  const storyHash = hash([story.id, user.bond.code].join(), secure.salt);
  const storyUpdate = { ...story, hash: storyHash };
  const uploaded = await uploadImage(file, {
    name: storyHash,
    folder: "stories",
    customMetadata: {
      bondId: user.bond.id.toString(),
      userId: user.id.toString(),
      storyId: story.id.toString()
    }
  });

  if (!uploaded) {
    event.waitUntil(
      db.delete(tables.stories).where(eq(tables.stories.id, story.id)).run()
    );
    throw createError({ status: ErrorCode.INTERNAL_SERVER_ERROR, message: "error_any" });
  }

  event.waitUntil(
    createThumbnail(event, file, {
      name: storyHash,
      metadata: {
        storyId: story.id.toString(),
        userId: user.id.toString(),
        bondId: user.bond.id.toString()
      }
    })
  );

  return storyUpdate;
});
