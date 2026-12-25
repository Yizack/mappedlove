import { createError, defineEventHandler, getValidatedQuery, useRuntimeConfig } from "nuxt/server";

export default defineEventHandler(async (event) => {
  const query = await getValidatedQuery(event, z.object({
    id: z.coerce.number().optional(),
    token: z.base64url().optional(),
    code: z.base64url().optional()
  }).refine((data) => {
    return (data.id && !data.token && !data.code) || (!data.id && data.token && data.code);
  }, {
    path: ["id", "token", "code"]
  }).parse);

  if (query.id) {
    const session = await requireUserSession(event);
    if (session.user.id !== query.id) {
      throw createError({ status: ErrorCode.FORBIDDEN, message: "forbidden" });
    }
  }

  const config = useRuntimeConfig();
  const userEmail = query.id ? undefined : await decryptEmail(query.code!);
  const userEq = query.id ? eq(tables.users.id, query.id) : eq(tables.users.email, userEmail!);

  const userData = await db.select().from(tables.users).where(userEq).get();

  if (!userData) throw createError({ status: ErrorCode.NOT_FOUND, message: "user_not_found" });
  const { password, ...user } = userData; // Removes the password field from the user object

  if (!query.id) {
    const token = await generateToken([user.id, user.updatedAt]);
    if (token !== query.token) throw createError({ status: ErrorCode.FORBIDDEN, message: "token_mismatch" });
    if (isTokenDateExpired(user.updatedAt)) throw createError({ status: ErrorCode.UNAUTHORIZED, message: "account_data_expired" });
  }

  const accountData: MappedLoveAccountData = {
    user: {
      hash: hash(user.id.toString(), config.secure.salt),
      ...user
    }
  };

  const bond = await db.select().from(tables.bonds).where(
    or(
      eq(tables.bonds.partner1, user.id),
      eq(tables.bonds.partner2, user.id)
    )
  ).get();

  if (bond) {
    const bondData = {
      ...bond,
      nextPayment: bond?.nextPayment || null,
      subscriptionId: bond?.subscriptionId || undefined,
      partners: await getPartners(bond)
    };

    const [markers, stories] = await Promise.all([
      db.select().from(tables.markers).where(
        eq(tables.markers.bond, bond.id)
      ).orderBy(tables.markers.order).all(),

      db.select().from(tables.stories).where(
        eq(tables.stories.bond, bond.id)
      ).orderBy(desc(tables.stories.year), desc(tables.stories.month)).all()
    ]);

    accountData.user.bond = {
      ...bondData,
      markers,
      stories
    };
  }

  event.res.headers.set("content-disposition", `attachment; filename="mappedlove-id${user.id}-account-data.json"`);
  event.res.headers.set("content-type", "application/json");

  return JSON.stringify(accountData, null, 2);
});
