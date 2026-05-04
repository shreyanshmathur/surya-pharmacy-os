import React, { useMemo, useState } from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend } from 'recharts';
import { ClassifiedMedicine } from '../data/types';
import { ABCBadge, XYZBadge, MovementBadge, formatINR, Card, InfoBox } from '../components/ui';

interface Props {
  medicines: ClassifiedMedicine[];
  onSelectMedicine: (id: string) => void;
}

const MATRIX_STRATEGY: Record<string, string> = {
  AX: 'High-value, stable demand. Keep tight control with automated reorder triggers. Maintain high safety stock. Never allow stock-out.',
  AY: 'High-value, moderate variability. Review weekly. Use moving average forecasts. Consider safety buffer.',
  AZ: 'High-value, unpredictable. Monitor very carefully. Avoid overstocking. Use just-in-time approach with supplier SLA.',
  BX: 'Medium-value, stable. Use simple reorder rules. Less frequent review. Can batch with other orders.',
  BY: 'Medium-value, moderate variability. Monthly review. Standard safety stock based on CV.',
  BZ: 'Medium-value, highly variable. Reduce safety stock. Consider substitutes. Low priority reorder.',
  CX: 'Low-value, stable. Simple fixed reorder rules. Bulk purchase for discounts. Minimal oversight.',
  CY: 'Low-value, moderate variability. Periodic review. Can reduce stock levels. Low priority.',
  CZ: 'Low-value, highly variable. Avoid excess stock. Order only when needed. Consider delisting if non-essential.',
};

const MATRIX_COLOR: Record<string, string> = {
  AX: 'bg-green-100 border-green-300 text-green-800',
  AY: 'bg-blue-100 border-blue-300 text-blue-800',
  AZ: 'bg-red-100 border-red-300 text-red-800',
  BX: 'bg-emerald-50 border-emerald-200 text-emerald-700',
  BY: 'bg-sky-50 border-sky-200 text-sky-700',
  BZ: 'bg-orange-100 border-orange-200 text-orange-700',
  CX: 'bg-slate-50 border-slate-200 text-slate-600',
  CY: 'bg-slate-50 border-slate-200 text-slate-500',
  CZ: 'bg-slate-100 border-slate-300 text-slate-500',
};

export default function ClassificationPage({ medicines, onSelectMedicine }: Props) {
  const [selectedClass, setSelectedClass] = useState<string | null>(null);

  const abcDist = useMemo(() => [
    { name: 'A – High Value', value: medicines.filter(m => m.abcClass === 'A').length, totalValue: medicines.filter(m => m.abcClass === 'A').reduce((s, m) => s + m.annualizedConsumptionValue, 0), color: '#ef4444' },
    { name: 'B – Medium Value', value: medicines.filter(m => m.abcClass === 'B').length, totalValue: medicines.filter(m => m.abcClass === 'B').reduce((s, m) => s + m.annualizedConsumptionValue, 0), color: '#f59e0b' },
    { name: 'C – Low Value', value: medicines.filter(m => m.abcClass === 'C').length, totalValue: medicines.filter(m => m.abcClass === 'C').reduce((s, m) => s + m.annualizedConsumptionValue, 0), color: '#3b82f6' },
  ], [medicines]);

  const xyzDist = useMemo(() => [
    { name: 'X – Stable (CV ≤ 0.5)', value: medicines.filter(m => m.xyzClass === 'X').length, color: '#10b981' },
    { name: 'Y – Moderate (CV 0.5–1.0)', value: medicines.filter(m => m.xyzClass === 'Y').length, color: '#f59e0b' },
    { name: 'Z – Variable (CV > 1.0)', value: medicines.filter(m => m.xyzClass === 'Z').length, color: '#ef4444' },
  ], [medicines]);

  const movementDist = useMemo(() => [
    { name: 'Fast-moving', value: medicines.filter(m => m.movementClass === 'Fast').length, color: '#10b981' },
    { name: 'Medium-moving', value: medicines.filter(m => m.movementClass === 'Medium').length, color: '#3b82f6' },
    { name: 'Slow-moving', value: medicines.filter(m => m.movementClass === 'Slow').length, color: '#f59e0b' },
    { name: 'Non-moving', value: medicines.filter(m => m.movementClass === 'Non-moving').length, color: '#ef4444' },
  ], [medicines]);

  const matrixData = useMemo(() => {
    const result: Record<string, { count: number; value: number; stockOutRisk: number; expiryRisk: number }> = {};
    (['A', 'B', 'C'] as const).forEach(abc => {
      (['X', 'Y', 'Z'] as const).forEach(xyz => {
        const key = `${abc}${xyz}`;
        const group = medicines.filter(m => m.combinedClass === key);
        result[key] = {
          count: group.length,
          value: group.reduce((s, m) => s + m.currentStock * m.unitCost, 0),
          stockOutRisk: group.filter(m => ['Critical Stock-out Risk', 'Reorder This Week'].includes(m.actionStatus)).length,
          expiryRisk: group.filter(m => m.expiryRiskValue > 0).length,
        };
      });
    });
    return result;
  }, [medicines]);

  const selectedMedicines = selectedClass ? medicines.filter(m => m.combinedClass === selectedClass) : [];

  const nonMovingValue = medicines.filter(m => m.movementClass === 'Non-moving').reduce((s, m) => s + m.currentStock * m.unitCost, 0);
  const aClassValue = medicines.filter(m => m.abcClass === 'A').reduce((s, m) => s + m.currentStock * m.unitCost, 0);
  const azRisk = medicines.filter(m => m.combinedClass === 'AZ').length;

  const cvBarData = useMemo(() => medicines
    .sort((a, b) => b.cv - a.cv)
    .slice(0, 20)
    .map(m => ({ name: m.name.split(' ').slice(0, 2).join(' '), cv: m.cv, class: m.xyzClass })),
    [medicines]
  );

  const topAClass = medicines.filter(m => m.abcClass === 'A').sort((a, b) => b.annualizedConsumptionValue - a.annualizedConsumptionValue).slice(0, 10);

  return (
    <div className="space-y-4">
      <div>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: 24, fontWeight: 800, letterSpacing: "-0.03em", color: "var(--text-primary)", lineHeight: 1.15 }}>ABC–XYZ Classification Dashboard</h1>
        <p style={{ color: "var(--text-muted)", fontFamily: "var(--font-body)", fontSize: 13, marginTop: 6 }}>Algorithmic classification based on 180 days of historical data</p>
      </div>

      {/* Explainers */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <InfoBox title="What is ABC Classification?" variant="info">
          <p>ABC ranks medicines by annual consumption value. A = top 70% of value (high priority). B = next 20%. C = bottom 10%. Based on annualized cost × quantity.</p>
        </InfoBox>
        <InfoBox title="What is XYZ Classification?" variant="success">
          <p>XYZ measures demand variability using Coefficient of Variation (CV). X = stable (CV ≤ 0.5). Y = moderate (CV 0.5–1.0). Z = highly variable (CV {'>'} 1.0).</p>
        </InfoBox>
        <InfoBox title="Why Combined ABC–XYZ?" variant="warning">
          <p>Combined classification guides inventory strategy. AX = highest priority, tight control. CZ = lowest priority, avoid overstocking. Nine strategies for nine cells.</p>
        </InfoBox>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
          <p className="text-xs text-red-600 font-medium">A-Class Inventory Value</p>
          <p className="text-2xl font-bold text-red-700 mt-1">{formatINR(aClassValue)}</p>
          <p className="text-xs text-red-500">{medicines.filter(m => m.abcClass === 'A').length} medicines</p>
        </div>
        <div className="bg-purple-50 border border-purple-200 rounded-xl p-4">
          <p className="text-xs text-purple-600 font-medium">Non-moving Inventory Value</p>
          <p className="text-2xl font-bold text-purple-700 mt-1">{formatINR(nonMovingValue)}</p>
          <p className="text-xs text-purple-500">{medicines.filter(m => m.movementClass === 'Non-moving').length} medicines</p>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <p className="text-xs text-amber-600 font-medium">AZ Medicines (High Risk)</p>
          <p className="text-2xl font-bold text-amber-700 mt-1">{azRisk}</p>
          <p className="text-xs text-amber-500">High value + unpredictable</p>
        </div>
        <div className="bg-green-50 border border-green-200 rounded-xl p-4">
          <p className="text-xs text-green-600 font-medium">AX Medicines (Optimal)</p>
          <p className="text-2xl font-bold text-green-700 mt-1">{medicines.filter(m => m.combinedClass === 'AX').length}</p>
          <p className="text-xs text-green-500">High value + stable</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* ABC Pie */}
        <Card className="p-4">
          <h3 className="text-sm font-semibold text-slate-800 mb-3">ABC Distribution</h3>
          <ResponsiveContainer width="100%" height={160}>
            <PieChart>
              <Pie data={abcDist} cx="50%" cy="50%" innerRadius={40} outerRadius={65} dataKey="value" nameKey="name">
                {abcDist.map((e, i) => <Cell key={i} fill={e.color} />)}
              </Pie>
              <Tooltip contentStyle={{ fontSize: 11 }} formatter={(v: any, n: any, p: any) => [v, p.payload.name]} />
            </PieChart>
          </ResponsiveContainer>
          <div className="space-y-1 mt-2">
            {abcDist.map(d => (
              <div key={d.name} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ background: d.color }} />
                  <span className="text-slate-600">{d.name}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-slate-500">{d.value} items</span>
                  <span className="font-semibold text-slate-700">{formatINR(d.totalValue)}/yr</span>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* XYZ Pie */}
        <Card className="p-4">
          <h3 className="text-sm font-semibold text-slate-800 mb-3">XYZ Distribution</h3>
          <ResponsiveContainer width="100%" height={160}>
            <PieChart>
              <Pie data={xyzDist} cx="50%" cy="50%" innerRadius={40} outerRadius={65} dataKey="value" nameKey="name">
                {xyzDist.map((e, i) => <Cell key={i} fill={e.color} />)}
              </Pie>
              <Tooltip contentStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
          <div className="space-y-1 mt-2">
            {xyzDist.map(d => (
              <div key={d.name} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ background: d.color }} />
                  <span className="text-slate-600">{d.name.split(' – ')[0]}</span>
                </div>
                <span className="font-semibold text-slate-700">{d.value} items</span>
              </div>
            ))}
          </div>
        </Card>

        {/* Movement Distribution */}
        <Card className="p-4">
          <h3 className="text-sm font-semibold text-slate-800 mb-3">Movement Class</h3>
          <ResponsiveContainer width="100%" height={160}>
            <PieChart>
              <Pie data={movementDist} cx="50%" cy="50%" innerRadius={40} outerRadius={65} dataKey="value" nameKey="name">
                {movementDist.map((e, i) => <Cell key={i} fill={e.color} />)}
              </Pie>
              <Tooltip contentStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
          <div className="space-y-1 mt-2">
            {movementDist.map(d => (
              <div key={d.name} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ background: d.color }} />
                  <span className="text-slate-600">{d.name}</span>
                </div>
                <span className="font-semibold text-slate-700">{d.value} items</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* ABC–XYZ Matrix */}
      <Card className="p-4">
        <h3 className="text-sm font-semibold text-slate-800 mb-1">ABC–XYZ Inventory Matrix</h3>
        <p className="text-xs text-slate-400 mb-4">Click a cell to see medicines in that class</p>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className="w-16"></th>
                {['X – Stable\n(CV ≤ 0.5)', 'Y – Moderate\n(CV 0.5–1.0)', 'Z – Variable\n(CV > 1.0)'].map((h, i) => (
                  <th key={i} className="text-center py-3 px-2 text-xs font-semibold text-slate-600 border border-slate-200 bg-slate-50 whitespace-pre-line">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(['A', 'B', 'C'] as const).map(abc => (
                <tr key={abc}>
                  <td className="py-2 px-3 text-xs font-semibold text-slate-600 border border-slate-200 bg-slate-50 text-center">
                    {abc}<br /><span className="font-normal text-slate-400">{abc === 'A' ? 'High' : abc === 'B' ? 'Medium' : 'Low'}</span>
                  </td>
                  {(['X', 'Y', 'Z'] as const).map(xyz => {
                    const key = `${abc}${xyz}`;
                    const data = matrixData[key];
                    const isSelected = selectedClass === key;
                    return (
                      <td
                        key={xyz}
                        className={`py-3 px-3 border border-slate-200 cursor-pointer transition-all ${MATRIX_COLOR[key]} ${isSelected ? 'ring-2 ring-inset ring-blue-500' : 'hover:opacity-80'}`}
                        onClick={() => setSelectedClass(isSelected ? null : key)}
                      >
                        <div className="text-center">
                          <div className="text-2xl font-bold">{key}</div>
                          <div className="text-xs font-semibold mt-0.5">{data.count} medicines</div>
                          <div className="text-xs mt-1 opacity-75">{formatINR(data.value)}</div>
                          <div className="flex justify-center gap-2 mt-1.5 text-xs">
                            {data.stockOutRisk > 0 && <span className="bg-red-200 text-red-700 px-1 rounded">⚠ {data.stockOutRisk} at-risk</span>}
                            {data.expiryRisk > 0 && <span className="bg-purple-200 text-purple-700 px-1 rounded">⏰ {data.expiryRisk} expiry</span>}
                          </div>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Strategy */}
        {selectedClass && (
          <div className={`mt-4 p-3 rounded-lg border ${MATRIX_COLOR[selectedClass]}`}>
            <p className="text-xs font-semibold mb-1">Strategy for {selectedClass} medicines:</p>
            <p className="text-xs">{MATRIX_STRATEGY[selectedClass]}</p>
          </div>
        )}

        {/* Selected medicines */}
        {selectedClass && selectedMedicines.length > 0 && (
          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-700 mb-2">{selectedClass} medicines ({selectedMedicines.length}):</p>
            <div className="flex flex-wrap gap-2">
              {selectedMedicines.map(m => (
                <button
                  key={m.id}
                  onClick={() => onSelectMedicine(m.id)}
                  className="text-xs px-2 py-1 bg-white border border-slate-200 rounded-lg hover:border-blue-300 hover:text-blue-700 text-slate-600 transition-colors"
                >
                  {m.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </Card>

      {/* Top A-class medicines */}
      <Card className="p-4">
        <h3 className="text-sm font-semibold text-slate-800 mb-3">Top A-Class Medicines by Annual Consumption Value</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left py-2 px-3 text-slate-500 font-semibold">Medicine</th>
                <th className="text-center py-2 px-2 text-slate-500 font-semibold">Annualized Value</th>
                <th className="text-center py-2 px-2 text-slate-500 font-semibold">Cumulative %</th>
                <th className="text-center py-2 px-2 text-slate-500 font-semibold">ABC</th>
                <th className="text-center py-2 px-2 text-slate-500 font-semibold">XYZ</th>
                <th className="text-center py-2 px-2 text-slate-500 font-semibold">Combined</th>
                <th className="text-left py-2 px-2 text-slate-500 font-semibold">Explanation</th>
              </tr>
            </thead>
            <tbody>
              {topAClass.map((m, i) => (
                <tr key={m.id} onClick={() => onSelectMedicine(m.id)} className={`border-b border-slate-50 hover:bg-blue-50 cursor-pointer ${i % 2 === 0 ? 'bg-white' : 'bg-slate-50/30'}`}>
                  <td className="py-2 px-3">
                    <div className="font-medium text-slate-800">{m.name}</div>
                    <div className="text-slate-400">{m.category}</div>
                  </td>
                  <td className="py-2 px-2 text-center font-semibold text-slate-800">{formatINR(m.annualizedConsumptionValue)}</td>
                  <td className="py-2 px-2 text-center">
                    <div className="flex items-center gap-1.5 justify-center">
                      <div className="h-1.5 w-16 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-red-500 rounded-full" style={{ width: `${Math.min(100, m.cumulativeValuePct)}%` }} />
                      </div>
                      <span className="text-xs text-slate-600">{m.cumulativeValuePct.toFixed(1)}%</span>
                    </div>
                  </td>
                  <td className="py-2 px-2 text-center"><ABCBadge cls={m.abcClass} /></td>
                  <td className="py-2 px-2 text-center"><XYZBadge cls={m.xyzClass} /></td>
                  <td className="py-2 px-2 text-center"><span className="font-bold text-blue-700">{m.combinedClass}</span></td>
                  <td className="py-2 px-2 text-slate-500 max-w-xs">
                    <span className="truncate block">{m.abcExplanation.split('.')[0]}.</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
