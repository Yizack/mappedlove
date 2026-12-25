import { createError, defineEventHandler, readValidatedBody, useRuntimeConfig } from "nuxt/server";

export default defineEventHandler(async (event) => {
  const validation = await readValidatedBody(event, z.object({
    email: z.email().transform(v => v.toLowerCase().trim()),
    password: z.string(),
    name: z.string(),
    turnstile: z.string()
  }).safeParse);

  if (!validation.success) throw createError({ status: ErrorCode.BAD_REQUEST, message: "invalid_signup_data" });

  const body = validation.data;

  if (!body.turnstile) {
    throw createError({
      status: ErrorCode.UNPROCESSABLE_ENTITY,
      message: "token_missing"
    });
  }

  const verify = await verifyTurnstileToken(body.turnstile);

  if (!verify.success) {
    throw createError({
      status: ErrorCode.BAD_REQUEST,
      message: "turnstile_failed"
    });
  }

  if (!isValidPassword(body.password)) throw createError({ status: ErrorCode.BAD_REQUEST, message: "password_invalid" });

  const { secure } = useRuntimeConfig();

  const today = Date.now();
  const user = await db.insert(tables.users).values({
    email: body.email,
    password: hash(body.password, secure.salt),
    name: body.name,
    createdAt: today,
    updatedAt: today
  }).onConflictDoNothing().returning().get();

  if (!user) {
    throw createError({
      status: ErrorCode.CONFLICT,
      message: "user_exists"
    });
  }

  const token = await generateToken([user.id, user.updatedAt]);
  const code = await encryptEmail(body.email);

  const { html, text } = await renderEmail("AccountVerify", {
    lang: "en",
    verifyLink: `${SITE.host}/verify/${code}/${token}`
  });

  const mailchannels = useMailChannels();
  const { error } = await mailchannels.send({
    to: { email: user.email, name: user.name },
    subject: "Verify your email address",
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
