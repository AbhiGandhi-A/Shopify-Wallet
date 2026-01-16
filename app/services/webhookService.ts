import prisma from '../db.server';
import { decryptData } from '../utils/encryption';
import shopify from '../shopify.server';

/**
 * Webhook Registration Service
 * Manages webhook lifecycle and registration with Shopify
 */

export const REQUIRED_WEBHOOKS = [
  'app/uninstalled',
  'customers/create',
  'orders/paid',
  'orders/refunded',
  'orders/cancelled',
];

interface RegisterWebhookOptions {
  shopDomain: string;
  accessToken: string;
  topic: string;
}

/**
 * Register webhooks for a shop after OAuth
 */
export async function registerShopWebhooks(shopId: string, shopDomain: string) {
  try {
    const shop = await prisma.shop.findUnique({
      where: { id: shopId },
      include: { webhookRegistrations: true },
    });

    if (!shop) {
      throw new Error('Shop not found');
    }

    const accessToken = decryptData(shop.accessToken);

    // Register each required webhook
    for (const topic of REQUIRED_WEBHOOKS) {
      await registerWebhook({
        shopDomain,
        accessToken,
        topic,
      });
    }

    console.log(`✓ Registered ${REQUIRED_WEBHOOKS.length} webhooks for ${shopDomain}`);
  } catch (error) {
    console.error('Error registering shop webhooks:', error);
    throw error;
  }
}

/**
 * Register a single webhook with Shopify REST API
 */
async function registerWebhook({
  shopDomain,
  accessToken,
  topic,
}: RegisterWebhookOptions) {
  try {
    const webhookUrl = `${process.env.SHOPIFY_APP_URL}/webhooks/${topic.replace(
      '/',
      '-'
    )}`;

    const response = await fetch(
      `https://${shopDomain}/admin/api/${process.env.API_VERSION || '2024-10'}/webhooks.json`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Access-Token': accessToken,
        },
        body: JSON.stringify({
          webhook: {
            topic,
            address: webhookUrl,
            format: 'json',
          },
        }),
      }
    );

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Failed to register webhook: ${JSON.stringify(error)}`);
    }

    const data = await response.json();
    const shopifyWebhookId = data.webhook?.id?.toString();

    // Store webhook registration record
    await prisma.webhookRegistration.upsert({
      where: {
        shopId_topic: {
          shopId: (await prisma.shop.findUnique({ where: { shopDomain } }))?.id || '',
          topic,
        },
      },
      create: {
        shopId: (await prisma.shop.findUnique({ where: { shopDomain } }))?.id || '',
        topic,
        shopifyWebhookId,
        isActive: true,
      },
      update: {
        shopifyWebhookId,
        isActive: true,
        lastVerifiedAt: new Date(),
      },
    });

    console.log(`✓ Webhook registered: ${topic}`);
  } catch (error) {
    console.error(`Error registering webhook ${topic}:`, error);
    throw error;
  }
}

/**
 * Verify webhook signature (Shopify security requirement)
 */
export function verifyWebhookSignature(
  request: Request,
  secret: string
): boolean {
  const hmacHeader = request.headers.get('x-shopify-hmac-sha256');
  if (!hmacHeader) return false;

  const body = request.body;
  if (!body) return false;

  const crypto = require('crypto');
  const hmac = crypto
    .createHmac('sha256', secret)
    .update(body as any, 'utf8')
    .digest('base64');

  return hmac === hmacHeader;
}

/**
 * Get webhook registration status
 */
export async function getWebhookStatus(shopId: string) {
  return prisma.webhookRegistration.findMany({
    where: { shopId },
  });
}
