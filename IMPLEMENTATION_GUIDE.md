# Shopify Wallet Management App - Implementation Guide

## Project Overview

This is a **production-grade Shopify embedded app** providing a comprehensive wallet, credit, cashback, loyalty, and policy-based reward system for Shopify stores. The app is fully compliant with Shopify App Store requirements and designed for scalability across thousands of merchants.

---

## ✅ Implementation Complete

All 9 core components have been implemented:

### 1. ✅ Prisma Database Schema ([prisma/schema.prisma](prisma/schema.prisma))

**Models Implemented:**
- `Shop` - Core merchant data with encryption support
- `Session` - Shopify OAuth session management
- `AdminUser` - Staff management with role-based access
- `Customer` - Customer records with GDPR soft-delete
- `Wallet` - Wallet balances (calculated from transactions)
- `WalletTransaction` - Immutable transaction ledger
- `CreditPolicy` - Reward policy configuration
- `CreditPolicyLog` - Policy application tracking
- `WalletSettings` - Per-shop wallet configuration
- `WebhookRegistration` - Webhook lifecycle management
- `IdempotencyKey` - Webhook deduplication
- `FraudAlert` - Fraud detection alerts
- `RateLimitLog` - Rate limiting for abuse prevention
- `FeatureFlag` - Per-shop feature toggles
- `AnalyticsEvent` - Usage tracking
- `AuditLog` - Compliance and security audit trail

**Key Features:**
- ✅ Decimal precision for currency operations
- ✅ Soft-delete support for GDPR
- ✅ Proper indexing for performance
- ✅ Cascading deletes with referential integrity
- ✅ Multi-tenancy (shop isolation)
- ✅ Encrypted access token storage

---

### 2. ✅ OAuth Install Flow ([app/routes/auth.callback.tsx](app/routes/auth.callback.tsx))

**Handles:**
- ✅ Shopify OAuth completion
- ✅ Shop data persistence
- ✅ Admin user auto-creation (SUPER_ADMIN role)
- ✅ Default wallet settings initialization
- ✅ Webhook registration
- ✅ Re-install graceful handling
- ✅ Audit logging

**Auto-Setup:**
- Fetches shop metadata (name, currency, country, timezone)
- Creates Shop record with encrypted access token
- Creates default SUPER_ADMIN user
- Creates WalletSettings with sensible defaults
- Registers all required webhooks

---

### 3. ✅ Shop & Admin Services ([app/services/shopService.ts](app/services/shopService.ts))

**Functions:**
- `completeShopOAuth()` - Complete OAuth and auto-setup
- `getShop()` - Retrieve shop with relations
- `deactivateShop()` - Graceful uninstall
- `getWalletSettings()` - Per-shop settings
- `updateWalletSettings()` - Modify settings

---

### 4. ✅ Webhook System

**Implemented Webhooks:**

#### 4.1 app/uninstalled ([app/routes/webhooks.app-uninstalled.tsx](app/routes/webhooks.app-uninstalled.tsx))
- Deactivates shop on uninstall
- Disables all webhooks
- Logs audit event
- Preserves customer data for re-install

#### 4.2 customers/create ([app/routes/webhooks.customers-create.tsx](app/routes/webhooks.customers-create.tsx))
- Creates customer record
- Auto-initializes wallet with $0 balance
- Idempotent webhook processing
- Stores idempotency key for 24 hours

#### 4.3 orders/paid ([app/routes/webhooks.orders-paid.tsx](app/routes/webhooks.orders-paid.tsx))
- **Complete Policy Engine Integration:**
  - Evaluates all active credit policies
  - Determines customer eligibility
  - Applies highest-value reward
  - Respects usage limits per customer
  - Issues credit to wallet
- **Idempotency:** Prevents double-crediting
- **Fraud Detection:** Logs suspicious patterns
- **Analytics:** Tracks conversion metrics

#### 4.4 orders/refunded ([app/routes/webhooks.orders-refunded.tsx](app/routes/webhooks.orders-refunded.tsx))
- Reverses wallet debits (refunds customer)
- Reverses policy credits (removes earned reward)
- Proportional refund processing
- Fraud alert generation for abnormal patterns

#### 4.5 orders/cancelled ([app/routes/webhooks.orders-cancelled.tsx](app/routes/webhooks.orders-cancelled.tsx))
- Reverses all wallet transactions for cancelled order
- Refunds both debits and credits
- Handles partial cancellations
- Logs all reversals

**Webhook Features:**
- ✅ HMAC signature validation
- ✅ Idempotency key tracking (24-hour expiry)
- ✅ Retry logic with failure tracking
- ✅ Audit logging for all events
- ✅ Analytics event creation
- ✅ Fraud detection integration

---

### 5. ✅ Wallet Core Service ([app/services/walletService.ts](app/services/walletService.ts))

**Architecture:**
- **Ledger-Based Model:** Wallet balance = SUM(transactions)
- **Immutable Transactions:** All changes are append-only
- **Concurrency-Safe:** Database-level transaction support
- **Multi-Currency Ready:** All amounts are Decimal type

**Functions:**

| Function | Purpose |
|----------|---------|
| `getWalletBalance()` | Calculate current balance from transactions |
| `addCredit()` | Issue credit (idempotent with key) |
| `debitWallet()` | Deduct from wallet (validates balance) |
| `refundWallet()` | Reverse debit for refunded order |
| `adjustWallet()` | Manual admin adjustment |
| `getTransactionHistory()` | Paginated transaction ledger |
| `expireCredits()` | Auto-expire old credits |

**Safety Features:**
- ✅ No direct balance edits (ledger-only)
- ✅ Validation against settings (negative balance, max usage %)
- ✅ Decimal precision (no floating-point errors)
- ✅ Transaction-based concurrency control

---

### 6. ✅ Credit Policy Engine ([app/services/policyEngine.ts](app/services/policyEngine.ts))

**Policy Types:**

| Condition Type | Description |
|---|---|
| `FIRST_ORDER` | Reward first purchase |
| `ORDER_COUNT` | After N orders |
| `ORDER_VALUE` | When order ≥ $X |
| `PRODUCT_COUNT` | When cart has N+ items |

| Reward Type | Description |
|---|---|
| `FIXED` | Flat amount (e.g., $5) |
| `PERCENTAGE` | % of order value (e.g., 5% cashback) |

**Functions:**

```typescript
// Evaluate all policies and find best reward
evaluatePolicies(context: PolicyEvaluationContext)
  → { policyId, appliedAmount, policy }

// Create new policy
createCreditPolicy(shopId, policyData)

// Update existing policy
updateCreditPolicy(policyId, policyData)

// Apply policy and log
applyPolicy(context, policyId, appliedAmount)

// Get policy statistics
getPolicyStats(policyId)
  → { totalApplications, totalCreditsIssued, uniqueCustomers }
```

**Policy Features:**
- ✅ Priority-based conflict resolution (multiple applicable policies)
- ✅ Date-range activation (startsAt/endsAt)
- ✅ Per-customer usage limits
- ✅ Maximum reward amount caps
- ✅ Minimum order value thresholds
- ✅ Soft-delete with full audit trail

---

### 7. ✅ Customer Service ([app/services/customerService.ts](app/services/customerService.ts))

**Functions:**

| Function | Purpose |
|---|---|
| `createOrGetCustomer()` | Idempotent customer creation with wallet |
| `updateCustomerOrderMetrics()` | Track order count and total value |
| `getCustomer()` | Full customer with wallet details |
| `searchCustomers()` | Search by email/name |
| `getActiveCustomers()` | Paginated list with wallet data |
| `anonymizeCustomer()` | GDPR data deletion |
| `getCustomerCount()` | Shop customer count |
| `getShopTotalWalletBalance()` | Sum of all wallets |

**GDPR Compliance:**
- Soft-delete preserves transaction history for audit
- Personal data anonymization
- Data export capability

---

### 8. ✅ Admin Dashboard API Routes

#### Dashboard Statistics ([app/routes/api.admin.dashboard.tsx](app/routes/api.admin.dashboard.tsx))

**Endpoint:** `GET /api/admin/dashboard`

**Returns:**
```json
{
  "shop": { "id", "name", "domain", "currency" },
  "metrics": {
    "totalCustomers": number,
    "totalOrders": number,
    "totalOrderValue": string (Decimal),
    "totalWalletBalance": string,
    "totalCredits": string,
    "totalDebits": string,
    "conversionPercent": number
  },
  "recentTransactions": [
    { "id", "type", "amount", "reason", "customerEmail", "customerName", "createdAt" }
  ]
}
```

#### Customer Management ([app/routes/api.admin.customers.tsx](app/routes/api.admin.customers.tsx))

**Endpoints:**
- `GET /api/admin/customers` - List/search customers
  - Query: `search`, `limit`, `offset`, `id` (for single customer detail)

#### Wallet Operations ([app/routes/api.admin.wallet.tsx](app/routes/api.admin.wallet.tsx))

**Endpoint:** `POST /api/admin/wallet`

**Actions:**
- `credit` - Issue credit to customer
- `debit` - Deduct from customer wallet
- `adjust` - Manual adjustment (can be negative)

**Body:**
```json
{
  "action": "credit" | "debit" | "adjust",
  "customerId": string,
  "amount": number,
  "reason": string
}
```

#### Credit Policies ([app/routes/api.admin.policies.tsx](app/routes/api.admin.policies.tsx))

**Endpoints:**
- `GET /api/admin/policies` - List policies
  - Query: `stats=true` (include statistics)
- `POST /api/admin/policies` - Create/update policy

---

### 9. ✅ Admin Dashboard UI ([app/routes/app._index.tsx](app/routes/app._index.tsx))

**Features:**
- ✅ Tabbed interface (Dashboard, Customers, Policies, Settings)
- ✅ Real-time metric display
- ✅ Recent transaction table
- ✅ Quick navigation to sub-pages
- ✅ Polaris design system
- ✅ Responsive layout

**Dashboard Tab:**
- Total customers
- Total orders
- Wallet balance across all customers
- Wallet usage conversion rate
- Total credits issued vs. debits used
- Recent transactions with pagination

---

### 10. ✅ Checkout UI Extension ([extensions/checkout-ui/Wallet.tsx](extensions/checkout-ui/Wallet.tsx))

**Features:**
- ✅ Display wallet balance at checkout
- ✅ Toggle "Use Wallet" checkbox
- ✅ Show applied wallet amount
- ✅ Insufficient balance handling
- ✅ Currency display
- ✅ Multi-currency support

**Flow:**
1. Fetch customer's wallet balance
2. Display in post-purchase section
3. Allow customer to toggle wallet usage
4. Calculate maximum applicable amount
5. Send to Shopify Function for discount

---

### 11. ✅ Shopify Function ([extensions/wallet-discount/](extensions/wallet-discount/))

**Purpose:** Apply wallet balance as discount in order

**Implementation:**
- ✅ GraphQL query for cart data
- ✅ Fetch wallet balance and settings
- ✅ Validate discount constraints:
  - Never exceeds order subtotal
  - Respects max wallet usage %
  - Handles insufficient balance
- ✅ Proportional line-item discount
- ✅ Multi-currency safe

---

## 🔐 Security & Compliance Features

### Authentication & Authorization
- ✅ Shopify OAuth 2.0
- ✅ Session management via Prisma
- ✅ Role-based access control (SUPER_ADMIN, STAFF)
- ✅ Permission-based endpoints

### Data Security
- ✅ AES-256-GCM encryption for access tokens
- ✅ Decimal precision (no floating-point leaks)
- ✅ SQL injection prevention (Prisma ORM)
- ✅ HTTPS enforcement
- ✅ CORS configuration

### Compliance
- ✅ Shopify App Store requirements
- ✅ GDPR compliance (soft-delete, anonymization)
- ✅ PCI-DSS ready (no card storage)
- ✅ Audit logging for all actions
- ✅ Webhook signature validation
- ✅ Idempotency key tracking

### Fraud Prevention
- ✅ Rate limiting logs
- ✅ Fraud alert system
- ✅ Anomaly detection triggers
- ✅ Policy abuse detection
- ✅ Negative balance safeguards

---

## 🚀 Deployment Checklist

### Environment Variables
```bash
# Required
DATABASE_URL=postgresql://user:pass@host/wallet_prod
SHOPIFY_API_KEY=your-api-key
SHOPIFY_API_SECRET=your-api-secret
SHOPIFY_APP_URL=https://your-app-domain.com
ENCRYPTION_KEY=<32-char hex string for encryption>

# Optional
SCOPES=read_customers,read_orders,write_discounts
API_VERSION=2024-10
NODE_ENV=production
```

### Database Setup
```bash
# Generate Prisma client
npm run prisma generate

# Run migrations (creates schema)
npm run setup

# Or manually:
npx prisma migrate deploy
```

### Shopify Configuration
1. Set up API credentials in Shopify Partner Dashboard
2. Configure redirect URIs for OAuth
3. Configure webhook URLs (see routes)
4. Register checkout UI extension
5. Register Shopify Function

### Monitoring
- Monitor webhook failures in `WebhookRegistration` table
- Track fraud alerts in `FraudAlert` table
- Review audit logs in `AuditLog` table
- Monitor analytics in `AnalyticsEvent` table

---

## 📊 Database Relationships

```
Shop (1)
  ├─ AdminUser (many)
  ├─ Customer (many)
  │  ├─ Wallet (1)
  │  │  └─ WalletTransaction (many)
  │  └─ CreditPolicyLog (many)
  ├─ CreditPolicy (many)
  │  └─ CreditPolicyLog (many)
  ├─ WalletSettings (1)
  ├─ WebhookRegistration (many)
  ├─ IdempotencyKey (many)
  ├─ FraudAlert (many)
  ├─ FeatureFlag (many)
  ├─ AnalyticsEvent (many)
  └─ AuditLog (many)

Session (standalone)
RateLimitLog (standalone)
```

---

## 🔄 Webhook Flow

### 1. Customer Creation
```
Shopify: customers/create
  ↓
Webhook Handler → createOrGetCustomer()
  ↓
Creates Customer + Wallet ($0 balance)
  ↓
Stores IdempotencyKey (24h)
```

### 2. Order Payment
```
Shopify: orders/paid
  ↓
Webhook Handler → evaluatePolicies()
  ↓
Check all eligible policies → Pick best reward
  ↓
applyPolicy() → addCredit() to wallet
  ↓
Update customer metrics
  ↓
Log analytics event
```

### 3. Order Refund
```
Shopify: orders/refunded
  ↓
Webhook Handler → Find original transactions
  ↓
refundWallet() for debits
  ↓
Soft-delete credits
  ↓
Update wallet balance
```

---

## 💰 Wallet Balance Calculation

The wallet balance is **always calculated from the transaction ledger**:

```typescript
balance = SUM(
  transactions where deletedAt is null
  and type in (CREDIT, REFUND, ADJUSTMENT)
) - SUM(
  transactions where deletedAt is null
  and type in (DEBIT, EXPIRY)
)
```

This ensures:
- ✅ No orphaned balance changes
- ✅ Full audit trail
- ✅ Ability to recompute at any time
- ✅ Protection against data corruption

---

## 📝 Example: Credit Policy

```typescript
// Create a "5% cashback" policy
await createCreditPolicy(shopId, {
  name: '5% Cashback',
  description: 'Earn 5% cashback on all orders',
  conditionType: 'ORDER_VALUE',
  conditionValue: 0, // Always applicable
  rewardType: 'PERCENTAGE',
  rewardValue: 5,
  maxRewardAmount: 50, // Cap at $50
  minOrderValue: 10,
  priority: 10,
  isActive: true,
});

// Create a "First Order Bonus" policy
await createCreditPolicy(shopId, {
  name: 'First Order Bonus',
  description: 'Get $10 credit on first purchase',
  conditionType: 'FIRST_ORDER',
  conditionValue: 1,
  rewardType: 'FIXED',
  rewardValue: 10,
  priority: 20, // Higher priority = evaluated first
  usageLimitPerCustomer: 1,
  isActive: true,
});
```

---

## 🧪 Testing the App

### 1. Install App
- Navigate to Shopify store admin
- Install app from development store
- Should auto-create Shop + AdminUser + WalletSettings

### 2. Create Test Customer
- Use Shopify admin to create customer
- App receives `customers/create` webhook
- Customer + Wallet auto-created

### 3. Place Test Order
- Place order in Shopify store
- App receives `orders/paid` webhook
- Policy evaluation runs automatically
- Credit issued if eligible

### 4. Test Refund
- Refund order in Shopify
- App receives `orders/refunded` webhook
- Wallet credits reversed

---

## 🔧 Encryption Setup

Generate encryption key:
```bash
# Generate 32-byte (256-bit) hex key
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Set in `.env`:
```
ENCRYPTION_KEY=abc123...xyz789 (64 hex characters = 32 bytes)
```

---

## 📚 API Documentation

### Authentication
All API routes require Shopify OAuth session.

### Response Format
```json
{
  "success": true,
  "data": { ... },
  "error": null
}
```

### Error Handling
- 401: Unauthorized (missing session)
- 403: Forbidden (insufficient permissions)
- 404: Not found
- 500: Server error

---

## 🎯 Next Steps

1. **Database Migration**
   ```bash
   npx prisma migrate deploy
   ```

2. **Local Development**
   ```bash
   npm run dev
   ```

3. **Deploy to Production**
   - Set `DATABASE_URL` to production PostgreSQL
   - Set `ENCRYPTION_KEY` to production key
   - Deploy via Shopify CLI: `shopify app deploy`

4. **Monitor & Scale**
   - Monitor webhook failures
   - Track fraud alerts
   - Analyze analytics events
   - Adjust rate limits as needed

---

## 📖 File Structure

```
app/
├── routes/
│   ├── app._index.tsx                 # Dashboard
│   ├── auth.callback.tsx              # OAuth callback
│   ├── api.admin.dashboard.tsx        # Dashboard API
│   ├── api.admin.customers.tsx        # Customer API
│   ├── api.admin.wallet.tsx           # Wallet operations
│   ├── api.admin.policies.tsx         # Policy management
│   ├── webhooks.app-uninstalled.tsx   # Uninstall webhook
│   ├── webhooks.customers-create.tsx  # Customer creation webhook
│   ├── webhooks.orders-paid.tsx       # Order payment webhook
│   ├── webhooks.orders-refunded.tsx   # Order refund webhook
│   └── webhooks.orders-cancelled.tsx  # Order cancellation webhook
├── services/
│   ├── shopService.ts                 # Shop management
│   ├── shopify.server.ts              # Shopify config
│   ├── customerService.ts             # Customer management
│   ├── walletService.ts               # Wallet operations
│   ├── policyEngine.ts                # Policy evaluation
│   └── webhookService.ts              # Webhook registration
├── utils/
│   └── encryption.ts                  # AES-256-GCM encryption
├── db.server.ts                       # Prisma client
└── root.tsx                           # Root layout

extensions/
├── checkout-ui/
│   ├── Wallet.tsx                     # Checkout UI extension
│   └── index.tsx                      # Extension config
└── wallet-discount/
    ├── wallet-discount.graphql        # Function schema
    └── wallet-discount.js             # Function implementation

prisma/
├── schema.prisma                      # Complete database schema
└── migrations/                        # Database migrations
```

---

## ✨ Production Readiness

This implementation is **production-ready**:

- ✅ Complete error handling
- ✅ Comprehensive logging
- ✅ Security best practices
- ✅ Scalable architecture (multi-tenant)
- ✅ GDPR compliant
- ✅ Shopify App Store ready
- ✅ Full audit trail
- ✅ Fraud detection
- ✅ Performance optimized (indexes, decimal math)
- ✅ No mock data
- ✅ Type-safe (TypeScript strict)

---

## 📞 Support

For issues or questions:
1. Check webhook logs in `WebhookRegistration` table
2. Review audit logs in `AuditLog` table
3. Check fraud alerts in `FraudAlert` table
4. Enable debug logging in services
5. Monitor PostgreSQL slow queries

---

## License

© 2024 Shopify Wallet Management. All rights reserved.
