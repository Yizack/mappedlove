import { createError, defineEventHandler, readValidatedBody } from "nuxt/server";

export default defineEventHandler(async (event) => {
  const validation = await readValidatedBody(event, z.object({
    email: z.email().transform(v => v.toLowerCase().trim()),
    token: z.base64url()
  }).safeParse);

  if (!validation.success) throw createError({ status: ErrorCode.BAD_REQUEST, message: "invalid_verification_data" });

  const body = validation.data;

  const user = await db.select({
    id: tables.users.id,
    email: tables.users.email,
    confirmed: tables.users.confirmed,
    updatedAt: tables.users.updatedAt
  }).from(tables.users).where(eq(tables.users.email, body.email)).get();

  if (!user) throw createError({ status: ErrorCode.NOT_FOUND, message: "user_not_found" });

  if (user.confirmed) return user;

  const token = await generateToken([user.id, user.updatedAt]);

  if (token !== body.token) throw createError({ status: ErrorCode.UNAUTHORIZED, message: "invalid_token" });

  await db.update(tables.users).set({
    confirmed: true,
    updatedAt: Date.now()
  }).where(eq(tables.users.id, user.id)).run();

  event.res.status = 204;
});
