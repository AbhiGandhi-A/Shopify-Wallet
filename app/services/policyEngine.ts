import prisma from '../db.server';
import { Decimal } from '@prisma/client/runtime/library';
import type { ConditionType, RewardType } from '@prisma/client';


/**
 * Credit Policy Engine
 * 
 * Evaluates and applies credit policies to customers
 * Handles:
 * - Policy condition evaluation (order count, order value, etc.)
 * - Reward calculation (fixed or percentage)
 * - Conflict resolution (multiple applicable policies)
 * - Usage limits per customer
 * - Date-based activation
 */

interface PolicyEvaluationContext {
  customerId: string;
  shopId: string;
  orderId: string;
  orderAmount: Decimal | number;
  orderItemCount: number;
  isFirstOrder: boolean;
}

/**
 * Evaluate all active policies and determine best reward
 * Returns highest applicable policy by priority
 */
export async function evaluatePolicies(
  context: PolicyEvaluationContext
): Promise<{
  policyId: string;
  appliedAmount: Decimal;
  policy: any;
} | null> {
  const {
    customerId,
    shopId,
    orderId,
    orderAmount,
    orderItemCount,
    isFirstOrder,
  } = context;

  const now = new Date();
  const orderAmountDecimal =
    orderAmount instanceof Decimal ? orderAmount : new Decimal(orderAmount);

  // Get all active policies for shop
  const policies = await prisma.creditPolicy.findMany({
    where: {
      shopId,
      isActive: true,
      deletedAt: null,
      // Date range check
      OR: [
        { startsAt: null },
        { startsAt: { lte: now } },
      ],
      AND: [
        {
          OR: [
            { endsAt: null },
            { endsAt: { gte: now } },
          ],
        },
      ],
    },
    orderBy: { priority: 'desc' }, // Higher priority first
  });

  if (policies.length === 0) {
    return null;
  }

  // Evaluate each policy
  const applicablePolicies: Array<{
    policy: any;
    appliedAmount: Decimal;
  }> = [];

  for (const policy of policies) {
    const isApplicable = await isPolicyApplicable(
      policy,
      {
        customerId,
        orderAmount: orderAmountDecimal,
        orderItemCount,
        isFirstOrder,
      }
    );

    if (isApplicable) {
      const appliedAmount = calculateReward(
        policy,
        orderAmountDecimal
      );

      applicablePolicies.push({
        policy,
        appliedAmount,
      });
    }
  }

  if (applicablePolicies.length === 0) {
    return null;
  }

  // Return highest amount (first is highest priority)
  const best = applicablePolicies.reduce((prev, current) =>
    current.appliedAmount.greaterThan(prev.appliedAmount)
      ? current
      : prev
  );

  return {
    policyId: best.policy.id,
    appliedAmount: best.appliedAmount,
    policy: best.policy,
  };
}

/**
 * Check if policy applies to customer for this order
 */
async function isPolicyApplicable(
  policy: any,
  context: {
    customerId: string;
    orderAmount: Decimal;
    orderItemCount: number;
    isFirstOrder: boolean;
  }
): Promise<boolean> {
  const { customerId, orderAmount, orderItemCount, isFirstOrder } = context;

  // Check minimum order value
  if (
    policy.minOrderValue &&
    orderAmount.lessThan(new Decimal(policy.minOrderValue))
  ) {
    return false;
  }

  // Check condition type
  switch (policy.conditionType) {
    case 'FIRST_ORDER':
      return isFirstOrder;

    case 'ORDER_VALUE': {
      const conditionValue = new Decimal(policy.conditionValue);
      return orderAmount.greaterThanOrEqualTo(conditionValue);
    }

    case 'PRODUCT_COUNT':
      return orderItemCount >= Number(policy.conditionValue);

    case 'ORDER_COUNT': {
      // Get customer's order count
      const customer = await prisma.customer.findUnique({
        where: { id: customerId },
      });
      if (!customer) return false;
      return customer.orderCount >= Number(policy.conditionValue);
    }

    default:
      return false;
  }
}

/**
 * Calculate reward amount based on policy
 */
function calculateReward(
  policy: any,
  orderAmount: Decimal
): Decimal {
  const rewardValue = new Decimal(policy.rewardValue);
  const maxRewardAmount = policy.maxRewardAmount
    ? new Decimal(policy.maxRewardAmount)
    : null;

  let appliedAmount: Decimal;

  if (policy.rewardType === 'FIXED') {
    appliedAmount = rewardValue;
  } else if (policy.rewardType === 'PERCENTAGE') {
    // Calculate percentage of order
    appliedAmount = orderAmount.times(rewardValue.dividedBy(100));
  } else {
    appliedAmount = new Decimal(0);
  }

  // Apply max reward cap
  if (maxRewardAmount && appliedAmount.greaterThan(maxRewardAmount)) {
    appliedAmount = maxRewardAmount;
  }

  return appliedAmount;
}

/**
 * Apply policy and create credit for customer
 */
export async function applyPolicy(
  context: PolicyEvaluationContext,
  policyId: string,
  appliedAmount: Decimal
) {
  const { customerId, orderId } = context;

  // Check usage limit
  const policy = await prisma.creditPolicy.findUnique({
    where: { id: policyId },
  });

  if (!policy) {
    throw new Error('Policy not found');
  }

  if (policy.usageLimitPerCustomer) {
    const usageCount = await prisma.creditPolicyLog.count({
      where: {
        policyId,
        customerId,
      },
    });

    if (usageCount >= policy.usageLimitPerCustomer) {
      throw new Error('Customer has reached policy usage limit');
    }
  }

  // Log policy application
  const log = await prisma.creditPolicyLog.create({
    data: {
      policyId,
      customerId,
      appliedAmount,
      referenceOrderId: orderId,
    },
  });

  // Increment usage count
  await prisma.creditPolicy.update({
    where: { id: policyId },
    data: { usageCount: { increment: 1 } },
  });

  return log;
}

/**
 * Create or update credit policy
 */
export async function createCreditPolicy(
  shopId: string,
  data: {
    name: string;
    description?: string;
    conditionValue: Decimal | number;
    conditionType: ConditionType;
rewardType: RewardType;
    rewardValue: Decimal | number;
    maxRewardAmount?: Decimal | number;
    minOrderValue?: Decimal | number;
    usageLimitPerCustomer?: number;
    startsAt?: Date;
    endsAt?: Date;
    priority?: number;
  }
) {
  return prisma.creditPolicy.create({
    data: {
      shopId,
      name: data.name,
      description: data.description,
      conditionType: data.conditionType,
      conditionValue: new Decimal(data.conditionValue),
      rewardType: data.rewardType,
      rewardValue: new Decimal(data.rewardValue),
      maxRewardAmount: data.maxRewardAmount
        ? new Decimal(data.maxRewardAmount)
        : null,
      minOrderValue: data.minOrderValue
        ? new Decimal(data.minOrderValue)
        : new Decimal(0),
      usageLimitPerCustomer: data.usageLimitPerCustomer,
      startsAt: data.startsAt,
      endsAt: data.endsAt,
      priority: data.priority ?? 0,
    },
  });
}

/**
 * Update existing policy
 */
export async function updateCreditPolicy(
  policyId: string,
  data: Partial<{
    name: string;
    description: string;
    conditionValue: Decimal | number;
    rewardValue: Decimal | number;
    maxRewardAmount: Decimal | number | null;
    minOrderValue: Decimal | number;
    usageLimitPerCustomer: number | null;
    isActive: boolean;
    startsAt: Date | null;
    endsAt: Date | null;
    priority: number;
  }>
) {
  const updateData: any = { ...data };

  // Convert Decimals
  if (data.conditionValue) {
    updateData.conditionValue = new Decimal(data.conditionValue);
  }
  if (data.rewardValue) {
    updateData.rewardValue = new Decimal(data.rewardValue);
  }
  if (data.maxRewardAmount !== undefined) {
    updateData.maxRewardAmount = data.maxRewardAmount
      ? new Decimal(data.maxRewardAmount)
      : null;
  }
  if (data.minOrderValue) {
    updateData.minOrderValue = new Decimal(data.minOrderValue);
  }

  return prisma.creditPolicy.update({
    where: { id: policyId },
    data: updateData,
  });
}

/**
 * Get all policies for shop
 */
export async function getShopPolicies(shopId: string) {
  return prisma.creditPolicy.findMany({
    where: {
      shopId,
      deletedAt: null,
    },
    orderBy: { priority: 'desc' },
  });
}

/**
 * Soft delete policy
 */
export async function deleteCreditPolicy(policyId: string) {
  return prisma.creditPolicy.update({
    where: { id: policyId },
    data: {
      deletedAt: new Date(),
      isActive: false,
    },
  });
}

/**
 * Get policy statistics
 */
export async function getPolicyStats(policyId: string) {
  const logs = await prisma.creditPolicyLog.findMany({
    where: { policyId },
  });

  const totalApplied = logs.reduce(
    (sum: any, log: any) => sum.plus(log.appliedAmount),
    new Decimal(0)
  );

  return {
    totalApplications: logs.length,
    totalCreditsIssued: totalApplied,
    uniqueCustomers: new Set(logs.map((l: any) => l.customerId)).size,
  };
}
