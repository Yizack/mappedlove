import { subtle } from "node:crypto";
import { Buffer } from "node:buffer";
import { createError, useRuntimeConfig } from "nuxt/server";
import { digest } from "ohash";

export * as z from "zod";

export const hash = (string: string, salt?: string) => {
  return digest(salt ? string + salt : string);
};

export const createBondCode = (id: number) => {
  return Math.random().toString(36).substring(2, 6).toUpperCase() + id;
};

export const partnerIdFromCode = (code: string) => {
  return Number(code.substring(4));
};

export const isTokenDateExpired = (timestamp: number) => {
  return Date.now() - timestamp > 7 * 24 * 60 * 60 * 1000;
};

export const getGracePeriod = (timestamp: number, days: number) => {
  return timestamp + (days * 24 * 60 * 60 * 1000);
};

export const getPartners = async (bond: Partial<MappedLoveBond>) => {
  const partners = await db.select({
    id: tables.users.id,
    name: tables.users.name,
    showAvatar: tables.users.showAvatar,
    birthDate: tables.users.birthDate,
    country: tables.users.country,
    updatedAt: tables.users.updatedAt
  }).from(tables.users).where(or(eq(tables.users.id, bond.partner1!), eq(tables.users.id, bond.partner2!))).limit(2).all();

  const { secure } = useRuntimeConfig();

  return partners.map(partner => ({
    ...partner,
    hash: hash([partner.id].join(), secure.salt)
  }));
};

export const toBase64URL = (data: string | ArrayBuffer) => {
  return Buffer.from(data as string | Uint8Array).toString("base64url");
};

const encoder = new TextEncoder();
const HMAC_SHA256 = { name: "HMAC", hash: "SHA-256" };
const EMAIL_IV_LENGTH = 12;
const EMAIL_TAG_LENGTH = 16;

const getEmailEncryptionKey = async (secret: string) => {
  const keyData = await subtle.digest(
    "SHA-256",
    encoder.encode(`mappedlove:account-data-email:${secret}`)
  );

  return subtle.importKey("raw", keyData, "AES-GCM", false, ["encrypt", "decrypt"]);
};

const invalidEmailToken = () => createError({
  status: ErrorCode.BAD_REQUEST,
  message: "invalid_email_token"
});

export const encryptEmail = async (email: string, secret = useRuntimeConfig().secure.secret) => {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(EMAIL_IV_LENGTH));
  const key = await getEmailEncryptionKey(secret);
  const ciphertext = await subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode(email));

  return Buffer.concat([Buffer.from(iv), Buffer.from(ciphertext)]).toString("base64url");
};

export const decryptEmail = async (code: string, secret = useRuntimeConfig().secure.secret) => {
  const data = Buffer.from(code, "base64url");

  if (data.length <= EMAIL_IV_LENGTH + EMAIL_TAG_LENGTH) {
    throw invalidEmailToken();
  }

  const key = await getEmailEncryptionKey(secret);

  try {
    const email = await subtle.decrypt({
      name: "AES-GCM",
      iv: data.subarray(0, EMAIL_IV_LENGTH),
      tagLength: 128
    }, key, data.subarray(EMAIL_IV_LENGTH));
    return Buffer.from(email).toString("utf-8");
  }
  catch (error) {
    if (!(error instanceof Error) || error.name !== "OperationError") throw error;
    throw invalidEmailToken();
  }
};

export const generateToken = async (fields: (unknown)[]) => {
  const config = useRuntimeConfig();
  const signature = await subtle.importKey("raw", encoder.encode(config.secure.secret), HMAC_SHA256, false, ["sign"]);
  const hmac = await subtle.sign(HMAC_SHA256.name, signature, encoder.encode(fields.join()));
  return toBase64URL(hmac);
};
