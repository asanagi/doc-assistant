// worker/src/billing/plans.ts
export type PlanId = "free" | "pro";

export interface PlanLimits {
  id: PlanId;
  label: string;
  monthlyPriceUsd: number;
  workspacesMax: number | null;
  documentsMax: number;
  aiQueriesPerMonth: number;
}

export const PLANS: Record<PlanId, PlanLimits> = {
  free: {
    id: "free",
    label: "Free",
    monthlyPriceUsd: 0,
    workspacesMax: 1,
    documentsMax: 10,
    aiQueriesPerMonth: 25,
  },
  pro: {
    id: "pro",
    label: "Pro",
    monthlyPriceUsd: 19,
    workspacesMax: null,
    documentsMax: 500,
    aiQueriesPerMonth: 1000,
  },
};

export function getPlanLimits(rawPlan: string | null | undefined): PlanLimits {
  return rawPlan === "pro" ? PLANS.pro : PLANS.free;
}
