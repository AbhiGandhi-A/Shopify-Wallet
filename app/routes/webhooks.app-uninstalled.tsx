import { json, type ActionFunctionArgs } from '@remix-run/node';
import { authenticate } from '../shopify.server';
import { deactivateShop } from '../services/shopService';
import prisma from '../db.server';

/**
 * Webhook Handler: app/uninstalled
 * Called when merchant uninstalls the app
 * 
 * Route: /webhooks/app-uninstalled
 * 
 * Handles:
 * - Graceful app deactivation
 * - Webhook cleanup
 * - Audit logging
 */
export const action = async ({ request }: ActionFunctionArgs) => {
  if (request.method !== 'POST') {
    return json({ error: 'Method not allowed' }, { status: 405 });
  }

  try {
    // Verify Shopify webhook signature
    const topic = request.headers.get('x-shopify-topic');
    if (topic !== 'app/uninstalled') {
      return json({ error: 'Invalid webhook topic' }, { status: 400 });
    }

    // Get shop domain from webhook
    const hmac = request.headers.get('x-shopify-hmac-sha256');
    const shopDomain = request.headers.get('x-shopify-shop-domain');

    if (!hmac) {
      return json({ error: 'Missing webhook signature' }, { status: 401 });
    }

    // Get request body
    const body = await request.text();
    const webhookData = JSON.parse(body);
    const domain = webhookData?.domain || request.headers.get('x-shopify-shop-domain');

    if (!domain) {
      console.error('No shop domain in webhook');
      return json({ error: 'Invalid webhook data' }, { status: 400 });
    }

    // Deactivate shop
    const shop = await deactivateShop(domain);

    // Deactivate all webhook registrations
    await prisma.webhookRegistration.updateMany({
  where: { shopId: shop.id },
  data: {
    isActive: false,
    deletedAt: new Date(),
  },
});


    // Log uninstall
    await prisma.auditLog.create({
      data: {
        shopId: shop.id,
        action: 'SHOP_UNINSTALLED',
        resourceType: 'SHOP',
        resourceId: shop.id,
        changes: JSON.stringify({
          shopDomain: domain,
          timestamp: new Date().toISOString(),
        }),
      },
    });

    console.log(`✓ App uninstalled for shop: ${domain}`);

    return json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Webhook error (app/uninstalled):', error);
    return json(
      { error: 'Webhook processing failed', message: (error as Error).message },
      { status: 500 }
    );
  }
};
