import { createError, defineEventHandler, useRuntimeConfig } from "nuxt/server";
import { getValidatedRouterParams } from "~~/server/utils/validate";

export default defineEventHandler(async (event): Promise<MappedLoveStory> => {
  const { user } = await requireUserSession(event);

  const formData = await event.req.formData();
  const file = formData.get("file") as File;

  if (!user.bond || (file !== null && !(file instanceof File))) {
    throw createError({
      status: ErrorCode.BAD_REQUEST,
      message: "bad_request"
    });
  }

  if (file) {
    ensureBlob(file, {
      types: ["image/jpeg", "image/png", "image/gif", "image/webp"]
    });
  }

  const today = Date.now();

  const params = await getValidatedRouterParams(event, z.object({
    id: z.coerce.number()
  }).parse);

  const form = z.object({
    description: z.string().nullable(),
    year: z.coerce.number().int().positive(),
    month: z.coerce.number().int().min(1).max(12)
  }).parse({
    description: formData.get("description"),
    year: formData.get("year"),
    month: formData.get("month")
  });

  const story = await db.update(tables.stories).set({
    description: form.description || null,
    year: form.year,
    month: form.month,
    updatedAt: today
  }).where(
    and(
      eq(tables.stories.id, params.id),
      eq(tables.stories.bond, user.bond.id)
    )
  ).returning().get();

  if (!story) throw createError({ status: ErrorCode.NOT_FOUND, message: "story_not_found" });

  const { secure } = useRuntimeConfig();
  const storyHash = hash([story.id, user.bond.code].join(), secure.salt);
  const storyPatch = { ...story, hash: storyHash };

  if (!file) return storyPatch;

  const fileSizeMaxMB = user.bond?.premium ? Quota.PREMIUM_IMAGE_FILESIZE : Quota.FREE_IMAGE_FILESIZE;
  if (!isValidFileSize(file, fileSizeMaxMB)) {
    if (!user.bond?.premium) throw createError({ status: ErrorCode.PAYMENT_REQUIRED, message: "check_file_size_free" });
    throw createError({ status: ErrorCode.PAYMENT_REQUIRED, message: "check_file_size" });
  }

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

  return storyPatch;
});
