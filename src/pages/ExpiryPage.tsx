import React, { useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { ClassifiedMedicine } from '../data/types';
import { MovementBadge, ABCBadge, formatINR, Card } from '../components/ui';
import { AlertTriangle, Clock, PiggyBank } from 'lucide-react';

interface Props {
  medicines: ClassifiedMedicine[];
  onSelectMedicine: (id: string) => void;
}

function daysToExpiry(expiryDate: string): number {
  return Math.max(0, Math.floor((new Date(expiryDate).getTime() - Date.now()) / 86400000));
}

export default function ExpiryPage({ medicines, onSelectMedicine }: Props) {
  const withExpiry = useMemo(() =>
    medicines
      .map(m => ({ ...m, daysLeft: daysToExpiry(m.batchExpiryDate) }))
      .filter(m => m.daysLeft <= 90 || m.nearExpiryQuantity > 0)
      .sort((a, b) => a.daysLeft - b.daysLeft),
    [medicines]
  );

  const exp30 = withExpiry.filter(m => m.daysLeft <= 30);
  const exp60 = withExpiry.filter(m => m.daysLeft <= 60);
  const exp90 = withExpiry.filter(m => m.daysLeft <= 90);

  const totalRisk = withExpiry.reduce((s, m) => s + m.expiryRiskValue, 0);
  const risk30 = exp30.reduce((s, m) => s + m.expiryRiskValue, 0);
  const risk60 = exp60.reduce((s, m) => s + m.expiryRiskValue, 0);
  const risk90 = exp90.reduce((s, m) => s + m.expiryRiskValue, 0);

  const categoryRisk = useMemo(() => {
    const groups: Record<string, number> = {};
    withExpiry.forEach(m => {
      groups[m.category] = (groups[m.category] || 0) + m.expiryRiskValue;
    });
    return Object.entries(groups).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ name: k, value: v }));
  }, [withExpiry]);

  // Expiry-aware surplus: stock that will never be consumed before batch expires
  const surplusAnalysis = useMemo(() => {
    return medicines
      .map(m => {
        const dl = daysToExpiry(m.batchExpiryDate);
        const forecastDaily = m.forecast30 / 30;
        const consumableBeforeExpiry = forecastDaily * dl;
        const totalStock = m.currentStock + m.stockOnOrder;
        const surplus = Math.max(0, Math.round(totalStock - consumableBeforeExpiry));
        const surplusValue = surplus * m.unitCost;
        // Max safe order = how much more we can receive and still consume before expiry
        const safePurchaseMax = Math.max(0, Math.round(consumableBeforeExpiry - m.currentStock));
        const overorder = m.suggestedOrderQty > 0 && m.suggestedOrderQty > safePurchaseMax;
        return { ...m, dl, forecastDaily, consumableBeforeExpiry, surplus, surplusValue, safePurchaseMax, overorder };
      })
      .filter(m => m.surplus > 0 || m.overorder)
      .sort((a, b) => b.surplusValue - a.surplusValue);
  }, [medicines]);

  const totalSurplusValue = surplusAnalysis.reduce((s, m) => s + m.surplusValue, 0);
  const overorderCount = surplusAnalysis.filter(m => m.overorder).length;

  const getActionSuggestion = (m: ClassifiedMedicine & { daysLeft: number }) => {
    if (m.movementClass === 'Non-moving') return 'Consider returning to supplier or disposal';
    if (m.movementClass === 'Slow') return 'Reduce next reorder quantity; promote with follow-up calls';
    if (m.daysLeft <= 14) return 'Urgent: bundle with related consultations or issue internally';
    if (m.daysLeft <= 30) return 'Reduce reorder; check for inter-department transfer';
    return 'Monitor closely; reduce next purchase cycle';
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: 24, fontWeight: 800, letterSpacing: "-0.03em", color: "var(--text-primary)", lineHeight: 1.15 }}>Expiry Risk Dashboard</h1>
        <p className="text-sm text-slate-500">{withExpiry.length} batches at expiry risk · Total value at risk: {formatINR(totalRisk)}</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Expiring in 30 days', count: exp30.length, value: risk30, color: 'bg-red-50 border-red-200 text-red-700' },
          { label: 'Expiring in 60 days', count: exp60.length, value: risk60, color: 'bg-amber-50 border-amber-200 text-amber-700' },
          { label: 'Expiring in 90 days', count: exp90.length, value: risk90, color: 'bg-yellow-50 border-yellow-200 text-yellow-700' },
          { label: 'Total Risk Value', count: withExpiry.length, value: totalRisk, color: 'bg-purple-50 border-purple-200 text-purple-700' },
        ].map(({ label, count, value, color }) => (
          <div key={label} className={`rounded-xl border p-4 ${color}`}>
            <div className="flex items-center gap-1.5 mb-1">
              <Clock size={13} />
              <p className="text-xs font-medium">{label}</p>
            </div>
            <p className="text-2xl font-bold">{count} <span className="text-sm font-normal">batches</span></p>
            <p className="text-sm font-semibold mt-0.5">{formatINR(value)} at risk</p>
          </div>
        ))}
      </div>

      {/* Expiry-Aware Surplus Analysis */}
      {surplusAnalysis.length > 0 && (
        <Card>
          <div className="p-4 border-b border-slate-100">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 bg-green-600 rounded-lg flex items-center justify-center">
                  <PiggyBank size={14} className="text-white" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-800">Expiry-Aware Stock Optimisation</h3>
                  <p className="text-xs text-slate-400">Medicines where current stock exceeds what can be consumed before batch expiry</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Potential savings</p>
                <p className="text-base font-bold text-green-600">{formatINR(totalSurplusValue)}</p>
                <p className="text-xs text-slate-400">{surplusAnalysis.length} medicines · {overorderCount} over-ordering</p>
              </div>
            </div>
          </div>

          <div className="p-3 bg-green-50 border-b border-green-100">
            <p className="text-xs text-green-800">
              <strong>How this works:</strong> Safe stock = forecast daily demand × days until batch expiry.
              If current stock + orders-on-hand exceed this, any excess is unlikely to be consumed before expiry — tying up cash unnecessarily.
              The "Safe Max Order" column shows the most you should order given the current batch's shelf life.
            </p>
          </div>

          <div className="overflow-x-auto max-h-72">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
                <tr>
                  <th className="text-left py-2 px-3 text-slate-500 font-semibold">Medicine</th>
                  <th className="text-center py-2 px-2 text-slate-500 font-semibold">Days to Expiry</th>
                  <th className="text-center py-2 px-2 text-slate-500 font-semibold">Total Stock</th>
                  <th className="text-center py-2 px-2 text-slate-500 font-semibold">Consumable Before Expiry</th>
                  <th className="text-center py-2 px-2 text-slate-500 font-semibold">Surplus Qty</th>
                  <th className="text-center py-2 px-2 text-slate-500 font-semibold">Surplus Value</th>
                  <th className="text-center py-2 px-2 text-slate-500 font-semibold">Safe Max Order</th>
                  <th className="text-center py-2 px-2 text-slate-500 font-semibold">Suggested Order</th>
                  <th className="text-left py-2 px-2 text-slate-500 font-semibold">Recommendation</th>
                </tr>
              </thead>
              <tbody>
                {surplusAnalysis.slice(0, 20).map((m, i) => (
                  <tr key={m.id} onClick={() => onSelectMedicine(m.id)}
                    className={`border-b border-slate-50 hover:bg-blue-50 cursor-pointer ${i % 2 === 0 ? 'bg-white' : 'bg-slate-50/30'}`}>
                    <td className="py-2 px-3">
                      <div className="font-medium text-slate-700">{m.name}</div>
                      <ABCBadge cls={m.abcClass} />
                    </td>
                    <td className="py-2 px-2 text-center">
                      <span className={`font-semibold ${m.dl <= 30 ? 'text-red-600' : m.dl <= 60 ? 'text-amber-600' : 'text-slate-600'}`}>
                        {m.dl}d
                      </span>
                    </td>
                    <td className="py-2 px-2 text-center text-slate-600">{m.currentStock + m.stockOnOrder}</td>
                    <td className="py-2 px-2 text-center text-slate-600">{Math.round(m.consumableBeforeExpiry)}</td>
                    <td className="py-2 px-2 text-center">
                      {m.surplus > 0
                        ? <span className="font-semibold text-red-600">{m.surplus}</span>
                        : <span className="text-slate-300">—</span>}
                    </td>
                    <td className="py-2 px-2 text-center">
                      {m.surplusValue > 0
                        ? <span className="font-semibold text-green-700">{formatINR(m.surplusValue)}</span>
                        : <span className="text-slate-300">—</span>}
                    </td>
                    <td className="py-2 px-2 text-center text-blue-600 font-semibold">{m.safePurchaseMax}</td>
                    <td className="py-2 px-2 text-center">
                      {m.overorder
                        ? <span className="text-red-600 font-bold">{m.suggestedOrderQty} ⚠</span>
                        : <span className="text-slate-500">{m.suggestedOrderQty}</span>}
                    </td>
                    <td className="py-2 px-2 text-slate-600">
                      {m.overorder
                        ? <span className="text-red-600 font-medium">Cap order at {m.safePurchaseMax} units</span>
                        : m.surplus > 0
                        ? <span className="text-amber-600">Pause next order cycle</span>
                        : <span className="text-green-600">Stock within safe limits</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Category Risk Chart */}
        <Card className="p-4">
          <h3 className="text-sm font-semibold text-slate-800 mb-3">Expiry Risk by Category</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={categoryRisk} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis type="number" tick={{ fontSize: 10 }} tickFormatter={v => `₹${(v/1000).toFixed(0)}K`} />
              <YAxis dataKey="name" type="category" tick={{ fontSize: 10 }} width={100} />
              <Tooltip contentStyle={{ fontSize: 11 }} formatter={(v: any) => [`₹${v.toLocaleString('en-IN')}`, 'Risk Value']} />
              <Bar dataKey="value" radius={[0, 3, 3, 0]}>
                {categoryRisk.map((_, i) => (
                  <Cell key={i} fill={i < 3 ? '#ef4444' : i < 6 ? '#f59e0b' : '#8b5cf6'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* Slow/Non-moving Near-Expiry */}
        <Card className="p-4">
          <h3 className="text-sm font-semibold text-slate-800 mb-1">Slow/Non-moving Near-Expiry</h3>
          <p className="text-xs text-slate-400 mb-3">Highest disposal risk — prioritize return or redistribution</p>
          <div className="space-y-2">
            {withExpiry
              .filter(m => ['Slow', 'Non-moving'].includes(m.movementClass) && m.expiryRiskValue > 0)
              .slice(0, 7)
              .map(m => (
                <div key={m.id} onClick={() => onSelectMedicine(m.id)} className="flex items-center justify-between py-2 border-b border-slate-50 hover:bg-slate-50 cursor-pointer rounded px-1">
                  <div>
                    <p className="text-xs font-medium text-slate-700">{m.name}</p>
                    <div className="flex items-center gap-1 mt-0.5">
                      <MovementBadge cls={m.movementClass} />
                      <span className="text-xs text-slate-400">expires {m.batchExpiryDate}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-semibold text-purple-600">{formatINR(m.expiryRiskValue)}</p>
                    <p className="text-xs text-red-500">{m.daysLeft}d left</p>
                  </div>
                </div>
              ))}
          </div>
        </Card>
      </div>

      {/* Full Expiry Table */}
      <Card>
        <div className="p-4 border-b border-slate-100">
          <h3 className="text-sm font-semibold text-slate-800">All Batches at Expiry Risk (next 90 days)</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left py-3 px-3 text-slate-500 font-semibold">Medicine</th>
                <th className="text-left py-3 px-2 text-slate-500 font-semibold">Category</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold">Batch ID</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold">Expiry Date</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold">Days Left</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold">Near-Expiry Qty</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold">Risk Value</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold">Movement</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold">ABC</th>
                <th className="text-left py-3 px-2 text-slate-500 font-semibold">Suggested Action</th>
              </tr>
            </thead>
            <tbody>
              {withExpiry.map((m, i) => (
                <tr
                  key={m.id}
                  onClick={() => onSelectMedicine(m.id)}
                  className={`border-b border-slate-50 hover:bg-blue-50 cursor-pointer ${i % 2 === 0 ? 'bg-white' : 'bg-slate-50/30'}`}
                >
                  <td className="py-2.5 px-3">
                    <div className="font-medium text-slate-800">{m.name}</div>
                    <div className="text-slate-400">{m.clinicalCriticality}</div>
                  </td>
                  <td className="py-2.5 px-2 text-slate-600">{m.category}</td>
                  <td className="py-2.5 px-2 text-center font-mono text-slate-600">{m.batchId}</td>
                  <td className="py-2.5 px-2 text-center text-slate-700">{m.batchExpiryDate}</td>
                  <td className="py-2.5 px-2 text-center">
                    <span className={`font-bold ${m.daysLeft <= 30 ? 'text-red-600' : m.daysLeft <= 60 ? 'text-amber-600' : 'text-yellow-600'}`}>
                      {m.daysLeft}d
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-center text-slate-700">
                    {m.nearExpiryQuantity > 0 ? m.nearExpiryQuantity : <span className="text-slate-300">—</span>}
                  </td>
                  <td className="py-2.5 px-2 text-center">
                    {m.expiryRiskValue > 0 ? <span className="font-semibold text-purple-600">{formatINR(m.expiryRiskValue)}</span> : <span className="text-slate-300">—</span>}
                  </td>
                  <td className="py-2.5 px-2 text-center"><MovementBadge cls={m.movementClass} /></td>
                  <td className="py-2.5 px-2 text-center"><ABCBadge cls={m.abcClass} /></td>
                  <td className="py-2.5 px-2 text-slate-600 max-w-xs">
                    <div className="flex items-start gap-1">
                      <AlertTriangle size={10} className={`shrink-0 mt-0.5 ${m.daysLeft <= 30 ? 'text-red-500' : 'text-amber-500'}`} />
                      <span>{getActionSuggestion(m)}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {withExpiry.length === 0 && (
            <div className="text-center py-12 text-green-600">
              <p className="text-sm font-medium">No batches expiring within 90 days!</p>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
