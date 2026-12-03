import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import {
  dateLabel,
  money,
  number,
  signed,
  type MachineScenarioParam,
  type MachineSummary,
  type WhatIfComparison,
  type WhatIfHistoryItem,
  type WhatIfTemplate,
} from "./model";
import {
  Badge,
  BarChart,
  chartColors,
  Heading,
  Icon,
  LineChart,
  PanelHeading,
  Segments,
} from "./ui";

const horizons = [
  { value: 24, label: "24h" },
  { value: 72, label: "72h" },
  { value: 168, label: "1 Week (168h)" },
  { value: 336, label: "2 Weeks" },
] as const;

const tabs = [
  { value: "compare", label: "Baseline vs Scenario" },
  { value: "timeline", label: "Cumulative Trajectories" },
  { value: "machines", label: "Per-Machine Details" },
] as const;
type Tab = (typeof tabs)[number]["value"];

const legend = [
  { label: "Baseline", color: chartColors.idle },
  { label: "Scenario", color: chartColors.blue },
];

const defaultParam = (machineId: number): MachineScenarioParam => ({
  machine_id: machineId,
  speed_factor: 1.0,
  is_shutdown: false,
  shutdown_duration_hours: 4.0,
  shutdown_start_hour: 0.0,
  shifted_to_machine_id: null,
});

const hasOverride = (p?: MachineScenarioParam) =>
  !!p && (p.speed_factor !== 1.0 || p.is_shutdown || p.shifted_to_machine_id !== null);

const templateIcon = (id: string) => {
  if (id.includes("shift")) return "shuffle";
  if (id.includes("throttle")) return "gauge";
  return "wrench";
};

function normalizeOverrides(
  raw: Record<string, MachineScenarioParam> | undefined,
): Record<number, MachineScenarioParam> {
  const out: Record<number, MachineScenarioParam> = {};
  if (!raw) return out;
  for (const [k, v] of Object.entries(raw)) {
    const mid = Number(k);
    if (!Number.isNaN(mid)) {
      out[mid] = {
        machine_id: mid,
        speed_factor: v.speed_factor ?? 1.0,
        is_shutdown: Boolean(v.is_shutdown),
        shutdown_duration_hours: v.shutdown_duration_hours ?? 4.0,
        shutdown_start_hour: v.shutdown_start_hour ?? 0.0,
        shifted_to_machine_id: v.shifted_to_machine_id ?? null,
      };
    }
  }
  return out;
}

export function Simulator({
  machines,
  notify,
}: {
  machines: MachineSummary[];
  notify: (text: string) => void;
}) {
  const [templates, setTemplates] = useState<WhatIfTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [scenarioName, setScenarioName] = useState("Proactive 4h Maintenance on Machine 3");
  const [description, setDescription] = useState(
    "Scheduled maintenance to eliminate catastrophic breakdown",
  );
  const [horizon, setHorizon] = useState<number>(168);
  const [activeMachine, setActiveMachine] = useState<number>(3);
  const [overrides, setOverrides] = useState<Record<number, MachineScenarioParam>>({
    3: { ...defaultParam(3), is_shutdown: true, shutdown_duration_hours: 4.0 },
  });
  const [tab, setTab] = useState<Tab>("compare");
  const [running, setRunning] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [result, setResult] = useState<WhatIfComparison | null>(null);
  const [history, setHistory] = useState<WhatIfHistoryItem[]>([]);

  const loadHistory = useCallback(async () => {
    try {
      const rows = await api.getWhatIfHistory(20);
      setHistory(Array.isArray(rows) ? rows : []);
    } catch (error) {
      console.error("Failed to fetch what-if history:", error);
    }
  }, []);

  const runSimulation = useCallback(
    async (
      reqName: string,
      reqDesc: string,
      reqHours: number,
      reqOverrides: Record<number, MachineScenarioParam>,
      silent = false,
    ) => {
      setRunning(true);
      try {
        const res = await api.runWhatIf({
          scenario_name: reqName,
          description: reqDesc,
          sim_hours: reqHours,
          machines: reqOverrides,
        });
        setResult(res);
        setDirty(false);
        await loadHistory();
        if (!silent) notify("SimPy scenario simulated and persisted to SQLite.");
      } catch (error) {
        console.error("What-If run failed:", error);
        notify(`Simulation error: ${(error as Error).message}`);
      } finally {
        setRunning(false);
      }
    },
    [loadHistory, notify],
  );

  useEffect(() => {
    let mounted = true;
    Promise.all([api.getWhatIfTemplates(), api.getWhatIfHistory(20)])
      .then(([tpls, hist]) => {
        if (!mounted) return;
        setTemplates(tpls);
        setHistory(hist);
        if (tpls.length > 0) {
          const first = tpls[0];
          const firstOverrides = normalizeOverrides(first.machines);
          setSelectedTemplateId(first.id);
          setScenarioName(first.name);
          setDescription(first.description);
          setHorizon(first.sim_hours);
          setOverrides(firstOverrides);
          const firstMid = Number(Object.keys(firstOverrides)[0] ?? 3);
          setActiveMachine(firstMid);
          void runSimulation(first.name, first.description, first.sim_hours, firstOverrides, true);
        }
      })
      .catch((error) => {
        console.error("Failed to initialize What-If simulator:", error);
      });
    return () => {
      mounted = false;
    };
  }, [runSimulation]);

  const assetList =
    machines.length > 0
      ? machines.map((m) => ({ id: m.id, name: m.name }))
      : [
          { id: 1, name: "CNC-01" },
          { id: 2, name: "Pump-02" },
          { id: 3, name: "Compressor-03" },
          { id: 4, name: "Turbine-04" },
          { id: 5, name: "Conveyor-05" },
          { id: 6, name: "Grinder-06" },
        ];

  const current = overrides[activeMachine] ?? defaultParam(activeMachine);
  const tune = (patch: Partial<MachineScenarioParam>) => {
    setOverrides((prev) => ({
      ...prev,
      [activeMachine]: { ...current, ...patch, machine_id: activeMachine },
    }));
    setSelectedTemplateId("");
    setScenarioName("Custom What-If Scenario");
    setDescription("Custom multi-machine intervention scenario");
    setDirty(true);
  };

  const base = result?.baseline;
  const scen = result?.scenario;
  const savings = result?.net_savings_inr ?? 0;

  const ledgerRows =
    base && scen && result
      ? [
          {
            label: "Total Production (units)",
            baseVal: `${number(base.total_units_produced, 1)} units`,
            scenVal: `${number(scen.total_units_produced, 1)} units`,
            diffText: `${signed(result.production_delta_units)} units`,
            favorable: result.production_delta_units >= 0,
            neutral: result.production_delta_units === 0,
          },
          {
            label: "Unplanned Failure Downtime",
            baseVal: `${number(base.total_unplanned_downtime_hours, 1)} h`,
            scenVal: `${number(scen.total_unplanned_downtime_hours, 1)} h`,
            diffText: `${signed(-result.downtime_avoided_hours, 1)} h`,
            favorable: result.downtime_avoided_hours >= 0,
            neutral: result.downtime_avoided_hours === 0,
          },
          {
            label: "Planned Maintenance Stoppage",
            baseVal: `${number(base.total_planned_downtime_hours, 1)} h`,
            scenVal: `${number(scen.total_planned_downtime_hours, 1)} h`,
            diffText: `${signed(
              scen.total_planned_downtime_hours - base.total_planned_downtime_hours,
              1,
            )} h`,
            favorable: true,
            neutral: true,
          },
          {
            label: "Energy Consumption (kWh)",
            baseVal: `${number(base.total_energy_kwh)} kWh`,
            scenVal: `${number(scen.total_energy_kwh)} kWh`,
            diffText: `${signed(-result.energy_saved_kwh)} kWh`,
            favorable: result.energy_saved_kwh >= 0,
            neutral: result.energy_saved_kwh === 0,
          },
          {
            label: "Total Financial Cost (₹)",
            baseVal: money(base.total_financial_cost_inr),
            scenVal: money(scen.total_financial_cost_inr),
            diffText:
              savings >= 0 ? `Saves ${money(savings)}` : `Costs ${money(Math.abs(savings))}`,
            favorable: savings >= 0,
            neutral: savings === 0,
          },
        ]
      : [];

  return (
    <div className="stack screen-enter">
      <Heading
        kicker="PRODUCTION ROI LAB"
        title="What-If Production Simulator"
        subtitle="Compare maintenance interventions against an unmanaged baseline using SimPy discrete-event simulation."
        aside={
          <div className="action-wrap">
            <Badge tone="violet">
              <Icon name="flask" size={14} /> SimPy Engine
            </Badge>
            <button
              className="btn btn-primary"
              disabled={running}
              onClick={() => void runSimulation(scenarioName, description, horizon, overrides)}
            >
              <Icon name="play" size={16} />
              {running ? "Running SimPy…" : "Simulate Scenario"}
            </button>
          </div>
        }
      />

      <section>
        <div className="section-label">
          <Icon name="layers" size={16} /> SCENARIO TEMPLATES
        </div>
        <div className="preset-grid">
          {templates.map((tpl) => {
            const selected = selectedTemplateId === tpl.id;
            const modCount = Object.keys(tpl.machines ?? {}).length;
            return (
              <button
                type="button"
                key={tpl.id}
                className={`panel preset ${selected ? "selected" : ""}`}
                aria-pressed={selected}
                onClick={() => {
                  const nextOverrides = normalizeOverrides(tpl.machines);
                  setSelectedTemplateId(tpl.id);
                  setScenarioName(tpl.name);
                  setDescription(tpl.description);
                  setHorizon(tpl.sim_hours);
                  setOverrides(nextOverrides);
                  setActiveMachine(Number(Object.keys(nextOverrides)[0] ?? 3));
                  setDirty(true);
                }}
              >
                <span className="icon-tile small tone-blue">
                  <Icon name={templateIcon(tpl.id)} size={17} />
                </span>
                <span>
                  <strong>{tpl.name}</strong>
                  <p>{tpl.description}</p>
                  <span className="preset-meta mono">
                    {tpl.sim_hours}h <b>·</b> {modCount} modified {modCount === 1 ? "asset" : "assets"}
                  </span>
                </span>
                {selected && (
                  <span className="preset-check tone-text tone-blue">
                    <Icon name="check" size={16} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      <section className="panel content-panel">
        <PanelHeading
          title="Simulation Parameters & Machine Overrides"
          subtitle="Set a time horizon, then tune operating controls for any asset."
          aside={
            <Segments
              items={horizons}
              active={horizon}
              onChange={(value) => {
                setHorizon(value);
                setDirty(true);
              }}
              label="Simulation horizon"
            />
          }
        />
        <div
          className="machine-selector override-selector"
          role="group"
          aria-label="Machine to override"
        >
          {assetList.map((asset) => (
            <button
              className={activeMachine === asset.id ? "selected" : ""}
              key={asset.id}
              onClick={() => setActiveMachine(asset.id)}
              aria-pressed={activeMachine === asset.id}
            >
              {hasOverride(overrides[asset.id]) && (
                <span className="tone-text tone-normal">
                  <i className="dot" />
                </span>
              )}{" "}
              {asset.name}
            </button>
          ))}
        </div>
        <div className="override-grid">
          <label className="field">
            <span>
              Speed Factor{" "}
              <strong className="mono tone-text tone-blue">
                {current.speed_factor.toFixed(2)}×
              </strong>
            </span>
            <input
              type="range"
              min="0.5"
              max="1.5"
              step="0.05"
              value={current.speed_factor}
              onChange={(event) => tune({ speed_factor: Number(event.target.value) })}
            />
            <span className="range-labels mono">
              <small>0.5×</small>
              <small>1.5×</small>
            </span>
          </label>
          <div className="field">
            Proactive Shutdown
            <button
              className="toggle-line"
              type="button"
              role="switch"
              aria-checked={current.is_shutdown}
              onClick={() => tune({ is_shutdown: !current.is_shutdown })}
            >
              <span className="toggle" />
              {current.is_shutdown ? "Maintenance Active" : "No Shutdown"}
            </button>
          </div>
          <label className="field">
            Maintenance Duration (hours)
            <input
              type="number"
              disabled={!current.is_shutdown}
              value={current.shutdown_duration_hours}
              min={1}
              max={48}
              step={1}
              onChange={(event) => {
                const hours = event.target.valueAsNumber;
                if (Number.isFinite(hours)) {
                  tune({ shutdown_duration_hours: Math.min(48, Math.max(1, hours)) });
                }
              }}
            />
          </label>
          <label className="field">
            Shift Load To Peer
            <select
              value={current.shifted_to_machine_id ?? 0}
              onChange={(event) => {
                const val = Number(event.target.value);
                tune({ shifted_to_machine_id: val > 0 ? val : null });
              }}
            >
              <option value={0}>No Peer</option>
              {assetList
                .filter((asset) => asset.id !== activeMachine)
                .map((asset) => (
                  <option value={asset.id} key={asset.id}>
                    {asset.name} · +80% capacity
                  </option>
                ))}
            </select>
          </label>
        </div>
      </section>

      {result && base && scen ? (
        <>
          <section className={`roi-banner ${savings >= 0 ? "roi-positive" : "roi-negative"}`}>
            <div>
              <div className="action-wrap">
                <Badge tone={savings >= 0 ? "normal" : "critical"}>
                  <Icon name={savings >= 0 ? "up" : "down"} size={14} />{" "}
                  {savings >= 0 ? "COST SAVINGS" : "COST INCREASE"}
                </Badge>
                <span className="mono roi-horizon">{result.sim_hours}h horizon</span>
                {dirty && <Badge tone="warning">Parameters changed · run again</Badge>}
              </div>
              <div className="roi-amount mono">
                {savings > 0 ? "+" : ""}
                {money(savings)}
              </div>
              <h2>Net financial impact vs baseline</h2>
              <p>{result.roi_summary}</p>
            </div>
            <div className="roi-stats">
              {[
                {
                  label: "Downtime Avoided",
                  value: `${signed(result.downtime_avoided_hours, 1)} hrs`,
                },
                {
                  label: "Production Delta",
                  value: `${signed(result.production_delta_units)} units`,
                },
                {
                  label: "Energy Saved",
                  value: `${signed(result.energy_saved_kwh)} kWh`,
                },
                {
                  label: "Failures Prevented",
                  value: `${signed(Math.max(0, base.total_failures - scen.total_failures))} events`,
                },
              ].map((stat) => (
                <div key={stat.label}>
                  <span>{stat.label}</span>
                  <strong className="mono">{stat.value}</strong>
                </div>
              ))}
            </div>
          </section>

          <Segments items={tabs} active={tab} onChange={setTab} label="Simulation results view" />

          {tab === "compare" && (
            <>
              <div className="equal-grid">
                <section className="panel content-panel">
                  <PanelHeading
                    title="Financial Cost Comparison (₹)"
                    subtitle="Cost categories over the selected SimPy horizon"
                  />
                  <BarChart
                    currency
                    legend={legend}
                    groups={[
                      {
                        label: "Downtime",
                        values: [
                          { value: base.total_downtime_loss_inr, color: legend[0].color },
                          { value: scen.total_downtime_loss_inr, color: legend[1].color },
                        ],
                      },
                      {
                        label: "Maint.",
                        values: [
                          { value: base.total_maintenance_cost_inr, color: legend[0].color },
                          { value: scen.total_maintenance_cost_inr, color: legend[1].color },
                        ],
                      },
                      {
                        label: "Energy",
                        values: [
                          { value: base.total_energy_cost_inr, color: legend[0].color },
                          { value: scen.total_energy_cost_inr, color: legend[1].color },
                        ],
                      },
                      {
                        label: "Delay",
                        values: [
                          { value: base.total_delay_penalty_inr, color: legend[0].color },
                          { value: scen.total_delay_penalty_inr, color: legend[1].color },
                        ],
                      },
                      {
                        label: "Total",
                        values: [
                          { value: base.total_financial_cost_inr, color: legend[0].color },
                          { value: scen.total_financial_cost_inr, color: legend[1].color },
                        ],
                      },
                    ]}
                  />
                </section>
                <section className="panel content-panel">
                  <PanelHeading
                    title="Operational Metrics Comparison"
                    subtitle="Planned and unplanned downtime hours & failure events"
                  />
                  <BarChart
                    legend={legend}
                    groups={[
                      {
                        label: "Unplanned DT",
                        values: [
                          { value: base.total_unplanned_downtime_hours, color: legend[0].color },
                          { value: scen.total_unplanned_downtime_hours, color: legend[1].color },
                        ],
                      },
                      {
                        label: "Planned DT",
                        values: [
                          { value: base.total_planned_downtime_hours, color: legend[0].color },
                          { value: scen.total_planned_downtime_hours, color: legend[1].color },
                        ],
                      },
                      {
                        label: "Breakdowns",
                        values: [
                          { value: base.total_failures, color: legend[0].color },
                          { value: scen.total_failures, color: legend[1].color },
                        ],
                      },
                    ]}
                  />
                </section>
              </div>
              <section className="panel content-panel table-panel">
                <PanelHeading title="Summary Comparison Ledger" />
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Metric</th>
                        <th>Baseline (No Action)</th>
                        <th>Scenario (Intervention)</th>
                        <th>Variance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ledgerRows.map((row) => (
                        <tr key={row.label}>
                          <td>{row.label}</td>
                          <td className="mono">{row.baseVal}</td>
                          <td className="mono">{row.scenVal}</td>
                          <td
                            className={`mono ${!row.neutral ? `tone-text tone-${row.favorable ? "normal" : "critical"}` : ""}`}
                          >
                            {row.diffText}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          {tab === "timeline" && (
            <div className="equal-grid">
              <section className="panel content-panel">
                <PanelHeading
                  title="Cumulative Operational Cost (₹)"
                  subtitle={`${result.sim_hours}h simulation horizon`}
                />
                <LineChart
                  unit="h"
                  currency
                  labels={base.hourly_trajectory.map((p) => p.hour)}
                  series={[
                    {
                      name: "Baseline",
                      color: legend[0].color,
                      values: base.hourly_trajectory.map((p) => p.cost_inr),
                    },
                    {
                      name: "Scenario",
                      color: legend[1].color,
                      values: scen.hourly_trajectory.map((p) => p.cost_inr),
                      area: true,
                    },
                  ]}
                />
              </section>
              <section className="panel content-panel">
                <PanelHeading
                  title="Cumulative Production (Units)"
                  subtitle={`${result.sim_hours}h simulation horizon`}
                />
                <LineChart
                  unit="h"
                  labels={base.hourly_trajectory.map((p) => p.hour)}
                  series={[
                    {
                      name: "Baseline",
                      color: legend[0].color,
                      values: base.hourly_trajectory.map((p) => p.production),
                    },
                    {
                      name: "Scenario",
                      color: legend[1].color,
                      values: scen.hourly_trajectory.map((p) => p.production),
                      area: true,
                    },
                  ]}
                />
              </section>
            </div>
          )}

          {tab === "machines" && (
            <section className="panel content-panel table-panel">
              <PanelHeading
                title="Per-Machine Simulation Details"
                subtitle="Scenario output by asset"
              />
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      {[
                        "Machine",
                        "Units Produced",
                        "Operating Time",
                        "Unplanned DT",
                        "Planned DT",
                        "Breakdowns",
                        "Energy",
                        "Total Machine Cost",
                      ].map((label) => (
                        <th key={label}>{label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {scen.machines.map((m) => (
                      <tr key={m.machine_id}>
                        <td>{m.machine_name}</td>
                        <td className="mono nowrap">{number(m.units_produced, 1)}</td>
                        <td className="mono nowrap">{number(m.operating_hours, 1)} h</td>
                        <td className="mono nowrap">{number(m.unplanned_downtime_hours, 1)} h</td>
                        <td className="mono nowrap">{number(m.planned_downtime_hours, 1)} h</td>
                        <td className="mono nowrap">{m.failure_count}</td>
                        <td className="mono nowrap">{number(m.energy_kwh)} kWh</td>
                        <td className="mono nowrap">{money(m.total_cost_inr)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      ) : (
        <div className="empty-state">
          <Icon name="flask" size={24} />
          <strong>{running ? "Executing SimPy simulation…" : "Ready to simulate"}</strong>
          <p>Select a scenario template or click Simulate Scenario above.</p>
        </div>
      )}

      <section className="panel content-panel">
        <PanelHeading
          title="Saved What-If Run History"
          subtitle="Persisted in SQLite simulation_results"
          aside={
            <Badge className="mono">
              <Icon name="database" size={14} /> {history.length} SAVED
            </Badge>
          }
        />
        {history.length ? (
          <div className="history-list">
            {history.map((item) => {
              const net = item.net_savings_inr ?? 0;
              return (
                <div key={item.id}>
                  <span className="icon-tile small tone-violet">
                    <Icon name="flask" size={16} />
                  </span>
                  <div>
                    <strong>{item.scenario_name}</strong>
                    <p>{item.description ?? "Saved simulation run"}</p>
                  </div>
                  <small className="mono">
                    {item.sim_hours}h · {dateLabel(item.timestamp)}
                  </small>
                  <strong
                    className={`mono tone-text tone-${net >= 0 ? "normal" : "critical"}`}
                  >
                    {item.net_savings_inr !== null && item.net_savings_inr !== undefined
                      ? `${net > 0 ? "+" : ""}${money(net)}`
                      : "—"}
                  </strong>
                  <button
                    className="btn btn-inspect"
                    onClick={async () => {
                      try {
                        const detail = await api.getWhatIfDetail(item.id);
                        const loadedOverrides = normalizeOverrides(detail.parameters?.machines);
                        setOverrides(loadedOverrides);
                        setHorizon(detail.parameters?.sim_hours ?? item.sim_hours);
                        setScenarioName(detail.scenario_name);
                        setDescription(detail.description ?? "");
                        setSelectedTemplateId("");
                        setDirty(true);
                        const firstMid = Number(Object.keys(loadedOverrides)[0]);
                        if (!Number.isNaN(firstMid)) setActiveMachine(firstMid);
                        window.scrollTo(0, 0);
                        notify("Loaded saved inputs from SQLite. Click Simulate Scenario to re-run.");
                      } catch (error) {
                        notify(`Failed to load saved run: ${(error as Error).message}`);
                      }
                    }}
                  >
                    Load
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="empty-state">
            <Icon name="database" size={23} />
            <strong>No saved runs yet</strong>
            <p>Simulate a scenario to persist its results to SQLite.</p>
          </div>
        )}
      </section>
    </div>
  );
}
