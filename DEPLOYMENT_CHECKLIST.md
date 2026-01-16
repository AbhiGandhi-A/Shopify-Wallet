# Deployment Checklist - Shopify Wallet Management App

## ✅ Pre-Deployment Phase

### Development Environment Setup
- [ ] Clone repository
- [ ] Install Node.js 18+ (`node --version`)
- [ ] Install pnpm or npm (`npm --version`)
- [ ] Run `npm install` to install dependencies
- [ ] Generate encryption key (see [.env.example](.env.example))
- [ ] Copy `.env.example` to `.env.local`
- [ ] Update `.env.local` with local PostgreSQL credentials
- [ ] Verify PostgreSQL is running (`psql --version`)
- [ ] Create local database: `createdb shopify_wallet_dev`
- [ ] Run migrations: `npx prisma migrate deploy`
- [ ] Generate Prisma client: `npx prisma generate`
- [ ] Verify database schema: `npx prisma db push`

### Local Testing
- [ ] Start dev server: `npm run dev`
- [ ] Verify server runs without errors on `http://localhost:3000`
- [ ] Check that Prisma schema is valid: `npx prisma validate`
- [ ] Test OAuth flow (mock or test Shopify store)
- [ ] Test webhook handling (use ngrok/localhost tunneling)
- [ ] Verify database connections
- [ ] Check TypeScript compilation: `npm run build`
- [ ] Run linter: `npm run lint` (if configured)

---

## ✅ Shopify Setup Phase

### Shopify Partner Configuration
- [ ] Log in to [Shopify Partner Dashboard](https://partners.shopify.com)
- [ ] Create new app (or update existing)
- [ ] Note **API Key** and **API Secret**
- [ ] Set OAuth redirect URI to `https://[your-domain]/auth/callback`
- [ ] Request required scopes:
  - `read_customers`
  - `read_orders`
  - `write_discounts`
  - (Add others as needed)
- [ ] Enable webhook topics in settings:
  - `customers/create`
  - `orders/paid`
  - `orders/refunded`
  - `orders/cancelled`
  - `app/uninstalled`

### Webhook Configuration
- [ ] Set webhook endpoint base: `https://[your-domain]/webhooks`
- [ ] Verify each webhook path exists in codebase:
  - `POST /webhooks/customers-create` → `webhooks.customers-create.tsx`
  - `POST /webhooks/orders-paid` → `webhooks.orders-paid.tsx`
  - `POST /webhooks/orders-refunded` → `webhooks.orders-refunded.tsx`
  - `POST /webhooks/orders-cancelled` → `webhooks.orders-cancelled.tsx`
  - `POST /webhooks/app-uninstalled` → `webhooks.app-uninstalled.tsx`
- [ ] Create test store for webhook testing
- [ ] Test webhook delivery (Shopify dashboard → Webhooks → Last event)

### Extension Configuration (if using Checkout UI)
- [ ] Register checkout UI extension in Shopify Partner settings
- [ ] Verify extension configuration matches `extensions/checkout-ui/shopify.app.toml`
- [ ] Deploy extension to Shopify

---

## ✅ Production Environment Setup

### Infrastructure
- [ ] Select hosting provider (Heroku, Railway, AWS, Azure, etc.)
- [ ] Create production PostgreSQL database:
  - [ ] Database name
  - [ ] Secure username/password (20+ chars)
  - [ ] Enable SSL/TLS connections
  - [ ] Configure backups (daily minimum)
  - [ ] Set up monitoring/alerting
- [ ] Configure environment with HTTPS support
- [ ] Set up CDN for static assets (optional)
- [ ] Configure production logging/monitoring

### Environment Variables (Production)
- [ ] **DATABASE_URL** - Production PostgreSQL connection string
- [ ] **SHOPIFY_API_KEY** - From Shopify Partner Dashboard
- [ ] **SHOPIFY_API_SECRET** - From Shopify Partner Dashboard
- [ ] **SHOPIFY_APP_URL** - Production domain (https://...)
- [ ] **ENCRYPTION_KEY** - Securely generated, unique per env
- [ ] **NODE_ENV** - Set to `production`
- [ ] Verify NO secrets hardcoded in code
- [ ] Use secrets manager (AWS Secrets Manager, Heroku Config, etc.)
- [ ] Document all environment variables in runbook

### Database Deployment
- [ ] Run migrations on production: `npx prisma migrate deploy`
- [ ] Verify all tables created: `\dt` in psql
- [ ] Verify indexes exist: `\di` in psql
- [ ] Create database backup immediately after migration
- [ ] Test backup restoration process
- [ ] Configure automated backups:
  - [ ] Daily backups (minimum)
  - [ ] 30-day retention
  - [ ] Cross-region replication (production)

### Application Deployment
- [ ] Build application: `npm run build`
- [ ] Verify build output in `dist/` directory
- [ ] Deploy to production hosting
- [ ] Verify environment variables are set in production
- [ ] Start application: `npm run start` (or platform equivalent)
- [ ] Verify application starts without errors
- [ ] Check logs for startup issues
- [ ] Verify public URLs are accessible

---

## ✅ Post-Deployment Verification

### Health Checks
- [ ] Application responds to HTTP requests (status 200)
- [ ] Database connection successful
- [ ] Prisma client initialized
- [ ] OAuth endpoints accessible
- [ ] Admin dashboard loads (`/app/_index`)
- [ ] API endpoints respond with valid JSON

### Security Verification
- [ ] HTTPS enforced (redirect HTTP → HTTPS)
- [ ] Security headers present (X-Frame-Options, CSP, etc.)
- [ ] Encryption key secure (not in logs or version control)
- [ ] Database credentials not exposed
- [ ] API keys properly scoped (Shopify Partner)
- [ ] Rate limiting functional
- [ ] CORS properly configured
- [ ] Authentication required for admin routes
- [ ] RBAC enforced (role-based access control)

### Functionality Testing
- [ ] Test OAuth flow with test Shopify store
  - [ ] Create test store
  - [ ] Click "Add app"
  - [ ] Complete OAuth
  - [ ] Verify shop created in database
  - [ ] Verify admin user created
  - [ ] Verify webhooks registered
- [ ] Test webhook delivery
  - [ ] Create test customer → verify webhook handled
  - [ ] Create test order → verify credits applied
  - [ ] Refund order → verify refund processed
  - [ ] Check database for audit logs
- [ ] Test admin dashboard
  - [ ] Load dashboard
  - [ ] Verify metrics displayed
  - [ ] Test customer search
  - [ ] Test wallet operations
- [ ] Test checkout extension
  - [ ] Add extension to test store
  - [ ] View wallet in checkout
  - [ ] Toggle "Use Wallet"
  - [ ] Complete purchase with wallet credit

### Performance Testing
- [ ] Response time < 500ms for dashboard
- [ ] API endpoints respond < 200ms
- [ ] Webhook processing < 3s
- [ ] Database queries optimized (check query logs)
- [ ] No N+1 queries detected
- [ ] Proper connection pooling configured
- [ ] Load testing (simulate 100+ concurrent users)

### Monitoring & Logging Setup
- [ ] Application logging enabled (stdout/file)
- [ ] Database query logging (log slow queries)
- [ ] Error tracking configured (Sentry, DataDog, etc.)
- [ ] Performance monitoring enabled (APM)
- [ ] Webhook delivery logging
- [ ] Audit log storage verified
- [ ] Alerting configured for critical errors
- [ ] Dashboard for monitoring metrics

---

## ✅ Shopify App Store Submission

### App Listing
- [ ] Create compelling app name
- [ ] Write detailed app description (benefits, features)
- [ ] Create app icon (1200x1200 minimum)
- [ ] Take screenshots of key features (4+ recommended)
- [ ] Write clear pricing model:
  - [ ] Free tier details (if applicable)
  - [ ] Paid tier pricing
  - [ ] Billing model (per transaction, monthly, etc.)
- [ ] Privacy policy written and linked
- [ ] Terms of service written and linked
- [ ] Support contact information provided
- [ ] Documentation links provided

### Compliance & Security
- [ ] Privacy Policy covers data collection:
  - [ ] Customer data handling
  - [ ] Transaction data storage
  - [ ] Encryption methods
  - [ ] GDPR compliance
- [ ] Terms of Service covers:
  - [ ] License grant
  - [ ] Acceptable use
  - [ ] Liability limitation
- [ ] Security review completed
- [ ] No hardcoded credentials anywhere
- [ ] Rate limiting implemented
- [ ] Fraud detection enabled
- [ ] Audit logging in place

### Final Testing
- [ ] Functional testing on Shopify test store
- [ ] Test on multiple Shopify plans (Lite, Regular, etc.)
- [ ] Test on mobile devices (iOS, Android)
- [ ] Test with different currencies
- [ ] Test with different languages (if applicable)
- [ ] Performance testing on slow connections
- [ ] Error handling tested (network failures, timeouts)
- [ ] Uninstall flow verified (data cleanup)

---

## ✅ Post-Launch Phase

### Day 1 Monitoring
- [ ] Monitor error logs continuously
- [ ] Watch database for unusual queries
- [ ] Monitor webhook delivery success rate (target: >99%)
- [ ] Check payment processing (no failed transactions)
- [ ] Verify no customer complaints
- [ ] Monitor server resource usage
- [ ] Check API rate limits (not exceeded)
- [ ] Verify backups created successfully

### Week 1 Review
- [ ] Analyze usage metrics
- [ ] Review customer feedback
- [ ] Check for recurring errors
- [ ] Optimize slow queries (if found)
- [ ] Monitor infrastructure costs
- [ ] Verify security logs normal
- [ ] Test backup restoration
- [ ] Update documentation based on learnings

### Ongoing Maintenance
- [ ] Daily log review (errors, warnings)
- [ ] Weekly performance analysis
- [ ] Monthly database maintenance
  - [ ] VACUUM ANALYZE
  - [ ] Index optimization
  - [ ] Backup verification
- [ ] Quarterly security audit
- [ ] Quarterly dependency updates
  - [ ] npm packages
  - [ ] Framework updates
  - [ ] Database driver updates
- [ ] Annual penetration testing
- [ ] Annual compliance audit

---

## 🚨 Rollback Plan

### If Critical Issues Post-Deployment

1. **Immediate Actions:**
   - [ ] Disable app in Shopify Partner settings
   - [ ] Revert to previous version
   - [ ] Notify affected users
   - [ ] Preserve logs for investigation

2. **Database Recovery:**
   - [ ] Restore from latest backup
   - [ ] Run data consistency checks
   - [ ] Verify transactions not corrupted
   - [ ] Contact affected merchants if needed

3. **Investigation:**
   - [ ] Collect error logs
   - [ ] Check database state
   - [ ] Review recent code changes
   - [ ] Test fix locally before re-deploying

4. **Communication:**
   - [ ] Notify Shopify support
   - [ ] Update status page
   - [ ] Inform affected merchants
   - [ ] Provide ETA for fix

---

## 📝 Deployment Sign-Off

**Deployed By:** ____________________

**Date:** ____________________

**Environment:** ____________________

**Verification Completed:**
- [ ] All checklist items verified
- [ ] No critical issues found
- [ ] Performance baseline established
- [ ] Monitoring configured
- [ ] Team trained on operations

**Approval:**
- [ ] Product Manager: ____________________
- [ ] DevOps/Infrastructure: ____________________
- [ ] Security: ____________________

---

## 📞 Emergency Contacts

| Role | Name | Phone | Email |
|------|------|-------|-------|
| Lead Dev | | | |
| DevOps | | | |
| Shopify Support | | | |
| Database Admin | | | |

---

## 📚 Related Documentation

- [QUICKSTART.md](QUICKSTART.md) - Development setup
- [IMPLEMENTATION_GUIDE.md](IMPLEMENTATION_GUIDE.md) - Technical reference
- [.env.example](.env.example) - Configuration template
- [CHANGELOG.md](CHANGELOG.md) - Version history
