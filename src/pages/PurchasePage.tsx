import React, { useState, useMemo } from 'react';
import { ClassifiedMedicine } from '../data/types';
import { ABCBadge, XYZBadge, MovementBadge, formatINR, Card, Badge } from '../components/ui';
import { ShoppingCart, Filter } from 'lucide-react';

interface Props {
  medicines: ClassifiedMedicine[];
  onSelectMedicine: (id: string) => void;
}

const BUDGET_OPTIONS = [50000, 100000, 200000, 500000];

export default function PurchasePage({ medicines, onSelectMedicine }: Props) {
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [supplier, setSupplier] = useState('All');
  const [category, setCategory] = useState('All');
  const [abc, setAbc] = useState('All');
  const [xyz, setXyz] = useState('All');
  const [movement, setMovement] = useState('All');
  const [budgetCap, setBudgetCap] = useState<number | null>(null);
  const [customBudget, setCustomBudget] = useState('');

  const suppliers = ['All', ...Array.from(new Set(medicines.map(m => m.supplierName))).sort()];
  const categories = ['All', ...Array.from(new Set(medicines.map(m => m.category))).sort()];

  const purchaseList = useMemo(() => {
    let list = medicines
      .filter(m => m.suggestedOrderQty > 0)
      .sort((a, b) => b.actionPriorityScore - a.actionPriorityScore);

    if (urgentOnly) list = list.filter(m => ['Critical Stock-out Risk', 'Reorder This Week'].includes(m.actionStatus));
    if (supplier !== 'All') list = list.filter(m => m.supplierName === supplier);
    if (category !== 'All') list = list.filter(m => m.category === category);
    if (abc !== 'All') list = list.filter(m => m.abcClass === abc);
    if (xyz !== 'All') list = list.filter(m => m.xyzClass === xyz);
    if (movement !== 'All') list = list.filter(m => m.movementClass === movement);

    return list;
  }, [medicines, urgentOnly, supplier, category, abc, xyz, movement]);

  const budget = customBudget ? parseInt(customBudget) : budgetCap;

  const budgetSimulation = useMemo(() => {
    if (!budget) return null;
    let remaining = budget;
    const selected: ClassifiedMedicine[] = [];
    for (const m of purchaseList) {
      if (remaining >= m.suggestedOrderValue) {
        selected.push(m);
        remaining -= m.suggestedOrderValue;
      }
    }
    return { selected, spent: budget - remaining, remaining };
  }, [budget, purchaseList]);

  const totalOrderValue = purchaseList.reduce((s, m) => s + m.suggestedOrderValue, 0);
  const totalOrderQty = purchaseList.reduce((s, m) => s + m.suggestedOrderQty, 0);

  const supplierSummary = useMemo(() => {
    const groups: Record<string, { items: number; value: number; suppliers: string[] }> = {};
    purchaseList.forEach(m => {
      if (!groups[m.supplierName]) groups[m.supplierName] = { items: 0, value: 0, suppliers: [] };
      groups[m.supplierName].items++;
      groups[m.supplierName].value += m.suggestedOrderValue;
    });
    return Object.entries(groups).sort((a, b) => b[1].value - a[1].value);
  }, [purchaseList]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: 24, fontWeight: 800, letterSpacing: "-0.03em", color: "var(--text-primary)", lineHeight: 1.15 }}>Purchase Recommendations</h1>
          <p style={{ color: "var(--text-muted)", fontFamily: "var(--font-body)", fontSize: 13, marginTop: 6 }}>{purchaseList.length} medicines · Total: {formatINR(totalOrderValue)} · {totalOrderQty} units</p>
        </div>
        <div className="flex items-center gap-2">
          <ShoppingCart size={16} className="text-blue-600" />
          <span className="text-sm font-semibold text-blue-600">{formatINR(totalOrderValue)}</span>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3 items-end">
        <div className="flex items-center gap-2 col-span-2 md:col-span-1">
          <input type="checkbox" id="urgent" checked={urgentOnly} onChange={e => setUrgentOnly(e.target.checked)} className="rounded" />
          <label htmlFor="urgent" className="text-xs text-slate-600 font-medium">Urgent only</label>
        </div>
        {[
          { label: 'Supplier', value: supplier, onChange: setSupplier, options: suppliers },
          { label: 'Category', value: category, onChange: setCategory, options: categories },
          { label: 'ABC', value: abc, onChange: setAbc, options: ['All', 'A', 'B', 'C'] },
          { label: 'XYZ', value: xyz, onChange: setXyz, options: ['All', 'X', 'Y', 'Z'] },
          { label: 'Movement', value: movement, onChange: setMovement, options: ['All', 'Fast', 'Medium', 'Slow', 'Non-moving'] },
        ].map(({ label, value, onChange, options }) => (
          <div key={label}>
            <label className="block text-xs text-slate-500 mb-1">{label}</label>
            <select value={value} onChange={e => onChange(e.target.value)} className="text-xs border border-slate-200 rounded px-2 py-1.5 bg-white text-slate-700 w-full focus:outline-none">
              {options.map(o => <option key={o}>{o}</option>)}
            </select>
          </div>
        ))}
      </div>

      {/* Budget Simulation */}
      <Card className="p-4">
        <h3 className="text-sm font-semibold text-slate-800 mb-3">Budget Simulation</h3>
        <div className="flex flex-wrap gap-2 mb-3">
          {BUDGET_OPTIONS.map(b => (
            <button
              key={b}
              onClick={() => { setBudgetCap(b); setCustomBudget(''); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                budgetCap === b && !customBudget
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'
              }`}
            >
              {formatINR(b)}
            </button>
          ))}
          <input
            type="number"
            placeholder="Custom ₹..."
            value={customBudget}
            onChange={e => { setCustomBudget(e.target.value); setBudgetCap(null); }}
            className="text-xs border border-slate-200 rounded-lg px-3 py-1.5 w-32 focus:outline-none focus:ring-1 focus:ring-blue-300"
          />
          {(budget || customBudget) && <button onClick={() => { setBudgetCap(null); setCustomBudget(''); }} className="text-xs text-slate-400 hover:text-slate-600">Clear</button>}
        </div>

        {budgetSimulation && (
          <div className="bg-blue-50 border border-blue-100 rounded-lg p-3">
            <div className="grid grid-cols-3 gap-4 text-center mb-3">
              <div>
                <p className="text-xs text-slate-500">Budget</p>
                <p className="text-lg font-bold text-slate-800">{formatINR(budget!)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Can Order</p>
                <p className="text-lg font-bold text-blue-600">{formatINR(budgetSimulation.spent)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Remaining</p>
                <p className="text-lg font-bold text-green-600">{formatINR(budgetSimulation.remaining)}</p>
              </div>
            </div>
            <p className="text-xs text-slate-600">
              With ₹{budget!.toLocaleString('en-IN')} budget, <strong>{budgetSimulation.selected.length}</strong> highest-priority medicines can be ordered.
              Medicines are prioritized by action priority score.
            </p>
          </div>
        )}
      </Card>

      {/* Supplier Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-4">
          <h3 className="text-sm font-semibold text-slate-800 mb-3">Supplier-wise Order Summary</h3>
          <div className="space-y-2">
            {supplierSummary.map(([name, data]) => (
              <div key={name} className="flex items-center justify-between py-1.5 border-b border-slate-50">
                <div>
                  <p className="text-xs font-medium text-slate-700">{name}</p>
                  <p className="text-xs text-slate-400">{data.items} medicines</p>
                </div>
                <span className="text-xs font-semibold text-blue-600">{formatINR(data.value)}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-4">
          <h3 className="text-sm font-semibold text-slate-800 mb-3">Order Summary by Priority</h3>
          {(['Critical Stock-out Risk', 'Reorder This Week', 'Watch List'] as const).map(status => {
            const items = purchaseList.filter(m => m.actionStatus === status);
            const val = items.reduce((s, m) => s + m.suggestedOrderValue, 0);
            const color = status === 'Critical Stock-out Risk' ? 'text-red-600 bg-red-50 border-red-100' :
              status === 'Reorder This Week' ? 'text-amber-600 bg-amber-50 border-amber-100' :
              'text-blue-600 bg-blue-50 border-blue-100';
            return items.length > 0 ? (
              <div key={status} className={`flex items-center justify-between p-2 rounded-lg border mb-2 ${color}`}>
                <div>
                  <p className="text-xs font-semibold">{status}</p>
                  <p className="text-xs opacity-75">{items.length} medicines</p>
                </div>
                <span className="text-sm font-bold">{formatINR(val)}</span>
              </div>
            ) : null;
          })}
        </Card>
      </div>

      {/* Main Table */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left py-3 px-3 text-slate-500 font-semibold">Medicine</th>
                <th className="text-left py-3 px-2 text-slate-500 font-semibold">Supplier</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold">Suggest Qty</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold">Min MOQ</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold">Final Qty</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold">Order Value</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold">Priority</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold">ABC</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold">XYZ</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold">Movement</th>
                <th className="text-left py-3 px-2 text-slate-500 font-semibold">Reason</th>
              </tr>
            </thead>
            <tbody>
              {purchaseList.map((m, i) => {
                const inBudget = budgetSimulation ? budgetSimulation.selected.includes(m) : true;
                return (
                  <tr
                    key={m.id}
                    onClick={() => onSelectMedicine(m.id)}
                    className={`border-b border-slate-50 cursor-pointer transition-colors ${
                      !inBudget && budgetSimulation ? 'opacity-40' : ''
                    } ${i % 2 === 0 ? 'bg-white hover:bg-blue-50' : 'bg-slate-50/30 hover:bg-blue-50'}`}
                  >
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-800">{m.name}</div>
                      <div className="text-slate-400">{m.clinicalCriticality} · {m.category}</div>
                    </td>
                    <td className="py-2.5 px-2 text-slate-600 whitespace-nowrap">{m.supplierName}</td>
                    <td className="py-2.5 px-2 text-center font-medium text-slate-700">{m.suggestedOrderQty}</td>
                    <td className="py-2.5 px-2 text-center text-slate-500">{m.minOrderQuantity}</td>
                    <td className="py-2.5 px-2 text-center font-bold text-blue-700">{m.suggestedOrderQty}</td>
                    <td className="py-2.5 px-2 text-center font-semibold text-slate-800">{formatINR(m.suggestedOrderValue)}</td>
                    <td className="py-2.5 px-2 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <div className="h-1.5 w-12 bg-slate-100 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full ${m.actionPriorityScore >= 60 ? 'bg-red-500' : m.actionPriorityScore >= 40 ? 'bg-amber-500' : 'bg-green-500'}`} style={{ width: `${m.actionPriorityScore}%` }} />
                        </div>
                        <span className="text-xs font-medium text-slate-700">{m.actionPriorityScore}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-center"><ABCBadge cls={m.abcClass} /></td>
                    <td className="py-2.5 px-2 text-center"><XYZBadge cls={m.xyzClass} /></td>
                    <td className="py-2.5 px-2 text-center"><MovementBadge cls={m.movementClass} /></td>
                    <td className="py-2.5 px-2 text-slate-600 max-w-xs">
                      <p className="truncate">{m.actionExplanation.split('.')[0]}.</p>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {purchaseList.length === 0 && (
            <div className="text-center py-12 text-slate-400"><p>No medicines match the current filters.</p></div>
          )}
        </div>
      </Card>
    </div>
  );
}
