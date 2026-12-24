import { apiFetch } from "../../../lib/api";
import type { SimAction } from "../types/admin.types";

export const simulate = (matchId: string, action: SimAction) =>
  apiFetch<{ ok: boolean; action: SimAction }>(`/matches/${matchId}/simulate`, { method: "POST", body: { action } });
