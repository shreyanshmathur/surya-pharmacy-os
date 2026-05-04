import React, { useState, useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { ClassifiedMedicine, ScenarioParams } from '../data/types';
import { applyScenario, DEFAULT_SCENARIO } from '../store/appStore';
import { formatINR, Card, ABCBadge, ActionBadge } from '../components/ui';
import { Sliders, RefreshCw } from 'lucide-react';

interface Props {
  medicines: ClassifiedMedicine[];
  onSelectMedicine: (id: string) => void;
}

function SliderInput({ label, min, max, step, value, onChange, format, description }: {
  label: string; min: number; max: number; step: number; value: number;
  onChange: (v: number) => void; format: (v: number) => string; description: string;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="text-xs font-medium text-slate-700">{label}</label>
        <span className="text-xs font-bold text-blue-600">{format(value)}</span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(parseFloat(e.target.value))}
        className="w-full h-1.5 bg-slate-200 rounded-full appearance-none cursor-pointer accent-blue-600"
      />
      <p className="text-xs text-slate-400">{description}</p>
    </div>
  );
}

export default function SimulatorPage({ medicines, onSelectMedicine }: Props) {
  const [scenario, setScenario] = useState<ScenarioParams>(DEFAULT_SCENARIO);
  const update = (k: keyof ScenarioParams, v: number) => setScenario(s => ({ ...s, [k]: v }));

  const simulated = useMemo(() => applyScenario(medicines, scenario), [medicines, scenario]);

  const baseMetrics = useMemo(() => ({
    totalOrderValue: medicines.reduce((s, m) => s + m.suggestedOrderValue, 0),
    criticalCount: medicines.filter(m => m.actionStatus === 'Critical Stock-out Risk').length,
    reorderCount: medicines.filter(m => m.actionStatus === 'Reorder This Week').length,
    avgDOC: Math.round(medicines.filter(m => m.daysOfCover < 999).reduce((s, m) => s + m.daysOfCover, 0) / medicines.filter(m => m.daysOfCover < 999).length),
    totalExpiryRisk: medicines.reduce((s, m) => s + m.expiryRiskValue, 0),
  }), [medicines]);

  const simMetrics = useMemo(() => ({
    totalOrderValue: simulated.reduce((s, m) => s + m.suggestedOrderValue, 0),
    criticalCount: simulated.filter(m => m.actionStatus === 'Critical Stock-out Risk').length,
    reorderCount: simulated.filter(m => m.actionStatus === 'Reorder This Week').length,
    avgDOC: Math.round(simulated.filter(m => m.daysOfCover < 999).reduce((s, m) => s + m.daysOfCover, 0) / simulated.filter(m => m.daysOfCover < 999).length),
    totalExpiryRisk: simulated.reduce((s, m) => s + m.expiryRiskValue, 0),
  }), [simulated]);

  const comparisonData = [
    { metric: 'Order Value', base: baseMetrics.totalOrderValue / 1000, sim: simMetrics.totalOrderValue / 1000, unit: '₹K' },
    { metric: 'Critical Count', base: baseMetrics.criticalCount, sim: simMetrics.criticalCount, unit: '' },
    { metric: 'Reorder Count', base: baseMetrics.reorderCount, sim: simMetrics.reorderCount, unit: '' },
    { metric: 'Avg Days Cover', base: baseMetrics.avgDOC, sim: simMetrics.avgDOC, unit: 'd' },
  ];

  const changed = useMemo(() =>
    simulated.filter((m, i) => m.suggestedOrderQty !== medicines[i].suggestedOrderQty || m.daysOfCover !== medicines[i].daysOfCover),
    [simulated, medicines]
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: 24, fontWeight: 800, letterSpacing: "-0.03em", color: "var(--text-primary)", lineHeight: 1.15 }}>Scenario Simulator</h1>
          <p style={{ color: "var(--text-muted)", fontFamily: "var(--font-body)", fontSize: 13, marginTop: 6 }}>Adjust parameters to see how they affect forecasts, reorder quantities, and risk levels</p>
        </div>
        <button
          onClick={() => setScenario(DEFAULT_SCENARIO)}
          className="flex items-center gap-1.5 text-xs px-3 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-600 hover:bg-slate-50"
        >
          <RefreshCw size={12} /> Reset
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Controls */}
        <div className="lg:col-span-1 space-y-4">
          <Card className="p-4">
            <div className="flex items-center gap-2 mb-4">
              <Sliders size={14} className="text-blue-600" />
              <h3 className="text-sm font-semibold text-slate-800">Scenario Parameters</h3>
            </div>
            <div className="space-y-5">
              <SliderInput
                label="Supplier Lead Time"
                min={0.5} max={3} step={0.1}
                value={scenario.supplierLeadTimeMultiplier}
                onChange={v => update('supplierLeadTimeMultiplier', v)}
                format={v => `${v.toFixed(1)}×`}
                description="Multiplier on base lead time. 1.5× = 50% longer"
              />
              <SliderInput
                label="Service Level Target"
                min={0.80} max={0.99} step={0.01}
                value={scenario.serviceLevel}
                onChange={v => update('serviceLevel', v)}
                format={v => `${Math.round(v * 100)}%`}
                description="Higher = more safety stock"
              />
              <SliderInput
                label="Safety Stock Multiplier"
                min={0.5} max={2.5} step={0.1}
                value={scenario.safetyStockMultiplier}
                onChange={v => update('safetyStockMultiplier', v)}
                format={v => `${v.toFixed(1)}×`}
                description="Scale safety stock up/down"
              />
              <SliderInput
                label="Seasonal Spike"
                min={-20} max={50} step={5}
                value={scenario.seasonalSpikePercent}
                onChange={v => update('seasonalSpikePercent', v)}
                format={v => `${v > 0 ? '+' : ''}${v}%`}
                description="Expected demand change due to season"
              />
              <SliderInput
                label="OPD Volume Change"
                min={-30} max={50} step={5}
                value={scenario.opdVolumeChange}
                onChange={v => update('opdVolumeChange', v)}
                format={v => `${v > 0 ? '+' : ''}${v}%`}
                description="Anticipated OPD/IPD volume change"
              />
              <SliderInput
                label="Prescription Capture Improvement"
                min={0} max={30} step={1}
                value={scenario.prescriptionConversionImprovement}
                onChange={v => update('prescriptionConversionImprovement', v)}
                format={v => `+${v}%`}
                description="If pharmacy retention improves by this %"
              />
              {/* Budget Cap — direct number entry */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-700">Budget Cap</label>
                  <span className="text-xs font-bold text-blue-600">{formatINR(scenario.budgetCap)}</span>
                </div>
                <div className="flex gap-1 flex-wrap">
                  {[50000, 100000, 200000, 500000].map(v => (
                    <button key={v} onClick={() => update('budgetCap', v)}
                      className={`text-xs px-2 py-1 rounded border transition-colors ${scenario.budgetCap === v ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-slate-200 hover:border-blue-400'}`}>
                      {formatINR(v)}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-500 shrink-0">₹</span>
                  <input
                    type="number"
                    min={0}
                    step={5000}
                    value={scenario.budgetCap}
                    onChange={e => update('budgetCap', Math.max(0, parseInt(e.target.value) || 0))}
                    className="flex-1 text-xs border border-slate-200 rounded px-2 py-1.5 focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-200"
                    placeholder="Enter custom amount…"
                  />
                </div>
                <p className="text-xs text-slate-400">Max allowed purchase budget</p>
              </div>
            </div>
          </Card>
        </div>

        {/* Results */}
        <div className="lg:col-span-2 space-y-4">
          {/* Comparison KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: 'Total Order Value', base: formatINR(baseMetrics.totalOrderValue), sim: formatINR(simMetrics.totalOrderValue), up: simMetrics.totalOrderValue > baseMetrics.totalOrderValue },
              { label: 'Critical Stock-outs', base: baseMetrics.criticalCount, sim: simMetrics.criticalCount, up: simMetrics.criticalCount > baseMetrics.criticalCount },
              { label: 'Reorder Count', base: baseMetrics.reorderCount, sim: simMetrics.reorderCount, up: simMetrics.reorderCount > baseMetrics.reorderCount },
              { label: 'Avg Days of Cover', base: `${baseMetrics.avgDOC}d`, sim: `${simMetrics.avgDOC}d`, up: simMetrics.avgDOC < baseMetrics.avgDOC },
            ].map(({ label, base, sim, up }) => (
              <div key={label} className="bg-white border border-slate-200 rounded-xl p-3">
                <p className="text-xs text-slate-500">{label}</p>
                <div className="flex items-end gap-2 mt-1">
                  <div>
                    <p className="text-xs text-slate-400">Base</p>
                    <p className="text-sm font-semibold text-slate-600">{base}</p>
                  </div>
                  <span className="text-slate-300 mb-0.5">→</span>
                  <div>
                    <p className="text-xs text-slate-400">Scenario</p>
                    <p className={`text-base font-bold ${up ? 'text-red-600' : 'text-green-600'}`}>{sim}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Comparison Chart */}
          <Card className="p-4">
            <h3 className="text-sm font-semibold text-slate-800 mb-3">Base vs Scenario Comparison</h3>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={comparisonData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="metric" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={{ fontSize: 11 }} formatter={(v: any, n: any, p: any) => [`${v.toFixed(0)}${p.payload.unit}`, n]} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="base" fill="#94a3b8" name="Base" radius={[3, 3, 0, 0]} />
                <Bar dataKey="sim" fill="#3b82f6" name="Scenario" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          {/* Budget Utilization */}
          <Card className="p-4">
            <h3 className="text-sm font-semibold text-slate-800 mb-1">Budget Utilization</h3>
            <p className="text-xs text-slate-400 mb-3">Cap: {formatINR(scenario.budgetCap)}</p>
            {(() => {
              const withinBudget = simulated.filter(m => m.suggestedOrderValue > 0 && m.suggestedOrderValue <= scenario.budgetCap);
              const totalSim = simulated.reduce((s, m) => s + m.suggestedOrderValue, 0);
              const pct = Math.min(100, Math.round((totalSim / scenario.budgetCap) * 100));
              return (
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-500">Required: {formatINR(totalSim)}</span>
                    <span className={`font-semibold ${pct > 100 ? 'text-red-600' : 'text-green-600'}`}>{pct}% of budget</span>
                  </div>
                  <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${pct > 100 ? 'bg-red-500' : pct > 80 ? 'bg-amber-500' : 'bg-green-500'}`} style={{ width: `${Math.min(100, pct)}%` }} />
                  </div>
                  {pct > 100 && (
                    <p className="text-xs text-red-600 mt-1">⚠ Budget exceeded by {formatINR(totalSim - scenario.budgetCap)} — prioritize by action score</p>
                  )}
                </div>
              );
            })()}
          </Card>

          {/* Changed Medicines */}
          <Card>
            <div className="p-4 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-slate-800">Medicines with Changed Recommendations</h3>
              <p className="text-xs text-slate-400 mt-0.5">{changed.length} medicines affected by scenario</p>
            </div>
            <div className="overflow-x-auto max-h-80">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
                  <tr>
                    <th className="text-left py-2 px-3 text-slate-500 font-semibold">Medicine</th>
                    <th className="text-center py-2 px-2 text-slate-500 font-semibold">Base Order Qty</th>
                    <th className="text-center py-2 px-2 text-slate-500 font-semibold">Scenario Qty</th>
                    <th className="text-center py-2 px-2 text-slate-500 font-semibold">Base DoC</th>
                    <th className="text-center py-2 px-2 text-slate-500 font-semibold">Scenario DoC</th>
                    <th className="text-center py-2 px-2 text-slate-500 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {changed.slice(0, 30).map((m, i) => {
                    const base = medicines.find(bm => bm.id === m.id)!;
                    return (
                      <tr key={m.id} onClick={() => onSelectMedicine(m.id)} className={`border-b border-slate-50 hover:bg-blue-50 cursor-pointer ${i % 2 === 0 ? 'bg-white' : 'bg-slate-50/30'}`}>
                        <td className="py-2 px-3">
                          <div className="font-medium text-slate-700">{m.name}</div>
                          <ABCBadge cls={m.abcClass} />
                        </td>
                        <td className="py-2 px-2 text-center text-slate-500">{base.suggestedOrderQty}</td>
                        <td className="py-2 px-2 text-center font-bold text-blue-600">{m.suggestedOrderQty}</td>
                        <td className="py-2 px-2 text-center text-slate-500">{base.daysOfCover === 999 ? '∞' : base.daysOfCover}</td>
                        <td className="py-2 px-2 text-center font-bold text-blue-600">{m.daysOfCover === 999 ? '∞' : m.daysOfCover}</td>
                        <td className="py-2 px-2 text-center"><ActionBadge status={m.actionStatus} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
