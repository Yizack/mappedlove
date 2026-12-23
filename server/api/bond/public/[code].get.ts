import { createError, defineEventHandler, useRuntimeConfig } from "nuxt/server";
import { getValidatedRouterParams } from "~~/server/utils/validate";

export default defineEventHandler(async (event): Promise<MappedLovePublicMap> => {
  const params = await getValidatedRouterParams(event, z.object({
    code: z.string().min(5).toUpperCase()
  }).parse);

  const { user } = await getUserSession(event);

  const bond = await db.select().from(tables.bonds).where(and(
    eq(tables.bonds.code, params.code),
    user?.bond?.code === params.code ? undefined : eq(tables.bonds.public, true)
  )).get();

  if (!bond || (!bond.partner1 || !bond.partner2)) {
    throw createError({ status: ErrorCode.NOT_FOUND, message: "bond_not_found" });
  }

  const [markers, stories] = await Promise.all([
    db.select().from(tables.markers).where(
      eq(tables.markers.bond, bond.id)
    ).orderBy(tables.markers.order).all(),

    db.select().from(tables.stories).where(
      eq(tables.stories.bond, bond.id)
    ).orderBy(desc(tables.stories.year), desc(tables.stories.month)).all()
  ]);

  const partners = await getPartners(bond);

  if (!partners.length) {
    throw createError({ status: ErrorCode.NOT_FOUND, message: "bond_not_found" });
  }

  const { secure } = useRuntimeConfig();

  const storiesHashed = stories.map(story => ({
    ...story,
    hash: hash([story.id, bond.code].join(), secure.salt)
  }));

  const { subscriptionId, nextPayment, partner1, partner2, ...bondData } = bond;

  return {
    ...bondData,
    partners: partners,
    markers,
    stories: storiesHashed
  };
});
