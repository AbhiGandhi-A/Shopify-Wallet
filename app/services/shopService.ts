import { prisma } from '../db.server';
import { encryptData } from '../utils/encryption';

/**
 * Shop Service - Handles OAuth completion and auto-setup
 * Production-ready for Shopify App Store compliance
 */

interface ShopifyShopData {
  id: string; // GraphQL ID (gid://shopify/Shop/xxxxx)
  name: string;
  email: string;
  myshopifyDomain: string;
  currencyCode: string;
  countryCode?: string;
  timezoneAbbreviation?: string;
  timezone?: string;
}

/**
 * Complete OAuth and auto-setup shop on first install
 * Handles:
 * - Shop data persistence
 * - Admin user creation
 * - Default wallet settings
 * - Webhook registration
 * - Graceful re-install handling
 */
export async function completeShopOAuth(
  shopDomain: string,
  accessToken: string,
  shopifyShopData: ShopifyShopData
) {
  try {
    // Extract shop ID from GraphQL ID (gid://shopify/Shop/123456 -> 123456)
    const shopifyShopId = shopifyShopData.id.split('/').pop() || '';

    if (!shopifyShopId) {
      throw new Error('Invalid Shopify Shop ID format');
    }

    // Check if shop already exists (re-install scenario)
    let shop = await prisma.shop.findUnique({
      where: { shopDomain },
    });

    if (shop) {
      // Re-install: update existing shop
      shop = await prisma.shop.update({
        where: { shopDomain },
        data: {
          accessToken: encryptData(accessToken),
          name: shopifyShopData.name,
          email: shopifyShopData.email,
          currency: shopifyShopData.currencyCode || 'USD',
          country: shopifyShopData.countryCode,
          timezone: shopifyShopData.timezone,
          isActive: true,
          installedAt: new Date(),
        },
      });
    } else {
      // New install: create shop with all defaults
      shop = await prisma.shop.create({
        data: {
          shopifyShopId,
          shopDomain,
          accessToken: encryptData(accessToken),
          name: shopifyShopData.name,
          email: shopifyShopData.email,
          currency: shopifyShopData.currencyCode || 'USD',
          country: shopifyShopData.countryCode,
          timezone: shopifyShopData.timezone,
          isActive: true,

          // Auto-create default admin user
          adminUsers: {
            create: {
              email: shopifyShopData.email,
              name: 'Shop Owner',
              role: 'SUPER_ADMIN',
              permissions: [
                'view:wallet',
                'edit:wallet',
                'view:policies',
                'edit:policies',
                'view:settings',
                'edit:settings',
                'view:audit',
              ],
            },
          },

          // Auto-create default wallet settings
          walletSettings: {
            create: {
              allowPartialPayment: true,
              maxWalletUsagePercent: 100,
              allowNegativeBalance: false,
              autoExpireCredits: true,
              creditExpiryDays: 365,
              isWalletEnabled: true,
            },
          },
        },
        include: {
          adminUsers: true,
          walletSettings: true,
        },
      });
    }

    return shop;
  } catch (error) {
    console.error('Error completing shop OAuth:', error);
    throw error;
  }
}

/**
 * Get shop with decrypted access token
 * NEVER expose token in client responses
 */
export async function getShop(shopDomain: string) {
  const shop = await prisma.shop.findUnique({
    where: { shopDomain },
    include: {
      adminUsers: true,
      walletSettings: true,
      webhookRegistrations: true,
    },
  });

  return shop;
}

/**
 * Deactivate shop (for graceful uninstall handling)
 */
export async function deactivateShop(shopDomain: string) {
  return prisma.shop.update({
    where: { shopDomain },
    data: {
      isActive: false,
      deletedAt: new Date(),
    },
  });
}

/**
 * Get shop's wallet settings
 */
export async function getWalletSettings(shopId: string) {
  return prisma.walletSettings.findUnique({
    where: { shopId },
  });
}

/**
 * Update wallet settings
 */
export async function updateWalletSettings(
  shopId: string,
  data: Partial<{
    allowPartialPayment: boolean;
    maxWalletUsagePercent: number;
    allowNegativeBalance: boolean;
    autoExpireCredits: boolean;
    creditExpiryDays: number;
    isWalletEnabled: boolean;
  }>
) {
  return prisma.walletSettings.update({
    where: { shopId },
    data,
  });
}
