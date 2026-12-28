import React from 'react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, BarChart, Bar,
  PieChart, Pie, Cell, LineChart, Line, ComposedChart, RadialBarChart, RadialBar, PolarAngleAxis,
} from 'recharts';
import { money, compact, compactMoney } from '../lib/format';

export const CHART_COLORS = ['#f7c65f', '#e0a53f', '#ff9d2e', '#c2461f', '#ffe9a8', '#b8721f', '#8fb4ff', '#5fd08a'];

function Tip({ active, payload, label, valueFormat }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="ps-chart-tip">
      {label && <div className="ps-muted text-[11px] font-bold mb-1">{label}</div>}
      {payload.map((p) => (
        <div key={p.dataKey || p.name} className="flex items-center gap-2 py-0.5">
          <span className="w-2 h-2 rounded-full" style={{ background: p.color || p.payload?.fill }} />
          <span className="ps-soft">{p.name}</span>
          <span className="ml-auto pl-4 font-bold tabular-nums" style={{ color: 'var(--ps-ink)' }}>
            {(p.payload?.__fmt?.[p.dataKey] || valueFormat?.[p.dataKey] || valueFormat?.default || ((v) => v.toLocaleString()))(p.value)}
          </span>
        </div>
      ))}
    </div>
  );
}

function Grad({ id, color = '#f7c65f', from = 0.45 }) {
  return (
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={color} stopOpacity={from} />
        <stop offset="100%" stopColor={color} stopOpacity={0} />
      </linearGradient>
      <filter id={`${id}-glow`} x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="3" result="b" />
        <feMerge>
          <feMergeNode in="b" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
  );
}


/** Revenue (area) + tickets (bars) on twin axes */
export function RevenueChart({ data, height = 300, revenueKey = 'revenue', revenueLabel = 'Revenue', barKey = 'tickets', barLabel = 'Tickets' }) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 10, right: 6, left: -8, bottom: 0 }}>
          <Grad id="revGrad" />
          <CartesianGrid vertical={false} strokeDasharray="3 6" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={22} dy={6} />
          <YAxis yAxisId="l" tickLine={false} axisLine={false} tickFormatter={(v) => compactMoney(v)} width={64} />
          <YAxis yAxisId="r" orientation="right" tickLine={false} axisLine={false} tickFormatter={compact} width={36} />
          <Tooltip cursor={{ stroke: 'rgba(247,198,95,.3)', strokeWidth: 1 }} content={<Tip valueFormat={{ [revenueKey]: (v) => money(v), default: (v) => v.toLocaleString() }} />} />
          {barKey && <Bar yAxisId="r" dataKey={barKey} name={barLabel} fill="rgba(224,165,63,.22)" radius={[4, 4, 0, 0]} maxBarSize={14} />}
          <Area yAxisId="l" type="monotone" dataKey={revenueKey} name={revenueLabel} stroke="#f7c65f" strokeWidth={2.4} fill="url(#revGrad)" filter="url(#revGrad-glow)" activeDot={{ r: 5, fill: '#ffe9a8', stroke: '#e0a53f', strokeWidth: 2 }} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function AreaTrend({ data, dataKey, name, height = 260, color = '#f7c65f', format = (v) => v.toLocaleString() }) {
  const id = `g-${dataKey}`;
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 6, left: -16, bottom: 0 }}>
          <Grad id={id} color={color} />
          <CartesianGrid vertical={false} strokeDasharray="3 6" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={22} dy={6} />
          <YAxis tickLine={false} axisLine={false} tickFormatter={compact} width={44} allowDecimals={false} />
          <Tooltip content={<Tip valueFormat={{ default: format }} />} />
          <Area type="monotone" dataKey={dataKey} name={name} stroke={color} strokeWidth={2.2} fill={`url(#${id})`} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Sparkline({ data, dataKey, color = '#f7c65f' }) {
  if (!data?.length) return null;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data}>
        <Line type="monotone" dataKey={dataKey} stroke={color} strokeWidth={1.8} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function Bars({ data, xKey = 'name', bars, height = 260, layout = 'horizontal', format }) {
  const vertical = layout === 'vertical';
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout={layout} margin={{ top: 6, right: 12, left: vertical ? 8 : -16, bottom: 0 }} barGap={4}>
          <CartesianGrid vertical={vertical} horizontal={!vertical} strokeDasharray="3 6" />
          {vertical ? (
            <>
              <XAxis type="number" tickLine={false} axisLine={false} tickFormatter={compact} />
              <YAxis type="category" dataKey={xKey} tickLine={false} axisLine={false} width={110} />
            </>
          ) : (
            <>
              <XAxis dataKey={xKey} tickLine={false} axisLine={false} dy={6} interval={0} tick={{ fontSize: 10.5 }} />
              <YAxis tickLine={false} axisLine={false} tickFormatter={compact} width={44} />
            </>
          )}
          <Tooltip cursor={{ fill: 'rgba(224,165,63,.06)' }} content={<Tip valueFormat={format} />} />
          {bars.map((b, i) => (
            <Bar key={b.key} dataKey={b.key} name={b.name} fill={b.color || CHART_COLORS[i]} radius={vertical ? [0, 6, 6, 0] : [6, 6, 0, 0]} maxBarSize={vertical ? 18 : 34} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Donut({ data, height = 210, format = (v) => v.toLocaleString(), center, centerLabel, centerFormat, side = false }) {
  const total = data?.reduce((s, d) => s + d.value, 0) || 0;
  return (
    <div className={`grid gap-4 items-center ${side ? 'sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]' : ''}`}>
      <div style={{ height }} className="relative">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Tooltip content={<Tip valueFormat={{ default: format }} />} />
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="64%" outerRadius="92%" paddingAngle={2.5} stroke="none" cornerRadius={5}>
              {data?.map((_, i) => (
                <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 grid place-items-center pointer-events-none text-center">
          <div>
            <div className="text-[1.45rem] font-extrabold tabular-nums" style={{ color: 'var(--ps-ink)' }}>{center ?? (centerFormat || format)(total)}</div>
            <div className="ps-muted text-[10.5px] font-bold uppercase tracking-[0.14em]">{centerLabel || 'Total'}</div>
          </div>
        </div>
      </div>
      <ul className="space-y-2.5">
        {data?.map((d, i) => (
          <li key={d.name} className="flex items-center gap-2.5 text-[13px]">
            <span className="w-2.5 h-2.5 rounded-[4px] flex-shrink-0" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
            <span className="ps-soft truncate capitalize">{String(d.name).replace('_', ' ')}</span>
            <span className="ml-auto font-bold tabular-nums" style={{ color: 'var(--ps-ink)' }}>{format(d.value)}</span>
            <span className="ps-muted text-[11px] w-10 text-right tabular-nums">{total ? Math.round((d.value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Ranked horizontal bars rendered in HTML — crisp labels at any width */
export function RankBars({ data, valueKey = 'value', format = (v) => v.toLocaleString() }) {
  const max = Math.max(1, ...(data || []).map((d) => d[valueKey] || 0));
  const sorted = [...(data || [])].sort((a, b) => (b[valueKey] || 0) - (a[valueKey] || 0));
  return (
    <ul className="space-y-3.5">
      {sorted.map((d, i) => (
        <li key={d.name}>
          <div className="flex items-center justify-between text-[12.5px] mb-1.5">
            <span className="ps-soft truncate">{d.name}</span>
            <span className="font-bold tabular-nums" style={{ color: 'var(--ps-ink)' }}>{format(d[valueKey] || 0)}</span>
          </div>
          <div className="ps-progress" style={{ height: 8 }}>
            <span style={{ width: `${((d[valueKey] || 0) / max) * 100}%`, background: i === 0 ? undefined : `linear-gradient(90deg, ${CHART_COLORS[(i + 1) % CHART_COLORS.length]}, ${CHART_COLORS[i % CHART_COLORS.length]})` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Radial gauge for sell-through / check-in */
export function Gauge({ value = 0, label, size = 170 }) {
  const data = [{ name: label, value: Math.min(100, value), fill: 'url(#gaugeGrad)' }];
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <ResponsiveContainer width="100%" height="100%">
        <RadialBarChart innerRadius="76%" outerRadius="100%" data={data} startAngle={225} endAngle={-45}>
          <defs>
            <linearGradient id="gaugeGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#b8721f" />
              <stop offset="50%" stopColor="#ff9d2e" />
              <stop offset="100%" stopColor="#ffe9a8" />
            </linearGradient>
          </defs>
          <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
          <RadialBar background={{ fill: 'rgba(224,165,63,.1)' }} dataKey="value" cornerRadius={20} />
        </RadialBarChart>
      </ResponsiveContainer>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="text-[1.6rem] font-extrabold tabular-nums" style={{ color: 'var(--ps-ink)' }}>{Math.round(value)}%</div>
          <div className="ps-muted text-[10.5px] font-bold uppercase tracking-[0.14em]">{label}</div>
        </div>
      </div>
    </div>
  );
}
