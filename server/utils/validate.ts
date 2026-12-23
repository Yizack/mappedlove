// TODO: Remove once Nuxt provides built-in `getValidatedRouterParams` in `nuxt/server`
import type { NuxtErrorDetails, RequestEvent, ValidateResult } from "nuxt/server";
import { createError, getRouterParams, isNuxtError } from "nuxt/server";
import type { StandardSchema } from "@nuxt/schema";

const VALIDATION_FAILED = "Validation failed";

type Validator<Input, Output> =
  | StandardSchema<Output>
  | ((data: Input) => ValidateResult<Output> | Promise<ValidateResult<Output>>);

const validateData = async <Output>(data: unknown, validate: Validator<unknown, Output>): Promise<Output> => {
  if ("~standard" in validate) {
    const result = await validate["~standard"].validate(data);
    if (result.issues) throw createValidationError({
      message: VALIDATION_FAILED,
      issues: result.issues
    });
    return result.value;
  }
  try {
    const result = await validate(data);
    if (result === false) throw createValidationError({ issues: [{ message: VALIDATION_FAILED }] });
    return (result === true ? data : result ?? data) as Output;
  }
  catch (error) {
    throw createValidationError(error);
  }
};

function createValidationError (cause: unknown) {
  if (isNuxtError(cause)) return cause;
  const details = cause as (NuxtErrorDetails & { issues?: unknown }) | undefined;
  return createError({
    cause,
    status: details?.status || 400,
    statusText: details?.statusText || VALIDATION_FAILED,
    message: details?.message || VALIDATION_FAILED,
    data: {
      issues: details?.issues,
      message: cause instanceof Error ? VALIDATION_FAILED : details?.message || VALIDATION_FAILED
    }
  });
}

export const getValidatedRouterParams = async <Output>(
  event: Pick<RequestEvent, "context">,
  validate: (data: unknown) => ValidateResult<Output>
): Promise<Output> => {
  return validateData(getRouterParams(event), validate);
};
