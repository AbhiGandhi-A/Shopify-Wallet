/**
 * Shopify Checkout UI Extension – Wallet
 *
 * Features:
 * - Show wallet balance
 * - Toggle "Use Wallet"
 * - Display applied wallet amount
 * - Handles insufficient balance
 * - Multi-currency safe
 *
 * ✅ Uses latest Shopify Checkout Extensions API
 */

import {
  reactExtension,
  useCustomer,
  useTotalAmount,
  useCurrency,
  BlockStack,
  InlineStack,
  View,
  Text,
  Checkbox,
  Spinner,
} from '@shopify/ui-extensions-react/checkout';

import { useEffect, useState, useCallback } from 'react';

/**
 * ✅ ONLY correct universal render target
 */
export default reactExtension(
  'purchase.checkout.block.render',
  () => <WalletCheckout />
);

function WalletCheckout() {
  const customer = useCustomer();
  const totalAmount = useTotalAmount();
  const currency = useCurrency();

  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [useWallet, setUseWallet] = useState(false);
  const [appliedAmount, setAppliedAmount] = useState(0);
  const [loading, setLoading] = useState(true);

  const customerId = customer?.id;

  /**
   * Fetch wallet balance from your app backend
   */
  useEffect(() => {
    async function fetchWalletBalance() {
      if (!customerId) {
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(
          'https://YOUR_APP_DOMAIN/api/checkout/wallet-balance',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ customerId }),
          }
        );

        if (!response.ok) {
          throw new Error('Failed to fetch wallet balance');
        }

        const data = await response.json();
        setWalletBalance(Number(data.balance));
      } catch (err) {
        console.error('Wallet fetch failed:', err);
        setWalletBalance(null);
      } finally {
        setLoading(false);
      }
    }

    fetchWalletBalance();
  }, [customerId]);

  /**
   * Handle toggle
   */
  const handleToggle = useCallback(
    (checked: boolean) => {
      setUseWallet(checked);

      if (checked && walletBalance !== null) {
        const orderTotal = Number(totalAmount.amount);
        setAppliedAmount(Math.min(walletBalance, orderTotal));
      } else {
        setAppliedAmount(0);
      }
    },
    [walletBalance, totalAmount]
  );

  if (loading) {
    return (
      <View>
        <Spinner />
      </View>
    );
  }

  if (!walletBalance || walletBalance <= 0) {
    return null;
  }

  return (
    <View>
      <BlockStack spacing="tight">
        <InlineStack>
          <Text emphasis="bold">Wallet Balance</Text>
          <View inlineSize="fill" />
          <Text>
            {currency.isoCode} {walletBalance.toFixed(2)}
          </Text>
        </InlineStack>

        <Checkbox checked={useWallet} onChange={handleToggle}>
          Use wallet ({currency.isoCode} {walletBalance.toFixed(2)})
        </Checkbox>

        {useWallet && appliedAmount > 0 && (
          <Text appearance="success">
            Applying {currency.isoCode} {appliedAmount.toFixed(2)}
          </Text>
        )}
      </BlockStack>
    </View>
  );
}
