import { json, type ActionFunctionArgs } from '@remix-run/node';
import { authenticate } from '../shopify.server';
import { getShop } from '../services/shopService';
import { searchCustomers, getCustomer } from '../services/customerService';
import { getWalletBalance, getTransactionHistory } from '../services/walletService';
import prisma from '../db.server';

/**
 * API Route: GET /api/admin/customers
 * Returns list of customers with wallet data
 * 
 * Query params:
 * - search: Search by email/name
 * - limit: Results per page (default 50)
 * - offset: Pagination offset (default 0)
 * - id: Get single customer (returns detailed view)
 * 
 * Protected: Requires Shopify OAuth
 */
export const loader = async ({ request }: ActionFunctionArgs) => {
  if (request.method !== 'GET') {
    return json({ error: 'Method not allowed' }, { status: 405 });
  }

  try {
    // Authenticate request
    const { session } = await authenticate.admin(request);

    if (!session) {
      return json({ error: 'Unauthorized' }, { status: 401 });
    }

    const shopDomain = session.shop;
    const shop = await getShop(shopDomain);

    if (!shop) {
      return json({ error: 'Shop not found' }, { status: 404 });
    }

    const url = new URL(request.url);
    const searchQuery = url.searchParams.get('search') || '';
    const customerId = url.searchParams.get('id');
    const limit = Math.min(parseInt(url.searchParams.get('limit') || '50'), 100);
    const offset = parseInt(url.searchParams.get('offset') || '0');

    // Single customer detail view
    if (customerId) {
      const customer = await prisma.customer.findUnique({
        where: { id: customerId },
      });

      if (!customer || customer.shopId !== shop.id) {
        return json({ error: 'Customer not found' }, { status: 404 });
      }

      const balance = await getWalletBalance(customerId);
      const transactions = await getTransactionHistory(customerId, 20, 0);

      return json({
        customer: {
          id: customer.id,
          shopifyId: customer.shopifyCustomerId,
          email: customer.email,
          firstName: customer.firstName,
          lastName: customer.lastName,
          orderCount: customer.orderCount,
          totalOrderValue: customer.totalOrderValue.toString(),
          createdAt: customer.createdAt.toISOString(),
        },
        wallet: {
          balance: balance?.toString() || '0',
          currency: shop.currency,
        },
        transactions: transactions.map((t: any) => ({
          id: t.id,
          type: t.type,
          amount: t.amount.toString(),
          reason: t.reason,
          referenceType: t.referenceType,
          referenceId: t.referenceId,
          executedBy: t.executedBy,
          createdAt: t.createdAt.toISOString(),
        })),
      });
    }

    // Customer list with search
    const customers = searchQuery
      ? await searchCustomers(shop.id, searchQuery, limit)
      : await prisma.customer.findMany({
          where: {
            shopId: shop.id,
            isActive: true,
            deletedAt: null,
          },
          include: {
            wallet: {
              select: { balance: true },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: limit,
          skip: offset,
        });

    return json({
      customers: customers.map((c: any) => ({
        id: c.id,
        email: c.email,
        name: `${c.firstName || ''} ${c.lastName || ''}`.trim() || 'Unknown',
        orderCount: c.orderCount,
        totalOrderValue: c.totalOrderValue.toString(),
        walletBalance: (c.wallet?.balance || 0).toString(),
        createdAt: c.createdAt.toISOString(),
      })),
      pagination: {
        limit,
        offset,
        hasMore: customers.length === limit,
      },
    });
  } catch (error) {
    console.error('Error fetching customers:', error);
    return json(
      { error: 'Failed to fetch customers', message: (error as Error).message },
      { status: 500 }
    );
  }
};
