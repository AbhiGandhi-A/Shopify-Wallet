import prisma from '../db.server';

/**
 * Customer Service
 * Manages customer lifecycle, wallet creation, and GDPR compliance
 */

interface CreateCustomerOptions {
  shopId: string;
  shopifyCustomerId: string;
  email: string;
  firstName?: string;
  lastName?: string;
}

/**
 * Create or get customer with wallet
 * Handles webhook idempotency for customer/create webhooks
 */
export async function createOrGetCustomer(
  options: CreateCustomerOptions
) {
  const {
    shopId,
    shopifyCustomerId,
    email,
    firstName,
    lastName,
  } = options;

  // Check if customer exists
  let customer = await prisma.customer.findUnique({
    where: {
      shopId_shopifyCustomerId: {
        shopId,
        shopifyCustomerId,
      },
    },
    include: { wallet: true },
  });

  if (customer) {
    return customer;
  }

  // Create new customer with wallet
  customer = await prisma.customer.create({
    data: {
      shopId,
      shopifyCustomerId,
      email,
      firstName,
      lastName,
      // Auto-create wallet with zero balance
      wallet: {
        create: {
          balance: 0,
          currency: (
            await prisma.shop.findUnique({
              where: { id: shopId },
            })
          )?.currency || 'USD',
        },
      },
    },
    include: { wallet: true },
  });

  return customer;
}

/**
 * Update customer order metrics
 * Called after successful order processing
 */
export async function updateCustomerOrderMetrics(
  customerId: string,
  orderAmount: number
) {
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
  });

  if (!customer) {
    throw new Error('Customer not found');
  }

  return prisma.customer.update({
    where: { id: customerId },
    data: {
      orderCount: { increment: 1 },
      totalOrderValue: {
        increment: orderAmount,
      },
    },
  });
}

/**
 * Get customer with wallet and recent transactions
 */
export async function getCustomer(customerId: string) {
  return prisma.customer.findUnique({
    where: { id: customerId },
    include: {
      wallet: {
        include: {
          transactions: {
            where: { deletedAt: null },
            orderBy: { createdAt: 'desc' },
            take: 10,
          },
        },
      },
    },
  });
}

/**
 * Search customers by email in shop
 */
export async function searchCustomers(
  shopId: string,
  query: string,
  limit: number = 50
) {
  const trimmedQuery = query.trim();

  return prisma.customer.findMany({
    where: {
      shopId,
      OR: [
        {
          email: {
            contains: trimmedQuery,
            mode: 'insensitive',
          },
        },
        {
          firstName: {
            contains: trimmedQuery,
            mode: 'insensitive',
          },
        },
        {
          lastName: {
            contains: trimmedQuery,
            mode: 'insensitive',
          },
        },
      ],
      deletedAt: null,
    },
    include: {
      wallet: {
        select: { balance: true, currency: true },
      },
    },
    take: limit,
  });
}

/**
 * Get customers with wallet usage
 * Useful for analytics and reporting
 */
export async function getActiveCustomers(
  shopId: string,
  limit: number = 100,
  offset: number = 0
) {
  return prisma.customer.findMany({
    where: {
      shopId,
      isActive: true,
      deletedAt: null,
    },
    include: {
      wallet: {
        include: {
          transactions: {
            where: { deletedAt: null },
          },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
    skip: offset,
  });
}

/**
 * GDPR: Soft delete customer data
 * Preserves transaction history for audit but anonymizes personal data
 */
export async function anonymizeCustomer(customerId: string) {
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
  });

  if (!customer) {
    throw new Error('Customer not found');
  }

  return prisma.customer.update({
    where: { id: customerId },
    data: {
      email: `deleted-${customerId}@anonymized.local`,
      firstName: 'Deleted',
      lastName: 'Customer',
      isActive: false,
      deletedAt: new Date(),
    },
  });
}

/**
 * Get customer count by shop
 */
export async function getCustomerCount(shopId: string) {
  return prisma.customer.count({
    where: {
      shopId,
      isActive: true,
      deletedAt: null,
    },
  });
}

/**
 * Get total wallet balance for all customers in shop
 */
export async function getShopTotalWalletBalance(shopId: string) {
  const customers = await prisma.customer.findMany({
    where: {
      shopId,
      isActive: true,
      deletedAt: null,
    },
    include: {
      wallet: {
        select: { balance: true },
      },
    },
  });

  return customers.reduce((sum: any, customer: any) => {
    return sum + (customer.wallet?.balance.toNumber() || 0);
  }, 0);
}
