import { useEffect, useRef, useState } from "react";
import {
  dateLabel,
  explain,
  machineTag,
  machines,
  readingAt,
  sensors,
  status,
  type Asset,
  type Incident,
  type Reading,
} from "./model";
import {
  Badge,
  chartColors,
  Heading,
  HealthBadge,
  Icon,
  KpiCard,
  LineChart,
  MachineSelector,
  PanelHeading,
  Progress,
  SeverityBadge,
} from "./ui";

export function MachineDetail({
  assets,
  asset,
  onSelect,
  onJump,
  samples,
}: {
  assets: Asset[];
  asset: Asset;
  onSelect: (id: number) => void;
  onJump: (id: number, cycle: number) => void;
  samples?: Reading[];
}) {
  const { machine, reading } = asset;
  const [cycle, setCycle] = useState("");
  const tone = status(reading.health);
  const history =
    samples ??
    Array.from(
      { length: Math.min(40, reading.cycle) },
      (_, i) => i + Math.max(1, reading.cycle - 39),
    ).map((point) => (point === reading.cycle ? reading : readingAt(machine, point)));
  const drivers = explain(reading);
  return (
    <div className="stack screen-enter">
      <Heading
        kicker="ASSET INTELLIGENCE"
        title="Machine Detail"
        subtitle="Inspect degradation, remaining useful life, and the signals driving each prediction."
        aside={
          <Badge tone="blue" className="mono">
            <Icon name="cpu" size={14} /> {machineTag(machine.id)} · ENGINE #{machine.engine}
          </Badge>
        }
      />
      <MachineSelector
        assets={assets}
        active={machine.id}
        onSelect={(id) => {
          onSelect(id);
          setCycle("");
        }}
      />
      <section className="panel machine-banner">
        <div className="banner-ident">
          <span className="icon-tile large tone-blue">
            <Icon name={machine.icon} size={25} />
          </span>
          <div>
            <div className="inline-title">
              <h2>{machine.name}</h2>
              <HealthBadge health={reading.health} />
            </div>
            <p>
              {machine.type} · {machine.floor} · C-MAPSS Replay Engine #{machine.engine}
            </p>
          </div>
        </div>
        <div className="banner-actions">
          <span className="badge mono">
            Cycle: {reading.cycle} / {machine.total}
          </span>
          <form
            className="inline-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (cycle) {
                onJump(machine.id, Number(cycle));
                setCycle("");
              }
            }}
          >
            <input
              aria-label="Cycle to jump to"
              type="number"
              min={1}
              max={machine.total}
              required
              placeholder="Cycle"
              value={cycle}
              onChange={(event) => setCycle(event.target.value)}
            />
            <button className="btn" type="submit">
              Jump
            </button>
          </form>
          <button
            className="btn btn-warning"
            onClick={() => {
              onJump(machine.id, machine.jump);
              setCycle("");
            }}
          >
            <Icon name="flame" size={15} /> Simulate Failure (Cycle {machine.jump})
          </button>
        </div>
      </section>
      <div className="kpi-grid four">
        <KpiCard
          title="Composite Health"
          value={`${reading.health}%`}
          tone={tone}
          icon="activity"
          progress={reading.health}
          hint={
            samples ? "Reported by the live telemetry feed" : "Modeled degradation index · 0–100%"
          }
        />
        <KpiCard
          title="Predicted RUL"
          value={reading.rul}
          unit="cycles"
          icon="clock"
          tone={tone}
          hint={
            tone === "critical"
              ? "Critical: Breakdown imminent"
              : tone === "warning"
                ? "Warning: Plan replacement"
                : "Operational life normal"
          }
        />
        <KpiCard
          title="Isolation Forest Anomaly"
          value={reading.anomaly.toFixed(3)}
          tone={reading.anomaly > 0.7 ? "critical" : "violet"}
          icon="chart"
          progress={reading.anomaly * 100}
          hint="Alert threshold: 0.70"
        />
        <KpiCard
          title="Failure Risk Probability"
          value={`${(reading.risk * 100).toFixed(1)}%`}
          icon="bolt"
          tone={reading.risk > 0.7 ? "critical" : "blue"}
          progress={reading.risk * 100}
          hint="AI4I & C-MAPSS–style risk profile"
        />
      </div>
      <div className="analytics-grid">
        <section className="panel content-panel">
          <PanelHeading
            title="Degradation Trajectory"
            subtitle={
              samples
                ? "Cycle history captured from the live stream"
                : "Cycle history · health and predicted useful life"
            }
            aside={<Badge className="mono">{history.length} plotted points</Badge>}
          />
          <LineChart
            labels={history.map((point) => point.cycle)}
            series={[
              {
                name: "Health Score (%)",
                color: chartColors.normal,
                area: true,
                values: history.map((point) => point.health),
              },
              {
                name: "Predicted RUL (cycles)",
                color: chartColors.violet,
                values: history.map((point) => point.rul),
              },
            ]}
            ceiling={125}
          />
        </section>
        <section className="panel content-panel">
          <PanelHeading
            title="SHAP Explainability"
            subtitle="Which sensor dynamics are driving predicted RUL?"
            aside={<Badge tone="violet">TreeExplainer demo</Badge>}
          />
          <div className="driver-list">
            {drivers.map((driver) => {
              const negative = driver.impact < 0;
              const impactTone = negative ? "critical" : "normal";
              return (
                <div className="driver" key={driver.feature}>
                  <div>
                    <strong className="mono">{driver.feature}</strong>
                    <span className={`mono tone-text tone-${impactTone}`}>
                      <Icon name={negative ? "down" : "up"} size={14} />
                      {driver.impact > 0 ? "+" : ""}
                      {driver.impact.toFixed(2)} cyc
                    </span>
                  </div>
                  <Progress
                    value={(Math.abs(driver.impact) / 21) * 100}
                    tone={impactTone}
                    label={`${driver.feature} impact magnitude`}
                  />
                  <div>
                    <span>
                      Norm Value: <b className="mono">{driver.normalized.toFixed(3)}</b>
                    </span>
                    <span>{negative ? "Accelerating Wear" : "Healthy Buffer"}</span>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="info-note">
            <Icon name="info" size={15} /> Example feature attributions in RUL cycles; negative
            values reduce predicted life.
          </p>
        </section>
      </div>
      <section className="panel content-panel">
        <PanelHeading
          title="Active Sensor Channels Telemetry"
          subtitle={`15 informative C-MAPSS sensor channels · cycle ${reading.cycle}`}
          aside={
            <Badge tone="normal" dot>
              Modeled sensor readings
            </Badge>
          }
        />
        <div className="sensor-grid">
          {sensors.map(([key, label, base, unit, slope], i) => {
            const value =
              base +
              slope * (1 - reading.health / 100) +
              Math.sin(reading.cycle * 0.46 + i + machine.id) * Math.abs(slope) * 0.08;
            return (
              <div key={key} className="sensor-tile">
                <div>
                  <strong className="mono">{key.toUpperCase()}</strong>
                  <span>{label}</span>
                </div>
                <div className="mono">
                  {value.toFixed(key === "s6" ? 3 : 2)} <small>{unit}</small>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function ResolutionDialog({
  incident,
  onClose,
  onConfirm,
}: {
  incident: Incident;
  onClose: () => void;
  onConfirm: (notes: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [notes, setNotes] = useState("");
  useEffect(() => {
    const current = dialog.current;
    current?.showModal();
    return () => {
      if (current?.open) current.close();
    };
  }, []);
  return (
    <dialog
      className="resolution-dialog panel"
      ref={dialog}
      aria-labelledby="resolution-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (notes.trim()) onConfirm(notes.trim());
        }}
      >
        <div className="dialog-heading">
          <span className="icon-tile tone-blue">
            <Icon name="shield" size={20} />
          </span>
          <button
            type="button"
            className="plain-icon"
            aria-label="Close resolution dialog"
            onClick={onClose}
          >
            <Icon name="close" size={20} />
          </button>
        </div>
        <h2 id="resolution-title">Resolve Incident #{incident.id}</h2>
        <p>
          Record the corrective action for {machines[incident.machine - 1].name} before closing this
          alarm.
        </p>
        <label className="field">
          Resolution / Technician Notes
          <textarea
            autoFocus
            required
            rows={4}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="E.g. Inspected the compressor and verified pressure returned to nominal levels."
          />
        </label>
        <div className="dialog-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={!notes.trim()}>
            <Icon name="check" size={16} /> Confirm Resolution
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function Alerts({
  incidents,
  onResolve,
  onInspect,
  notify,
}: {
  incidents: Incident[];
  onResolve: (id: number, notes: string) => void;
  onInspect: (id: number) => void;
  notify: (text: string) => void;
}) {
  const [severity, setSeverity] = useState("all");
  const [state, setState] = useState("all");
  const [resolving, setResolving] = useState<Incident | null>(null);
  const active = incidents.filter((item) => !item.notes);
  const critical = active.filter((item) => item.severity === "critical");
  const visible = incidents.filter(
    (item) =>
      (severity === "all" || item.severity === severity) &&
      (state === "all" || (state === "active" ? !item.notes : item.notes)),
  );
  return (
    <div className="stack screen-enter">
      <Heading
        kicker="ALARM MONITORING"
        title="Factory Incidents & Alarms"
        icon="shield"
        subtitle="Monitor degradation events, triage active alarms, and record technician resolutions."
        aside={
          <div className="filter-row">
            <select
              aria-label="Filter by severity"
              value={severity}
              onChange={(event) => setSeverity(event.target.value)}
            >
              <option value="all">All Severities</option>
              <option value="critical">Critical Only</option>
              <option value="warning">Warning Only</option>
            </select>
            <select
              aria-label="Filter by status"
              value={state}
              onChange={(event) => setState(event.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="resolved">Resolved Only</option>
            </select>
            <button
              className="btn icon-button"
              aria-label="Refresh incidents"
              title="Refresh incidents"
              onClick={() => notify("Showing the latest incident log.")}
            >
              <Icon name="reset" size={17} />
            </button>
          </div>
        }
      />
      <div className="kpi-grid three">
        <KpiCard
          title="Total Logged Incidents"
          value={incidents.length}
          icon="layers"
          hint="All events in the incident register"
        />
        <KpiCard
          title="Active Unresolved"
          value={active.length}
          icon="clock"
          tone={active.length ? "warning" : "normal"}
          valueTone={active.length ? "warning" : undefined}
          hint="Awaiting technician resolution"
        />
        <KpiCard
          title="Critical Unresolved"
          value={critical.length}
          icon="shield"
          tone={critical.length ? "critical" : "normal"}
          valueTone={critical.length ? "critical" : undefined}
          hint="Priority maintenance required"
        />
      </div>
      <section className="panel content-panel table-panel">
        <PanelHeading
          title="Incident Register"
          subtitle="Most recent events first"
          aside={
            <Badge className="mono">
              {visible.length} / {incidents.length} INCIDENTS
            </Badge>
          }
        />
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Severity</th>
                <th>Machine &amp; Cycle</th>
                <th>Description</th>
                <th>Health / RUL at Time</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((incident) => (
                <tr key={incident.id}>
                  <td>
                    <SeverityBadge severity={incident.severity} />
                  </td>
                  <td>
                    <button className="text-link" onClick={() => onInspect(incident.machine)}>
                      {machines[incident.machine - 1].name}
                    </button>
                    <small className="mono">
                      #{incident.id} · Cycle {incident.cycle}
                    </small>
                  </td>
                  <td className="incident-description">
                    <span title={incident.description}>{incident.description}</span>
                    <small>{dateLabel(incident.date)}</small>
                  </td>
                  <td className="mono nowrap">
                    {incident.health.toFixed(1)}% <span className="muted">/</span> {incident.rul}{" "}
                    cyc
                  </td>
                  <td>
                    {incident.notes ? (
                      <span className="table-status tone-text tone-normal" title={incident.notes}>
                        <Icon name="check" size={15} /> Resolved
                      </span>
                    ) : (
                      <span className="table-status tone-text tone-warning">
                        <Icon name="clock" size={15} /> Active Alarm
                      </span>
                    )}
                  </td>
                  <td>
                    {incident.notes ? (
                      <span className="muted">Closed</span>
                    ) : (
                      <button className="btn btn-inspect" onClick={() => setResolving(incident)}>
                        Resolve
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {!visible.length && (
                <tr>
                  <td colSpan={6} className="empty-cell">
                    No incidents match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      {resolving && (
        <ResolutionDialog
          key={resolving.id}
          incident={resolving}
          onClose={() => setResolving(null)}
          onConfirm={(notes) => {
            onResolve(resolving.id, notes);
            setResolving(null);
          }}
        />
      )}
    </div>
  );
}
