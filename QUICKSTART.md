# Quick Start Guide - Shopify Wallet Management

## 1. Environment Setup

Create `.env.local`:

```bash
# Database (PostgreSQL required for production)
DATABASE_URL="postgresql://user:password@localhost:5432/wallet_dev"

# Shopify API Credentials
SHOPIFY_API_KEY="your-api-key"
SHOPIFY_API_SECRET="your-api-secret"
SHOPIFY_APP_URL="https://your-app.com"

# Encryption (generate with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
ENCRYPTION_KEY="abc123def456..." # 64 hex characters

# Optional
SCOPES="read_customers,read_orders,write_discounts"
API_VERSION="2024-10"
NODE_ENV="development"
```

## 2. Install Dependencies

```bash
npm install
```

## 3. Database Setup

```bash
# Generate Prisma client
npx prisma generate

# Create database schema
npx prisma migrate deploy

# Seed initial data (optional)
npx prisma db seed
```

## 4. Run Development Server

```bash
npm run dev
```

Visit: `https://your-dev-store.myshopify.com/admin/apps/wallet-management`

## 5. Test Webhook Flow

1. **Customer Creation**
   - Create new customer in Shopify
   - App auto-creates wallet with $0 balance

2. **Create Credit Policy**
   - POST `/api/admin/policies`
   - Set "5% cashback" on all orders

3. **Place Test Order**
   - Create order in Shopify
   - Webhook triggers `orders/paid`
   - Credit policy evaluates automatically
   - Customer receives 5% credit

4. **Verify Wallet**
   - GET `/api/admin/customers?search=customer@email.com`
   - Check wallet balance increased

5. **Test Refund**
   - Refund order in Shopify
   - Webhook triggers `orders/refunded`
   - Credits reversed

## 6. Deploy to Production

```bash
# Build app
npm run build

# Deploy via Shopify CLI
shopify app deploy

# Run migrations on production
DATABASE_URL=<prod-url> npx prisma migrate deploy
```

## Key Endpoints

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/api/admin/dashboard` | Dashboard metrics |
| GET | `/api/admin/customers` | List customers |
| POST | `/api/admin/wallet` | Credit/debit wallet |
| GET | `/api/admin/policies` | List policies |
| POST | `/api/admin/policies` | Create/update policy |

## Database Models

- **Shop** - Merchant account
- **Customer** - Customer record
- **Wallet** - Customer wallet (balance = SUM(transactions))
- **WalletTransaction** - Immutable transaction ledger
- **CreditPolicy** - Reward rules
- **WalletSettings** - Per-shop configuration

## Common Tasks

### Create Credit Policy
```bash
curl -X POST http://localhost:3000/api/admin/policies \
  -H "Content-Type: application/json" \
  -d '{
    "name": "5% Cashback",
    "conditionType": "ORDER_VALUE",
    "conditionValue": 0,
    "rewardType": "PERCENTAGE",
    "rewardValue": 5
  }'
```

### Issue Manual Credit
```bash
curl -X POST http://localhost:3000/api/admin/wallet \
  -H "Content-Type: application/json" \
  -d '{
    "action": "credit",
    "customerId": "customer-id",
    "amount": 10,
    "reason": "Manual bonus"
  }'
```

### Get Dashboard Data
```bash
curl http://localhost:3000/api/admin/dashboard
```

## Troubleshooting

### Encryption Key Error
- Must be exactly 64 hex characters (32 bytes)
- Generate with: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

### Webhook Not Triggering
- Check `WebhookRegistration` table for failed registrations
- Verify `SHOPIFY_APP_URL` is publicly accessible
- Check webhook signature validation in logs

### Wallet Balance Wrong
- Balance is calculated from transactions: `SUM(CREDIT + REFUND + ADJUSTMENT) - SUM(DEBIT + EXPIRY)`
- Check `WalletTransaction` table for orphaned transactions
- Run: `SELECT SUM(CASE WHEN type IN ('CREDIT', 'REFUND', 'ADJUSTMENT') THEN amount ELSE -amount END) FROM wallet_transaction WHERE wallet_id='...' AND deleted_at IS NULL`

### Credit Policy Not Applied
- Check `CreditPolicy.isActive = true`
- Verify `startsAt <= now() <= endsAt`
- Check `CreditPolicyLog` for usage limit exceeded
- Review policy conditions vs. order data

## Performance Tuning

### Indexes
All critical paths are indexed:
- `Shop.shopifyShopId`, `Shop.shopDomain`
- `Customer.shopId`, `Customer.shopifyCustomerId`
- `WalletTransaction.walletId`, `WalletTransaction.referenceId`
- `CreditPolicy.shopId`
- `IdempotencyKey.shopId`

### Database Connection Pool
Adjust in `DATABASE_URL` for production:
```
postgresql://user:pass@host/db?connection_limit=20
```

### Caching Strategy
- Cache shop settings (5 min TTL)
- Cache credit policies (1 min TTL)
- Don't cache wallet balance (always fresh)

## Security Checklist

- ✅ Set `ENCRYPTION_KEY` before production
- ✅ Use HTTPS only
- ✅ Enable CORS properly
- ✅ Rotate API keys quarterly
- ✅ Monitor webhook failures
- ✅ Review audit logs weekly
- ✅ Set up fraud alerts
- ✅ Enable rate limiting

## Support

See [IMPLEMENTATION_GUIDE.md](IMPLEMENTATION_GUIDE.md) for detailed documentation.
