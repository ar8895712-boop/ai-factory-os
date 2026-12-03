import { useState } from "react";
import { costs, money, status, type Asset, type Config, type Tone } from "./model";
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

const configFields = [
  ["loss", "Loss / Hour (₹)"],
  ["planned", "Planned Maintenance Cost / Hour (₹)"],
  ["tariff", "Energy Tariff / kWh (₹)"],
  ["power", "Machine Power (kW)"],
  ["penalty", "Delay Penalty / Hour (₹)"],
  ["target", "Daily Production Target (units)"],
  ["spare", "Avg Spare Part Cost (₹)"],
] as const;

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

function actionsFor(health: number, config: Config) {
  return [
    {
      name: "REDUCE SPEED",
      icon: "gauge",
      description: "Throttle speed to lower thermal and mechanical load.",
      feasible: health >= 30 && health < 85,
      cost: config.penalty * 0.35 + config.loss * (100 - health) * 0.002,
      reasoning: "Throughput penalty plus residual wear risk.",
    },
    {
      name: "SHIFT LOAD",
      icon: "shuffle",
      description: "Route production to a peer with spare capacity.",
      feasible: health < 70,
      cost: config.penalty * 0.6 + config.loss * (100 - health) * 0.003,
      reasoning: "Rerouting penalty and residual downtime risk.",
    },
    {
      name: "ALERT OPERATOR",
      icon: "bell",
      description: "Issue an operator advisory and continue monitoring.",
      feasible: true,
      cost:
        config.penalty * (health >= 70 ? 0.02 : 0.4) +
        config.loss * Math.max(0, 75 - health) * 0.075,
      reasoning: "Low handling cost; retains modeled failure exposure.",
    },
    {
      name: "SCHEDULE MAINTENANCE",
      icon: "wrench",
      description: "Reserve a four-hour planned maintenance window.",
      feasible: health < 70,
      cost: config.planned * 4 + config.spare * 0.45,
      reasoning: "Four hours of service plus estimated parts.",
    },
  ];
}
type Option = ReturnType<typeof actionsFor>[number];
function SelfHealingOptionCard({ option, chosen }: { option: Option; chosen: boolean }) {
  return (
    <div className={`option-card ${chosen ? "chosen-option" : ""}`}>
      <span className={`icon-tile small tone-${chosen ? "normal" : "idle"}`}>
        <Icon name={option.icon} size={15} />
      </span>
      <div>
        <strong className="mono">{option.name}</strong>
        <p>{option.description}</p>
        <small>
          {option.feasible
            ? option.reasoning
            : "This health state falls outside the policy limits."}
        </small>
      </div>
      <div>
        <Badge tone={option.feasible ? "normal" : "idle"}>
          {option.feasible ? "Feasible" : "Infeasible"}
        </Badge>
        {option.feasible && <strong className="mono">{money(option.cost)}</strong>}
      </div>
    </div>
  );
}

function ConfigForm({ config, onSave }: { config: Config; onSave: (config: Config) => boolean }) {
  const [draft, setDraft] = useState<Record<keyof Config, string>>(
    () =>
      Object.fromEntries(configFields.map(([key]) => [key, String(config[key])])) as Record<
        keyof Config,
        string
      >,
  );
  const [feedback, setFeedback] = useState("");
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
        onSubmit={(event) => {
          event.preventDefault();
          const updated = Object.fromEntries(
            configFields.map(([key]) => [key, Number(draft[key])]),
          ) as Config;
          setFeedback(
            onSave(updated)
              ? "Saved to this browser. No server YAML file was changed."
              : "Applied for this session; browser storage is unavailable.",
          );
        }}
      >
        <p>
          Changes update exposure and scenario calculations. This workspace stores configuration
          locally.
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
                step={key === "tariff" ? "0.01" : "1"}
                value={draft[key]}
                onChange={(event) => {
                  setDraft({ ...draft, [key]: event.target.value });
                  setFeedback("");
                }}
              />
            </label>
          ))}
        </div>
        <div className="save-row">
          <button className="btn btn-primary" type="submit">
            <Icon name="check" size={16} /> Save configuration
          </button>
          <output>{feedback}</output>
        </div>
      </form>
    </details>
  );
}

export function BusinessImpact({
  assets,
  asset,
  config,
  onSelect,
  onSave,
  notify,
}: {
  assets: Asset[];
  asset: Asset;
  config: Config;
  onSelect: (id: number) => void;
  onSave: (config: Config) => boolean;
  notify: (text: string) => void;
}) {
  const [simulation, setSimulation] = useState<number | null>(null);
  const items = assets.map((entry) => ({ ...entry, cost: costs(entry, config) }));
  const total = items.reduce((sum, row) => sum + row.cost.total, 0);
  const worst = items.reduce((max, next) => (next.cost.total > max.cost.total ? next : max));
  const critical = items.filter((row) => status(row.reading.health) === "critical");
  const selectedCosts = costs(asset, config);
  const health = simulation ?? asset.reading.health;
  const options = actionsFor(health, config);
  const chosen = options
    .filter((opt) => opt.feasible)
    .reduce((best, next) => (next.cost < best.cost ? next : best));
  return (
    <div className="stack screen-enter">
      <Heading
        kicker="FINANCIAL INTELLIGENCE"
        title="Business Impact & Self-Healing"
        subtitle="Financial exposure in ₹ · transparent formulas · minimum-cost corrective actions."
        aside={
          <button
            className="btn"
            onClick={() => {
              setSimulation(null);
              notify("Financial exposure recalculated from current telemetry.");
            }}
          >
            <Icon name="reset" size={16} /> Refresh
          </button>
        }
      />
      <div className="kpi-grid four">
        <KpiCard
          title="Daily Exposure"
          value={money(total)}
          hint="Estimated across 6 assets"
          icon="rupee"
          tone="critical"
          valueTone="critical"
        />
        <KpiCard
          title="Monthly Projection"
          value={money(total * 30)}
          hint="30 × daily exposure"
          icon="chart"
          tone="warning"
          valueTone="warning"
        />
        <KpiCard
          title="Critical Machines"
          value={critical.length}
          hint={critical.map((item) => item.machine.name).join(", ") || "No critical assets"}
          icon="shield"
          tone="critical"
        />
        <KpiCard
          title="Highest Exposure"
          value={<span className="kpi-name">{worst.machine.name}</span>}
          hint={<strong className="mono">{money(worst.cost.total)} / day</strong>}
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
            groups={items.map(({ machine, reading, cost }) => ({
              label: machine.name,
              values: [{ value: cost.total, color: chartColors[status(reading.health)] }],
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
                value: items.reduce((n, item) => n + item.cost.downtime, 0),
                color: chartColors.critical,
              },
              {
                label: "Delay Penalty",
                value: items.reduce((n, item) => n + item.cost.delay, 0),
                color: chartColors.warning,
              },
              {
                label: "Energy Waste",
                value: items.reduce((n, item) => n + item.cost.energy, 0),
                color: chartColors.blue,
              },
            ]}
          />
        </section>
      </div>
      <div className="section-label">
        <Icon name="cpu" size={16} /> MACHINE DRILL-DOWN
      </div>
      <MachineSelector
        assets={assets}
        active={asset.machine.id}
        onSelect={(id) => {
          onSelect(id);
          setSimulation(null);
        }}
      />
      <div className="equal-grid">
        <section className="panel content-panel">
          <PanelHeading
            title={`${asset.machine.name} — Daily Cost Breakdown`}
            subtitle="Expand any line item to inspect the model."
          />
          <div className="accordion-stack" key={asset.machine.id}>
            <FormulaAccordionCard
              defaultOpen
              title="Downtime Risk"
              metric={money(selectedCosts.downtime)}
              tone="critical"
              formula={`${selectedCosts.hours.toFixed(3)} expected downtime h × ${money(config.loss)}/h ≈ ${money(selectedCosts.downtime)}`}
            />
            <FormulaAccordionCard
              title="Energy Waste / Day"
              metric={money(selectedCosts.energy)}
              tone="warning"
              formula={`${selectedCosts.wasteKwh.toFixed(2)} wasted kWh × ₹${config.tariff.toLocaleString("en-IN")}/kWh ≈ ${money(selectedCosts.energy)}`}
            />
            <FormulaAccordionCard
              title="Delivery Delay Penalty / Day"
              metric={money(selectedCosts.delay)}
              tone="warning"
              formula={`${selectedCosts.delayHours.toFixed(3)} expected delay h × ${money(config.penalty)}/h ≈ ${money(selectedCosts.delay)}`}
            />
            <FormulaAccordionCard
              title="Maintenance Savings: Plan vs Emergency"
              metric={`Save ${money(selectedCosts.saving)}`}
              tone="normal"
              formula={`max(0, 2h × ${money(config.loss)} + ${money(config.spare)} parts − 4h × ${money(config.planned)}) = ${money(selectedCosts.saving)}`}
            />
          </div>
          <div className="cost-total">
            <strong>Total Daily Exposure</strong>
            <strong className="mono tone-text tone-critical">{money(selectedCosts.total)}</strong>
          </div>
          <p className="recommendation">
            <Icon name="info" size={17} />
            {asset.reading.health < 60
              ? "Plan service before predicted failure to reduce interruption and emergency repair costs."
              : "Maintain the current operating plan and monitor the asset for changes in failure risk."}
          </p>
        </section>
        <section className="panel content-panel">
          <PanelHeading
            title="Self-Healing Rule Engine"
            subtitle="Evaluates four options and recommends the lowest-cost feasible action."
            aside={<Badge className="mono">HEALTH {health}%</Badge>}
          />
          <div className="action-wrap">
            <button
              className="btn btn-primary"
              onClick={() => {
                setSimulation(null);
                notify("Evaluated current asset state.");
              }}
            >
              Evaluate Current State
            </button>
            <button className="btn btn-critical" onClick={() => setSimulation(20)}>
              Simulate Critical (20)
            </button>
            <button className="btn btn-warning" onClick={() => setSimulation(55)}>
              Simulate Warning (55)
            </button>
          </div>
          <div className="chosen-banner">
            <span className="icon-tile small tone-normal">
              <Icon name="check" size={17} />
            </span>
            <div>
              <small>CHOSEN ACTION{simulation !== null ? " · SIMULATED" : ""}</small>
              <strong className="mono">{chosen.name}</strong>
            </div>
            <strong className="mono">{money(chosen.cost)}</strong>
          </div>
          <div className="option-list">
            {options.map((option) => (
              <SelfHealingOptionCard
                key={option.name}
                option={option}
                chosen={option.name === chosen.name}
              />
            ))}
          </div>
        </section>
      </div>
      <ConfigForm config={config} onSave={onSave} />
    </div>
  );
}
