import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import {
  healthBucket,
  money,
  statusTone,
  type ActionOption,
  type BusinessConfig,
  type FleetBusinessSummary,
  type HealingDecision,
  type MachineSummary,
  type Tone,
} from "./model";
import {
  Badge,
  BarChart,
  chartColors,
  Donut,
  Heading,
  Icon,
  KpiCard,
  MachineSelector,
  PanelHeading,
} from "./ui";

const configFields: readonly [keyof BusinessConfig, string][] = [
  ["loss_per_hour", "Loss / Hour (₹)"],
  ["planned_maintenance_cost_per_hour", "Planned Maintenance Cost / Hour (₹)"],
  ["energy_tariff_per_kwh", "Energy Tariff / kWh (₹)"],
  ["machine_power_kw", "Machine Power (kW)"],
  ["delay_penalty_per_hour", "Delay Penalty / Hour (₹)"],
  ["daily_production_target", "Daily Production Target (units)"],
  ["avg_spare_part_cost", "Avg Spare Part Cost (₹)"],
];

const ACTION_ICONS: Record<string, string> = {
  reduce_speed: "gauge",
  shift_load: "shuffle",
  alert_operator: "bell",
  schedule_maintenance: "wrench",
};

function FormulaAccordionCard({
  title,
  metric,
  formula,
  tone,
  defaultOpen,
}: {
  title: string;
  metric: string;
  formula: string;
  tone: Tone;
  defaultOpen?: boolean;
}) {
  return (
    <details className="inner-accordion" open={defaultOpen || undefined}>
      <summary>
        <span>{title}</span>
        <strong className={`mono tone-text tone-${tone}`}>{metric}</strong>
        <Icon name="chevron" size={16} />
      </summary>
      <p className="formula mono">{formula}</p>
    </details>
  );
}

function SelfHealingOptionCard({ option, chosen }: { option: ActionOption; chosen: boolean }) {
  const icon = ACTION_ICONS[option.action_name] ?? "wrench";
  return (
    <div className={`option-card ${chosen ? "chosen-option" : ""}`}>
      <span className={`icon-tile small tone-${chosen ? "normal" : "idle"}`}>
        <Icon name={icon} size={15} />
      </span>
      <div>
        <strong className="mono">{option.action_name.replace(/_/g, " ").toUpperCase()}</strong>
        <p>{option.description}</p>
        <small>{option.reasoning}</small>
      </div>
      <div>
        <Badge tone={option.feasible ? "normal" : "idle"}>
          {option.feasible ? "Feasible" : "Infeasible"}
        </Badge>
        {option.feasible && (
          <strong className="mono">{money(option.expected_cost_inr)}</strong>
        )}
      </div>
    </div>
  );
}

function ConfigForm({
  config,
  onSaved,
}: {
  config: BusinessConfig | null;
  onSaved: (next: BusinessConfig) => Promise<void>;
}) {
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    if (!config) return;
    setDraft(
      Object.fromEntries(configFields.map(([key]) => [key, String(config[key] ?? "")])),
    );
  }, [config]);

  if (!config) return null;

  return (
    <details className="panel config-panel" open>
      <summary>
        <span className="icon-tile small tone-blue">
          <Icon name="terminal" size={16} />
        </span>
        <span>
          Live Business Config <small className="mono">config.yaml</small>
        </span>
        <Icon name="chevron" size={17} />
      </summary>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          setSaving(true);
          setFeedback("");
          try {
            const payload: BusinessConfig = {
              loss_per_hour: Number(draft.loss_per_hour),
              planned_maintenance_cost_per_hour: Number(draft.planned_maintenance_cost_per_hour),
              energy_tariff_per_kwh: Number(draft.energy_tariff_per_kwh),
              machine_power_kw: Number(draft.machine_power_kw),
              delay_penalty_per_hour: Number(draft.delay_penalty_per_hour),
              daily_production_target: Number(draft.daily_production_target),
              avg_spare_part_cost: Number(draft.avg_spare_part_cost),
            };
            await onSaved(payload);
            setFeedback("Saved to config.yaml — exposure and self-healing updated immediately.");
          } catch (error) {
            setFeedback(`Save failed: ${(error as Error).message}`);
          } finally {
            setSaving(false);
          }
        }}
      >
        <p>
          Edit financial assumptions in <code className="mono">config.yaml</code> — backend
          calculations update immediately without server restart.
        </p>
        <div className="config-grid">
          {configFields.map(([key, label]) => (
            <label className="field" key={key}>
              {label}
              <input
                required
                type="number"
                min="0"
                max="100000000"
                step={key === "energy_tariff_per_kwh" ? "0.01" : "1"}
                value={draft[key] ?? ""}
                onChange={(event) => {
                  setDraft({ ...draft, [key]: event.target.value });
                  setFeedback("");
                }}
              />
            </label>
          ))}
        </div>
        <div className="save-row">
          <button className="btn btn-primary" type="submit" disabled={saving}>
            <Icon name="check" size={16} /> {saving ? "Saving…" : "Save to config.yaml"}
          </button>
          <output>{feedback}</output>
        </div>
      </form>
    </details>
  );
}

export function BusinessImpact({
  machines,
  selectedId,
  onSelect,
  notify,
}: {
  machines: MachineSummary[];
  selectedId: number;
  onSelect: (id: number) => void;
  notify: (text: string) => void;
}) {
  const [fleet, setFleet] = useState<FleetBusinessSummary | null>(null);
  const [config, setConfig] = useState<BusinessConfig | null>(null);
  const [healing, setHealing] = useState<HealingDecision | null>(null);
  const [overrideHealth, setOverrideHealth] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [healLoading, setHealLoading] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [summary, cfg] = await Promise.all([
        api.getFleetBusinessSummary(),
        api.getBusinessConfig(),
      ]);
      setFleet(summary);
      setConfig(cfg);
    } catch (error) {
      console.error("Failed to load business impact:", error);
      notify(`Failed to load financial data: ${(error as Error).message}`);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  const evaluateHealing = useCallback(
    async (machineId: number, override: number | null = null) => {
      setHealLoading(true);
      setOverrideHealth(override);
      try {
        const decision = await api.triggerSelfHealing(machineId, override);
        setHealing(decision);
      } catch (error) {
        console.error("Self-healing failed:", error);
        notify(`Self-healing error: ${(error as Error).message}`);
      } finally {
        setHealLoading(false);
      }
    },
    [notify],
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (selectedId) {
      void evaluateHealing(selectedId, null);
    }
  }, [selectedId, evaluateHealing]);

  if (loading && !fleet) {
    return (
      <div className="empty-state" role="status">
        <Icon name="rupee" size={24} />
        <strong>Loading financial exposure models…</strong>
      </div>
    );
  }

  const perMachine = fleet?.per_machine ?? [];
  const selectedImpact =
    perMachine.find((m) => m.machine_id === selectedId) ?? perMachine[0];

  const selectorMachines: MachineSummary[] =
    machines.length > 0
      ? machines
      : perMachine.map((m) => ({
          id: m.machine_id,
          name: m.machine_name,
          type: "",
          location: "",
          demo_engine_id: null,
          current_cycle: 1,
          max_cycle: 180,
          status: m.alert_level,
          health_score: m.health_score,
          rul_predicted: m.rul_predicted,
          anomaly_score: m.anomaly_score,
          failure_probability: m.failure_probability,
        }));

  return (
    <div className="stack screen-enter">
      <Heading
        kicker="FINANCIAL INTELLIGENCE"
        title="Business Impact & Self-Healing"
        subtitle="Financial exposure in ₹ · transparent formulas · minimum-cost corrective actions."
        aside={
          <button
            className="btn"
            onClick={async () => {
              await loadData();
              if (selectedId) await evaluateHealing(selectedId, null);
              notify("Financial exposure recalculated from live telemetry.");
            }}
          >
            <Icon name="reset" size={16} /> Refresh
          </button>
        }
      />
      {fleet && (
        <>
          <div className="kpi-grid four">
            <KpiCard
              title="Daily Exposure"
              value={money(fleet.fleet_total_daily_exposure_inr)}
              hint={`Estimated across ${fleet.machines_count} assets`}
              icon="rupee"
              tone="critical"
              valueTone="critical"
            />
            <KpiCard
              title="Monthly Projection"
              value={money(fleet.fleet_total_daily_exposure_monthly_inr)}
              hint="30 × daily exposure"
              icon="chart"
              tone="warning"
              valueTone="warning"
            />
            <KpiCard
              title="Critical Machines"
              value={fleet.critical_machines.length}
              hint={fleet.critical_machines.join(", ") || "No critical assets"}
              icon="shield"
              tone={fleet.critical_machines.length ? "critical" : "normal"}
            />
            <KpiCard
              title="Highest Exposure"
              value={<span className="kpi-name">{fleet.worst_machine ?? "—"}</span>}
              hint={
                <strong className="mono">
                  {fleet.worst_machine
                    ? `${money(fleet.worst_machine_exposure_inr)} / day`
                    : "N/A"}
                </strong>
              }
              icon="bolt"
              tone="violet"
            />
          </div>
          <div className="equal-grid">
            <section className="panel content-panel">
              <PanelHeading
                title="Daily ₹ Exposure per Machine"
                subtitle="Color indicates current asset condition"
              />
              <BarChart
                currency
                groups={perMachine.map((m) => ({
                  label: m.machine_name,
                  values: [
                    {
                      value: Math.round(m.total_daily_exposure_inr),
                      color: chartColors[healthBucket(m.health_score)],
                    },
                  ],
                }))}
              />
            </section>
            <section className="panel content-panel">
              <PanelHeading
                title="Fleet Cost Breakdown"
                subtitle="Share of total daily financial exposure"
              />
              <Donut
                segments={[
                  {
                    label: "Downtime Risk",
                    value: fleet.breakdown.downtime_risk_inr,
                    color: chartColors.critical,
                  },
                  {
                    label: "Delay Penalty",
                    value: fleet.breakdown.delay_penalty_inr,
                    color: chartColors.warning,
                  },
                  {
                    label: "Energy Waste",
                    value: fleet.breakdown.energy_waste_inr,
                    color: chartColors.blue,
                  },
                ]}
              />
            </section>
          </div>
        </>
      )}

      <div className="section-label">
        <Icon name="cpu" size={16} /> MACHINE DRILL-DOWN
      </div>
      <MachineSelector
        machines={selectorMachines}
        active={selectedImpact?.machine_id ?? selectedId}
        onSelect={(id) => {
          onSelect(id);
        }}
      />

      {selectedImpact && (
        <div className="equal-grid">
          <section className="panel content-panel">
            <PanelHeading
              title={`${selectedImpact.machine_name} — Daily Cost Breakdown`}
              subtitle="Expand any line item to inspect the exact backend calculation."
            />
            <div className="accordion-stack" key={selectedImpact.machine_id}>
              <FormulaAccordionCard
                defaultOpen
                title="Downtime Risk"
                metric={money(selectedImpact.downtime_risk.expected_downtime_cost_inr)}
                tone="critical"
                formula={selectedImpact.downtime_risk.formula}
              />
              <FormulaAccordionCard
                title="Energy Waste / Day"
                metric={money(selectedImpact.energy_waste.daily_energy_waste_inr)}
                tone="warning"
                formula={selectedImpact.energy_waste.formula}
              />
              <FormulaAccordionCard
                title="Delivery Delay Penalty / Day"
                metric={money(selectedImpact.delay_penalty.daily_delay_penalty_inr)}
                tone="warning"
                formula={selectedImpact.delay_penalty.formula}
              />
              <FormulaAccordionCard
                title="Maintenance Savings: Plan vs Emergency"
                metric={`Save ${money(selectedImpact.maintenance_savings.savings_if_planned_inr)}`}
                tone="normal"
                formula={selectedImpact.maintenance_savings.formula}
              />
            </div>
            <div className="cost-total">
              <strong>Total Daily Exposure</strong>
              <strong className="mono tone-text tone-critical">
                {money(selectedImpact.total_daily_exposure_inr)}
              </strong>
            </div>
            <p className="recommendation">
              <Icon name="info" size={17} />
              {selectedImpact.recommendation}
            </p>
          </section>

          <section className="panel content-panel">
            <PanelHeading
              title="Self-Healing Rule Engine"
              subtitle="Evaluates four options and recommends the lowest-cost feasible action."
              aside={
                <Badge
                  tone={statusTone(healing?.trigger_health ?? selectedImpact.health_score)}
                  className="mono"
                >
                  HEALTH {(healing?.trigger_health ?? selectedImpact.health_score).toFixed(0)}%
                </Badge>
              }
            />
            <div className="action-wrap">
              <button
                className="btn btn-primary"
                disabled={healLoading}
                onClick={() => void evaluateHealing(selectedImpact.machine_id, null)}
              >
                {healLoading && overrideHealth === null ? "Evaluating…" : "Evaluate Current State"}
              </button>
              <button
                className="btn btn-critical"
                disabled={healLoading}
                onClick={() => void evaluateHealing(selectedImpact.machine_id, 20)}
              >
                Simulate Critical (20)
              </button>
              <button
                className="btn btn-warning"
                disabled={healLoading}
                onClick={() => void evaluateHealing(selectedImpact.machine_id, 55)}
              >
                Simulate Warning (55)
              </button>
            </div>
            {healing ? (
              <>
                <div className="chosen-banner">
                  <span className="icon-tile small tone-normal">
                    <Icon name="check" size={17} />
                  </span>
                  <div>
                    <small>
                      CHOSEN ACTION{overrideHealth !== null ? ` · OVERRIDE (${overrideHealth}%)` : ""}
                    </small>
                    <strong className="mono">
                      {healing.chosen_action.replace(/_/g, " ").toUpperCase()}
                    </strong>
                  </div>
                  <strong className="mono">{money(healing.chosen_cost_inr)}</strong>
                </div>
                <div className="option-list">
                  {healing.all_options.map((option) => (
                    <SelfHealingOptionCard
                      key={option.action_name}
                      option={option}
                      chosen={option.action_name === healing.chosen_action}
                    />
                  ))}
                </div>
              </>
            ) : (
              <div className="empty-state" style={{ marginTop: 14 }}>
                <Icon name="bolt" size={22} />
                <strong>Evaluating corrective options…</strong>
              </div>
            )}
          </section>
        </div>
      )}

      <ConfigForm
        config={config}
        onSaved={async (next) => {
          const res = await api.updateBusinessConfig(next);
          setConfig(res.business);
          await loadData();
          if (selectedId) await evaluateHealing(selectedId, overrideHealth);
          notify("config.yaml updated and financial exposure recalculated.");
        }}
      />
    </div>
  );
}
