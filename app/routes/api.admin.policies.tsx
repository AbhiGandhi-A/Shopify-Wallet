import { json, type LoaderFunctionArgs, type ActionFunctionArgs } from '@remix-run/node';
import { authenticate } from '../shopify.server';
import { getShop } from '../services/shopService';
import {
  getShopPolicies,
  createCreditPolicy,
  updateCreditPolicy,
  deleteCreditPolicy,
  getPolicyStats,
  evaluatePolicies,
} from '../services/policyEngine';
import { Decimal } from '@prisma/client/runtime/library';
import { prisma } from '../db.server';

/**
 * API Route: GET /api/admin/policies
 * Returns all credit policies for shop
 * 
 * Query params:
 * - stats: Include statistics for each policy (slower)
 * 
 * Protected: Requires Shopify OAuth
 */
export const loader = async ({ request }: LoaderFunctionArgs) => {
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
    const includeStats = url.searchParams.get('stats') === 'true';

    const policies = await getShopPolicies(shop.id);

    const policiesWithData = await Promise.all(
      policies.map(async (policy: any) => {
        let stats = null;

        if (includeStats) {
          stats = await getPolicyStats(policy.id);
        }

        return {
          id: policy.id,
          name: policy.name,
          description: policy.description,
          conditionType: policy.conditionType,
          conditionValue: policy.conditionValue.toString(),
          rewardType: policy.rewardType,
          rewardValue: policy.rewardValue.toString(),
          maxRewardAmount: policy.maxRewardAmount?.toString() || null,
          minOrderValue: policy.minOrderValue.toString(),
          usageLimitPerCustomer: policy.usageLimitPerCustomer,
          isActive: policy.isActive,
          priority: policy.priority,
          startsAt: policy.startsAt?.toISOString() || null,
          endsAt: policy.endsAt?.toISOString() || null,
          createdAt: policy.createdAt.toISOString(),
          stats,
        };
      })
    );

    return json({
      policies: policiesWithData,
    });
  } catch (error) {
    console.error('Error fetching policies:', error);
    return json(
      { error: 'Failed to fetch policies', message: (error as Error).message },
      { status: 500 }
    );
  }
};

/**
 * API Route: POST /api/admin/policies
 * Create or update credit policy
 * 
 * Body:
 * {
 *   "id": string (for update, omit for create),
 *   "name": string,
 *   "description": string,
 *   "conditionType": "ORDER_COUNT" | "ORDER_VALUE" | "PRODUCT_COUNT" | "FIRST_ORDER",
 *   "conditionValue": number,
 *   "rewardType": "FIXED" | "PERCENTAGE",
 *   "rewardValue": number,
 *   "maxRewardAmount": number,
 *   "minOrderValue": number,
 *   "usageLimitPerCustomer": number,
 *   "priority": number,
 *   "startsAt": ISO date string,
 *   "endsAt": ISO date string
 * }
 * 
 * Protected: Requires Shopify OAuth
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

    const body = await request.json();
    const {
      id,
      name,
      description,
      conditionType,
      conditionValue,
      rewardType,
      rewardValue,
      maxRewardAmount,
      minOrderValue,
      usageLimitPerCustomer,
      priority,
      startsAt,
      endsAt,
      isActive,
    } = body;

    // Validate required fields
    if (
      !name ||
      !conditionType ||
      conditionValue === undefined ||
      !rewardType ||
      rewardValue === undefined
    ) {
      return json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    let policy;

    if (id) {
      // Update existing policy
      policy = await updateCreditPolicy(id, {
        name,
        description,
        conditionValue: new Decimal(conditionValue),
        rewardValue: new Decimal(rewardValue),
        maxRewardAmount: maxRewardAmount
          ? new Decimal(maxRewardAmount)
          : null,
        minOrderValue: minOrderValue
          ? new Decimal(minOrderValue)
          : undefined,
        usageLimitPerCustomer,
        priority,
        startsAt: startsAt ? new Date(startsAt) : null,
        endsAt: endsAt ? new Date(endsAt) : null,
        isActive: isActive !== undefined ? isActive : undefined,
      });
    } else {
      policy = await createCreditPolicy(shop.id, {
        name,
        description,
        conditionType,
        conditionValue: new Decimal(conditionValue),
        rewardType,
        rewardValue: new Decimal(rewardValue),
        maxRewardAmount: maxRewardAmount ? new Decimal(maxRewardAmount) : undefined,
        minOrderValue: minOrderValue
          ? new Decimal(minOrderValue)
          : new Decimal(0),
        usageLimitPerCustomer,
        priority: priority || 0,
        startsAt: startsAt ? new Date(startsAt) : undefined,
        endsAt: endsAt ? new Date(endsAt) : undefined,
      });
    }

    // Log audit event
    await prisma.auditLog.create({
      data: {
        shopId: shop.id,
        action: id ? 'POLICY_UPDATED' : 'POLICY_CREATED',
        resourceType: 'CREDIT_POLICY',
        resourceId: policy.id,
        changes: JSON.stringify({
          name,
          conditionType,
          rewardType,
        }),
      },
    });

    return json({
      success: true,
      policy: {
        id: policy.id,
        name: policy.name,
        description: policy.description,
        conditionType: policy.conditionType,
        rewardType: policy.rewardType,
      },
    });
  } catch (error) {
    console.error('Error managing policy:', error);
    return json(
      { error: 'Operation failed', message: (error as Error).message },
      { status: 500 }
    );
  }
};

/**
 * Delete a credit policy (soft delete)
 */
export async function deletePolicyRoute(policyId: string) {
  try {
    await deleteCreditPolicy(policyId);
    return { success: true };
  } catch (error) {
    throw error;
  }
}
