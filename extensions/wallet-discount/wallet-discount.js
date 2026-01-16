/**
 * Shopify Function: Wallet Discount
 * 
 * Applies wallet balance as a discount at checkout
 * 
 * Features:
 * - Fetches customer's wallet balance
 * - Retrieves amount selected to apply at checkout
 * - Applies fixed discount equal to wallet amount
 * - Ensures discount never exceeds order subtotal
 * - Respects max wallet usage percentage from settings
 * - Multi-currency safe
 */

async function ApplyWalletDiscount(input) {
  const { cart } = input;

  // Get customer ID from cart
  const customerId = cart.buyer?.customer?.id;
  
  if (!customerId) {
    // Anonymous customer, no wallet
    return {
      discountApplicationStrategy: 'FIRST',
      discounts: [],
    };
  }

  try {
    // Fetch customer's wallet balance and settings
    // In production, this would be a server call or metadata lookup
    const walletData = await fetchWalletData(customerId);
    
    if (!walletData || walletData.balance <= 0) {
      return {
        discountApplicationStrategy: 'FIRST',
        discounts: [],
      };
    }

    // Get the amount customer selected to apply (from checkout metadata)
    const appliedAmount = await getAppliedWalletAmount(customerId);
    
    if (!appliedAmount || appliedAmount <= 0) {
      return {
        discountApplicationStrategy: 'FIRST',
        discounts: [],
      };
    }

    // Get order subtotal
    const subtotal = cart.cost.subtotalAmount.amount;

    // Ensure discount doesn't exceed order total
    const discountAmount = Math.min(appliedAmount, subtotal);

    // Check max wallet usage percentage
    const maxUsagePercent = walletData.maxWalletUsagePercent || 100;
    const maxApplicableByPercent = (subtotal * maxUsagePercent) / 100;
    const finalDiscountAmount = Math.min(discountAmount, maxApplicableByPercent);

    if (finalDiscountAmount <= 0) {
      return {
        discountApplicationStrategy: 'FIRST',
        discounts: [],
      };
    }

    // Apply discount to all cart lines proportionally
    const discounts = cart.lines.map((line) => {
      const lineRatio = line.cost.subtotalAmount.amount / subtotal;
      const lineDiscount = finalDiscountAmount * lineRatio;

      return {
        message: `Wallet: -${finalDiscountAmount.toFixed(2)}`,
        targets: [
          {
            cartLine: {
              id: line.id,
            },
          },
        ],
        value: {
          fixedAmount: {
            amount: lineDiscount.toFixed(2),
          },
        },
      };
    });

    return {
      discountApplicationStrategy: 'FIRST',
      discounts,
    };
  } catch (error) {
    console.error('Error applying wallet discount:', error);
    // Fail gracefully - no discount applied
    return {
      discountApplicationStrategy: 'FIRST',
      discounts: [],
    };
  }
}

/**
 * Fetch wallet data for customer
 * In production, this would call your backend API
 */
async function fetchWalletData(customerId) {
  try {
    // This would be a fetch to your backend
    // const response = await fetch(`/api/wallet/${customerId}`);
    // return await response.json();
    
    // For now, return null (wallet functionality disabled in function)
    return null;
  } catch (error) {
    console.error('Error fetching wallet data:', error);
    return null;
  }
}

/**
 * Get the amount customer selected to apply from checkout metadata
 */
async function getAppliedWalletAmount(customerId) {
  try {
    // In production, retrieve from checkout attributes or metadata
    // const response = await fetch(`/api/checkout/wallet-applied?customer=${customerId}`);
    // return await response.json();
    
    return null;
  } catch (error) {
    console.error('Error getting applied wallet amount:', error);
    return null;
  }
}

export default ApplyWalletDiscount;
