export type Tone = "normal" | "warning" | "critical" | "idle" | "blue" | "violet";

export interface ShapDriver {
  feature: string;
  impact: number;
  value: number;
  direction: string;
}

export interface ShapExplanation {
  base_value?: number;
  top_drivers?: ShapDriver[];
  error?: string;
}

export interface MachineSummary {
  id: number;
  name: string;
  type: string;
  location: string;
  demo_engine_id: number | null;
  current_cycle: number;
  max_cycle: number;
  status: string;
  health_score: number;
  rul_predicted: number;
  anomaly_score: number;
  failure_probability: number;
  alert_level?: string;
  latest_readings?: Record<string, number>;
  shap_explanation?: ShapExplanation;
}

export interface SensorReadingItem {
  sensor_name: string;
  value: number;
  description?: string | null;
  unit?: string | null;
}

export interface PredictionSummary {
  cycle: number;
  health_score: number;
  rul_predicted: number;
  anomaly_score: number;
  failure_probability: number;
  alert_level: string;
  model_name?: string | null;
  shap_explanation?: ShapExplanation | null;
}

export interface MachineDetailResponse {
  id: number;
  name: string;
  type: string;
  location: string;
  status: string;
  demo_engine_id: number | null;
  current_cycle: number;
  max_cycle: number;
  speed_factor: number;
  health_score: number;
  rul_predicted: number;
  anomaly_score: number;
  failure_probability: number;
  latest_readings: SensorReadingItem[];
  latest_prediction: PredictionSummary | null;
}

export interface MachineHistoryPoint {
  cycle: number;
  timestamp?: string | null;
  health_score?: number | null;
  rul_predicted?: number | null;
  anomaly_score?: number | null;
  failure_probability?: number | null;
}

export interface MachineHistoryResponse {
  machine_id: number;
  name: string;
  history: MachineHistoryPoint[];
}

export interface SimulationStatusResponse {
  is_running: boolean;
  speed_factor: number;
  total_machines: number;
  active_machines: number;
  machines_summary: MachineSummary[];
}

export interface SimulationControlResponse {
  status: string;
  message: string;
  is_running: boolean;
  speed_factor: number;
}

export interface IncidentItem {
  id: number;
  machine_id: number;
  machine_name?: string | null;
  cycle?: number | null;
  timestamp: string;
  severity: string;
  category?: string | null;
  description: string;
  health_score_at_time?: number | null;
  rul_at_time?: number | null;
  anomaly_score_at_time?: number | null;
  resolved: boolean;
  resolved_at?: string | null;
  resolution_notes?: string | null;
  action_taken?: string | null;
}

export interface DowntimeRisk {
  failure_probability: number;
  estimated_hours_to_failure: number;
  loss_per_hour_inr: number;
  expected_downtime_cost_inr: number;
  formula: string;
}

export interface EnergyWaste {
  nominal_power_kw: number;
  degradation_overhead_fraction: number;
  daily_operating_hours: number;
  extra_kwh_per_day: number;
  tariff_per_kwh_inr: number;
  daily_energy_waste_inr: number;
  formula: string;
}

export interface DelayPenalty {
  health_score: number;
  daily_target_units: number;
  actual_production_units: number;
  production_deficit_units: number;
  penalty_per_hour_inr: number;
  daily_delay_penalty_inr: number;
  formula: string;
}

export interface MaintenanceSavings {
  avg_spare_part_cost_inr: number;
  emergency_markup: number;
  technician_hours: number;
  technician_rate_inr: number;
  overtime_multiplier: number;
  planned_maintenance_cost_inr: number;
  emergency_maintenance_cost_inr: number;
  savings_if_planned_inr: number;
  formula: string;
}

export interface MachineBusinessImpact {
  machine_id: number;
  machine_name: string;
  health_score: number;
  rul_predicted: number;
  failure_probability: number;
  anomaly_score: number;
  downtime_risk: DowntimeRisk;
  energy_waste: EnergyWaste;
  delay_penalty: DelayPenalty;
  maintenance_savings: MaintenanceSavings;
  total_daily_exposure_inr: number;
  recommendation: string;
  alert_level: string;
}

export interface FleetBusinessSummary {
  fleet_total_daily_exposure_inr: number;
  fleet_total_daily_exposure_monthly_inr: number;
  breakdown: {
    downtime_risk_inr: number;
    energy_waste_inr: number;
    delay_penalty_inr: number;
  };
  critical_machines: string[];
  warning_machines: string[];
  worst_machine: string | null;
  worst_machine_exposure_inr: number;
  machines_count: number;
  per_machine: MachineBusinessImpact[];
}

export interface ActionOption {
  action_name: string;
  description: string;
  feasible: boolean;
  expected_cost_inr: number;
  cost_breakdown: Record<string, number>;
  reasoning: string;
}

export interface HealingDecision {
  machine_id: number;
  machine_name: string;
  trigger_health: number;
  trigger_rul: number;
  trigger_failure_prob: number;
  alert_level: string;
  all_options: ActionOption[];
  chosen_action: string;
  chosen_cost_inr: number;
  chosen_reasoning: string;
  timestamp: string;
  executed: boolean;
  execution_message: string;
}

export interface BusinessConfig {
  loss_per_hour: number;
  planned_maintenance_cost_per_hour: number;
  energy_tariff_per_kwh: number;
  machine_power_kw: number;
  delay_penalty_per_hour: number;
  daily_production_target: number;
  avg_spare_part_cost: number;
  currency?: string;
  currency_symbol?: string;
}

export interface MachineScenarioParam {
  machine_id: number;
  speed_factor: number;
  is_shutdown: boolean;
  shutdown_duration_hours: number;
  shutdown_start_hour: number;
  shifted_to_machine_id: number | null;
}

export interface WhatIfTemplate {
  id: string;
  name: string;
  description: string;
  sim_hours: number;
  machines: Record<string, MachineScenarioParam>;
}

export interface MachineSimMetrics {
  machine_id: number;
  machine_name: string;
  units_produced: number;
  operating_hours: number;
  idle_hours: number;
  unplanned_downtime_hours: number;
  planned_downtime_hours: number;
  failure_count: number;
  energy_kwh: number;
  energy_cost_inr: number;
  downtime_loss_inr: number;
  maintenance_cost_inr: number;
  total_cost_inr: number;
}

export interface HourlyTrajectoryPoint {
  hour: number;
  production: number;
  energy_kwh: number;
  cost_inr: number;
  failures: number;
}

export interface SimulationRunSummary {
  total_units_produced: number;
  target_units: number;
  production_deficit_units: number;
  total_operating_hours: number;
  total_unplanned_downtime_hours: number;
  total_planned_downtime_hours: number;
  total_failures: number;
  total_energy_kwh: number;
  total_energy_cost_inr: number;
  total_downtime_loss_inr: number;
  total_maintenance_cost_inr: number;
  total_delay_penalty_inr: number;
  total_financial_cost_inr: number;
  machines: MachineSimMetrics[];
  hourly_trajectory: HourlyTrajectoryPoint[];
}

export interface WhatIfComparison {
  scenario_name: string;
  description: string;
  sim_hours: number;
  timestamp: string;
  baseline: SimulationRunSummary;
  scenario: SimulationRunSummary;
  net_savings_inr: number;
  production_delta_units: number;
  downtime_avoided_hours: number;
  energy_saved_kwh: number;
  roi_summary: string;
}

export interface WhatIfHistoryItem {
  id: number;
  scenario_name: string;
  description?: string | null;
  timestamp: string;
  duration_seconds?: number | null;
  sim_hours: number;
  net_savings_inr?: number | null;
}

export interface WhatIfDetailResponse {
  id: number;
  scenario_name: string;
  description?: string | null;
  timestamp: string;
  duration_seconds?: number | null;
  parameters: {
    sim_hours?: number;
    machines?: Record<string, MachineScenarioParam>;
  };
  scenario: SimulationRunSummary;
  baseline: SimulationRunSummary;
}

export interface ToolCallRecord {
  tool_name: string;
  arguments: Record<string, unknown>;
  result: unknown;
  timestamp: string;
}

export interface ChatMessageResponse {
  role: string;
  content: string;
  tool_calls: ToolCallRecord[];
  timestamp: string;
}

export interface SimilarIncidentMatch {
  incident_id: number;
  machine_id: number;
  machine_name: string;
  severity: string;
  category: string;
  description: string;
  health_score_at_time?: number | null;
  rul_at_time?: number | null;
  action_taken?: string | null;
  resolution_notes?: string | null;
  similarity_score: number;
  timestamp: string;
}

export interface FailurePattern {
  category: string;
  frequency: number;
  affected_machines: string[];
  common_symptoms: string[];
  recommended_action: string;
  avg_downtime_hours: number;
}

export const SENSOR_METADATA: Record<string, { label: string; unit: string; digits: number }> = {
  s2: { label: "LPC Outlet Temp", unit: "°R", digits: 2 },
  s3: { label: "HPC Outlet Temp", unit: "°R", digits: 2 },
  s4: { label: "LPT Outlet Temp", unit: "°R", digits: 2 },
  s6: { label: "Bypass Duct Pressure", unit: "psia", digits: 3 },
  s7: { label: "HPC Outlet Pressure", unit: "psia", digits: 2 },
  s8: { label: "Fan Speed", unit: "rpm", digits: 2 },
  s9: { label: "Core Speed", unit: "rpm", digits: 2 },
  s11: { label: "HPC Static Pressure", unit: "psia", digits: 2 },
  s12: { label: "Fuel Flow / Pressure", unit: "ratio", digits: 2 },
  s13: { label: "Corrected Fan Speed", unit: "rpm", digits: 2 },
  s14: { label: "Corrected Core Speed", unit: "rpm", digits: 2 },
  s15: { label: "Bypass Ratio", unit: "ratio", digits: 3 },
  s17: { label: "Bleed Enthalpy", unit: "index", digits: 1 },
  s20: { label: "HPT Coolant Bleed", unit: "lbm/s", digits: 2 },
  s21: { label: "LPT Coolant Bleed", unit: "lbm/s", digits: 2 },
};

const MACHINE_ICONS: Record<number, string> = {
  1: "cnc",
  2: "pump",
  3: "compressor",
  4: "turbine",
  5: "conveyor",
  6: "grinder",
};

export const machineIcon = (machine: { id: number; type?: string }) => {
  if (MACHINE_ICONS[machine.id]) return MACHINE_ICONS[machine.id];
  const t = (machine.type ?? "").toLowerCase();
  if (t.includes("pump")) return "pump";
  if (t.includes("comp")) return "compressor";
  if (t.includes("turb")) return "turbine";
  if (t.includes("conv")) return "conveyor";
  if (t.includes("grind")) return "grinder";
  return "cnc";
};

export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export const statusTone = (health: number, machineStatus?: string): "normal" | "warning" | "critical" | "idle" => {
  if (machineStatus === "idle") return "idle";
  if (machineStatus === "failed" || machineStatus === "critical" || health < 30) return "critical";
  if (machineStatus === "warning" || health < 60) return "warning";
  return "normal";
};

export const healthBucket = (health: number): "normal" | "warning" | "critical" =>
  health >= 60 ? "normal" : health >= 30 ? "warning" : "critical";

export const statusLabel: Record<string, string> = {
  normal: "Healthy",
  running: "Healthy",
  warning: "Warning",
  critical: "Critical",
  failed: "Failed",
  idle: "Idle",
  paused: "Paused",
};

export const money = (amount: number) =>
  `${amount < 0 ? "−" : ""}₹${Math.round(Math.abs(amount || 0)).toLocaleString("en-IN")}`;

export const number = (value: number, digits = 0) =>
  (value ?? 0).toLocaleString("en-IN", { maximumFractionDigits: digits });

export const signed = (value: number, digits = 0) =>
  `${value > 0 ? "+" : ""}${number(value, digits)}`;

export const machineTag = (id: number) => `M-${String(id).padStart(2, "0")}`;

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export const dateLabel = (date: string) => {
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime()) ? date : dateFormat.format(parsed);
};
