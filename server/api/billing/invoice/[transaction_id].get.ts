import { createError, defineEventHandler, getRouterParams, sendRedirect, useRuntimeConfig } from "nuxt/server";

export default defineEventHandler(async (event) => {
  await requireUserSession(event);
  const params = getRouterParams(event);

  if (!params.transaction_id) {
    throw createError({ status: ErrorCode.BAD_REQUEST, message: "transaction_id_required" });
  }

  const config = useRuntimeConfig();
  const paddle = new Paddle(config.paddle.secret);
  const invoice = await paddle.getPaddleTransactionInvoice(params.transaction_id);
  if (!invoice) {
    throw createError({ status: ErrorCode.NOT_FOUND, message: "invoice_not_found" });
  }

  return sendRedirect(event, invoice.data.url);
});
