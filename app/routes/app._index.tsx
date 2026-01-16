import { useEffect, useState } from "react";
import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { boundary } from "@shopify/shopify-app-react-router/server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return null;
};

interface DashboardData {
  shop: {
    id: string;
    name: string;
    domain: string;
    currency: string;
  };
  metrics: {
    totalCustomers: number;
    totalOrders: number;
    totalOrderValue: string;
    totalWalletBalance: string;
    totalCredits: string;
    totalDebits: string;
    conversionPercent: number;
  };
  recentTransactions: Array<{
    id: string;
    type: string;
    amount: string;
    reason: string;
    customerEmail: string;
    customerName: string;
    createdAt: string;
  }>;
}

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(0);

  useEffect(() => {
    async function loadDashboard() {
      try {
        const response = await fetch("/api/admin/dashboard");
        if (response.ok) {
          const json = await response.json();
          setData(json);
        }
      } catch (error) {
        console.error("Failed to load dashboard:", error);
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div style={{ padding: "2rem", textAlign: "center" }}>
        <p>Loading dashboard...</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div style={{ padding: "2rem" }}>
        <h2>Failed to load dashboard</h2>
        <p>Please refresh the page or try again later.</p>
      </div>
    );
  }

  const tabs = [
    { id: "dashboard", content: "Dashboard" },
    { id: "customers", content: "Customers" },
    { id: "policies", content: "Policies" },
    { id: "settings", content: "Settings" },
  ];

  return (
    <div style={{ padding: "2rem" }}>
      <h1>Wallet Management Dashboard</h1>
      <p style={{ color: "#666" }}>
        {data.shop.name} ({data.shop.domain})
      </p>

      {/* Tabs */}
      <div
        style={{
          display: "flex",
          borderBottom: "1px solid #ddd",
          marginBottom: "2rem",
          gap: "1rem",
        }}
      >
        {tabs.map((tab, idx) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(idx)}
            style={{
              padding: "0.75rem 1rem",
              border: "none",
              background: "none",
              borderBottom:
                activeTab === idx ? "2px solid #000" : "transparent",
              cursor: "pointer",
              fontWeight: activeTab === idx ? "bold" : "normal",
            }}
          >
            {tab.content}
          </button>
        ))}
      </div>

      {/* Dashboard Tab */}
      {activeTab === 0 && (
        <div>
          {/* Metrics Grid */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
              gap: "1rem",
              marginBottom: "2rem",
            }}
          >
            <MetricCard
              title="Total Customers"
              value={data.metrics.totalCustomers}
            />
            <MetricCard
              title="Total Orders"
              value={data.metrics.totalOrders}
            />
            <MetricCard
              title="Total Wallet Balance"
              value={`${data.shop.currency} ${Number(
                data.metrics.totalWalletBalance
              ).toFixed(2)}`}
              subtitle="Across all customers"
            />
            <MetricCard
              title="Wallet Usage"
              value={`${data.metrics.conversionPercent}%`}
              subtitle="Orders using wallet"
            />
          </div>

          {/* Credits / Debits */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
              gap: "1rem",
              marginBottom: "2rem",
            }}
          >
            <SummaryCard
              title="Total Credits Issued"
              amount={data.metrics.totalCredits}
              currency={data.shop.currency}
              label="Earned"
            />
            <SummaryCard
              title="Total Debits Used"
              amount={data.metrics.totalDebits}
              currency={data.shop.currency}
              label="Spent"
            />
          </div>

          {/* Transactions Table */}
          <div
            style={{
              border: "1px solid #ddd",
              borderRadius: "4px",
              padding: "1rem",
            }}
          >
            <h3>Recent Transactions</h3>
            {data.recentTransactions.length > 0 ? (
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  marginTop: "1rem",
                }}
              >
                <thead>
                  <tr
                    style={{
                      borderBottom: "2px solid #ddd",
                      backgroundColor: "#f5f5f5",
                    }}
                  >
                    <th style={{ padding: "0.5rem", textAlign: "left" }}>
                      Customer
                    </th>
                    <th style={{ padding: "0.5rem", textAlign: "left" }}>
                      Email
                    </th>
                    <th style={{ padding: "0.5rem", textAlign: "left" }}>
                      Type
                    </th>
                    <th style={{ padding: "0.5rem", textAlign: "left" }}>
                      Amount
                    </th>
                    <th style={{ padding: "0.5rem", textAlign: "left" }}>
                      Reason
                    </th>
                    <th style={{ padding: "0.5rem", textAlign: "left" }}>
                      Date
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentTransactions.map((tx, idx) => (
                    <tr
                      key={tx.id}
                      style={{
                        borderBottom: "1px solid #eee",
                        backgroundColor: idx % 2 === 0 ? "#fff" : "#f9f9f9",
                      }}
                    >
                      <td style={{ padding: "0.5rem" }}>{tx.customerName}</td>
                      <td style={{ padding: "0.5rem" }}>{tx.customerEmail}</td>
                      <td style={{ padding: "0.5rem" }}>{tx.type}</td>
                      <td style={{ padding: "0.5rem" }}>
                        {data.shop.currency} {Number(tx.amount).toFixed(2)}
                      </td>
                      <td style={{ padding: "0.5rem" }}>{tx.reason}</td>
                      <td style={{ padding: "0.5rem" }}>
                        {new Date(tx.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p style={{ color: "#999" }}>No transactions yet</p>
            )}
          </div>
        </div>
      )}

      {/* Customers Tab */}
      {activeTab === 1 && (
        <SectionCard
          title="Customer Management"
          description="Search and manage customer wallets."
          url="/app/customers"
        />
      )}

      {/* Policies Tab */}
      {activeTab === 2 && (
        <SectionCard
          title="Credit Policies"
          description="Create and manage reward policies."
          url="/app/policies"
        />
      )}

      {/* Settings Tab */}
      {activeTab === 3 && (
        <SectionCard
          title="Wallet Settings"
          description="Configure wallet rules and expiry."
          url="/app/settings"
        />
      )}
    </div>
  );
}

function MetricCard({
  title,
  value,
  subtitle,
}: {
  title: string;
  value: string | number;
  subtitle?: string;
}) {
  return (
    <div
      style={{
        border: "1px solid #ddd",
        borderRadius: "4px",
        padding: "1rem",
        backgroundColor: "#fff",
      }}
    >
      <h3 style={{ margin: "0 0 0.5rem 0", fontSize: "0.875rem" }}>
        {title}
      </h3>
      <p style={{ margin: "0.5rem 0", fontSize: "1.5rem", fontWeight: "bold" }}>
        {value}
      </p>
      {subtitle && (
        <p style={{ margin: "0.5rem 0", fontSize: "0.875rem", color: "#999" }}>
          {subtitle}
        </p>
      )}
    </div>
  );
}

function SummaryCard({
  title,
  amount,
  currency,
  label,
}: {
  title: string;
  amount: string;
  currency: string;
  label: string;
}) {
  return (
    <div
      style={{
        border: "1px solid #ddd",
        borderRadius: "4px",
        padding: "1rem",
        backgroundColor: "#fff",
      }}
    >
      <h3 style={{ margin: "0 0 0.5rem 0", fontSize: "0.875rem" }}>
        {title}
      </h3>
      <p style={{ margin: "0.5rem 0", fontSize: "1.5rem", fontWeight: "bold" }}>
        {currency} {Number(amount).toFixed(2)}
      </p>
      <span
        style={{
          display: "inline-block",
          padding: "0.25rem 0.5rem",
          borderRadius: "4px",
          backgroundColor: "#e8f5e9",
          color: "#2e7d32",
          fontSize: "0.875rem",
          fontWeight: "bold",
        }}
      >
        {label}
      </span>
    </div>
  );
}

function SectionCard({
  title,
  description,
  url,
}: {
  title: string;
  description: string;
  url: string;
}) {
  return (
    <div
      style={{
        border: "1px solid #ddd",
        borderRadius: "4px",
        padding: "1rem",
        backgroundColor: "#fff",
      }}
    >
      <h3 style={{ margin: "0 0 0.5rem 0" }}>{title}</h3>
      <p style={{ margin: "0.5rem 0", color: "#666" }}>{description}</p>
      <a
        href={url}
        style={{
          display: "inline-block",
          marginTop: "1rem",
          padding: "0.5rem 1rem",
          backgroundColor: "#000",
          color: "#fff",
          borderRadius: "4px",
          textDecoration: "none",
          cursor: "pointer",
        }}
      >
        Go to {title}
      </a>
    </div>
  );
}

export const headers: HeadersFunction = (args) => {
  return boundary.headers(args);
};
