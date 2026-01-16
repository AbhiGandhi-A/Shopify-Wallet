import type { LoaderFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { prisma } from "../db.server";
import { Decimal } from "@prisma/client/runtime/library";

/**
 * GET /api/admin/dashboard
 * Shopify Admin Dashboard API
 */
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);

  if (!session?.shop) {
    return new Response(
      JSON.stringify({ error: "Unauthorized" }),
      { status: 401, headers: { "Content-Type": "application/json" } }
    );
  }

  const shop = await prisma.shop.findUnique({
    where: { shopDomain: session.shop },
  });

  if (!shop) {
    return new Response(
      JSON.stringify({ error: "Shop not found" }),
      { status: 404, headers: { "Content-Type": "application/json" } }
    );
  }

  // ─────────────────────────────
  // Metrics
  // ─────────────────────────────

  const totalCustomers = await prisma.customer.count({
    where: { shopId: shop.id, deletedAt: null },
  });

  const wallets = await prisma.wallet.findMany({
    where: {
      customer: { shopId: shop.id },
    },
    select: { balance: true },
  });

  const totalWalletBalance = wallets.reduce(
    (sum, w) => sum.plus(w.balance),
    new Decimal(0)
  );

  const transactions = await prisma.walletTransaction.findMany({
    where: {
      wallet: {
        customer: { shopId: shop.id },
      },
      deletedAt: null,
    },
    include: {
      wallet: {
        include: { customer: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const totalCredits = transactions
    .filter(t => t.type === "CREDIT")
    .reduce((sum, t) => sum.plus(t.amount), new Decimal(0));

  const totalDebits = transactions
    .filter(t => t.type === "DEBIT")
    .reduce((sum, t) => sum.plus(t.amount), new Decimal(0));

  const customers = await prisma.customer.findMany({
    where: { shopId: shop.id, deletedAt: null },
  });

  const totalOrders = customers.reduce(
    (sum, c) => sum + c.orderCount,
    0
  );

  const totalOrderValue = customers.reduce(
    (sum, c) => sum.plus(c.totalOrderValue),
    new Decimal(0)
  );

  const recentTransactions = transactions.slice(0, 10);

  const walletUsedCount = transactions.filter(
    t => t.type === "DEBIT"
  ).length;

  const conversionPercent =
    totalOrders > 0
      ? Math.round((walletUsedCount / totalOrders) * 100)
      : 0;

  // ─────────────────────────────
  // Response
  // ─────────────────────────────

  return new Response(
    JSON.stringify({
      shop: {
        id: shop.id,
        name: shop.name ?? shop.shopDomain,
        domain: shop.shopDomain,
        currency: shop.currency,
      },
      metrics: {
        totalCustomers,
        totalOrders,
        totalOrderValue: totalOrderValue.toString(),
        totalWalletBalance: totalWalletBalance.toString(),
        totalCredits: totalCredits.toString(),
        totalDebits: totalDebits.toString(),
        conversionPercent,
      },
      recentTransactions: recentTransactions.map(t => ({
        id: t.id,
        type: t.type,
        amount: t.amount.toString(),
        reason: t.reason,
        customerEmail: t.wallet.customer.email,
        customerName: `${t.wallet.customer.firstName ?? ""} ${t.wallet.customer.lastName ?? ""}`.trim(),
        createdAt: t.createdAt.toISOString(),
      })),
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
};
