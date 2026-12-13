import { createError, defineEventHandler } from "nuxt/server";

export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event);

  if (user.bond && user.bond.bonded && (user.bond.partner1 && user.bond.partner2)) {
    throw createError({
      status: ErrorCode.FORBIDDEN,
      message: "cant_delete_bonded_bond"
    });
  }

  const session = { user: { ...user, bond: null } };
  await setUserSessionNullish(event, session);

  event.waitUntil(
    db.delete(tables.bonds).where(eq(tables.bonds.partner1, user.id)).run()
  );

  event.res.status = 204;
});
