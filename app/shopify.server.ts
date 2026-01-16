import "@shopify/shopify-app-react-router/adapters/node";
import {
  ApiVersion,
  AppDistribution,
  shopifyApp,
} from "@shopify/shopify-app-react-router/server";
import { PrismaSessionStorage } from "@shopify/shopify-app-session-storage-prisma";
import { prisma } from "./db.server";

/* -------------------------------------------------------------------------- */
/* ENV VALIDATION                                                              */
/* -------------------------------------------------------------------------- */

if (!process.env.SHOPIFY_API_KEY) {
  throw new Error("Missing SHOPIFY_API_KEY");
}

if (!process.env.SHOPIFY_API_SECRET) {
  throw new Error("Missing SHOPIFY_API_SECRET");
}

if (!process.env.SHOPIFY_APP_URL) {
  throw new Error("Missing SHOPIFY_APP_URL");
}

/* -------------------------------------------------------------------------- */
/* SHOPIFY APP CONFIG                                                          */
/* -------------------------------------------------------------------------- */

export const shopify = shopifyApp({
  apiKey: process.env.SHOPIFY_API_KEY,
  apiSecretKey: process.env.SHOPIFY_API_SECRET,

  // ✅ Valid stable version
  apiVersion: ApiVersion.October24,

  scopes: process.env.SCOPES?.split(","),

  appUrl: process.env.SHOPIFY_APP_URL,

  authPathPrefix: "/auth",

  // ✅ Correct Prisma session storage
  sessionStorage: new PrismaSessionStorage(prisma),

  distribution: AppDistribution.AppStore,

  ...(process.env.SHOP_CUSTOM_DOMAIN
    ? { customShopDomains: [process.env.SHOP_CUSTOM_DOMAIN] }
    : {}),
});

/* -------------------------------------------------------------------------- */
/* EXPORTS                                                                     */
/* -------------------------------------------------------------------------- */

export const authenticate = shopify.authenticate;
export const unauthenticated = shopify.unauthenticated;
export const login = shopify.login;
export const registerWebhooks = shopify.registerWebhooks;
export const sessionStorage = shopify.sessionStorage;
export const addDocumentResponseHeaders =
  shopify.addDocumentResponseHeaders;

export default shopify;
