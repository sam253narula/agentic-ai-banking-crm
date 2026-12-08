export interface Product {
  id: string;
  name: string;
  min_income: number;
  min_tenure: number;
  max_amount: number;
  annual_rate: number;
}
export interface Customer {
  id: string;
  name: string;
  city: string;
  balance: number;
  tenure_months: number;
  consent: number;
  value_score: number;
  propensity_score: number;
  rank_score: number;
  eligible: boolean;
  features: {
    monthly_income: number;
    monthly_spend: number;
    surplus_ratio: number;
  };
  evidence: string[];
  exclusion_reasons: string[];
  product: Product | null;
  value_parts: Record<string, number>;
  propensity_parts: Record<string, number>;
}
export interface Draft {
  customer_id: string;
  name: string;
  product: string;
  message: string;
  status: string;
  source: string;
}
export interface Event {
  tool: string;
  arguments: Record<string, unknown>;
  result: Record<string, unknown>;
}
export interface Session {
  id: string;
  messages: { role: string; content: string }[];
  filters: {
    city: string | null;
    min_income: number;
    limit: number;
    tone: string;
    short: boolean;
  };
  customers: Customer[];
  exclusions: Customer[];
  drafts: Draft[];
  events: Event[];
  summary: string;
  mode?: string;
  window: { start?: string; end_exclusive?: string; campaign_month?: string };
}
export interface Health {
  mode: string;
  model: string;
  demo_date: string;
}
export interface Overview {
  customers: number;
  transactions: number;
  seed_date: string;
  products: Product[];
}
