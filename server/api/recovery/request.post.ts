import { createError, defineEventHandler, readValidatedBody } from "nuxt/server";

export default defineEventHandler(async (event) => {
  const validation = await readValidatedBody(event, z.object({
    email: z.email().transform(v => v.toLowerCase().trim())
  }).safeParse);

  if (!validation.success) throw createError({ status: ErrorCode.BAD_REQUEST, message: "email_required" });

  const body = validation.data;

  const user = await db.update(tables.users).set({
    updatedAt: Date.now()
  }).where(eq(tables.users.email, body.email)).returning().get();

  if (!user) throw createError({ status: ErrorCode.NOT_FOUND, message: "user_not_found" });

  const token = await generateToken([user.id, user.updatedAt]);
  const code = await encryptEmail(body.email);

  const { html, text } = await renderEmail("AccountRecovery", {
    lang: "en",
    recoveryLink: `${SITE.host}/recovery/${code}/${token}`
  });

  const mailchannels = useMailChannels();
  const { error } = await mailchannels.send({
    to: { email: user.email, name: user.name },
    subject: "Account recovery",
    html,
    text
  });

  if (error) {
    throw createError({
      status: error.statusCode || 500,
      message: error.message
    });
  }

  event.res.status = 204;
});
