import { createError, defineEventHandler } from "nuxt/server";

export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event);

  const formData = await event.req.formData();
  const file = formData.get("file") as File;

  if (!file) throw createError({ status: ErrorCode.BAD_REQUEST, message: "bad_request" });

  ensureBlob(file, {
    types: ["image/jpeg", "image/png", "image/gif", "image/webp"]
  });

  const fileSizeMaxMB = user.bond?.premium ? Quota.PREMIUM_IMAGE_FILESIZE : Quota.FREE_IMAGE_FILESIZE;
  if (!isValidFileSize(file, fileSizeMaxMB)) {
    if (!user.bond?.premium) throw createError({ status: ErrorCode.PAYMENT_REQUIRED, message: "check_file_size_free" });
    throw createError({ status: ErrorCode.PAYMENT_REQUIRED, message: "check_file_size" });
  }

  const today = Date.now();

  const update = await db.update(tables.users).set({
    showAvatar: true,
    updatedAt: today
  }).where(eq(tables.users.id, user.id)).returning({
    showAvatar: tables.users.showAvatar,
    updatedAt: tables.users.updatedAt
  }).get();

  if (!update) throw createError({ status: ErrorCode.INTERNAL_SERVER_ERROR, message: "error" });

  const uploaded = await uploadImage(file, {
    name: user.hash!,
    folder: "avatars",
    customMetadata: { userId: user.id.toString() }
  });

  if (!uploaded) {
    throw createError({ status: ErrorCode.INTERNAL_SERVER_ERROR, message: "error_any" });
  }

  const session = { user: { ...user, ...update } };
  await setUserSessionNullish(event, session);

  return session.user;
});
