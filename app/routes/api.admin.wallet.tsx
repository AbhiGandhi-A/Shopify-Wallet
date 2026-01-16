import { json, type ActionFunctionArgs } from '@remix-run/node';
import { authenticate } from '../shopify.server';
import { getShop } from '../services/shopService';
import { addCredit, debitWallet, adjustWallet, getWalletBalance } from '../services/walletService';
import { Decimal } from '@prisma/client/runtime/library';
import prisma from '../db.server';

/**
 * API Route: POST /api/admin/wallet
 * Perform wallet operations (credit, debit, adjust)
 * 
 * Body:
 * {
 *   "action": "credit" | "debit" | "adjust",
 *   "customerId": string,
 *   "amount": number,
 *   "reason": string
 * }
 * 
 * Protected: Requires SUPER_ADMIN role
 */
export const action = async ({ request }: ActionFunctionArgs) => {
  if (request.method !== 'POST') {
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

    // Check admin permissions
    const adminUser = await prisma.adminUser.findFirst({
  where: {
    shopId: shop.id,
    isActive: true,
    role: 'SUPER_ADMIN',
  },
});


    if (!adminUser || adminUser.role !== 'SUPER_ADMIN') {
      return json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    // Parse request body
    const body = await request.json();
    const { action, customerId, amount, reason } = body;

    if (!action || !customerId || !amount || !reason) {
      return json(
        { error: 'Missing required fields: action, customerId, amount, reason' },
        { status: 400 }
      );
    }

    // Verify customer belongs to shop
    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
    });

    if (!customer || customer.shopId !== shop.id) {
      return json({ error: 'Customer not found' }, { status: 404 });
    }

    const amountDecimal = new Decimal(amount);

    let result;
    let transaction;

    switch (action) {
      case 'credit': {
        if (amountDecimal.lessThanOrEqualTo(0)) {
          return json(
            { error: 'Credit amount must be greater than 0' },
            { status: 400 }
          );
        }

        transaction = await addCredit({
          customerId,
          amount: amountDecimal,
          reason,
          referenceType: 'ADMIN',
          referenceId: adminUser.id,
          executedBy: adminUser.email,
        });

        result = 'Credit issued successfully';
        break;
      }

      case 'debit': {
        if (amountDecimal.lessThanOrEqualTo(0)) {
          return json(
            { error: 'Debit amount must be greater than 0' },
            { status: 400 }
          );
        }

        transaction = await debitWallet({
          customerId,
          amount: amountDecimal,
          reason,
          referenceId: adminUser.id,
          executedBy: adminUser.email,
        });

        result = 'Debit processed successfully';
        break;
      }

      case 'adjust': {
        transaction = await adjustWallet(
          customerId,
          amountDecimal,
          reason,
          adminUser.email
        );

        result = 'Adjustment processed successfully';
        break;
      }

      default:
        return json({ error: 'Invalid action' }, { status: 400 });
    }

    // Get updated balance
    const balance = await getWalletBalance(customerId);

    // Log audit event
    await prisma.auditLog.create({
      data: {
        shopId: shop.id,
        action: `WALLET_${action.toUpperCase()}`,
        resourceType: 'CUSTOMER',
        resourceId: customerId,
        actorEmail: adminUser.email,
        changes: JSON.stringify({
          action,
          amount: amount.toString(),
          reason,
          newBalance: balance?.toString(),
        }),
      },
    });

    return json({
      success: true,
      message: result,
      transaction: {
        id: transaction.id,
        type: transaction.type,
        amount: transaction.amount.toString(),
        reason: transaction.reason,
        createdAt: transaction.createdAt.toISOString(),
      },
      walletBalance: balance?.toString() || '0',
    });
  } catch (error) {
    console.error('Error performing wallet operation:', error);
    return json(
      { error: 'Operation failed', message: (error as Error).message },
      { status: 500 }
    );
  }
};
