import { json, type ActionFunctionArgs } from '@remix-run/node';
import type { AppLoadContext } from '@shopify/remix-oxygen';
import { authenticate } from '../shopify.server';
import { completeShopOAuth } from '../services/shopService';
import { registerShopWebhooks } from '../services/webhookService';
import prisma from '../db.server';

/**
 * OAuth Callback Handler
 * Completes Shopify OAuth and initializes shop
 * 
 * Route: /auth/callback
 * Handles Shopify OAuth redirect after user approves scopes
 */
export const loader = async ({ request }: ActionFunctionArgs) => {
  try {
    // Authenticate request and get shop data from Shopify
    const { admin, session } = await authenticate.admin(request);

    if (!admin || !session) {
      return json({ error: 'Authentication failed' }, { status: 401 });
    }

    const shopDomain = session.shop;
    const accessToken = session.accessToken;

    if (!shopDomain || !accessToken) {
      return json({ error: 'Missing shop domain or access token' }, { status: 401 });
    }

    // Fetch shop metadata from Shopify Admin GraphQL API
    const shopDataQuery = `
      query {
        shop {
          id
          name
          email
          myshopifyDomain
          currencyCode
          countryCode
          timezoneAbbreviation
          timezone
        }
      }
    `;

    const shopDataResponse = await admin.graphql(shopDataQuery);
    const shopData = await shopDataResponse.json();

    if ((shopData as any).errors) {
      console.error('GraphQL errors:', (shopData as any).errors);
      return json({ error: 'Failed to fetch shop data' }, { status: 500 });
    }

    const shopifyShop = (shopData as any).data.shop;

    // Complete OAuth: Create/update shop record and auto-setup
    const shop = await completeShopOAuth(shopDomain, accessToken, shopifyShop);

    // Register required webhooks
    await registerShopWebhooks(shop.id, shopDomain);

    // Log installation event
    await prisma.auditLog.create({
      data: {
        shopId: shop.id,
        action: 'SHOP_INSTALLED',
        resourceType: 'SHOP',
        resourceId: shop.id,
        changes: JSON.stringify({
          shopDomain,
          currency: shopifyShop.currencyCode,
          country: shopifyShop.countryCode,
        }),
      },
    });

    console.log(`✓ Shop installed successfully: ${shopDomain}`);

    // Redirect to app dashboard
    return json({
      success: true,
      shop: {
        id: shop.id,
        domain: shop.shopDomain,
        name: shop.name,
      },
    });
  } catch (error) {
    console.error('OAuth callback error:', error);
    return json(
      { error: 'Authentication failed', message: (error as Error).message },
      { status: 500 }
    );
  }
};
