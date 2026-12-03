import { useId, useState, type CSSProperties, type ReactNode } from "react";
import {
  healthBucket,
  money,
  number,
  statusLabel,
  statusTone,
  type MachineSummary,
  type Tone,
} from "./model";

export function MachineSelector({
  machines,
  active,
  onSelect,
}: {
  machines: MachineSummary[];
  active: number;
  onSelect: (id: number) => void;
}) {
  return (
    <div className="machine-selector" role="group" aria-label="Select an asset">
      {machines.map((machine) => {
        const tone = statusTone(machine.health_score, machine.status);
        return (
          <button
            key={machine.id}
            className={active === machine.id ? "selected" : ""}
            type="button"
            aria-pressed={active === machine.id}
            onClick={() => onSelect(machine.id)}
          >
            <span className={`tone-text tone-${tone}`}>
              <i className="dot" />
            </span>
            {machine.name}
            <strong className={`mono tone-text tone-${tone}`}>
              {Math.round(machine.health_score)}%
            </strong>
          </button>
        );
      })}
    </div>
  );
}

const glyphs: Record<string, ReactNode> = {
  brand: (
    <>
      <path d="m3 8 9-5 9 5-9 5-9-5Z" />
      <path d="m3 12 9 5 9-5M3 16l9 5 9-5" />
      <path d="m8 8 4-2 4 2-4 2-4-2Z" />
    </>
  ),
  grid: (
    <>
      <rect x="3.5" y="3.5" width="6" height="6" rx="1" />
      <rect x="14.5" y="3.5" width="6" height="6" rx="1" />
      <rect x="3.5" y="14.5" width="6" height="6" rx="1" />
      <rect x="14.5" y="14.5" width="6" height="6" rx="1" />
    </>
  ),
  cpu: (
    <>
      <rect x="6" y="6" width="12" height="12" rx="2" />
      <rect x="9" y="9" width="6" height="6" rx="1" />
      <path d="M9 3v3m6-3v3m-6 12v3m6-3v3M3 9h3m-3 6h3m12-6h3m-3 6h3" />
    </>
  ),
  bell: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0" />
    </>
  ),
  rupee: <path d="M6 4h12M6 8h12M6 4c9 0 9 9 0 9l9 7" />,
  flask: (
    <>
      <path d="M9 3h6m-5 0v7l-5.3 8.2A1.8 1.8 0 0 0 6.2 21h11.6a1.8 1.8 0 0 0 1.5-2.8L14 10V3M8 15h8" />
      <path d="M12 17h.01m3 2h.01" />
    </>
  ),
  spark: (
    <>
      <path d="M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4L12 3ZM19 3v4m-2-2h4" />
    </>
  ),
  pause: (
    <>
      <path d="M9 5v14m6-14v14" strokeWidth="2.7" />
    </>
  ),
  play: <path d="m8 5 12 7-12 7Z" fill="currentColor" strokeWidth="0" />,
  step: (
    <>
      <path d="m5 5 11 7-11 7Z" fill="currentColor" strokeWidth="0" />
      <path d="M19 6v12" strokeWidth="2" />
    </>
  ),
  reset: <path d="M3 10a9 9 0 1 1 2.6 8.3M3 4v6h6" />,
  chevron: <path d="m6 9 6 6 6-6" />,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
  up: <path d="m7 17 10-10M8 7h9v9" />,
  down: <path d="m7 7 10 10m0-9v9H8" />,
  activity: <path d="M2 12h5l3-8 4 16 3-8h5" />,
  warning: (
    <>
      <path d="m10.3 4.5-8 14A1.6 1.6 0 0 0 3.7 21h16.6a1.6 1.6 0 0 0 1.4-2.5l-8-14a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9v4m0 4h.01" />
    </>
  ),
  shield: (
    <>
      <path d="M12 22s7-3.5 7-10V5l-7-3-7 3v7c0 6.5 7 10 7 10Z" />
      <path d="M12 8v4m0 4h.01" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  layers: (
    <>
      <path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5" />
    </>
  ),
  cnc: (
    <>
      <path d="M4 20h16M5 18V4h14v14M5 7h14m-11 9h8m-4-9v5m-2 0h4l-2 2-2-2Z" />
    </>
  ),
  pump: (
    <>
      <path d="M3 10h4m-4-3v6m14 1h4m0-3v6M12 18v3m-5 0h10" />
      <circle cx="12" cy="12" r="5" />
      <path d="m11 10 3 2-3 2v-4Zm1-3V4h6" />
    </>
  ),
  compressor: (
    <>
      <rect x="3" y="8" width="18" height="10" rx="4" />
      <path d="M8 8V5h8v3M6 18v2m12-2v2m-8-7h4m-2-2v4" />
    </>
  ),
  turbine: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="1.4" />
      <path d="M12 10.6c-1.8-1.5-2-3.2-.3-5.2 2.4.4 3.6 2.4 3 4.4m-1.7 2.8c2.3-.7 3.8 0 4.8 2.5-1.6 1.9-3.9 1.9-5.3.4m-1.7-2.8c-.5 2.3-1.9 3.3-4.4 3.1-1-2.3.1-4.3 2.2-4.8" />
    </>
  ),
  conveyor: (
    <>
      <rect x="3" y="8" width="18" height="7" rx="3.5" />
      <path d="M6.5 11.5h.01m5.5 0h.01m5.5 0h.01M7 15l-2 4m12-4 2 4" />
    </>
  ),
  grinder: (
    <>
      <circle cx="11" cy="10" r="5" />
      <circle cx="11" cy="10" r="1.5" />
      <path d="M3 20h18m-4-2v-5l3-3M5 16h8v4M11 3v2" />
    </>
  ),
  flame: (
    <path d="M12 22a7 7 0 0 0 7-7c0-4-3-6-4-7 0 3-2 4-2 4 1-4-1-7-3-10 0 5-5 7-5 13a7 7 0 0 0 7 7Z" />
  ),
  radio: (
    <>
      <circle cx="12" cy="12" r="2" />
      <path d="M8.5 8.5a5 5 0 0 0 0 7m7-7a5 5 0 0 1 0 7M5.5 5.5a9 9 0 0 0 0 13m13-13a9 9 0 0 1 0 13" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5m0-8h.01" />
    </>
  ),
  check: <path d="m5 12 4 4L19 6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  bolt: <path d="m13 2-9 12h7l-1 8 10-12h-7l1-8Z" />,
  wrench: (
    <path d="M14 6l4 4 3-3a6 6 0 0 1-7 7l-7 7a2.1 2.1 0 0 1-3-3l7-7a6 6 0 0 1 7-7l-4 2Z" />
  ),
  shuffle: (
    <path d="M3 6h3l12 12h3m-4-4 4 4-4 4M3 18h3l3-3m6-6 3-3h3m-4-4 4 4-4 4" />
  ),
  gauge: (
    <>
      <path d="M4.5 18a9 9 0 1 1 15 0H4.5ZM12 13l4-5" />
      <circle cx="12" cy="13" r="1" />
    </>
  ),
  chart: <path d="M4 4v16h16M8 16l4-5 4 2 4-6" />,
  send: (
    <>
      <path d="m3 4 18 8-18 8 4-8-4-8Zm4 8h14" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="5.5" />
      <path d="m15 15 5 5" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
    </>
  ),
  database: (
    <>
      <ellipse cx="12" cy="5" rx="8" ry="3" />
      <path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0" />
    </>
  ),
  terminal: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="m7 9 3 3-3 3m6 0h4" />
    </>
  ),
  filter: <path d="M4 6h16M7 12h10m-7 6h4" />,
  pin: (
    <>
      <path d="M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 0 1 14 0Z" />
      <circle cx="12" cy="10" r="2" />
    </>
  ),
};

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="icon"
    >
      {glyphs[name] ?? glyphs.activity}
    </svg>
  );
}

export function Badge({
  children,
  tone = "idle",
  dot = false,
  className = "",
}: {
  children: ReactNode;
  tone?: Tone;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span className={`badge tone-${tone} ${className}`}>
      {dot && <i className="dot" />}
      {children}
    </span>
  );
}

export function HealthBadge({
  health,
  status,
  compact = false,
}: {
  health: number;
  status?: string;
  compact?: boolean;
}) {
  const tone = statusTone(health, status);
  const label =
    status && statusLabel[status]
      ? statusLabel[status]
      : statusLabel[healthBucket(health)];
  return (
    <Badge tone={tone} dot className={`health-badge ${tone === "critical" ? "pulsing" : ""}`}>
      {label}
      {!compact && <span className="mono badge-percent">{Math.round(health)}%</span>}
    </Badge>
  );
}

export function SeverityBadge({ severity }: { severity: string }) {
  const tone: Tone =
    severity === "critical" ? "critical" : severity === "warning" ? "warning" : "idle";
  return (
    <Badge tone={tone} dot className="severity-badge">
      {severity.toUpperCase()}
    </Badge>
  );
}

export function Progress({ value, tone, label }: { value: number; tone: Tone; label?: string }) {
  return (
    <div
      className={`progress tone-${tone}`}
      role="meter"
      aria-label={label ?? "Score"}
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function KpiCard({
  title,
  value,
  unit,
  hint,
  icon,
  tone = "blue",
  valueTone,
  progress,
  extra,
}: {
  title: string;
  value: ReactNode;
  unit?: string;
  hint: ReactNode;
  icon: string;
  tone?: Tone;
  valueTone?: Tone;
  progress?: number;
  extra?: ReactNode;
}) {
  return (
    <article className="panel kpi">
      <div className="kpi-top">
        <span className="eyebrow">{title}</span>
        <span className={`icon-tile small tone-${tone}`}>
          <Icon name={icon} size={16} />
        </span>
      </div>
      <div className={`kpi-value ${valueTone ? `tone-text tone-${valueTone}` : ""}`}>
        {value} {unit && <span>{unit}</span>}
      </div>
      <div className="kpi-hint">
        {hint}
        {extra}
      </div>
      {progress !== undefined && <Progress tone={tone} value={progress} label={title} />}
    </article>
  );
}

export function Heading({
  kicker,
  title,
  subtitle,
  aside,
  icon,
}: {
  kicker: string;
  title: string;
  subtitle: string;
  aside?: ReactNode;
  icon?: string;
}) {
  return (
    <header className="screen-heading">
      <div>
        <div className="page-kicker">
          <span />
          {kicker}
        </div>
        <h1>
          {icon && <Icon name={icon} size={30} />} {title}
        </h1>
        <p>{subtitle}</p>
      </div>
      {aside && <div className="heading-aside">{aside}</div>}
    </header>
  );
}

export function PanelHeading({
  title,
  subtitle,
  aside,
}: {
  title: string;
  subtitle?: string;
  aside?: ReactNode;
}) {
  return (
    <div className="panel-heading">
      <div>
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {aside}
    </div>
  );
}

export function Segments<T extends string | number>({
  items,
  active,
  onChange,
  label,
}: {
  items: readonly { value: T; label: string }[];
  active: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div className="segments" role="group" aria-label={label}>
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          aria-pressed={item.value === active}
          className={item.value === active ? "selected" : ""}
          onClick={() => onChange(item.value)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

type Series = { name: string; values: number[]; color: string; area?: boolean };
export function LineChart({
  labels,
  series,
  unit = "",
  currency = false,
  ceiling,
  emptyTitle = "No telemetry history yet",
  emptyText = "Step, start, or jump the simulation to record cycle history.",
}: {
  labels: number[];
  series: Series[];
  unit?: string;
  currency?: boolean;
  ceiling?: number;
  emptyTitle?: string;
  emptyText?: string;
}) {
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  if (!labels.length) {
    return (
      <div className="empty-state">
        <Icon name="chart" size={23} />
        <strong>{emptyTitle}</strong>
        <p>{emptyText}</p>
      </div>
    );
  }
  const W = 650,
    H = 230,
    X = 62,
    Y = 14,
    B = 195,
    R = 632;
  const max = Math.max(ceiling ?? 1, ...series.flatMap((s) => s.values)) * 1.05;
  const x = (i: number) =>
    labels.length === 1 ? (X + R) / 2 : X + (i / (labels.length - 1)) * (R - X);
  const y = (val: number) => B - (val / max) * (B - Y);
  const labelValue = (value: number) =>
    currency ? (value >= 1000 ? `₹${number(value / 1000, 0)}k` : money(value)) : number(value);
  const ticks = Array.from(
    new Set(
      Array.from({ length: Math.min(7, labels.length) }, (_, i) =>
        labels.length === 1
          ? 0
          : Math.round((i * (labels.length - 1)) / Math.max(1, Math.min(7, labels.length) - 1)),
      ),
    ),
  );
  const hoverIndex = hover === null ? null : Math.min(hover, labels.length - 1);
  return (
    <div className="chart-wrap">
      <svg
        className="line-chart"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={series.map((s) => s.name).join(" and ")}
        onPointerLeave={() => setHover(null)}
        onPointerMove={(event) => {
          if (labels.length === 1) {
            setHover(0);
            return;
          }
          const rect = event.currentTarget.getBoundingClientRect();
          const position = ((event.clientX - rect.left) / rect.width) * W;
          setHover(
            Math.min(
              labels.length - 1,
              Math.max(0, Math.round(((position - X) / (R - X)) * (labels.length - 1))),
            ),
          );
        }}
      >
        <defs>
          {series.map(
            (s, i) =>
              s.area && (
                <linearGradient key={s.name} id={`${id}-${i}`} x2="0" y2="1">
                  <stop stopColor={s.color} stopOpacity=".29" />
                  <stop offset="1" stopColor={s.color} stopOpacity=".015" />
                </linearGradient>
              ),
          )}
        </defs>
        {[0, 1, 2, 3, 4].map((tick) => {
          const v = (max * tick) / 4;
          return (
            <g key={tick}>
              <line x1={X} x2={R} y1={y(v)} y2={y(v)} className="chart-grid" />
              <text x={X - 9} y={y(v) + 4} textAnchor="end">
                {labelValue(v)}
              </text>
            </g>
          );
        })}
        {ticks.map((i) => (
          <g key={i}>
            <line x1={x(i)} x2={x(i)} y1={Y} y2={B} className="chart-grid" />
            <text x={x(i)} y={B + 22} textAnchor="middle">
              {labels[i]}
              {unit}
            </text>
          </g>
        ))}
        {series.map((s, i) => {
          if (s.values.length === 1) {
            return (
              <circle
                key={s.name}
                cx={x(0)}
                cy={y(s.values[0])}
                r="4.5"
                fill={s.color}
              />
            );
          }
          const path = s.values
            .map((v, p) => `${p ? "L" : "M"}${x(p).toFixed(2)},${y(v).toFixed(2)}`)
            .join(" ");
          return (
            <g key={s.name}>
              {s.area && (
                <path
                  d={`${path} L${x(s.values.length - 1)},${B} L${X},${B} Z`}
                  fill={`url(#${id}-${i})`}
                />
              )}
              <path
                d={path}
                fill="none"
                stroke={s.color}
                strokeWidth="2.3"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </g>
          );
        })}
        {hoverIndex !== null && (
          <g>
            <line x1={x(hoverIndex)} x2={x(hoverIndex)} y1={Y} y2={B} className="chart-guide" />
            {series.map((s) => (
              <circle
                key={s.name}
                cx={x(hoverIndex)}
                cy={y(s.values[hoverIndex] ?? 0)}
                r="4"
                fill={s.color}
              />
            ))}
          </g>
        )}
      </svg>
      {hoverIndex !== null && (
        <div
          className="chart-tooltip"
          style={{ left: `${Math.min(76, (x(hoverIndex) / W) * 100 + 2)}%` }}
        >
          <strong>{unit ? `${labels[hoverIndex]}${unit}` : `Cycle ${labels[hoverIndex]}`}</strong>
          {series.map((s) => (
            <span key={s.name}>
              {s.name}:{" "}
              {currency
                ? money(s.values[hoverIndex] ?? 0)
                : number(s.values[hoverIndex] ?? 0, 1)}
            </span>
          ))}
        </div>
      )}
      <div className="chart-legend">
        {series.map((s) => (
          <span key={s.name}>
            <i style={{ background: s.color }} />
            {s.name}
          </span>
        ))}
      </div>
    </div>
  );
}

export function BarChart({
  groups,
  legend,
  currency = false,
}: {
  groups: { label: string; values: { value: number; color: string }[] }[];
  legend?: { label: string; color: string }[];
  currency?: boolean;
}) {
  if (!groups.length) {
    return (
      <div className="empty-state">
        <Icon name="chart" size={23} />
        <strong>No chart data</strong>
      </div>
    );
  }
  const W = 570,
    X = 60,
    R = 554,
    Y = 15,
    B = 162;
  const largest = Math.max(1, ...groups.flatMap((g) => g.values.map((v) => v.value)));
  const interval = 10 ** Math.floor(Math.log10(largest / 3));
  const max = Math.ceil(largest / (interval * 4)) * interval * 4;
  const groupWidth = (R - X) / groups.length;
  return (
    <div className="chart-wrap">
      <svg
        className="bar-chart"
        viewBox={`0 0 ${W} 202`}
        role="img"
        aria-label="Bar chart comparison"
      >
        {[0, 1, 2, 3, 4].map((tick) => {
          const y = B - (tick / 4) * (B - Y),
            value = (max * tick) / 4;
          return (
            <g key={tick}>
              <line x1={X} x2={R} y1={y} y2={y} className="chart-grid" />
              <text x={X - 9} y={y + 4} textAnchor="end">
                {currency ? (value ? `₹${number(value / 1000, 1)}k` : "₹0") : number(value)}
              </text>
            </g>
          );
        })}
        {groups.map((g, i) => {
          const center = X + groupWidth * (i + 0.5),
            bw = Math.min(34, (groupWidth * 0.63) / g.values.length),
            width = (bw + 5) * g.values.length - 5;
          return (
            <g key={g.label}>
              {g.values.map(({ value, color }, j) => {
                const h = (value / max) * (B - Y);
                return (
                  <rect
                    key={j}
                    x={center - width / 2 + j * (bw + 5)}
                    y={B - h}
                    rx="3"
                    width={bw}
                    height={Math.max(0, h)}
                    fill={color}
                  >
                    <title>{`${g.label}: ${currency ? money(value) : number(value, 1)}`}</title>
                  </rect>
                );
              })}
              <text x={center} y={B + 22} textAnchor="middle">
                {g.label}
              </text>
            </g>
          );
        })}
      </svg>
      {legend && (
        <div className="chart-legend">
          {legend.map((v) => (
            <span key={v.label}>
              <i style={{ background: v.color }} />
              {v.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export const chartColors = {
  normal: "var(--emerald)",
  warning: "var(--amber)",
  critical: "var(--rose)",
  blue: "var(--blue-light)",
  violet: "var(--indigo)",
  idle: "var(--muted)",
};

export function Donut({
  segments,
}: {
  segments: { label: string; value: number; color: string }[];
}) {
  const total = segments.reduce((n, s) => n + s.value, 0);
  let offset = 0;
  return (
    <div className="donut-layout">
      <div className="donut">
        <svg viewBox="0 0 164 164" aria-label="Fleet cost breakdown" role="img">
          <circle cx="82" cy="82" r="65" fill="none" stroke="var(--line)" strokeWidth="16" />
          {segments.map((s) => {
            const percent = total ? (s.value / total) * 100 : 0,
              start = offset;
            offset += percent;
            return (
              <circle
                key={s.label}
                cx="82"
                cy="82"
                r="65"
                pathLength="100"
                fill="none"
                stroke={s.color}
                strokeWidth="16"
                strokeDasharray={`${Math.max(0, percent - 0.9)} ${100}`}
                strokeDashoffset={-start}
                transform="rotate(-90 82 82)"
              >
                <title>{`${s.label}: ${money(s.value)}`}</title>
              </circle>
            );
          })}
        </svg>
        <div>
          <span>TOTAL / DAY</span>
          <strong>{money(total)}</strong>
        </div>
      </div>
      <div className="donut-legend">
        {segments.map((s) => (
          <div key={s.label}>
            <i style={{ "--legend": s.color } as CSSProperties} />
            <span>{s.label}</span>
            <strong>{total ? ((s.value / total) * 100).toFixed(1) : "0.0"}%</strong>
          </div>
        ))}
      </div>
    </div>
  );
}
