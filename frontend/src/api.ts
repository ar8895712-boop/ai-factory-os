import type {
  BusinessConfig,
  ChatMessageResponse,
  FailurePattern,
  FleetBusinessSummary,
  HealingDecision,
  IncidentItem,
  MachineBusinessImpact,
  MachineDetailResponse,
  MachineHistoryResponse,
  MachineScenarioParam,
  MachineSummary,
  SimilarIncidentMatch,
  SimulationControlResponse,
  SimulationStatusResponse,
  WhatIfComparison,
  WhatIfDetailResponse,
  WhatIfHistoryItem,
  WhatIfTemplate,
} from "./model";

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${url}`, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });
  if (!response.ok) {
    let detail = `${response.status} ${response.statusText}`;
    try {
      const body = await response.json();
      if (typeof body?.detail === "string") detail = body.detail;
      else if (body?.detail) detail = JSON.stringify(body.detail);
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(detail);
  }
  return response.json() as Promise<T>;
}

export const api = {
  // Simulation & Telemetry
  getSimulationStatus: () => request<SimulationStatusResponse>("/api/simulation/status"),
  startSimulation: () =>
    request<SimulationControlResponse>("/api/simulation/start", { method: "POST" }),
  pauseSimulation: () =>
    request<SimulationControlResponse>("/api/simulation/pause", { method: "POST" }),
  resetSimulation: () =>
    request<SimulationControlResponse>("/api/simulation/reset", { method: "POST" }),
  stepSimulation: (steps = 1) =>
    request<{ status: string; steps_advanced: number; machines: MachineSummary[] }>(
      "/api/simulation/step",
      {
        method: "POST",
        body: JSON.stringify({ steps }),
      },
    ),
  setSimulationSpeed: (speedFactor: number) =>
    request<SimulationControlResponse>("/api/simulation/speed", {
      method: "POST",
      body: JSON.stringify({ speed_factor: speedFactor }),
    }),
  jumpSimulation: (machineId: number, targetCycle: number) =>
    request<SimulationControlResponse>("/api/simulation/jump", {
      method: "POST",
      body: JSON.stringify({ machine_id: machineId, target_cycle: targetCycle }),
    }),

  // Machines
  getMachines: () => request<MachineSummary[]>("/api/machines"),
  getMachineDetail: (machineId: number) =>
    request<MachineDetailResponse>(`/api/machines/${machineId}`),
  getMachineHistory: (machineId: number, limit = 40) =>
    request<MachineHistoryResponse>(`/api/machines/${machineId}/history?limit=${limit}`),

  // Alerts
  getAlerts: (params?: { severity?: string; resolved?: boolean; limit?: number }) => {
    const query = new URLSearchParams();
    query.set("limit", String(params?.limit ?? 100));
    if (params?.severity) query.set("severity", params.severity);
    if (params?.resolved !== undefined) query.set("resolved", String(params.resolved));
    return request<IncidentItem[]>(`/api/alerts?${query.toString()}`);
  },
  resolveAlert: (incidentId: number, resolutionNotes: string) =>
    request<IncidentItem>(`/api/alerts/${incidentId}/resolve`, {
      method: "POST",
      body: JSON.stringify({ resolution_notes: resolutionNotes }),
    }),

  // Business Impact & Self-Healing
  getFleetBusinessSummary: () => request<FleetBusinessSummary>("/api/business/fleet-summary"),
  getMachineBusinessImpact: (machineId: number) =>
    request<MachineBusinessImpact>(`/api/business/impact/${machineId}`),
  triggerSelfHealing: (machineId: number, overrideHealth?: number | null) =>
    request<HealingDecision>(`/api/business/self-heal/${machineId}`, {
      method: "POST",
      body: JSON.stringify(
        overrideHealth !== undefined && overrideHealth !== null
          ? { machine_id: machineId, override_health: overrideHealth }
          : { machine_id: machineId },
      ),
    }),

  // Config
  getBusinessConfig: () => request<BusinessConfig>("/api/config/business"),
  updateBusinessConfig: (config: BusinessConfig) =>
    request<{ status: string; message: string; business: BusinessConfig }>("/api/config/business", {
      method: "PUT",
      body: JSON.stringify({
        loss_per_hour: config.loss_per_hour,
        planned_maintenance_cost_per_hour: config.planned_maintenance_cost_per_hour,
        energy_tariff_per_kwh: config.energy_tariff_per_kwh,
        machine_power_kw: config.machine_power_kw,
        delay_penalty_per_hour: config.delay_penalty_per_hour,
        daily_production_target: Math.round(config.daily_production_target),
        avg_spare_part_cost: config.avg_spare_part_cost,
      }),
    }),

  // What-If Simulator
  getWhatIfTemplates: () => request<WhatIfTemplate[]>("/api/whatif/templates"),
  runWhatIf: (payload: {
    scenario_name: string;
    description: string;
    sim_hours: number;
    machines: Record<number, MachineScenarioParam>;
  }) =>
    request<WhatIfComparison>("/api/whatif/run", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getWhatIfHistory: (limit = 20) =>
    request<WhatIfHistoryItem[]>(`/api/whatif/history?limit=${limit}`),
  getWhatIfDetail: (simId: number) => request<WhatIfDetailResponse>(`/api/whatif/${simId}`),

  // Factory GPT & Memory
  sendChatMessage: (query: string, conversationHistory: { role: string; content: string }[]) =>
    request<ChatMessageResponse>("/api/chat/message", {
      method: "POST",
      body: JSON.stringify({ query, conversation_history: conversationHistory }),
    }),
  searchMemory: (query: string, topK = 6, machineId?: number) =>
    request<SimilarIncidentMatch[]>("/api/memory/search", {
      method: "POST",
      body: JSON.stringify({ query, top_k: topK, machine_id: machineId ?? null }),
    }),
  getFailurePatterns: () => request<FailurePattern[]>("/api/memory/patterns"),
};
