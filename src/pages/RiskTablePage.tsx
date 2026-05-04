import React, { useState, useMemo } from 'react';
import { ClassifiedMedicine, MedicineCategory, ActionStatus } from '../data/types';
import { ActionBadge, ABCBadge, XYZBadge, MovementBadge, ConfidenceBadge, formatINR, Badge } from '../components/ui';
import { Search, Filter, ChevronUp, ChevronDown } from 'lucide-react';

interface Props {
  medicines: ClassifiedMedicine[];
  onSelectMedicine: (id: string) => void;
}

type SortKey = 'name' | 'actionPriorityScore' | 'daysOfCover' | 'forecast30' | 'suggestedOrderQty' | 'suggestedOrderValue' | 'expiryRiskValue';

const CATEGORIES = ['All', 'Fever', 'Antibiotics', 'Cough & Cold', 'Gastrointestinal', 'Supplements', 'Vaccines', 'Emergency', 'Maternity', 'Pediatric Chronic', 'Pain Management', 'Respiratory', 'Dermatology', 'Neonatal Care'];
const VED = ['All', 'Vital', 'Essential', 'Desirable'];
const ABC = ['All', 'A', 'B', 'C'];
const XYZ = ['All', 'X', 'Y', 'Z'];
const MOVEMENT = ['All', 'Fast', 'Medium', 'Slow', 'Non-moving'];
const COMBINED = ['All', 'AX', 'AY', 'AZ', 'BX', 'BY', 'BZ', 'CX', 'CY', 'CZ'];
const STORAGE = ['All', 'normal', 'refrigerated', 'controlled'];
const STATUSES: ActionStatus[] = ['Critical Stock-out Risk', 'Reorder This Week', 'Watch List', 'Near-expiry Risk', 'Overstocked', 'Stable', 'Non-moving'];

export default function RiskTablePage({ medicines, onSelectMedicine }: Props) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [ved, setVed] = useState('All');
  const [abc, setAbc] = useState('All');
  const [xyz, setXyz] = useState('All');
  const [movement, setMovement] = useState('All');
  const [combined, setCombined] = useState('All');
  const [storage, setStorage] = useState('All');
  const [status, setStatus] = useState('All');
  const [pediatric, setPediatric] = useState('All');
  const [sortKey, setSortKey] = useState<SortKey>('actionPriorityScore');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [showFilters, setShowFilters] = useState(false);

  const filtered = useMemo(() => {
    let list = medicines;
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(m => m.name.toLowerCase().includes(q) || m.genericName.toLowerCase().includes(q) || m.brandName.toLowerCase().includes(q));
    }
    if (category !== 'All') list = list.filter(m => m.category === category);
    if (ved !== 'All') list = list.filter(m => m.clinicalCriticality === ved);
    if (abc !== 'All') list = list.filter(m => m.abcClass === abc);
    if (xyz !== 'All') list = list.filter(m => m.xyzClass === xyz);
    if (movement !== 'All') list = list.filter(m => m.movementClass === movement);
    if (combined !== 'All') list = list.filter(m => m.combinedClass === combined);
    if (storage !== 'All') list = list.filter(m => m.storageType === storage);
    if (status !== 'All') list = list.filter(m => m.actionStatus === status);
    if (pediatric !== 'All') list = list.filter(m => (pediatric === 'Yes' ? m.pediatricRelevance : !m.pediatricRelevance));
    return [...list].sort((a, b) => {
      const v = sortDir === 'asc' ? 1 : -1;
      if (sortKey === 'name') return v * a.name.localeCompare(b.name);
      return v * ((a[sortKey] as number) - (b[sortKey] as number));
    });
  }, [medicines, search, category, ved, abc, xyz, movement, combined, storage, status, pediatric, sortKey, sortDir]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('desc'); }
  };

  const SortIcon = ({ k }: { k: SortKey }) => sortKey === k
    ? (sortDir === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />)
    : null;

  const SelectFilter = ({ label, value, onChange, options }: any) => (
    <div>
      <label className="block text-xs text-slate-500 mb-1">{label}</label>
      <select value={value} onChange={e => onChange(e.target.value)} className="text-xs border border-slate-200 rounded px-2 py-1.5 bg-white text-slate-700 w-full focus:outline-none focus:ring-1 focus:ring-blue-300">
        {options.map((o: string) => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: 24, fontWeight: 800, letterSpacing: "-0.03em", color: "var(--text-primary)", lineHeight: 1.15 }}>Medicine Risk Table</h1>
          <p style={{ color: "var(--text-muted)", fontFamily: "var(--font-body)", fontSize: 13, marginTop: 6 }}>{filtered.length} of {medicines.length} medicines shown</p>
        </div>
        <button onClick={() => setShowFilters(!showFilters)}
          className="flex items-center gap-1.5 text-xs px-3.5 py-2 rounded-lg font-medium transition-all"
          style={{ background: showFilters ? 'var(--blue)' : 'white', color: showFilters ? 'white' : 'var(--text-secondary)', border: '1px solid var(--border)' }}>
          <Filter size={12} /> Filters {showFilters ? '▲' : '▼'}
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
        <input
          type="text"
          placeholder="Search by name, generic name, brand, category…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full text-sm rounded-xl"
          style={{ paddingLeft: 38, paddingRight: 16, paddingTop: 10, paddingBottom: 10, border: '1px solid var(--border)', background: 'white', fontFamily: 'var(--font-body)', color: 'var(--text-primary)' }}
        />
      </div>

      {/* Filters */}
      {showFilters && (
        <div className="card p-4 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
          <SelectFilter label="Category" value={category} onChange={setCategory} options={CATEGORIES} />
          <SelectFilter label="VED Criticality" value={ved} onChange={setVed} options={VED} />
          <SelectFilter label="ABC Class" value={abc} onChange={setAbc} options={ABC} />
          <SelectFilter label="XYZ Class" value={xyz} onChange={setXyz} options={XYZ} />
          <SelectFilter label="Movement" value={movement} onChange={setMovement} options={MOVEMENT} />
          <SelectFilter label="ABC–XYZ" value={combined} onChange={setCombined} options={COMBINED} />
          <SelectFilter label="Storage Type" value={storage} onChange={setStorage} options={STORAGE} />
          <SelectFilter label="Status" value={status} onChange={setStatus} options={['All', ...STATUSES]} />
          <SelectFilter label="Pediatric" value={pediatric} onChange={setPediatric} options={['All', 'Yes', 'No']} />
          <div className="flex items-end">
            <button onClick={() => { setCategory('All'); setVed('All'); setAbc('All'); setXyz('All'); setMovement('All'); setCombined('All'); setStorage('All'); setStatus('All'); setPediatric('All'); setSearch(''); }} className="text-xs px-3 py-1.5 bg-slate-100 text-slate-600 rounded hover:bg-slate-200 w-full">
              Clear All
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full data-table" style={{ fontSize: 12 }}>
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left py-3 px-3 text-slate-500 font-semibold cursor-pointer hover:text-slate-700 whitespace-nowrap" onClick={() => handleSort('name')}>
                  Medicine <SortIcon k="name" />
                </th>
                <th className="text-left py-3 px-2 text-slate-500 font-semibold whitespace-nowrap">Category</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold whitespace-nowrap">Stock</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold cursor-pointer hover:text-slate-700 whitespace-nowrap" onClick={() => handleSort('forecast30')}>
                  30d Forecast <SortIcon k="forecast30" />
                </th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold cursor-pointer hover:text-slate-700 whitespace-nowrap" onClick={() => handleSort('daysOfCover')}>
                  Days Cover <SortIcon k="daysOfCover" />
                </th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold cursor-pointer hover:text-slate-700 whitespace-nowrap" onClick={() => handleSort('suggestedOrderQty')}>
                  Suggest Qty <SortIcon k="suggestedOrderQty" />
                </th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold cursor-pointer hover:text-slate-700 whitespace-nowrap" onClick={() => handleSort('suggestedOrderValue')}>
                  Order Value <SortIcon k="suggestedOrderValue" />
                </th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold cursor-pointer hover:text-slate-700 whitespace-nowrap" onClick={() => handleSort('expiryRiskValue')}>
                  Expiry Risk <SortIcon k="expiryRiskValue" />
                </th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold whitespace-nowrap">ABC</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold whitespace-nowrap">XYZ</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold whitespace-nowrap">Movement</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold whitespace-nowrap">Confidence</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold cursor-pointer hover:text-slate-700 whitespace-nowrap" onClick={() => handleSort('actionPriorityScore')}>
                  Status <SortIcon k="actionPriorityScore" />
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((m, i) => (
                <tr
                  key={m.id}
                  onClick={() => onSelectMedicine(m.id)}
                  className={`border-b border-slate-50 hover:bg-blue-50 cursor-pointer transition-colors ${i % 2 === 0 ? 'bg-white' : 'bg-slate-50/30'}`}
                >
                  <td className="py-2.5 px-3">
                    <div className="font-medium text-slate-800 whitespace-nowrap">{m.name}</div>
                    <div className="text-slate-400">{m.genericName} · {m.clinicalCriticality}</div>
                  </td>
                  <td className="py-2.5 px-2 text-slate-600 whitespace-nowrap">{m.category}</td>
                  <td className="py-2.5 px-2 text-center">
                    <div className="font-medium text-slate-700">{m.currentStock}</div>
                    {m.stockOnOrder > 0 && <div className="text-blue-500">+{m.stockOnOrder} on order</div>}
                  </td>
                  <td className="py-2.5 px-2 text-center font-medium text-slate-700">{m.forecast30}</td>
                  <td className="py-2.5 px-2 text-center">
                    <span className={`font-bold ${m.daysOfCover <= 7 ? 'text-red-600' : m.daysOfCover <= 14 ? 'text-amber-600' : m.daysOfCover <= 30 ? 'text-blue-600' : 'text-green-600'}`}>
                      {m.daysOfCover === 999 ? '∞' : `${m.daysOfCover}d`}
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-center">
                    {m.suggestedOrderQty > 0 ? <span className="font-medium text-slate-700">{m.suggestedOrderQty}</span> : <span className="text-slate-300">—</span>}
                  </td>
                  <td className="py-2.5 px-2 text-center">
                    {m.suggestedOrderValue > 0 ? <span className="font-medium text-slate-700">{formatINR(m.suggestedOrderValue)}</span> : <span className="text-slate-300">—</span>}
                  </td>
                  <td className="py-2.5 px-2 text-center">
                    {m.expiryRiskValue > 0 ? <span className="font-medium text-purple-600">{formatINR(m.expiryRiskValue)}</span> : <span className="text-slate-300">—</span>}
                  </td>
                  <td className="py-2.5 px-2 text-center"><ABCBadge cls={m.abcClass} /></td>
                  <td className="py-2.5 px-2 text-center"><XYZBadge cls={m.xyzClass} /></td>
                  <td className="py-2.5 px-2 text-center"><MovementBadge cls={m.movementClass} /></td>
                  <td className="py-2.5 px-2 text-center"><ConfidenceBadge conf={m.forecastConfidence} /></td>
                  <td className="py-2.5 px-2 text-center"><ActionBadge status={m.actionStatus} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="text-center py-12 text-slate-400">
              <p className="text-sm">No medicines match the current filters.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
