export interface WorkspaceItem {
  id: string;
  name: string;
  description: string;
}

export interface DocumentItem {
  id: string;
  workspaceId: string;
  title: string;
  docType: string;
  excerpt: string;
  updatedAt: string;
}

export interface BillingSnapshot {
  plan: 'free' | 'pro';
  status: string;
  currentPeriodEnd: string | null;
  hasCustomer: boolean;
  limits: {
    id: 'free' | 'pro';
    label: string;
    monthlyPriceUsd: number;
    workspacesMax: number | null;
    documentsMax: number;
    aiQueriesPerMonth: number;
  };
  usage: {
    workspaces: number;
    documents: number;
    aiQueriesUsed: number;
  };
}
