# Getting Started Checklist

## 📋 Complete Setup Checklist

### Phase 1: Prerequisites (Before Installation)

- [ ] **Node.js 18+**
  - [ ] Download from https://nodejs.org
  - [ ] Verify: `node --version` (should be v18+)
  - [ ] Verify: `npm --version`

- [ ] **PostgreSQL 13+**
  - [ ] Download from https://www.postgresql.org/download/
  - [ ] Install locally or use cloud provider
  - [ ] Verify: `psql --version`
  - [ ] Note credentials (user, password, host, port)

- [ ] **Git**
  - [ ] Download from https://git-scm.com
  - [ ] Verify: `git --version`

- [ ] **Code Editor**
  - [ ] VS Code recommended (https://code.visualstudio.com)
  - [ ] With TypeScript extension

- [ ] **Shopify Account**
  - [ ] Create at https://partners.shopify.com
  - [ ] Create Partner account
  - [ ] Create development store

---

### Phase 2: Environment Setup

- [ ] **Clone Repository**
  ```bash
  git clone <your-repo-url>
  cd wallet-management
  ```

- [ ] **Install Dependencies**
  ```bash
  npm install
  ```

- [ ] **Generate Encryption Key**
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```
  - [ ] Copy the 64-character hex string

- [ ] **Create .env.local File**
  ```bash
  cp .env.example .env.local
  ```

- [ ] **Configure Environment Variables**
  - [ ] `DATABASE_URL` - PostgreSQL connection string
  - [ ] `SHOPIFY_API_KEY` - From Partner Dashboard (optional for local dev)
  - [ ] `SHOPIFY_API_SECRET` - From Partner Dashboard (optional for local dev)
  - [ ] `SHOPIFY_APP_URL` - Local: http://localhost:3000
  - [ ] `ENCRYPTION_KEY` - Paste the generated key
  - [ ] `NODE_ENV` - Set to "development"

---

### Phase 3: Database Setup

- [ ] **Create PostgreSQL Database**
  ```bash
  createdb shopify_wallet_dev
  ```

- [ ] **Run Migrations**
  ```bash
  npx prisma migrate deploy
  ```

- [ ] **Verify Database Schema**
  ```bash
  npx prisma studio
  ```
  - [ ] Open http://localhost:5555
  - [ ] Verify all 15 models are present
  - [ ] Close after verification

- [ ] **Generate Prisma Client**
  ```bash
  npx prisma generate
  ```

---

### Phase 4: Development Server

- [ ] **Start Development Server**
  ```bash
  npm run dev
  ```

- [ ] **Verify Server Running**
  - [ ] Open http://localhost:3000
  - [ ] Should see app loading
  - [ ] Check console for errors

- [ ] **Build Verification**
  ```bash
  npm run build
  ```
  - [ ] Should complete without errors

---

### Phase 5: Local Testing

- [ ] **Database Testing**
  ```bash
  npx prisma studio
  ```
  - [ ] Browse each model
  - [ ] Verify structure is correct

- [ ] **API Testing**
  ```bash
  curl http://localhost:3000/api/admin/dashboard
  ```
  - [ ] Should return JSON (may require auth)

- [ ] **TypeScript Checking**
  ```bash
  npm run type-check
  ```
  - [ ] Should pass with no errors

---

### Phase 6: Shopify Partner Setup

- [ ] **Partner Dashboard Login**
  - [ ] Go to https://partners.shopify.com
  - [ ] Sign in with your Shopify account

- [ ] **Create App**
  - [ ] Click "Apps and integrations" → "Apps"
  - [ ] Click "Create an app"
  - [ ] Choose "Create app from template" (optional)
  - [ ] Name your app "Wallet Management"

- [ ] **Get API Credentials**
  - [ ] Go to Configuration
  - [ ] Copy **API Key**
  - [ ] Copy **API Secret**
  - [ ] Paste into .env.local:
    - [ ] `SHOPIFY_API_KEY`
    - [ ] `SHOPIFY_API_SECRET`

- [ ] **Set OAuth Redirect URI**
  - [ ] Go to Configuration → URLs
  - [ ] Set Admin URL to: `https://localhost:3000` (local)
  - [ ] Set Redirect URL to: `https://localhost:3000/auth/callback`
  - [ ] Set App homepage URL to: `https://localhost:3000`

- [ ] **Request Scopes**
  - [ ] Go to Configuration → Admin API scopes
  - [ ] Select required scopes:
    - [ ] `read_customers`
    - [ ] `read_orders`
    - [ ] `write_discounts`

- [ ] **Create Test Store**
  - [ ] Go to "Stores" (top)
  - [ ] Click "Add store"
  - [ ] Select "Development store"
  - [ ] Enter store name
  - [ ] Select password access (keep it simple for testing)
  - [ ] Click "Create development store"

---

### Phase 7: Webhook Configuration

- [ ] **For Local Testing (Optional)**
  - [ ] Install ngrok: https://ngrok.com
  - [ ] Run: `ngrok http 3000`
  - [ ] Update `SHOPIFY_APP_URL` in .env.local to ngrok URL
  - [ ] Restart dev server

- [ ] **Webhook Topics**
  - [ ] Go to Configuration → Webhooks
  - [ ] Verify 5 topics will be registered on install:
    - [ ] customers/create
    - [ ] orders/paid
    - [ ] orders/refunded
    - [ ] orders/cancelled
    - [ ] app/uninstalled

---

### Phase 8: Installation Test

- [ ] **Install App on Test Store**
  - [ ] Go to your test store admin
  - [ ] Go to Apps → Apps and sales channels
  - [ ] Search for your app name
  - [ ] Click and add to test store
  - [ ] Click "Install"
  - [ ] Authorize (approve permissions)

- [ ] **Verify Installation**
  - [ ] Check database with `npx prisma studio`
  - [ ] Verify new Shop entry created
  - [ ] Verify AdminUser created
  - [ ] Verify WebhookRegistration entries created
  - [ ] Verify WalletSettings created

- [ ] **Access Admin Dashboard**
  - [ ] In test store → Apps → Your app
  - [ ] Should see dashboard UI
  - [ ] Verify metrics display

---

### Phase 9: Functionality Testing

- [ ] **Create Test Customer**
  ```bash
  # In test store, visit Customers → Add customer
  # Or place a test order (auto-creates customer)
  ```

- [ ] **Create Test Order**
  - [ ] In test store → Orders → Create
  - [ ] Add test product
  - [ ] Check "Mark as paid"
  - [ ] Complete order

- [ ] **Verify Webhook Processing**
  - [ ] Check database for new Customer
  - [ ] Check for WalletTransaction (credit created)
  - [ ] Check AuditLog for event

- [ ] **Test Refund**
  - [ ] Refund the test order
  - [ ] Check database for reversal transaction

---

### Phase 10: Documentation Review

- [ ] **Read Core Documentation** (in order)
  1. [ ] [README.md](README.md) - 5 min overview
  2. [ ] [QUICKSTART.md](QUICKSTART.md) - 10 min setup
  3. [ ] [QUICK_REFERENCE.md](QUICK_REFERENCE.md) - 5 min reference
  4. [ ] [IMPLEMENTATION_GUIDE.md](IMPLEMENTATION_GUIDE.md) - 45 min deep dive
  5. [ ] [ARCHITECTURE.md](ARCHITECTURE.md) - 15 min system design

- [ ] **Review Key Files**
  - [ ] `prisma/schema.prisma` - Database model
  - [ ] `app/services/walletService.ts` - Wallet logic
  - [ ] `app/services/policyEngine.ts` - Policy logic
  - [ ] `app/routes/webhooks.orders-paid.tsx` - Webhook example

---

### Phase 11: Production Preparation

- [ ] **Read Deployment Guide**
  - [ ] [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md)

- [ ] **Choose Hosting Provider**
  - [ ] [ ] Heroku
  - [ ] [ ] Railway
  - [ ] [ ] AWS
  - [ ] [ ] Azure
  - [ ] [ ] Other: _____________

- [ ] **Create Production Database**
  - [ ] PostgreSQL 13+
  - [ ] Strong credentials (20+ char password)
  - [ ] Backups enabled
  - [ ] SSL/TLS enabled

- [ ] **Generate Production Encryption Key**
  - [ ] Different from development
  - [ ] Store securely (secrets manager)
  - [ ] Document rotation schedule

---

### Phase 12: Pre-Launch Checklist

- [ ] **Code Quality**
  - [ ] No console.log in production code
  - [ ] No hardcoded credentials
  - [ ] Error handling complete
  - [ ] TypeScript compilation passes

- [ ] **Security**
  - [ ] HTTPS enforced
  - [ ] Encryption key secured
  - [ ] API credentials in environment vars only
  - [ ] CORS properly configured

- [ ] **Performance**
  - [ ] Dashboard loads in < 500ms
  - [ ] API endpoints < 200ms
  - [ ] Webhooks < 3s processing
  - [ ] Database indexes created

- [ ] **Monitoring**
  - [ ] Error tracking configured
  - [ ] Logging configured
  - [ ] Performance monitoring enabled
  - [ ] Alerting configured

- [ ] **Documentation**
  - [ ] README.md updated
  - [ ] API docs complete
  - [ ] Setup guide written
  - [ ] Runbook created

---

## 📊 Verification Checklist

### Development Environment
```bash
# All should return version numbers with no errors
node --version
npm --version
psql --version
git --version
```

### Database
```bash
# Should connect and show database
psql postgresql://user:pass@host/wallet_dev -c "\dt"

# Should open UI in browser
npx prisma studio
```

### Build
```bash
# Should complete without errors
npm run build

# Should complete without errors
npm run type-check
```

### Server
```bash
# Should start on http://localhost:3000
npm run dev

# Should return 200 (or auth error for protected routes)
curl http://localhost:3000/api/admin/dashboard
```

---

## 🚀 Ready to Deploy?

Once all items above are checked:

1. **Code**: ✅ Complete & tested
2. **Database**: ✅ Migrations run
3. **Security**: ✅ Encryption configured
4. **Documentation**: ✅ Complete
5. **Tests**: ✅ Local validation passed

→ Follow [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md)

---

## 🆘 Troubleshooting Quick Links

| Issue | See |
|-------|-----|
| Database won't connect | [QUICKSTART.md](QUICKSTART.md#database) |
| Can't find encryption key | [.env.example](.env.example) |
| OAuth not working | [IMPLEMENTATION_GUIDE.md](IMPLEMENTATION_GUIDE.md) |
| Webhooks not firing | [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md) |
| Performance slow | [QUICK_REFERENCE.md](QUICK_REFERENCE.md) |

---

## ✨ Success Indicators

You'll know setup is successful when:

- ✅ Dev server runs on http://localhost:3000
- ✅ Database migrations complete without errors
- ✅ `npx prisma studio` opens database UI
- ✅ App installs on Shopify test store
- ✅ Dashboard loads with metrics
- ✅ Test order creates wallet credit
- ✅ All TypeScript files compile
- ✅ No console errors in dev tools

---

## 📞 Need Help?

1. **Setup Questions** → [QUICKSTART.md](QUICKSTART.md)
2. **Technical Questions** → [IMPLEMENTATION_GUIDE.md](IMPLEMENTATION_GUIDE.md)
3. **Deployment Questions** → [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md)
4. **Architecture Questions** → [ARCHITECTURE.md](ARCHITECTURE.md)
5. **Quick Reference** → [QUICK_REFERENCE.md](QUICK_REFERENCE.md)

---

**Estimated Total Time:** 2-3 hours for first-time setup

**Date Completed:** _______________

**Notes:** 
```
_____________________________________________
_____________________________________________
_____________________________________________
```

**Signed by:** _______________
