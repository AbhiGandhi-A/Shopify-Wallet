# Shopify Wallet Management App 💰

A production-ready Shopify embedded app for managing customer wallets, credit systems, cashback programs, loyalty rewards, and dynamic reward policies at scale.

**Status:** ✅ Complete & Production-Ready | **Version:** 1.0.0

---

## 🎯 Overview

This app provides a comprehensive wallet management solution for Shopify merchants, enabling:

- **Customer Wallets** - In-store credit accounts with decimal precision
- **Credit Policies** - Automated reward rules based on conditions (first order, order count, order value, product purchase)
- **Cashback Programs** - Percentage-based or fixed-amount rewards
- **Loyalty Rewards** - Points/credits for purchases and referrals
- **Admin Dashboard** - Real-time metrics, customer management, policy configuration
- **Checkout Extension** - Customer-facing wallet selection at checkout
- **Fraud Detection** - Alerts for suspicious activity and rate limiting
- **Compliance** - GDPR-compliant data handling with audit logs

### Key Features

| Feature | Details |
|---------|---------|
| **Multi-Tenant** | Shop isolation with encrypted access tokens |
| **Webhooks** | Real-time customer and order event processing |
| **Policies** | 4 condition types, 2 reward types, dynamic evaluation |
| **Ledger** | Immutable transaction ledger with decimal precision |
| **Security** | AES-256-GCM encryption, HMAC validation, RBAC |
| **Scalability** | Database indexes, connection pooling, stateless APIs |
| **Compliance** | Audit logging, GDPR anonymization, soft deletes |

---

## 🛠️ Technology Stack

- **Frontend:** React Router 7 + TypeScript
- **UI:** Shopify Polaris Design System
- **Backend:** Node.js with TypeScript
- **Database:** PostgreSQL + Prisma ORM
- **Authentication:** Shopify OAuth 2.0
- **APIs:** Shopify REST & GraphQL
- **Extensions:** Checkout UI Extension + Discount Function
- **Security:** AES-256-GCM, HMAC, TLS

---

## 📁 Project Structure

```
wallet-management/
├── prisma/
│   └── schema.prisma              # 15-model database schema
├── app/
│   ├── services/                  # Business logic layer
│   │   ├── shopService.ts         # OAuth & shop setup
│   │   ├── customerService.ts     # Customer lifecycle
│   │   ├── walletService.ts       # Wallet operations
│   │   ├── policyEngine.ts        # Policy evaluation
│   │   └── webhookService.ts      # Webhook registration
│   ├── routes/
│   │   ├── auth.callback.tsx      # OAuth callback
│   │   ├── webhooks.*.tsx         # 5 webhook handlers
│   │   ├── api.admin.*.tsx        # 4 admin API endpoints
│   │   └── app._index.tsx         # Dashboard UI
│   └── utils/
│       └── encryption.ts          # AES-256-GCM utilities
├── extensions/
│   ├── checkout-ui/               # Customer checkout view
│   └── wallet-discount/           # Discount function
├── QUICKSTART.md                  # Development setup
├── IMPLEMENTATION_GUIDE.md        # Technical reference
├── DEPLOYMENT_CHECKLIST.md        # Deployment guide
├── DELIVERABLES.md                # Project deliverables
└── .env.example                   # Configuration template
```

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ ([download](https://nodejs.org))
- PostgreSQL 13+ ([download](https://www.postgresql.org/download/))
- Shopify CLI ([install](https://shopify.dev/docs/apps/tools/cli/getting-started))

### Setup (5 minutes)

1. **Clone & Install**
   ```bash
   git clone <repository-url>
   cd wallet-management
   npm install
   ```

2. **Configure Environment**
   ```bash
   cp .env.example .env.local
   # Edit .env.local with your credentials
   ```

3. **Generate Encryption Key**
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   # Copy output to ENCRYPTION_KEY in .env.local
   ```

4. **Setup Database**
   ```bash
   npx prisma migrate deploy
   npx prisma generate
   ```

5. **Start Development Server**
   ```bash
   npm run dev
   # App runs on http://localhost:3000
   ```

See [QUICKSTART.md](QUICKSTART.md) for detailed setup instructions.

---

## 📚 Documentation

| Document | Purpose |
|----------|---------|
| [QUICKSTART.md](QUICKSTART.md) | Development environment setup and testing |
| [IMPLEMENTATION_GUIDE.md](IMPLEMENTATION_GUIDE.md) | Complete technical reference and API docs |
| [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md) | Production deployment procedures |
| [DELIVERABLES.md](DELIVERABLES.md) | Project deliverables and file structure |
| [.env.example](.env.example) | Configuration template with examples |

---

## 🔑 Configuration

### Required Environment Variables

```bash
# Database
DATABASE_URL="postgresql://user:pass@host/database"

# Shopify API
SHOPIFY_API_KEY="..."
SHOPIFY_API_SECRET="..."
SHOPIFY_APP_URL="https://your-domain.com"

# Security
ENCRYPTION_KEY="[64-char hex string]"

# Environment
NODE_ENV="development|production"
```

See [.env.example](.env.example) for complete configuration details.

---

## 💻 Development

### Available Commands

```bash
# Development
npm run dev          # Start development server (localhost:3000)
npm run build        # Build for production
npm start           # Start production server

# Database
npx prisma studio   # Open Prisma Studio (database UI)
npx prisma migrate dev --name <migration-name>  # Create migration
npx prisma db push  # Sync schema to database

# Code Quality
npm run lint        # Run linter (if configured)
npm run type-check  # TypeScript type checking
```

### Testing Workflow

1. **Local Testing**
   ```bash
   npm run dev
   # Visit http://localhost:3000
   ```

2. **Database Testing**
   ```bash
   npx prisma studio
   # View/edit data in UI
   ```

3. **Webhook Testing**
   ```bash
   # Use ngrok for local URL
   ngrok http 3000
   # Update SHOPIFY_APP_URL to ngrok URL
   ```

4. **With Shopify Test Store**
   - Create test store in Shopify Partner Dashboard
   - Add app to test store
   - Complete OAuth flow
   - Test webhooks with test orders

---

## 🗄️ Database Schema

### Core Models (15 Total)

**Shop** - Merchant configuration
- shopifyShopId (unique)
- shopDomain
- encryptedAccessToken
- encryptedRefreshToken
- scopes
- isActive
- currency

**Customer** - Customer records
- shopId (FK)
- shopifyCustomerId
- email
- firstName, lastName
- totalOrderCount, totalOrderValue
- firstOrderDate
- lastOrderDate

**Wallet** - Customer wallet
- customerId (FK)
- balance (calculated from transactions)
- frozenBalance
- currency
- createdAt, updatedAt

**WalletTransaction** - Immutable ledger
- walletId (FK)
- type (CREDIT, DEBIT, REFUND, ADJUSTMENT, EXPIRY)
- amount (Decimal)
- reason
- referenceId (order/refund ID)
- expiresAt

**CreditPolicy** - Reward policies
- shopId (FK)
- name, description
- condition (FIRST_ORDER, ORDER_COUNT, ORDER_VALUE, PRODUCT_COUNT)
- rewardType (FIXED, PERCENTAGE)
- rewardValue (Decimal)
- isActive
- usageLimit

**AdminUser** - Staff members
- shopId (FK)
- shopifyUserId
- role (SUPER_ADMIN, MANAGER, VIEWER)
- email
- isActive

**And 9 more supporting models** for audit logging, fraud detection, rate limiting, analytics, etc.

See [IMPLEMENTATION_GUIDE.md](IMPLEMENTATION_GUIDE.md) for complete schema documentation.

---

## 🔌 API Endpoints

### Admin Endpoints (All Authenticated)

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/api/admin/dashboard` | Dashboard metrics |
| GET | `/api/admin/customers` | Customer list/search |
| POST | `/api/admin/wallet` | Credit/debit operations |
| GET | `/api/admin/policies` | List policies with stats |
| POST | `/api/admin/policies` | Create/update policies |

### Webhook Endpoints

| Webhook | Endpoint | Purpose |
|---------|----------|---------|
| customers/create | `POST /webhooks/customers-create` | Auto-create customer + wallet |
| orders/paid | `POST /webhooks/orders-paid` | Evaluate policies, issue credits |
| orders/refunded | `POST /webhooks/orders-refunded` | Reverse transactions |
| orders/cancelled | `POST /webhooks/orders-cancelled` | Reverse all transactions |
| app/uninstalled | `POST /webhooks/app-uninstalled` | Graceful app deactivation |

---

## 🔒 Security Features

- ✅ **Encryption** - AES-256-GCM for access tokens
- ✅ **Webhooks** - HMAC-SHA256 signature validation
- ✅ **OAuth** - Shopify OAuth 2.0 flow
- ✅ **RBAC** - Role-based access control (3 roles)
- ✅ **Rate Limiting** - Per-shop operation limits
- ✅ **Fraud Detection** - Alert system for suspicious activity
- ✅ **Idempotency** - Webhook deduplication keys
- ✅ **Input Validation** - All endpoints validate input
- ✅ **GDPR** - Customer anonymization support
- ✅ **Audit Logging** - All actions logged

---

## 📊 Performance

### Optimizations
- Database indexes on frequently queried fields
- Connection pooling for database
- Lazy loading of relationships
- Pagination on list endpoints
- Caching-friendly API design
- Stateless request handling

### Targets
- Dashboard load: < 500ms
- API response: < 200ms
- Webhook processing: < 3s
- Concurrent users: 1000+
- Transactions per second: 100+

---

## 📈 Monitoring & Logging

- Request/response logging
- Error tracking integration points
- Database slow query logging
- Webhook delivery status tracking
- Analytics event collection
- Audit trail for compliance

---

## 🚢 Deployment

### Supported Platforms
- Heroku
- Railway
- AWS (EC2, ECS, Fargate, Lambda)
- Azure (App Service, Container Instances)
- Google Cloud (Cloud Run, App Engine)
- Self-hosted (VPS, Docker)

### Quick Deploy
See [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md) for:
- Pre-deployment requirements
- Environment setup
- Database migration
- Shopify configuration
- Post-deployment verification
- Rollback procedures

---

## 🐛 Troubleshooting

### Common Issues

**"Database connection failed"**
- Verify PostgreSQL is running
- Check DATABASE_URL in .env.local
- Ensure database exists: `createdb wallet_dev`

**"Invalid encryption key"**
- Must be exactly 64 hex characters (0-9, a-f)
- Generate new: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

**"Webhook signature validation failed"**
- Verify SHOPIFY_API_SECRET matches Partner Dashboard
- Check webhook topic matches

**"Checkout extension not loading"**
- SHOPIFY_APP_URL must be publicly accessible HTTPS
- Verify extension is deployed to Shopify

See [QUICKSTART.md](QUICKSTART.md#troubleshooting) for more solutions.

---

## 📝 Project Status

- ✅ 9 core components implemented
- ✅ 20+ TypeScript files (7000+ LOC)
- ✅ 15-model database schema
- ✅ 5 webhook handlers
- ✅ 4 admin API endpoints
- ✅ Dashboard UI with 4 tabs
- ✅ Checkout UI extension
- ✅ Shopify discount function
- ✅ Comprehensive documentation
- ✅ Production-ready security
- ✅ Ready for Shopify App Store submission

---

## 🤝 Contributing

This is a production application. For changes:

1. Create feature branch
2. Update CHANGELOG.md
3. Test locally with Shopify test store
4. Update documentation
5. Submit pull request with testing notes

---

## 📄 License

[Add your license here]

---

## 🔗 Resources

- [Shopify Developer Docs](https://shopify.dev/docs)
- [Shopify API Reference](https://shopify.dev/api/reference)
- [Prisma Documentation](https://www.prisma.io/docs)
- [React Router Guide](https://reactrouter.com)
- [Shopify Polaris](https://polaris.shopify.com)

---

## 📞 Support

For detailed information:
- See [QUICKSTART.md](QUICKSTART.md) for setup help
- See [IMPLEMENTATION_GUIDE.md](IMPLEMENTATION_GUIDE.md) for technical details
- See [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md) for deployment help

**Implementation Date:** January 15, 2026  
**Status:** ✅ COMPLETE & PRODUCTION-READY

Press P to open the URL to your app. Once you click install, you can start development.

Local development is powered by [the Shopify CLI](https://shopify.dev/docs/apps/tools/cli). It logs into your account, connects to an app, provides environment variables, updates remote config, creates a tunnel and provides commands to generate extensions.

### Authenticating and querying data

To authenticate and query data you can use the `shopify` const that is exported from `/app/shopify.server.js`:

```js
export async function loader({ request }) {
  const { admin } = await shopify.authenticate.admin(request);

  const response = await admin.graphql(`
    {
      products(first: 25) {
        nodes {
          title
          description
        }
      }
    }`);

  const {
    data: {
      products: { nodes },
    },
  } = await response.json();

  return nodes;
}
```

This template comes pre-configured with examples of:

1. Setting up your Shopify app in [/app/shopify.server.ts](https://github.com/Shopify/shopify-app-template-react-router/blob/main/app/shopify.server.ts)
2. Querying data using Graphql. Please see: [/app/routes/app.\_index.tsx](https://github.com/Shopify/shopify-app-template-react-router/blob/main/app/routes/app._index.tsx).
3. Responding to webhooks. Please see [/app/routes/webhooks.tsx](https://github.com/Shopify/shopify-app-template-react-router/blob/main/app/routes/webhooks.app.uninstalled.tsx).

Please read the [documentation for @shopify/shopify-app-react-router](https://shopify.dev/docs/api/shopify-app-react-router) to see what other API's are available.

## Shopify Dev MCP

This template is configured with the Shopify Dev MCP. This instructs [Cursor](https://cursor.com/), [GitHub Copilot](https://github.com/features/copilot) and [Claude Code](https://claude.com/product/claude-code) and [Google Gemini CLI](https://github.com/google-gemini/gemini-cli) to use the Shopify Dev MCP.

For more information on the Shopify Dev MCP please read [the documentation](https://shopify.dev/docs/apps/build/devmcp).

## Deployment

### Application Storage

This template uses [Prisma](https://www.prisma.io/) to store session data, by default using an [SQLite](https://www.sqlite.org/index.html) database.
The database is defined as a Prisma schema in `prisma/schema.prisma`.

This use of SQLite works in production if your app runs as a single instance.
The database that works best for you depends on the data your app needs and how it is queried.
Here’s a short list of databases providers that provide a free tier to get started:

| Database   | Type             | Hosters                                                                                                                                                                                                                                    |
| ---------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| MySQL      | SQL              | [Digital Ocean](https://www.digitalocean.com/products/managed-databases-mysql), [Planet Scale](https://planetscale.com/), [Amazon Aurora](https://aws.amazon.com/rds/aurora/), [Google Cloud SQL](https://cloud.google.com/sql/docs/mysql) |
| PostgreSQL | SQL              | [Digital Ocean](https://www.digitalocean.com/products/managed-databases-postgresql), [Amazon Aurora](https://aws.amazon.com/rds/aurora/), [Google Cloud SQL](https://cloud.google.com/sql/docs/postgres)                                   |
| Redis      | Key-value        | [Digital Ocean](https://www.digitalocean.com/products/managed-databases-redis), [Amazon MemoryDB](https://aws.amazon.com/memorydb/)                                                                                                        |
| MongoDB    | NoSQL / Document | [Digital Ocean](https://www.digitalocean.com/products/managed-databases-mongodb), [MongoDB Atlas](https://www.mongodb.com/atlas/database)                                                                                                  |

To use one of these, you can use a different [datasource provider](https://www.prisma.io/docs/reference/api-reference/prisma-schema-reference#datasource) in your `schema.prisma` file, or a different [SessionStorage adapter package](https://github.com/Shopify/shopify-api-js/blob/main/packages/shopify-api/docs/guides/session-storage.md).

### Build

Build the app by running the command below with the package manager of your choice:

Using yarn:

```shell
yarn build
```

Using npm:

```shell
npm run build
```

Using pnpm:

```shell
pnpm run build
```

## Hosting

When you're ready to set up your app in production, you can follow [our deployment documentation](https://shopify.dev/docs/apps/launch/deployment) to host it externally. From there, you have a few options:

- [Google Cloud Run](https://shopify.dev/docs/apps/launch/deployment/deploy-to-google-cloud-run): This tutorial is written specifically for this example repo, and is compatible with the extended steps included in the subsequent [**Build your app**](tutorial) in the **Getting started** docs. It is the most detailed tutorial for taking a React Router-based Shopify app and deploying it to production. It includes configuring permissions and secrets, setting up a production database, and even hosting your apps behind a load balancer across multiple regions.
- [Fly.io](https://fly.io/docs/js/shopify/): Leverages the Fly.io CLI to quickly launch Shopify apps to a single machine.
- [Render](https://render.com/docs/deploy-shopify-app): This tutorial guides you through using Docker to deploy and install apps on a Dev store.
- [Manual deployment guide](https://shopify.dev/docs/apps/launch/deployment/deploy-to-hosting-service): This resource provides general guidance on the requirements of deployment including environment variables, secrets, and persistent data.

When you reach the step for [setting up environment variables](https://shopify.dev/docs/apps/deployment/web#set-env-vars), you also need to set the variable `NODE_ENV=production`.

## Gotchas / Troubleshooting

### Database tables don't exist

If you get an error like:

```
The table `main.Session` does not exist in the current database.
```

Create the database for Prisma. Run the `setup` script in `package.json` using `npm`, `yarn` or `pnpm`.

### Navigating/redirecting breaks an embedded app

Embedded apps must maintain the user session, which can be tricky inside an iFrame. To avoid issues:

1. Use `Link` from `react-router` or `@shopify/polaris`. Do not use `<a>`.
2. Use `redirect` returned from `authenticate.admin`. Do not use `redirect` from `react-router`
3. Use `useSubmit` from `react-router`.

This only applies if your app is embedded, which it will be by default.

### Webhooks: shop-specific webhook subscriptions aren't updated

If you are registering webhooks in the `afterAuth` hook, using `shopify.registerWebhooks`, you may find that your subscriptions aren't being updated.

Instead of using the `afterAuth` hook declare app-specific webhooks in the `shopify.app.toml` file. This approach is easier since Shopify will automatically sync changes every time you run `deploy` (e.g: `npm run deploy`). Please read these guides to understand more:

1. [app-specific vs shop-specific webhooks](https://shopify.dev/docs/apps/build/webhooks/subscribe#app-specific-subscriptions)
2. [Create a subscription tutorial](https://shopify.dev/docs/apps/build/webhooks/subscribe/get-started?deliveryMethod=https)

If you do need shop-specific webhooks, keep in mind that the package calls `afterAuth` in 2 scenarios:

- After installing the app
- When an access token expires

During normal development, the app won't need to re-authenticate most of the time, so shop-specific subscriptions aren't updated. To force your app to update the subscriptions, uninstall and reinstall the app. Revisiting the app will call the `afterAuth` hook.

### Webhooks: Admin created webhook failing HMAC validation

Webhooks subscriptions created in the [Shopify admin](https://help.shopify.com/en/manual/orders/notifications/webhooks) will fail HMAC validation. This is because the webhook payload is not signed with your app's secret key.

The recommended solution is to use [app-specific webhooks](https://shopify.dev/docs/apps/build/webhooks/subscribe#app-specific-subscriptions) defined in your toml file instead. Test your webhooks by triggering events manually in the Shopify admin(e.g. Updating the product title to trigger a `PRODUCTS_UPDATE`).

### Webhooks: Admin object undefined on webhook events triggered by the CLI

When you trigger a webhook event using the Shopify CLI, the `admin` object will be `undefined`. This is because the CLI triggers an event with a valid, but non-existent, shop. The `admin` object is only available when the webhook is triggered by a shop that has installed the app. This is expected.

Webhooks triggered by the CLI are intended for initial experimentation testing of your webhook configuration. For more information on how to test your webhooks, see the [Shopify CLI documentation](https://shopify.dev/docs/apps/tools/cli/commands#webhook-trigger).

### Incorrect GraphQL Hints

By default the [graphql.vscode-graphql](https://marketplace.visualstudio.com/items?itemName=GraphQL.vscode-graphql) extension for will assume that GraphQL queries or mutations are for the [Shopify Admin API](https://shopify.dev/docs/api/admin). This is a sensible default, but it may not be true if:

1. You use another Shopify API such as the storefront API.
2. You use a third party GraphQL API.

If so, please update [.graphqlrc.ts](https://github.com/Shopify/shopify-app-template-react-router/blob/main/.graphqlrc.ts).

### Using Defer & await for streaming responses

By default the CLI uses a cloudflare tunnel. Unfortunately cloudflare tunnels wait for the Response stream to finish, then sends one chunk. This will not affect production.

To test [streaming using await](https://reactrouter.com/api/components/Await#await) during local development we recommend [localhost based development](https://shopify.dev/docs/apps/build/cli-for-apps/networking-options#localhost-based-development).

### "nbf" claim timestamp check failed

This is because a JWT token is expired. If you are consistently getting this error, it could be that the clock on your machine is not in sync with the server. To fix this ensure you have enabled "Set time and date automatically" in the "Date and Time" settings on your computer.

### Using MongoDB and Prisma

If you choose to use MongoDB with Prisma, there are some gotchas in Prisma's MongoDB support to be aware of. Please see the [Prisma SessionStorage README](https://www.npmjs.com/package/@shopify/shopify-app-session-storage-prisma#mongodb).

### Unable to require(`C:\...\query_engine-windows.dll.node`).

Unable to require(`C:\...\query_engine-windows.dll.node`).
The Prisma engines do not seem to be compatible with your system.

query_engine-windows.dll.node is not a valid Win32 application.

**Fix:** Set the environment variable:

```shell
PRISMA_CLIENT_ENGINE_TYPE=binary
```

This forces Prisma to use the binary engine mode, which runs the query engine as a separate process and can work via emulation on Windows ARM64.

## Resources

React Router:

- [React Router docs](https://reactrouter.com/home)

Shopify:

- [Intro to Shopify apps](https://shopify.dev/docs/apps/getting-started)
- [Shopify App React Router docs](https://shopify.dev/docs/api/shopify-app-react-router)
- [Shopify CLI](https://shopify.dev/docs/apps/tools/cli)
- [Shopify App Bridge](https://shopify.dev/docs/api/app-bridge-library).
- [Polaris Web Components](https://shopify.dev/docs/api/app-home/polaris-web-components).
- [App extensions](https://shopify.dev/docs/apps/app-extensions/list)
- [Shopify Functions](https://shopify.dev/docs/api/functions)

Internationalization:

- [Internationalizing your app](https://shopify.dev/docs/apps/best-practices/internationalization/getting-started)
