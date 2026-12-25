import { defineEventHandler, getValidatedQuery } from "nuxt/server";

export default defineEventHandler(async (event) => {
  const query = await getValidatedQuery(event, z.object({
    code: z.base64url()
  }).parse);

  return {
    email: await decryptEmail(query.code)
  };
});
