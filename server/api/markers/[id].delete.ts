import { createError, defineEventHandler, getRouterParams } from "nuxt/server";

export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event);
  if (!user.bond) throw createError({ status: ErrorCode.NOT_FOUND, message: "bond_not_found" });

  const params = z.object({
    id: z.coerce.number()
  }).parse(getRouterParams(event));

  event.waitUntil(
    db.delete(tables.markers).where(and(eq(tables.markers.id, params.id), eq(tables.markers.bond, user.bond.id))).run()
  );

  event.res.status = 204;
});
