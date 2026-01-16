import { json, type ActionFunctionArgs } from '@remix-run/node';
import { createOrGetCustomer } from '../services/customerService';
import prisma from '../db.server';

/**
 * Webhook Handler: customers/create
 * Called when a new customer is created in Shopify
 * 
 * Route: /webhooks/customers-create
 * 
 * Handles:
 * - Create customer record in app
 * - Initialize wallet with zero balance
 * - Idempotency via webhook ID
 */
export const action = async ({ request }: ActionFunctionArgs) => {
  if (request.method !== 'POST') {
    return json({ error: 'Method not allowed' }, { status: 405 });
  }

  try {
    const webhookId = request.headers.get('x-shopify-webhook-id');
    const topic = request.headers.get('x-shopify-topic');
    const shopDomain = request.headers.get('x-shopify-shop-api-call-limit');

    if (topic !== 'customers/create') {
      return json({ error: 'Invalid webhook topic' }, { status: 400 });
    }

    if (!shopDomain || !webhookId) {
      return json(
        { error: 'Missing shop domain or webhook ID' },
        { status: 400 }
      );
    }

    // Parse webhook payload
    const body = await request.text();
    const customer = JSON.parse(body);

    // Get shop
    const shop = await prisma.shop.findUnique({
      where: { shopDomain },
    });

    if (!shop) {
      console.warn(`Shop not found for domain: ${shopDomain}`);
      return json({ error: 'Shop not found' }, { status: 404 });
    }

    // Check for idempotency (webhook already processed)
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

    // Create or get customer
    const createdCustomer = await createOrGetCustomer({
      shopId: shop.id,
      shopifyCustomerId: customer.id.toString(),
      email: customer.email,
      firstName: customer.first_name,
      lastName: customer.last_name,
    });

    // Store idempotency key
    await prisma.idempotencyKey.create({
      data: {
        shopId: shop.id,
        key: webhookId,
        topic,
        responseData: JSON.stringify({ customerId: createdCustomer.id }),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      },
    });

    // Log event
    await prisma.auditLog.create({
      data: {
        shopId: shop.id,
        action: 'CUSTOMER_CREATED',
        resourceType: 'CUSTOMER',
        resourceId: createdCustomer.id,
        changes: JSON.stringify({
          shopifyId: customer.id,
          email: customer.email,
        }),
      },
    });

    console.log(
      `✓ Customer created: ${createdCustomer.id} (Shopify: ${customer.id})`
    );

    return json({ success: true, customerId: createdCustomer.id }, { status: 200 });
  } catch (error) {
    console.error('Webhook error (customers/create):', error);
    return json(
      { error: 'Webhook processing failed', message: (error as Error).message },
      { status: 500 }
    );
  }
};
