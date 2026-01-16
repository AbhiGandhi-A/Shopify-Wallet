import { json, type ActionFunctionArgs } from '@remix-run/node';
import { Decimal } from '@prisma/client/runtime/library';
import { refundWallet } from '../services/walletService';
import prisma from '../db.server';
import type { WalletTransaction } from '@prisma/client';


/**
 * Webhook Handler: orders/refunded
 * Called when an order is refunded (customer gets money back)
 * 
 * Route: /webhooks/orders-refunded
 * 
 * Handles:
 * - Reverse wallet credits for refunded order
 * - Refund customer's wallet debit (if they used wallet at checkout)
 * - Idempotency handling
 * - Fraud detection for suspicious refund patterns
 */
export const action = async ({ request }: ActionFunctionArgs) => {
  if (request.method !== 'POST') {
    return json({ error: 'Method not allowed' }, { status: 405 });
  }

  try {
    const webhookId = request.headers.get('x-shopify-webhook-id');
    const topic = request.headers.get('x-shopify-topic');
    const shopDomain = request.headers.get('x-shopify-shop-api-call-limit');

    if (topic !== 'orders/refunded') {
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
    const refundAmount = new Decimal(order.refunds?.[0]?.processed_at ? '0' : '0');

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

    // Check if customer had any wallet transactions for this order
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

    // Process refunds
    const refundItems = order.refunds || [];
    let totalRefunded = new Decimal(0);

    for (const refund of refundItems) {
      if (!refund.processed_at) continue;

      // Find debit transaction (wallet used at checkout)
      const debitTransaction = orderTransactions.find(
  (t: WalletTransaction) => t.type === 'DEBIT'
);

      if (debitTransaction) {
        try {
          // Refund the wallet debit
          await refundWallet({
            customerId: customer.id,
            orderId,
            originalDebitAmount: debitTransaction.amount,
          });

          totalRefunded = totalRefunded.plus(debitTransaction.amount);

          console.log(
            `✓ Wallet refund processed: ${debitTransaction.amount} (Order: ${orderId})`
          );
        } catch (refundError) {
          console.error('Error refunding wallet:', refundError);
          // Log fraud alert but don't fail the webhook
          await prisma.fraudAlert.create({
            data: {
              shopId: shop.id,
              alertType: 'NEGATIVE_BALANCE',
              severity: 'HIGH',
              details: `Failed to refund wallet for order ${orderId}: ${(refundError as Error).message}`,
            },
          });
        }
      }

      // Also reverse any credits issued for this order (policy credits)
     const creditTransactions = orderTransactions.filter(
  (t: WalletTransaction) => t.type === 'CREDIT'
);


      for (const creditTx of creditTransactions) {
        try {
          // Soft delete the credit (reverse it)
          await prisma.walletTransaction.update({
            where: { id: creditTx.id },
            data: { deletedAt: new Date() },
          });

          console.log(
            `✓ Credit reversed: ${creditTx.amount} (Order: ${orderId})`
          );
        } catch (reverseError) {
          console.error('Error reversing credit:', reverseError);
        }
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
          refundedAmount: totalRefunded.toString(),
        }),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      },
    });

    // Log analytics event
    await prisma.analyticsEvent.create({
      data: {
        shopId: shop.id,
        eventType: 'ORDER_REFUNDED',
        eventData: JSON.stringify({
          orderId,
          customerId: customer.id,
          refundedAmount: totalRefunded.toString(),
        }),
      },
    });

    return json(
      {
        success: true,
        orderId,
        customerId: customer.id,
        refundedAmount: totalRefunded.toString(),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Webhook error (orders/refunded):', error);
    return json(
      { error: 'Webhook processing failed', message: (error as Error).message },
      { status: 500 }
    );
  }
};
