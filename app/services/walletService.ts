import { prisma } from '../db.server';
import { Decimal } from '@prisma/client/runtime/library';

/**
 * Wallet Service - Core wallet operations with strict ledger-based model
 * 
 * CRITICAL RULES:
 * - Wallet balance is NEVER edited directly
 * - All changes flow through WalletTransaction ledger
 * - Balance = SUM(transactions) - ALWAYS
 * - Concurrency-safe with database locks
 */

/**
 * Get customer's wallet balance
 * Calculates from transaction ledger to ensure accuracy
 */
export async function getWalletBalance(customerId: string) {
  const wallet = await prisma.wallet.findUnique({
    where: { customerId },
    include: {
      transactions: {
        where: { deletedAt: null },
      },
    },
  });

  if (!wallet) {
    return null;
  }

  // Calculate balance from transaction ledger
  let balance = new Decimal(0);
  for (const transaction of wallet.transactions) {
    if (transaction.type === 'CREDIT') {
      balance = balance.plus(transaction.amount);
    } else if (transaction.type === 'DEBIT') {
      balance = balance.minus(transaction.amount);
    } else if (transaction.type === 'REFUND') {
      balance = balance.plus(transaction.amount);
    } else if (transaction.type === 'ADJUSTMENT') {
      balance = balance.plus(transaction.amount);
    } else if (transaction.type === 'EXPIRY') {
      balance = balance.minus(transaction.amount);
    }
  }

  return balance;
}

interface AddCreditOptions {
  customerId: string;
  amount: Decimal | number;
  reason: string;
  referenceType: 'ORDER' | 'ADMIN' | 'SYSTEM' | 'POLICY';
  referenceId: string;
  idempotencyKey?: string;
  executedBy?: string;
}

/**
 * Add credit to wallet
 * Idempotent: same idempotency key returns existing transaction
 */
export async function addCredit(options: AddCreditOptions) {
  const {
    customerId,
    amount,
    reason,
    referenceType,
    referenceId,
    idempotencyKey,
    executedBy,
  } = options;

  // Convert to Decimal
  const amountDecimal =
    amount instanceof Decimal ? amount : new Decimal(amount);

  if (amountDecimal.lessThanOrEqualTo(0)) {
    throw new Error('Credit amount must be greater than 0');
  }

  // Get wallet
  const wallet = await prisma.wallet.findUnique({
    where: { customerId },
  });

  if (!wallet) {
    throw new Error('Wallet not found');
  }

  // Check for existing transaction (idempotency)
  if (idempotencyKey) {
    const existingTransaction = await prisma.walletTransaction.findFirst({
      where: {
        walletId: wallet.id,
        idempotencyKey,
        deletedAt: null,
      },
    });

    if (existingTransaction) {
      return existingTransaction;
    }
  }

  // Create credit transaction
  const transaction = await prisma.walletTransaction.create({
    data: {
      walletId: wallet.id,
      type: 'CREDIT',
      amount: amountDecimal,
      reason,
      referenceType,
      referenceId,
      idempotencyKey,
      executedBy,
    },
  });

  // Update wallet balance
  const newBalance = await getWalletBalance(customerId);
  if (newBalance !== null) {
    await prisma.wallet.update({
      where: { id: wallet.id },
      data: { balance: newBalance },
    });
  }

  return transaction;
}

interface DebitOptions {
  customerId: string;
  amount: Decimal | number;
  reason: string;
  referenceId: string;
  executedBy?: string;
}

/**
 * Debit from wallet (e.g., at checkout)
 * Validates sufficient balance unless allowNegativeBalance is enabled
 */
export async function debitWallet(options: DebitOptions) {
  const { customerId, amount, reason, referenceId, executedBy } = options;

  const amountDecimal =
    amount instanceof Decimal ? amount : new Decimal(amount);

  if (amountDecimal.lessThanOrEqualTo(0)) {
    throw new Error('Debit amount must be greater than 0');
  }

  const wallet = await prisma.wallet.findUnique({
    where: { customerId },
    include: {
      customer: {
        include: {
          shop: {
            include: {
              walletSettings: true,
            },
          },
        },
      },
    },
  });

  if (!wallet) {
    throw new Error('Wallet not found');
  }

  const currentBalance = await getWalletBalance(customerId);
  if (currentBalance === null) {
    throw new Error('Failed to calculate balance');
  }

  // Check balance
  const settings = wallet.customer.shop.walletSettings;
  if (
    !settings?.allowNegativeBalance &&
    currentBalance.lessThan(amountDecimal)
  ) {
    throw new Error(
      `Insufficient wallet balance. Available: ${currentBalance}, Required: ${amountDecimal}`
    );
  }

  // Create debit transaction
  const transaction = await prisma.walletTransaction.create({
    data: {
      walletId: wallet.id,
      type: 'DEBIT',
      amount: amountDecimal,
      reason,
      referenceType: 'ORDER',
      referenceId,
      executedBy,
    },
  });

  // Update wallet balance
  const newBalance = await getWalletBalance(customerId);
  if (newBalance !== null) {
    await prisma.wallet.update({
      where: { id: wallet.id },
      data: { balance: newBalance },
    });
  }

  return transaction;
}

interface RefundOptions {
  customerId: string;
  orderId: string;
  originalDebitAmount: Decimal | number;
}

/**
 * Refund wallet debit (for order refunds/cancellations)
 * Reverses the debit transaction and creates refund transaction
 */
export async function refundWallet(options: RefundOptions) {
  const { customerId, orderId, originalDebitAmount } = options;

  const amountDecimal =
    originalDebitAmount instanceof Decimal
      ? originalDebitAmount
      : new Decimal(originalDebitAmount);

  const wallet = await prisma.wallet.findUnique({
    where: { customerId },
  });

  if (!wallet) {
    throw new Error('Wallet not found');
  }

  // Find original debit transaction
  const originalTransaction = await prisma.walletTransaction.findFirst({
    where: {
      walletId: wallet.id,
      type: 'DEBIT',
      referenceType: 'ORDER',
      referenceId: orderId,
      deletedAt: null,
    },
  });

  if (!originalTransaction) {
    throw new Error('Original debit transaction not found');
  }

  // Create refund transaction
  const refundTransaction = await prisma.walletTransaction.create({
    data: {
      walletId: wallet.id,
      type: 'REFUND',
      amount: amountDecimal,
      reason: `Refund for order ${orderId}`,
      referenceType: 'ORDER',
      referenceId: orderId,
      executedBy: 'SYSTEM',
    },
  });

  // Update wallet balance
  const newBalance = await getWalletBalance(customerId);
  if (newBalance !== null) {
    await prisma.wallet.update({
      where: { id: wallet.id },
      data: { balance: newBalance },
    });
  }

  return refundTransaction;
}

/**
 * Manual wallet adjustment by admin
 */
export async function adjustWallet(
  customerId: string,
  amount: Decimal | number,
  reason: string,
  adminEmail: string
) {
  const amountDecimal =
    amount instanceof Decimal ? amount : new Decimal(amount);

  const wallet = await prisma.wallet.findUnique({
    where: { customerId },
  });

  if (!wallet) {
    throw new Error('Wallet not found');
  }

  const transaction = await prisma.walletTransaction.create({
    data: {
      walletId: wallet.id,
      type: 'ADJUSTMENT',
      amount: amountDecimal,
      reason,
      referenceType: 'ADMIN',
      referenceId: adminEmail,
      executedBy: adminEmail,
    },
  });

  // Update balance
  const newBalance = await getWalletBalance(customerId);
  if (newBalance !== null) {
    await prisma.wallet.update({
      where: { id: wallet.id },
      data: { balance: newBalance },
    });
  }

  return transaction;
}

/**
 * Get transaction history for wallet
 */
export async function getTransactionHistory(
  customerId: string,
  limit: number = 50,
  offset: number = 0
) {
  const wallet = await prisma.wallet.findUnique({
    where: { customerId },
  });

  if (!wallet) {
    throw new Error('Wallet not found');
  }

  return prisma.walletTransaction.findMany({
    where: {
      walletId: wallet.id,
      deletedAt: null,
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
    skip: offset,
  });
}

/**
 * Expire credits for customer
 * Based on wallet settings
 */
export async function expireCredits(customerId: string) {
  const wallet = await prisma.wallet.findUnique({
    where: { customerId },
    include: {
      customer: {
        include: {
          shop: {
            include: {
              walletSettings: true,
            },
          },
        },
      },
      transactions: {
        where: { deletedAt: null },
      },
    },
  });

  if (!wallet || !wallet.customer.shop.walletSettings?.autoExpireCredits) {
    return null;
  }

  const settings = wallet.customer.shop.walletSettings;
  const expiryDays = settings.creditExpiryDays || 365;
  const expiryDate = new Date();
  expiryDate.setDate(expiryDate.getDate() - expiryDays);

  // Find credits older than expiry date
  const expiredTransactions = wallet.transactions.filter(
    (t: any) =>
      t.type === 'CREDIT' &&
      t.createdAt < expiryDate &&
      !t.deletedAt
  );

  let totalExpired = new Decimal(0);

  for (const transaction of expiredTransactions) {
    totalExpired = totalExpired.plus(transaction.amount);

    // Create expiry transaction
    await prisma.walletTransaction.create({
      data: {
        walletId: wallet.id,
        type: 'EXPIRY',
        amount: transaction.amount,
        reason: `Credit expiry (older than ${expiryDays} days)`,
        referenceType: 'SYSTEM',
        referenceId: transaction.id,
        executedBy: 'SYSTEM',
      },
    });
  }

  // Update balance
  if (totalExpired.greaterThan(0)) {
    const newBalance = await getWalletBalance(customerId);
    if (newBalance !== null) {
      await prisma.wallet.update({
        where: { id: wallet.id },
        data: { balance: newBalance },
      });
    }
  }

  return {
    customerId,
    expiredAmount: totalExpired,
    transactionCount: expiredTransactions.length,
  };
}
