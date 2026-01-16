# Project Architecture Overview

## 🏗️ Complete System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    SHOPIFY WALLET MANAGEMENT APP                │
│                      (Production-Ready v1.0)                    │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                      SHOPIFY PARTNERS                           │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │  OAuth 2.0   │  │   REST API   │  │  Webhooks    │          │
│  │              │  │              │  │              │          │
│  │ - Store ID   │  │ - Customers  │  │ - Customers  │          │
│  │ - Token      │  │ - Orders     │  │ - Orders     │          │
│  │ - Scopes     │  │ - Products   │  │ - Refunds    │          │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘          │
└─────────┼──────────────────┼──────────────────┼─────────────────┘
          │                  │                  │
          │ 1. OAuth Flow    │                  │ 3. Webhook Events
          │                  │                  │
          ▼                  ▼                  ▼
┌──────────────────────────────────────────────────────────────────┐
│                   REACT ROUTER BACKEND (Node.js)               │
│                                                                 │
│  ┌────────────────────────────────────────────────────────┐   │
│  │              ROUTE HANDLERS (TypeScript)               │   │
│  │                                                        │   │
│  │  ┌──────────────┐  ┌────────────────────────────┐     │   │
│  │  │  OAuth Route │  │   Webhook Handlers (5)     │     │   │
│  │  │              │  │                            │     │   │
│  │  │ auth.callback│  │ - app-uninstalled          │     │   │
│  │  │              │  │ - customers-create         │     │   │
│  │  │ → shop setup │  │ - orders-paid (policy ► credit)│   │
│  │  │ → webhooks   │  │ - orders-refunded (reversal)   │   │
│  │  │ → audit log  │  │ - orders-cancelled (reversal)  │   │
│  │  └──────────────┘  └────────────────────────────┘     │   │
│  │                                                        │   │
│  │  ┌────────────────────────────────────────────┐       │   │
│  │  │        Admin API Routes (4)                │       │   │
│  │  │                                            │       │   │
│  │  │ - GET /api/admin/dashboard (metrics)      │       │   │
│  │  │ - GET /api/admin/customers (search)       │       │   │
│  │  │ - POST /api/admin/wallet (credit/debit)   │       │   │
│  │  │ - GET/POST /api/admin/policies (mgmt)     │       │   │
│  │  └────────────────────────────────────────────┘       │   │
│  │                                                        │   │
│  │  ┌────────────────────────────────────────────┐       │   │
│  │  │      Dashboard UI Route (React)            │       │   │
│  │  │                                            │       │   │
│  │  │  app._index.tsx                            │       │   │
│  │  │  ├── Dashboard Tab (metrics)               │       │   │
│  │  │  ├── Customers Tab (search, detail)        │       │   │
│  │  │  ├── Policies Tab (CRUD)                   │       │   │
│  │  │  └── Settings Tab (configuration)          │       │   │
│  │  └────────────────────────────────────────────┘       │   │
│  └────────────────────────────────────────────────────────┘   │
│                           │                                    │
│                           ▼                                    │
│  ┌────────────────────────────────────────────────────────┐   │
│  │          SERVICE LAYER (Business Logic)               │   │
│  │                                                        │   │
│  │  ┌──────────┐  ┌───────────┐  ┌────────────────┐     │   │
│  │  │   Shop   │  │  Customer │  │  Wallet        │     │   │
│  │  │ Service  │  │ Service   │  │ Service        │     │   │
│  │  │          │  │           │  │                │     │   │
│  │  │ • OAuth  │  │ • Get/Set │  │ • addCredit    │     │   │
│  │  │ • Setup  │  │ • Search  │  │ • debitWallet  │     │   │
│  │  │ • Config │  │ • Detail  │  │ • refundWallet │     │   │
│  │  └──────────┘  │ • Anonym. │  │ • getBalance   │     │   │
│  │                └───────────┘  └────────────────┘     │   │
│  │                                                        │   │
│  │  ┌──────────────────┐  ┌───────────────────────┐     │   │
│  │  │ Policy Engine    │  │ Webhook Service       │     │   │
│  │  │                  │  │                       │     │   │
│  │  │ • Evaluate       │  │ • Register            │     │   │
│  │  │ • Apply          │  │ • Validate (HMAC)     │     │   │
│  │  │ • Track usage    │  │ • Status              │     │   │
│  │  │                  │  │                       │     │   │
│  │  │ Conditions:      │  │ 5 Topics:             │     │   │
│  │  │ - FIRST_ORDER    │  │ • customers/create    │     │   │
│  │  │ - ORDER_COUNT    │  │ • orders/paid         │     │   │
│  │  │ - ORDER_VALUE    │  │ • orders/refunded     │     │   │
│  │  │ - PRODUCT_COUNT  │  │ • orders/cancelled    │     │   │
│  │  │                  │  │ • app/uninstalled     │     │   │
│  │  │ Rewards:         │  └───────────────────────┘     │   │
│  │  │ - FIXED ($)      │                                │   │
│  │  │ - PERCENTAGE (%) │                                │   │
│  │  └──────────────────┘                                │   │
│  │                                                        │   │
│  │  ┌─────────────────────────────────────────────┐     │   │
│  │  │  Encryption Service (app/utils)            │     │   │
│  │  │                                             │     │   │
│  │  │  • AES-256-GCM encryption/decryption       │     │   │
│  │  │  • For access token storage                │     │   │
│  │  │  • IV + authTag + ciphertext               │     │   │
│  │  └─────────────────────────────────────────────┘     │   │
│  └────────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────────┘
                           │
                           ▼
┌──────────────────────────────────────────────────────────────────┐
│                    PRISMA ORM + DATABASE                         │
│                     (PostgreSQL Backend)                         │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │               15 Data Models                             │   │
│  │                                                          │   │
│  │  Core:              Wallet:          Support:           │   │
│  │  • Shop             • Wallet          • IdempotencyKey  │   │
│  │  • Session          • WalletTx        • FraudAlert      │   │
│  │  • AdminUser        • CreditPolicy    • RateLimitLog    │   │
│  │  • Customer         • PolicyLog       • AnalyticsEvent  │   │
│  │  • WalletSettings   • Config          • AuditLog        │   │
│  │                                                          │   │
│  │  Features:                                              │   │
│  │  ✓ Relationships & constraints                          │   │
│  │  ✓ Indexes for performance                              │   │
│  │  ✓ Decimal precision for currency                       │   │
│  │  ✓ Soft-delete support (GDPR)                           │   │
│  │  ✓ Encryption support                                   │   │
│  │  ✓ Audit trail (timestamps)                             │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │            Database Features                            │   │
│  │                                                          │   │
│  │  • Wallet Ledger:  Immutable transactions               │   │
│  │  • Multi-Tenant:   Shop isolation via shopId            │   │
│  │  • Idempotency:    Webhook deduplication keys           │   │
│  │  • Soft Deletes:   Audit trail preservation            │   │
│  │  • Decimal Math:   No float errors                      │   │
│  │  • GDPR Ready:     Customer anonymization               │   │
│  │  • Constraints:    Data integrity                       │   │
│  │  • Indexes:        Query performance                    │   │
│  └──────────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────────┘
                           │
                           ▼
┌──────────────────────────────────────────────────────────────────┐
│                    SHOPIFY EXTENSIONS                            │
│                                                                 │
│  ┌──────────────────────┐  ┌──────────────────────────────┐    │
│  │  Checkout Extension  │  │  Discount Function          │    │
│  │  (Customer View)     │  │  (Automatic Application)    │    │
│  │                      │  │                              │    │
│  │  extensions/         │  │  extensions/                │    │
│  │  checkout-ui/        │  │  wallet-discount/           │    │
│  │                      │  │                              │    │
│  │  Wallet.tsx:         │  │  wallet-discount.graphql:   │    │
│  │  • Display balance   │  │  • Cart query schema        │    │
│  │  • Toggle "Use"      │  │  • Customer data            │    │
│  │  • Amount calc       │  │                              │    │
│  │  • Validation        │  │  wallet-discount.js:        │    │
│  │  • Multi-currency    │  │  • Apply discount logic     │    │
│  │  • Error handling    │  │  • Proportional split       │    │
│  │                      │  │  • Constraint validation    │    │
│  │  Uses:               │  │                              │    │
│  │  • /api/checkout/    │  │  Uses:                       │    │
│  │    wallet-balance    │  │  • Shop settings API        │    │
│  │  • /api/checkout/    │  │  • Wallet balance API       │    │
│  │    apply-wallet      │  │  • Discount calculation     │    │
│  └──────────────────────┘  └──────────────────────────────┘    │
│                                                                 │
│  Customer Journey:                                             │
│  1. View wallet balance at checkout (Extension)               │
│  2. Toggle "Use Wallet" checkbox                              │
│  3. System calls Discount Function                            │
│  4. Discount applied proportionally to cart                   │
│  5. Order processed with wallet deduction                     │
│  6. Webhook triggers to reverse/confirm                       │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│                     ADMIN DASHBOARD UI                           │
│                    (React Router + Polaris)                      │
│                                                                 │
│  app._index.tsx                                                 │
│                                                                 │
│  ┌─────────────────────────────────────────────────────┐        │
│  │  Dashboard  │ Customers  │ Policies  │ Settings     │        │
│  ├─────────────────────────────────────────────────────┤        │
│  │                                                     │        │
│  │  Metric Cards:                                      │        │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌────────┐│        │
│  │  │Customers │ │ Orders   │ │ Balance  │ │Usage % ││        │
│  │  │   1,234  │ │  5,678   │ │$123,456  │ │  65%   ││        │
│  │  └──────────┘ └──────────┘ └──────────┘ └────────┘│        │
│  │                                                     │        │
│  │  Credit/Debit Summary:                              │        │
│  │  ┌────────────────────────────────────────────┐    │        │
│  │  │ Total Credits Issued: $45,678               │    │        │
│  │  │ Total Debits Applied: $23,456               │    │        │
│  │  │ Avg Credit Per Customer: $37.12             │    │        │
│  │  └────────────────────────────────────────────┘    │        │
│  │                                                     │        │
│  │  Recent Transactions Table:                        │        │
│  │  ┌────────────────────────────────────────────┐    │        │
│  │  │ Type    │ Amount  │ Customer   │ Date     │    │        │
│  │  ├────────────────────────────────────────────┤    │        │
│  │  │ CREDIT  │  +$10   │ John Doe   │ Today    │    │        │
│  │  │ DEBIT   │  -$5    │ Jane Smith │ Today    │    │        │
│  │  │ REFUND  │  +$25   │ Bob Jones  │ Yestday  │    │        │
│  │  └────────────────────────────────────────────┘    │        │
│  │                                                     │        │
│  └─────────────────────────────────────────────────────┘        │
│                                                                 │
│  Customers Tab:                                                 │
│  • Search by email/name                                         │
│  • View customer details                                        │
│  • See wallet balance and history                              │
│  • Manual credit/debit operations                              │
│                                                                 │
│  Policies Tab:                                                  │
│  • Create new reward policies                                   │
│  • View existing policies                                       │
│  • Edit policy conditions and rewards                           │
│  • Delete inactive policies                                     │
│  • View policy usage statistics                                 │
│                                                                 │
│  Settings Tab:                                                  │
│  • Enable/disable wallet system                                │
│  • Configure wallet settings                                    │
│  • View merchant configuration                                  │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│                    SECURITY LAYER                                │
│                                                                 │
│  ✓ OAuth 2.0 (Shopify)       ✓ Role-Based Access Control      │
│  ✓ AES-256-GCM Encryption    ✓ HMAC Signature Validation      │
│  ✓ TLS/HTTPS (Production)    ✓ Rate Limiting                  │
│  ✓ Input Validation          ✓ Fraud Detection               │
│  ✓ SQL Injection Prevention  ✓ Idempotency Keys             │
│  ✓ GDPR Compliance           ✓ Audit Logging                │
│                                                                 │
│  Roles:                                                         │
│  • SUPER_ADMIN - Full access                                   │
│  • MANAGER - Customer & policy mgmt                             │
│  • VIEWER - Read-only access                                   │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│                    DATA FLOW: ORDER TO CREDIT                    │
│                                                                 │
│  1. Customer creates order → Shopify                            │
│  2. Order paid → Webhook fired                                  │
│  3. Webhook handler receives event                              │
│  4. Validate HMAC signature                                     │
│  5. Check idempotency key                                       │
│  6. Get/create customer                                         │
│  7. Evaluate eligible policies                                  │
│  8. Calculate best reward                                        │
│  9. Create credit transaction (ledger)                          │
│  10. Update wallet balance                                      │
│  11. Log audit event                                            │
│  12. Create analytics event                                     │
│  13. Store idempotency key                                      │
│  14. Return 200 OK to Shopify                                   │
│  15. At checkout, customer can use wallet                       │
│  16. Discount function applies credit                           │
│  17. Wallet debit recorded                                      │
│  18. Final order confirmation                                   │
│                                                                 │
│  Result: Customer has credit in wallet for future purchases     │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│                      DEPLOYMENT TARGETS                          │
│                                                                 │
│  • Local Development   • AWS (EC2, ECS, Lambda)                │
│  • Heroku             • Azure (App Service)                     │
│  • Railway            • Google Cloud (Cloud Run)                │
│  • Self-Hosted (VPS)  • Docker Containers                       │
│                                                                 │
│  Requirements:                                                  │
│  ✓ Node.js 18+        ✓ PostgreSQL 13+     ✓ HTTPS            │
│  ✓ Environment Vars   ✓ Database Backups   ✓ Monitoring        │
└──────────────────────────────────────────────────────────────────┘
```

---

## 📊 Component Relationships

```
                              ┌─────────────┐
                              │   Shopify   │
                              │  Partners   │
                              └──────┬──────┘
                                     │
                    ┌────────────────┼────────────────┐
                    │                │                │
                    ▼                ▼                ▼
             ┌───────────┐    ┌───────────┐    ┌──────────┐
             │ OAuth 2.0 │    │ REST APIs │    │ Webhooks │
             └─────┬─────┘    └─────┬─────┘    └────┬─────┘
                   │                │              │
                   └────────────────┼──────────────┘
                                    │
                                    ▼
                        ┌────────────────────────┐
                        │  Route Handlers        │
                        │  (10+ TypeScript)      │
                        └────────┬───────────────┘
                                 │
                ┌────────────────┼────────────────┐
                │                │                │
                ▼                ▼                ▼
        ┌──────────────┐  ┌──────────────┐  ┌────────────┐
        │ Shop Service │  │ Webhook Srv  │  │ Dashboard  │
        └──────┬───────┘  └──────┬───────┘  │   Routes   │
               │                │           └────────────┘
               │                │
    ┌──────────┴────────────────┼──────────────────┐
    │                           │                  │
    ▼                           ▼                  ▼
┌─────────────┐      ┌──────────────────┐    ┌──────────────┐
│   Customer  │      │   Wallet Service │    │ Policy Engine│
│   Service   │      │                  │    │              │
└──────┬──────┘      └────────┬─────────┘    └─────┬────────┘
       │                      │                    │
       └──────────────────────┼────────────────────┘
                              │
                              ▼
                    ┌──────────────────────┐
                    │   Prisma ORM         │
                    │ (Type-safe queries)  │
                    └──────────┬───────────┘
                               │
                               ▼
                    ┌──────────────────────┐
                    │   PostgreSQL         │
                    │ (15 models, 800 LOC) │
                    └──────────────────────┘
```

---

## 🔄 Webhook Processing Flow

```
Shopify Event
     │
     ▼
┌────────────────┐
│ HTTP POST      │
│ /webhooks/     │
│ {topic}        │
└────────┬───────┘
         │
         ▼
    ┌─────────────────────────────────────┐
    │ 1. Verify HMAC Signature            │
    │    (webhookService.verify...)       │
    └────────────┬────────────────────────┘
                 │
                 ▼ (Valid)
    ┌─────────────────────────────────────┐
    │ 2. Check Idempotency Key            │
    │    (prisma.idempotencyKey.findUnique│
    └────────────┬────────────────────────┘
                 │
                 ▼ (New)
    ┌─────────────────────────────────────┐
    │ 3. Topic-Specific Handler           │
    │    (customers-create, orders-paid,  │
    │     orders-refunded, etc.)          │
    └────────────┬────────────────────────┘
                 │
                 ▼
    ┌─────────────────────────────────────┐
    │ 4. Business Logic Execution         │
    │    (createCustomer, applyPolicy,    │
    │     addCredit, etc.)                │
    └────────────┬────────────────────────┘
                 │
                 ▼
    ┌─────────────────────────────────────┐
    │ 5. Database Transactions            │
    │    (Update wallets, create logs)    │
    └────────────┬────────────────────────┘
                 │
                 ▼
    ┌─────────────────────────────────────┐
    │ 6. Audit & Analytics Events         │
    │    (Log everything for compliance)  │
    └────────────┬────────────────────────┘
                 │
                 ▼
    ┌─────────────────────────────────────┐
    │ 7. Store Idempotency Key            │
    │    (24-hour expiry)                 │
    └────────────┬────────────────────────┘
                 │
                 ▼
    ┌─────────────────────────────────────┐
    │ 8. Return 200 OK                    │
    │    (Webhook confirmed)              │
    └─────────────────────────────────────┘
```

---

## 📈 Data Model Relationships

```
Shop (1) ─────────────┬────── (M) Customer
         ├─────────────┼────── (M) AdminUser
         ├─────────────┼────── (M) CreditPolicy
         ├─────────────┼────── (M) WebhookRegistration
         ├─────────────┼────── (M) WalletSettings
         └─────────────┼────── (M) AuditLog

Customer (1) ─────────┬────── (M) Wallet
             ├─────────┼────── (M) CreditPolicyLog
             └─────────┼────── (M) AuditLog

Wallet (1) ───────────────── (M) WalletTransaction

CreditPolicy (1) ─────┬────── (M) CreditPolicyLog
              └─────────────── (M) AuditLog

IdempotencyKey (M) ──────────── (1) Shop (webhook dedup)

FraudAlert (M) ────────────── (1) Shop (security)

RateLimitLog (M) ──────────── (1) Shop (throttling)

AnalyticsEvent (M) ────────── (1) Shop (metrics)

Session (M) ────────────────── (1) Shop (OAuth)
```

---

**Complete system ready for production deployment! 🚀**
