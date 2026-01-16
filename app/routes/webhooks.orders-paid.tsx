import { json, type ActionFunctionArgs } from '@remix-run/node';
import { Decimal } from '@prisma/client/runtime/library';
import { createOrGetCustomer } from '../services/customerService';
import { updateCustomerOrderMetrics } from '../services/customerService';
import { evaluatePolicies, applyPolicy } from '../services/policyEngine';
import { addCredit } from '../services/walletService';
import prisma from '../db.server';

/**
 * Webhook Handler: orders/paid
 * Called when an order is paid by customer
 * 
 * Route: /webhooks/orders-paid
 * 
 * Handles:
 * - Create/get customer
 * - Evaluate credit policies
 * - Apply best eligible policy
 * - Issue credit to wallet
 * - Idempotency for webhook deduplication
 */
export const action = async ({ request }: ActionFunctionArgs) => {
  if (request.method !== 'POST') {
    return json({ error: 'Method not allowed' }, { status: 405 });
  }

  try {
    const webhookId = request.headers.get('x-shopify-webhook-id');
    const topic = request.headers.get('x-shopify-topic');
    const shopDomain = request.headers.get('x-shopify-shop-api-call-limit');

    if (topic !== 'orders/paid') {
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
      include: { walletSettings: true },
    });

    if (!shop) {
      console.warn(`Shop not found for domain: ${shopDomain}`);
      return json({ error: 'Shop not found' }, { status: 404 });
    }

    // Check wallet is enabled
    if (!shop.walletSettings?.isWalletEnabled) {
      console.log(`Wallet disabled for shop: ${shopDomain}`);
      return json({ success: true, skipped: true }, { status: 200 });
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

    // Validate order data
    if (!order.id || !order.customer) {
      return json({ error: 'Invalid order data' }, { status: 400 });
    }

    const orderId = order.id.toString();
    const customerId = order.customer.id.toString();
    const orderTotal = new Decimal(order.total_price || '0');
    const orderItemCount = order.line_items?.length || 0;

    // Create/get customer
    const customer = await createOrGetCustomer({
      shopId: shop.id,
      shopifyCustomerId: customerId,
      email: order.customer.email || '',
      firstName: order.customer.first_name,
      lastName: order.customer.last_name,
    });

    // Check if this is customer's first order
    const isFirstOrder = customer.orderCount === 0;

    // Update customer metrics
    await updateCustomerOrderMetrics(customer.id, orderTotal.toNumber());

    // Evaluate credit policies
    const policyResult = await evaluatePolicies({
      customerId: customer.id,
      shopId: shop.id,
      orderId,
      orderAmount: orderTotal,
      orderItemCount,
      isFirstOrder,
    });

    let creditApplied: Decimal | null = null;

    if (policyResult) {
      try {
        // Log policy application
        await applyPolicy(
          {
            customerId: customer.id,
            shopId: shop.id,
            orderId,
            orderAmount: orderTotal,
            orderItemCount,
            isFirstOrder,
          },
          policyResult.policyId,
          policyResult.appliedAmount
        );

        // Issue credit to wallet
        await addCredit({
          customerId: customer.id,
          amount: policyResult.appliedAmount,
          reason: `Credit from policy: ${policyResult.policy.name}`,
          referenceType: 'POLICY',
          referenceId: policyResult.policyId,
          idempotencyKey: webhookId,
          executedBy: 'SYSTEM',
        });

        creditApplied = policyResult.appliedAmount;

        console.log(
          `✓ Credit issued: ${creditApplied} (Policy: ${policyResult.policy.name}, Order: ${orderId})`
        );
      } catch (policyError) {
        console.error('Error applying policy:', policyError);
        // Don't fail the webhook, log the error
        await prisma.fraudAlert.create({
          data: {
            shopId: shop.id,
            alertType: 'POLICY_ABUSE',
            severity: 'MEDIUM',
            details: `Failed to apply policy: ${(policyError as Error).message}`,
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
          creditApplied: creditApplied?.toString() || null,
        }),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      },
    });

    // Log analytics event
    await prisma.analyticsEvent.create({
      data: {
        shopId: shop.id,
        eventType: 'ORDER_PAID',
        eventData: JSON.stringify({
          orderId,
          customerId: customer.id,
          orderTotal: orderTotal.toString(),
          creditApplied: creditApplied?.toString() || null,
          policyApplied: !!policyResult,
        }),
      },
    });

    return json(
      {
        success: true,
        orderId,
        customerId: customer.id,
        creditApplied: creditApplied?.toString() || null,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Webhook error (orders/paid):', error);
    return json(
      { error: 'Webhook processing failed', message: (error as Error).message },
      { status: 500 }
    );
  }
};
