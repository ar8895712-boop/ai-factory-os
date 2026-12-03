import { useState } from "react";
import {
  dateLabel,
  defaultOverride,
  isOverride,
  loadLocal,
  money,
  number,
  presets,
  saveLocal,
  signed,
  simulate,
  type Asset,
  type Config,
  type Overrides,
  type SimMetric,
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
type Run = {
  id: string;
  name: string;
  description: string;
  horizon: number;
  savings: number;
  overrides: Overrides;
  date: string;
};
const legend = [
  { label: "Baseline", color: chartColors.idle },
  { label: "Scenario", color: chartColors.blue },
];
const ledger: { label: string; key: keyof SimMetric; units?: string; lower?: boolean }[] = [
  { label: "Production Output", key: "units", units: "units" },
  { label: "Unplanned Downtime", key: "unplanned", units: "h", lower: true },
  { label: "Planned Stoppage", key: "planned", units: "h" },
  { label: "Energy Consumed", key: "energy", units: "kWh", lower: true },
  { label: "Total Financial Cost", key: "cost", lower: true },
];
const copyOverrides = (index: number) => ({ ...presets[index].overrides });

export function Simulator({
  assets,
  config,
  notify,
}: {
  assets: Asset[];
  config: Config;
  notify: (text: string) => void;
}) {
  const [horizon, setHorizon] = useState(168);
  const [machine, setMachine] = useState(3);
  const [preset, setPreset] = useState(0);
  const [overrides, setOverrides] = useState<Overrides>(() => copyOverrides(0));
  const [tab, setTab] = useState<Tab>("compare");
  const [result, setResult] = useState(() => simulate(assets, config, 168, copyOverrides(0)));
  const [dirty, setDirty] = useState(false);
  const [history, setHistory] = useState<Run[]>(() => loadLocal("runs", []));
  const current = overrides[machine] ?? defaultOverride;
  const { baseline, scenario } = result;
  const base = baseline.total,
    next = scenario.total;
  const savings = base.cost - next.cost;
  const tune = (change: Partial<typeof defaultOverride>) => {
    setOverrides({ ...overrides, [machine]: { ...current, ...change } });
    setPreset(-1);
    setDirty(true);
  };
  const run = () => {
    const calculated = simulate(assets, config, horizon, overrides);
    setResult(calculated);
    setDirty(false);
    const active = Object.values(overrides).filter(isOverride).length;
    const item = {
      id: crypto.randomUUID(),
      name: presets[preset]?.name ?? "Custom scenario",
      description:
        presets[preset]?.description ??
        `${active} asset ${active === 1 ? "override" : "overrides"} applied to the current fleet.`,
      horizon,
      savings: calculated.baseline.total.cost - calculated.scenario.total.cost,
      overrides,
      date: new Date().toISOString(),
    };
    const updated = [item, ...history].slice(0, 24);
    setHistory(updated);
    notify(
      saveLocal("runs", updated)
        ? "Scenario simulated and saved to run history."
        : "Scenario simulated; browser storage is unavailable.",
    );
  };
  const comparison = (label: string, key: keyof SimMetric) => ({
    label,
    values: [
      { value: base[key], color: legend[0].color },
      { value: next[key], color: legend[1].color },
    ],
  });
  return (
    <div className="stack screen-enter">
      <Heading
        kicker="PRODUCTION ROI LAB"
        title="What-If Production Simulator"
        subtitle="Compare maintenance interventions against a no-action baseline before changing production."
        aside={
          <div className="action-wrap">
            <Badge tone="violet">
              <Icon name="flask" size={14} /> Discrete-event demo
            </Badge>
            <button className="btn btn-primary" onClick={run}>
              <Icon name="play" size={16} /> Simulate Scenario
            </button>
          </div>
        }
      />
      <section>
        <div className="section-label">
          <Icon name="layers" size={16} /> SCENARIO TEMPLATES
        </div>
        <div className="preset-grid">
          {presets.map((item, i) => (
            <button
              type="button"
              key={item.name}
              className={`panel preset ${preset === i ? "selected" : ""}`}
              aria-pressed={preset === i}
              onClick={() => {
                setPreset(i);
                setOverrides(copyOverrides(i));
                setMachine(3);
                setHorizon(168);
                setDirty(true);
              }}
            >
              <span className="icon-tile small tone-blue">
                <Icon name={item.icon} size={17} />
              </span>
              <span>
                <strong>{item.title}</strong>
                <small className="preset-machine mono">{item.sub}</small>
                <p>{item.description}</p>
                <span className="preset-meta mono">
                  168h <b>·</b> 1 modified asset
                </span>
              </span>
              {preset === i && (
                <span className="preset-check tone-text tone-blue">
                  <Icon name="check" size={16} />
                </span>
              )}
            </button>
          ))}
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
          {assets.map(({ machine: asset }) => (
            <button
              className={machine === asset.id ? "selected" : ""}
              key={asset.id}
              onClick={() => setMachine(asset.id)}
              aria-pressed={machine === asset.id}
            >
              {isOverride(overrides[asset.id]) && (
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
              <strong className="mono tone-text tone-blue">{current.speed.toFixed(2)}×</strong>
            </span>
            <input
              type="range"
              min="0.5"
              max="1.5"
              step="0.05"
              value={current.speed}
              onChange={(event) => tune({ speed: Number(event.target.value) })}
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
              aria-checked={current.shutdown}
              onClick={() => tune({ shutdown: !current.shutdown })}
            >
              <span className="toggle" />
              {current.shutdown ? "Maintenance Active" : "No Shutdown"}
            </button>
          </div>
          <label className="field">
            Maintenance Duration (hours)
            <input
              type="number"
              disabled={!current.shutdown}
              value={current.duration}
              min={1}
              max={48}
              step={1}
              onChange={(event) => {
                const hours = event.target.valueAsNumber;
                if (Number.isFinite(hours)) tune({ duration: Math.min(48, Math.max(1, hours)) });
              }}
            />
          </label>
          <label className="field">
            Shift Load To Peer
            <select
              value={current.peer}
              onChange={(event) => tune({ peer: Number(event.target.value) })}
            >
              <option value={0}>No Peer</option>
              {assets
                .filter(({ machine: asset }) => asset.id !== machine)
                .map(({ machine: asset }) => (
                  <option value={asset.id} key={asset.id}>
                    {asset.name} · spare capacity
                  </option>
                ))}
            </select>
          </label>
        </div>
      </section>
      <section className={`roi-banner ${savings >= 0 ? "roi-positive" : "roi-negative"}`}>
        <div>
          <div className="action-wrap">
            <Badge tone={savings >= 0 ? "normal" : "critical"}>
              <Icon name={savings >= 0 ? "up" : "down"} size={14} />{" "}
              {savings >= 0 ? "COST SAVINGS" : "COST INCREASE"}
            </Badge>
            <span className="mono roi-horizon">{result.horizon}h horizon</span>
            {dirty && <Badge tone="warning">Parameters changed · run again</Badge>}
          </div>
          <div className="roi-amount mono">
            {savings > 0 ? "+" : ""}
            {money(savings)}
          </div>
          <h2>Net financial impact vs baseline</h2>
          <p>
            {savings > 0
              ? "Intervention reduces the modeled financial cost over this horizon."
              : savings < 0
                ? "This intervention costs more than the modeled no-action baseline."
                : "Scenario and baseline have the same modeled financial cost."}
          </p>
        </div>
        <div className="roi-stats">
          {[
            {
              label: "Downtime Avoided",
              value: `${signed(base.unplanned - next.unplanned, 1)} hrs`,
            },
            { label: "Production Delta", value: `${signed(next.units - base.units)} units` },
            { label: "Energy Saved", value: `${signed(base.energy - next.energy)} kWh` },
            {
              label: "Failures Prevented",
              value: `${signed(base.failures - next.failures)} events`,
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
                subtitle="Total modeled costs over the selected horizon"
              />
              <BarChart
                currency
                groups={[comparison("Total financial cost", "cost")]}
                legend={legend}
              />
            </section>
            <section className="panel content-panel">
              <PanelHeading
                title="Operational Metrics Comparison"
                subtitle="Planned and unplanned stoppage in hours"
              />
              <BarChart
                groups={[
                  comparison("Unplanned DT", "unplanned"),
                  comparison("Planned DT", "planned"),
                  comparison("Breakdowns", "failures"),
                ]}
                legend={legend}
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
                  {ledger.map(({ label, key, units, lower }) => {
                    const diff = next[key] - base[key],
                      favorable = (lower ? -diff : diff) > 0;
                    const fmt = (value: number) =>
                      key === "cost" ? money(value) : `${number(value, 1)} ${units}`;
                    return (
                      <tr key={key}>
                        <td>{label}</td>
                        <td className="mono">{fmt(base[key])}</td>
                        <td className="mono">{fmt(next[key])}</td>
                        <td
                          className={`mono ${diff && key !== "planned" ? `tone-text tone-${favorable ? "normal" : "critical"}` : ""}`}
                        >
                          {diff > 0 ? "+" : ""}
                          {fmt(diff)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
      {tab === "timeline" && (
        <div className="equal-grid">
          {(
            [
              { key: "cost", title: "Cumulative Operational Cost (₹)" },
              { key: "units", title: "Cumulative Production (Units)" },
            ] as const
          ).map(({ key, title }) => (
            <section className="panel content-panel" key={key}>
              <PanelHeading title={title} subtitle={`${result.horizon}h simulation horizon`} />
              <LineChart
                unit="h"
                currency={key === "cost"}
                labels={baseline.timeline.map(({ hour }) => hour)}
                series={[
                  {
                    name: "Baseline",
                    color: legend[0].color,
                    values: baseline.timeline.map((point) => point[key]),
                  },
                  {
                    name: "Scenario",
                    color: legend[1].color,
                    values: scenario.timeline.map((point) => point[key]),
                    area: true,
                  },
                ]}
              />
            </section>
          ))}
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
                {scenario.rows.map(({ machine: asset, total }) => (
                  <tr key={asset.id}>
                    <td>{asset.name}</td>
                    {[
                      number(total.units),
                      `${number(total.operating, 1)} h`,
                      `${number(total.unplanned, 1)} h`,
                      `${number(total.planned, 1)} h`,
                      total.failures,
                      `${number(total.energy)} kWh`,
                      money(total.cost),
                    ].map((value, index) => (
                      <td className="mono nowrap" key={index}>
                        {value}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      <section className="panel content-panel">
        <PanelHeading
          title="Saved What-If Run History"
          subtitle="Scenario runs saved in this browser"
          aside={
            <Badge className="mono">
              <Icon name="database" size={14} /> {history.length} SAVED
            </Badge>
          }
        />
        {history.length ? (
          <div className="history-list">
            {history.map((item) => (
              <div key={item.id}>
                <span className="icon-tile small tone-violet">
                  <Icon name="flask" size={16} />
                </span>
                <div>
                  <strong>{item.name}</strong>
                  <p>{item.description}</p>
                </div>
                <small className="mono">
                  {item.horizon}h · {dateLabel(item.date)}
                </small>
                <strong
                  className={`mono tone-text tone-${item.savings >= 0 ? "normal" : "critical"}`}
                >
                  {item.savings > 0 ? "+" : ""}
                  {money(item.savings)}
                </strong>
                <button
                  className="btn btn-inspect"
                  onClick={() => {
                    setOverrides(item.overrides);
                    setHorizon(item.horizon);
                    setPreset(-1);
                    setDirty(true);
                    window.scrollTo(0, 0);
                    notify(
                      "Saved inputs loaded. Run the scenario to compare against current telemetry.",
                    );
                  }}
                >
                  Load
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <Icon name="database" size={23} />
            <strong>No saved runs yet</strong>
            <p>Simulate a scenario to add its results to the run history.</p>
          </div>
        )}
      </section>
    </div>
  );
}
