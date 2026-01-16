import { json, type ActionFunctionArgs } from '@remix-run/node';
import { Decimal } from '@prisma/client/runtime/library';
import { refundWallet } from '../services/walletService';
import prisma from '../db.server';

/**
 * Webhook Handler: orders/cancelled
 * Called when an order is cancelled by merchant or customer
 * 
 * Route: /webhooks/orders-cancelled
 * 
 * Handles:
 * - Reverse wallet credits issued for cancelled order
 * - Refund customer's wallet debit (if used at checkout)
 * - Idempotency handling
 */
export const action = async ({ request }: ActionFunctionArgs) => {
  if (request.method !== 'POST') {
    return json({ error: 'Method not allowed' }, { status: 405 });
  }

  try {
    const webhookId = request.headers.get('x-shopify-webhook-id');
    const topic = request.headers.get('x-shopify-topic');
    const shopDomain = request.headers.get('x-shopify-shop-api-call-limit');

    if (topic !== 'orders/cancelled') {
      return json({ error: 'Invalid webhook topic' }, { status: 400 });
    }

    if (!shopDomain || !webhookId) {
      return json(
        { error: 'Missing shop domain or webhook ID' },
        { status: 400 }
      );
    }

    // Get shop
    const shop = await prisma.shop.findUnique({
      where: { shopDomain },
    });

    if (!shop) {
      console.warn(`Shop not found for domain: ${shopDomain}`);
      return json({ error: 'Shop not found' }, { status: 404 });
    }

    // Check for idempotency
    const existingKey = await prisma.idempotencyKey.findUnique({
      where: {
        shopId_key_topic: {
          shopId: shop.id,
          key: webhookId,
          topic,
        },
      },
    });

    if (existingKey) {
      console.log(`Webhook ${webhookId} already processed (idempotent)`);
      return json({ success: true, cached: true }, { status: 200 });
    }

    // Parse webhook payload
    const body = await request.text();
    const order = JSON.parse(body);

    if (!order.id || !order.customer) {
      return json({ error: 'Invalid order data' }, { status: 400 });
    }

    const orderId = order.id.toString();
    const customerId = order.customer.id.toString();

    // Find customer
    const customer = await prisma.customer.findUnique({
      where: {
        shopId_shopifyCustomerId: {
          shopId: shop.id,
          shopifyCustomerId: customerId,
        },
      },
      include: { wallet: true },
    });

    if (!customer || !customer.wallet) {
      console.log(
        `Customer not found or no wallet: ${customerId} for order ${orderId}`
      );
      return json(
        { success: true, skipped: true, reason: 'Customer or wallet not found' },
        { status: 200 }
      );
    }

    // Find all wallet transactions for this order
    const orderTransactions = await prisma.walletTransaction.findMany({
      where: {
        walletId: customer.wallet.id,
        referenceId: orderId,
        deletedAt: null,
      },
    });

    if (orderTransactions.length === 0) {
      console.log(`No wallet transactions found for order: ${orderId}`);
      return json(
        { success: true, skipped: true, reason: 'No wallet transactions' },
        { status: 200 }
      );
    }

    let totalReversed = new Decimal(0);

    // Reverse all transactions related to this order
    for (const transaction of orderTransactions) {
      try {
        if (transaction.type === 'DEBIT') {
          // Refund the debit (customer gets wallet balance back)
          await refundWallet({
            customerId: customer.id,
            orderId,
            originalDebitAmount: transaction.amount,
          });

          totalReversed = totalReversed.plus(transaction.amount);

          console.log(
            `✓ Wallet debit refunded: ${transaction.amount} (Order: ${orderId})`
          );
        } else if (transaction.type === 'CREDIT') {
          // Reverse policy credit (soft delete)
          await prisma.walletTransaction.update({
            where: { id: transaction.id },
            data: { deletedAt: new Date() },
          });

          totalReversed = totalReversed.plus(transaction.amount);

          console.log(
            `✓ Policy credit reversed: ${transaction.amount} (Order: ${orderId})`
          );
        }
      } catch (reverseError) {
        console.error('Error reversing transaction:', reverseError);
        // Log alert but don't fail the webhook
        await prisma.fraudAlert.create({
          data: {
            shopId: shop.id,
            alertType: 'NEGATIVE_BALANCE',
            severity: 'MEDIUM',
            details: `Failed to reverse transaction for cancelled order ${orderId}: ${(reverseError as Error).message}`,
          },
        });
      }
    }

    // Store idempotency key
    await prisma.idempotencyKey.create({
      data: {
        shopId: shop.id,
        key: webhookId,
        topic,
        responseData: JSON.stringify({
          orderId,
          customerId: customer.id,
          reversedAmount: totalReversed.toString(),
        }),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      },
    });

    // Log analytics event
    await prisma.analyticsEvent.create({
      data: {
        shopId: shop.id,
        eventType: 'ORDER_CANCELLED',
        eventData: JSON.stringify({
          orderId,
          customerId: customer.id,
          reversedAmount: totalReversed.toString(),
        }),
      },
    });

    return json(
      {
        success: true,
        orderId,
        customerId: customer.id,
        reversedAmount: totalReversed.toString(),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Webhook error (orders/cancelled):', error);
    return json(
      { error: 'Webhook processing failed', message: (error as Error).message },
      { status: 500 }
    );
  }
};
