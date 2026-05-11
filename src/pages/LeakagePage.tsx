import React, { useMemo } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  ScatterChart, Scatter, ZAxis
} from 'recharts';
import { ClassifiedMedicine } from '../data/types';
import { formatINR, Card, Badge } from '../components/ui';
import { TrendingDown, TrendingUp } from 'lucide-react';

interface Props {
  medicines: ClassifiedMedicine[];
  onSelectMedicine: (id: string) => void;
}

export default function LeakagePage({ medicines, onSelectMedicine }: Props) {
  const leakageData = useMemo(() => {
    return medicines
      .map(m => {
        const rx30 = Math.round(m.forecast30 / Math.max(0.01, m.prescriptionToSaleConversion));
        const sold30 = m.forecast30;
        const gap = Math.max(0, rx30 - sold30);
        const revenueLeakage = gap * m.mrp;
        const leakagePct = rx30 > 0 ? (gap / rx30) * 100 : 0;
        return { ...m, rx30, sold30, gap, revenueLeakage, leakagePct };
      })
      .sort((a, b) => b.revenueLeakage - a.revenueLeakage);
  }, [medicines]);

  const totalLeakage = leakageData.reduce((s, m) => s + m.revenueLeakage, 0);
  const avgConversion = Math.round(medicines.reduce((s, m) => s + m.prescriptionToSaleConversion, 0) / medicines.length * 100);
  const lowConversion = medicines.filter(m => m.prescriptionToSaleConversion < 0.5).length;
  const highLeakage = leakageData.filter(m => m.revenueLeakage > 5000).length;

  // Doctor-wise aggregation
  const doctorLeakage = useMemo(() => {
    const groups: Record<string, { rx: number; sold: number; revenue: number; count: number }> = {};
    leakageData.forEach(m => {
      const d = m.doctorInfluence;
      if (!groups[d]) groups[d] = { rx: 0, sold: 0, revenue: 0, count: 0 };
      groups[d].rx += m.rx30;
      groups[d].sold += m.sold30;
      groups[d].revenue += m.revenueLeakage;
      groups[d].count++;
    });
    return Object.entries(groups)
      .map(([doctor, data]) => ({
        doctor,
        conversion: data.rx > 0 ? Math.round((data.sold / data.rx) * 100) : 0,
        revenue: data.revenue,
        rx: data.rx,
        sold: data.sold,
        medicines: data.count,
      }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [leakageData]);

  // Category-wise
  const categoryLeakage = useMemo(() => {
    const groups: Record<string, { rx: number; sold: number; revenue: number }> = {};
    leakageData.forEach(m => {
      if (!groups[m.category]) groups[m.category] = { rx: 0, sold: 0, revenue: 0 };
      groups[m.category].rx += m.rx30;
      groups[m.category].sold += m.sold30;
      groups[m.category].revenue += m.revenueLeakage;
    });
    return Object.entries(groups)
      .map(([cat, data]) => ({
        category: cat,
        rx: data.rx,
        sold: data.sold,
        gap: data.rx - data.sold,
        revenue: data.revenue,
        conversion: data.rx > 0 ? Math.round((data.sold / data.rx) * 100) : 0,
      }))
      .filter(c => c.gap > 0)
      .sort((a, b) => b.revenue - a.revenue);
  }, [leakageData]);

  return (
    <div className="space-y-4">
      <div>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: 24, fontWeight: 800, letterSpacing: "-0.03em", color: "var(--text-primary)", lineHeight: 1.15 }}>Prescription Leakage View</h1>
        <p style={{ color: "var(--text-muted)", fontFamily: "var(--font-body)", fontSize: 13, marginTop: 6 }}>
          Medicines frequently prescribed but purchased outside General Healthcare pharmacy
        </p>
      </div>

      {/* Explainer */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
        <div className="flex items-start gap-2">
          <TrendingDown size={18} className="text-amber-600 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-amber-800">Why this matters</p>
            <p className="text-sm text-amber-700 mt-1">
              General Healthcare's current pharmacy retention is approximately 50–60%, meaning nearly half of all prescriptions written by healthcare providers are filled outside the hospital.
              This view shows the gap between true clinical demand (prescriptions) and actual pharmacy sales.
              <strong> Sales data alone will understate true demand</strong> — leading to under-stocking and missed revenue.
              The forecasting engine uses both prescription and sales data to correct for this bias.
            </p>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
          <p className="text-xs text-red-600 font-medium">Est. Monthly Revenue Leakage</p>
          <p className="text-2xl font-bold text-red-700 mt-1">{formatINR(totalLeakage)}</p>
          <p className="text-xs text-red-500">Prescriptions not filled in-house</p>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <p className="text-xs text-amber-600 font-medium">Avg Pharmacy Conversion</p>
          <p className="text-2xl font-bold text-amber-700 mt-1">{avgConversion}%</p>
          <p className="text-xs text-amber-500">Target: 70–80%</p>
        </div>
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
          <p className="text-xs text-blue-600 font-medium">Low Conversion Medicines</p>
          <p className="text-2xl font-bold text-blue-700 mt-1">{lowConversion}</p>
          <p className="text-xs text-blue-500">Below 50% conversion rate</p>
        </div>
        <div className="bg-purple-50 border border-purple-200 rounded-xl p-4">
          <p className="text-xs text-purple-600 font-medium">High-Leakage Medicines</p>
          <p className="text-2xl font-bold text-purple-700 mt-1">{highLeakage}</p>
          <p className="text-xs text-purple-500">Revenue gap &gt;₹5,000/month</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Category Leakage */}
        <Card className="p-4">
          <h3 className="text-sm font-semibold text-slate-800 mb-1">Category-wise Leakage (Prescribed vs Sold)</h3>
          <p className="text-xs text-slate-400 mb-3">30-day forecast units</p>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={categoryLeakage.slice(0, 8)}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="category" tick={{ fontSize: 9 }} angle={-30} textAnchor="end" height={50} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip contentStyle={{ fontSize: 11 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="rx" fill="#3b82f6" name="Prescribed (true demand)" />
              <Bar dataKey="sold" fill="#10b981" name="Sold In-House" />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* Doctor Conversion */}
        <Card className="p-4">
          <h3 className="text-sm font-semibold text-slate-800 mb-1">Doctor-wise Pharmacy Conversion Rate</h3>
          <p className="text-xs text-slate-400 mb-3">% of prescriptions filled at the hospital pharmacy</p>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={doctorLeakage} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis type="number" tick={{ fontSize: 10 }} domain={[0, 100]} tickFormatter={v => `${v}%`} />
              <YAxis dataKey="doctor" type="category" tick={{ fontSize: 10 }} width={80} />
              <Tooltip contentStyle={{ fontSize: 11 }} formatter={(v: any) => [`${v}%`, 'Conversion Rate']} />
              <Bar dataKey="conversion" radius={[0, 3, 3, 0]}>
                {doctorLeakage.map((d, i) => (
                  <rect key={i} fill={d.conversion < 50 ? '#ef4444' : d.conversion < 65 ? '#f59e0b' : '#10b981'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      {/* Category Table */}
      <Card>
        <div className="p-4 border-b border-slate-100">
          <h3 className="text-sm font-semibold text-slate-800">Category-wise Leakage Analysis</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left py-3 px-3 text-slate-500 font-semibold">Category</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold">Prescribed (30d)</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold">Sold In-House</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold">Units Leaked</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold">Conversion Rate</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold">Revenue Leakage</th>
              </tr>
            </thead>
            <tbody>
              {categoryLeakage.map((c, i) => (
                <tr key={c.category} className={`border-b border-slate-50 ${i % 2 === 0 ? 'bg-white' : 'bg-slate-50/30'}`}>
                  <td className="py-2.5 px-3 font-medium text-slate-700">{c.category}</td>
                  <td className="py-2.5 px-2 text-center text-blue-600">{c.rx}</td>
                  <td className="py-2.5 px-2 text-center text-green-600">{c.sold}</td>
                  <td className="py-2.5 px-2 text-center text-red-600 font-semibold">{c.gap}</td>
                  <td className="py-2.5 px-2 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <div className="h-1.5 w-16 bg-slate-100 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${c.conversion < 50 ? 'bg-red-500' : c.conversion < 65 ? 'bg-amber-500' : 'bg-green-500'}`} style={{ width: `${c.conversion}%` }} />
                      </div>
                      <span className={`font-semibold ${c.conversion < 50 ? 'text-red-600' : c.conversion < 65 ? 'text-amber-600' : 'text-green-600'}`}>{c.conversion}%</span>
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-center font-semibold text-purple-600">{formatINR(c.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Medicine-level table */}
      <Card>
        <div className="p-4 border-b border-slate-100">
          <h3 className="text-sm font-semibold text-slate-800">Top Leakage Medicines</h3>
          <p className="text-xs text-slate-400 mt-0.5">Medicines with highest prescription-to-sale gap — ranked by estimated revenue leakage</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left py-3 px-3 text-slate-500 font-semibold">Medicine</th>
                <th className="text-left py-3 px-2 text-slate-500 font-semibold">Doctor</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold">Rx (30d)</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold">Sold</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold">Gap</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold">Conversion</th>
                <th className="text-center py-3 px-2 text-slate-500 font-semibold">Leakage Value</th>
                <th className="text-left py-3 px-2 text-slate-500 font-semibold">Insight</th>
              </tr>
            </thead>
            <tbody>
              {leakageData.slice(0, 20).map((m, i) => (
                <tr
                  key={m.id}
                  onClick={() => onSelectMedicine(m.id)}
                  className={`border-b border-slate-50 hover:bg-blue-50 cursor-pointer ${i % 2 === 0 ? 'bg-white' : 'bg-slate-50/30'}`}
                >
                  <td className="py-2.5 px-3">
                    <div className="font-medium text-slate-800">{m.name}</div>
                    <div className="text-slate-400">{m.category}</div>
                  </td>
                  <td className="py-2.5 px-2 text-slate-600">{m.doctorInfluence}</td>
                  <td className="py-2.5 px-2 text-center text-blue-600 font-semibold">{m.rx30}</td>
                  <td className="py-2.5 px-2 text-center text-green-600">{m.sold30}</td>
                  <td className="py-2.5 px-2 text-center text-red-600 font-bold">{m.gap}</td>
                  <td className="py-2.5 px-2 text-center">
                    <span className={`font-semibold ${m.prescriptionToSaleConversion < 0.5 ? 'text-red-600' : m.prescriptionToSaleConversion < 0.65 ? 'text-amber-600' : 'text-green-600'}`}>
                      {Math.round(m.prescriptionToSaleConversion * 100)}%
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-center font-semibold text-purple-600">{formatINR(m.revenueLeakage)}</td>
                  <td className="py-2.5 px-2 text-slate-500">
                    {m.prescriptionToSaleConversion < 0.5
                      ? 'Very high leakage — availability or pricing issue?'
                      : m.recentDemandSpike
                      ? 'Spike detected — stock impact on capture'
                      : 'Moderate leakage — follow-up opportunity'}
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
