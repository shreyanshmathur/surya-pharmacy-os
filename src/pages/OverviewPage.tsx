import React, { useState, useCallback, useEffect } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import { ClassifiedMedicine } from '../data/types';
import { KPICard, Card, SectionHeader, formatINR, ActionBadge } from '../components/ui';
import { generateAISummary, generateDailyTasks, AISummary, DailyTask } from '../services/groqService';
import { exportToExcel } from '../services/exportService';
import { AlertTriangle, Package, ShoppingCart, TrendingDown, Zap, Clock, Brain, RefreshCw, ChevronDown, ChevronUp, Download, CheckCircle } from 'lucide-react';

const COLORS = ['#3b82f6', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6', '#06b6d4', '#f97316'];

interface Props {
  medicines: ClassifiedMedicine[];
  onSelectMedicine: (id: string) => void;
}

const PRIORITY_COLOR: Record<string, string> = {
  High: 'bg-red-100 text-red-700 border-red-200',
  Medium: 'bg-amber-100 text-amber-700 border-amber-200',
  Low: 'bg-blue-100 text-blue-700 border-blue-200',
};
const CATEGORY_COLOR: Record<string, string> = {
  Reorder: 'bg-red-50 text-red-600',
  Expiry: 'bg-purple-50 text-purple-600',
  Leakage: 'bg-green-50 text-green-600',
  Supplier: 'bg-blue-50 text-blue-600',
  Review: 'bg-slate-100 text-slate-600',
};

export default function OverviewPage({ medicines, onSelectMedicine }: Props) {
  const [aiSummary, setAiSummary] = useState<AISummary | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [showAIDetails, setShowAIDetails] = useState(false);

  const [tasks, setTasks] = useState<DailyTask[]>([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [tasksError, setTasksError] = useState<string | null>(null);
  const [checkedTasks, setCheckedTasks] = useState<Set<number>>(new Set());

  const hasGroqKey = !!import.meta.env.VITE_GROQ_API_KEY;

  const fetchTasks = useCallback(async () => {
    if (!hasGroqKey) return;
    setTasksLoading(true);
    setTasksError(null);
    try {
      const result = await generateDailyTasks(medicines);
      setTasks(result);
      setCheckedTasks(new Set());
    } catch (err: any) {
      setTasksError(err.message === 'GROQ_API_KEY_MISSING' ? null : err.message);
    } finally {
      setTasksLoading(false);
    }
  }, [medicines, hasGroqKey]);

  useEffect(() => { fetchTasks(); }, [fetchTasks]);

  const critical = medicines.filter(m => m.actionStatus === 'Critical Stock-out Risk');

  const reorderWeek = medicines.filter(m => m.actionStatus === 'Reorder This Week');
  const nearExpiry = medicines.filter(m => m.actionStatus === 'Near-expiry Risk');
  const overstocked = medicines.filter(m => m.actionStatus === 'Overstocked');
  const totalReorderValue = medicines.reduce((s, m) => s + m.suggestedOrderValue, 0);
  const totalExpiryRisk = medicines.reduce((s, m) => s + m.expiryRiskValue, 0);
  const fastMoving = medicines.filter(m => m.movementClass === 'Fast').length;
  const slowMoving = medicines.filter(m => m.movementClass === 'Slow').length;
  const nonMoving = medicines.filter(m => m.movementClass === 'Non-moving').length;
  const axMedicines = medicines.filter(m => m.combinedClass === 'AX').length;
  const azMedicines = medicines.filter(m => m.combinedClass === 'AZ').length;
  const avgConfidence = medicines.filter(m => m.forecastConfidence === 'High').length / medicines.length;
  const avgConversion = medicines.reduce((s, m) => s + m.prescriptionToSaleConversion, 0) / medicines.length;
  const leakageOpportunity = medicines.reduce((s, m) => {
    const trueRx30 = Math.round(m.forecast30 / Math.max(0.01, m.prescriptionToSaleConversion));
    const gap = Math.max(0, trueRx30 - m.forecast30);
    return s + gap * m.mrp;
  }, 0);

  // Charts data
  const categoryStockOut = Object.entries(
    medicines.reduce((acc, m) => {
      if (!acc[m.category]) acc[m.category] = 0;
      if (['Critical Stock-out Risk', 'Reorder This Week'].includes(m.actionStatus)) acc[m.category]++;
      return acc;
    }, {} as Record<string, number>)
  ).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => ({ name: k.replace(' & ', '\n& '), count: v }));

  const categoryExpiry = Object.entries(
    medicines.reduce((acc, m) => {
      if (!acc[m.category]) acc[m.category] = 0;
      acc[m.category] += m.expiryRiskValue;
      return acc;
    }, {} as Record<string, number>)
  ).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => ({ name: k, value: v }));

  const supplierReorder = Object.entries(
    medicines.reduce((acc, m) => {
      if (m.suggestedOrderValue > 0) {
        if (!acc[m.supplierName]) acc[m.supplierName] = 0;
        acc[m.supplierName] += m.suggestedOrderValue;
      }
      return acc;
    }, {} as Record<string, number>)
  ).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => ({ name: k, value: v }));

  const abcDist = [
    { name: 'A (High Value)', value: medicines.filter(m => m.abcClass === 'A').length, color: '#ef4444' },
    { name: 'B (Medium)', value: medicines.filter(m => m.abcClass === 'B').length, color: '#f59e0b' },
    { name: 'C (Low Value)', value: medicines.filter(m => m.abcClass === 'C').length, color: '#3b82f6' },
  ];

  const xyzDist = [
    { name: 'X (Stable)', value: medicines.filter(m => m.xyzClass === 'X').length, color: '#10b981' },
    { name: 'Y (Moderate)', value: medicines.filter(m => m.xyzClass === 'Y').length, color: '#f59e0b' },
    { name: 'Z (Variable)', value: medicines.filter(m => m.xyzClass === 'Z').length, color: '#ef4444' },
  ];

  const movementDist = [
    { name: 'Fast', count: fastMoving, color: '#10b981' },
    { name: 'Medium', count: medicines.filter(m => m.movementClass === 'Medium').length, color: '#3b82f6' },
    { name: 'Slow', count: slowMoving, color: '#f59e0b' },
    { name: 'Non-moving', count: nonMoving, color: '#ef4444' },
  ];

  // Forecast trend (last 30 days aggregated)
  const forecastTrend = Array.from({ length: 30 }, (_, i) => {
    const dayLabel = `D-${30 - i}`;
    const totalSales = medicines.slice(0, 20).reduce((s, m) => s + (m.historicalDailySales[150 + i] || 0), 0);
    const totalRx = medicines.slice(0, 20).reduce((s, m) => s + (m.historicalDailyPrescriptions[150 + i] || 0), 0);
    return { day: dayLabel, sales: totalSales, prescriptions: totalRx };
  });

  const handleGenerateAI = useCallback(async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const summary = await generateAISummary(medicines);
      setAiSummary(summary);
      setShowAIDetails(true);
    } catch (err: any) {
      if (err.message === 'GROQ_API_KEY_MISSING') {
        setAiError('AI summary unavailable. Please add VITE_GROQ_API_KEY to your .env file to enable executive summaries.');
      } else {
        setAiError(`AI generation failed: ${err.message}`);
      }
    } finally {
      setAiLoading(false);
    }
  }, [medicines]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between mb-2">
        <div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--text-primary)', lineHeight: 1.1 }}>
            Executive Overview
          </h1>
          <p className="text-sm mt-1.5" style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-body)' }}>
            General Healthcare Pharmacy · {medicines.length} medicines tracked
          </p>
        </div>
        <div className="flex items-center gap-2 mt-1">
          <button
            onClick={() => exportToExcel(medicines, aiSummary)}
            className="flex items-center gap-1.5 text-xs font-medium rounded-lg px-3.5 py-2 transition-all"
            style={{ background: 'var(--green)', color: 'white', border: 'none', boxShadow: '0 2px 8px rgba(5,150,105,0.3)' }}
          >
            <Download size={12} /> Export .xlsx
          </button>
        </div>
      </div>

      {/* AI Daily Tasks Panel */}
      {hasGroqKey && (
        <Card>
          <div className="p-3 flex items-center justify-between border-b border-slate-100">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 bg-indigo-600 rounded-md flex items-center justify-center">
                <Brain size={12} className="text-white" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-800">Today's Priority Actions</h3>
                <p className="text-xs text-slate-400">AI-generated · llama-3.1-8b · auto-refreshes on load</p>
              </div>
            </div>
            <button onClick={fetchTasks} disabled={tasksLoading}
              className="flex items-center gap-1 text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-50">
              <RefreshCw size={11} className={tasksLoading ? 'animate-spin' : ''} />
              {tasksLoading ? 'Loading…' : 'Refresh'}
            </button>
          </div>

          <div className="p-3">
            {tasksLoading && (
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-9 bg-slate-100 rounded-lg animate-pulse" />
                ))}
              </div>
            )}
            {tasksError && (
              <p className="text-xs text-red-600 p-2">{tasksError}</p>
            )}
            {!tasksLoading && tasks.length === 0 && !tasksError && (
              <p className="text-xs text-slate-400 text-center py-4">No tasks generated yet.</p>
            )}
            {!tasksLoading && tasks.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                {tasks.map((t, i) => (
                  <div
                    key={i}
                    className={`flex items-start gap-2.5 p-2.5 rounded-lg border transition-opacity cursor-pointer ${
                      checkedTasks.has(i) ? 'opacity-40' : ''
                    } ${PRIORITY_COLOR[t.priority] || 'bg-slate-50 border-slate-200'}`}
                    onClick={() => setCheckedTasks(prev => {
                      const next = new Set(prev);
                      next.has(i) ? next.delete(i) : next.add(i);
                      return next;
                    })}
                  >
                    <div className={`shrink-0 mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                      checkedTasks.has(i) ? 'bg-green-500 border-green-500' : 'border-current'
                    }`}>
                      {checkedTasks.has(i) && <CheckCircle size={10} className="text-white" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${CATEGORY_COLOR[t.category] || 'bg-slate-100 text-slate-600'}`}>
                          {t.category}
                        </span>
                        <span className="text-xs font-semibold">{t.priority}</span>
                      </div>
                      <p className={`text-xs leading-snug ${checkedTasks.has(i) ? 'line-through' : ''}`}>{t.task}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {!tasksLoading && tasks.length > 0 && (
              <p className="text-xs text-slate-400 mt-2 text-right">
                {checkedTasks.size}/{tasks.length} completed · click a task to mark done
              </p>
            )}
          </div>
        </Card>
      )}

      {/* KPI Row 1 */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <KPICard title="Critical Stock-out" value={critical.length} subtitle="Vital medicines at risk" color="red" icon={<AlertTriangle size={14} />} />
        <KPICard title="Reorder This Week" value={reorderWeek.length} subtitle="Need immediate action" color="amber" icon={<ShoppingCart size={14} />} />
        <KPICard title="Reorder Value" value={formatINR(totalReorderValue)} subtitle="Total suggested orders" color="blue" icon={<Package size={14} />} />
        <KPICard title="Expiry Risk" value={formatINR(totalExpiryRisk)} subtitle="Inventory at expiry risk" color="purple" icon={<Clock size={14} />} />
        <KPICard title="Near-expiry Batches" value={nearExpiry.length} subtitle="Batches <60 days" color="purple" icon={<AlertTriangle size={14} />} />
        <KPICard title="Leakage Opportunity" value={formatINR(leakageOpportunity)} subtitle="Est. prescription capture" color="green" icon={<TrendingDown size={14} />} />
      </div>

      {/* KPI Row 2 */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <KPICard title="Forecast Confidence" value={`${Math.round(avgConfidence * 100)}%`} subtitle="High-confidence forecasts" color="green" icon={<Zap size={14} />} />
        <KPICard title="Fast-moving" value={fastMoving} subtitle="Medicines" color="green" />
        <KPICard title="Slow-moving" value={slowMoving} subtitle="Medicines" color="amber" />
        <KPICard title="Non-moving" value={nonMoving} subtitle="Review for disposal" color="red" />
        <KPICard title="AX Medicines" value={axMedicines} subtitle="High value + stable" color="blue" />
        <KPICard title="AZ Medicines" value={azMedicines} subtitle="High value + variable" color="red" />
      </div>

      {/* AI Summary Panel */}
      <Card>
        <div className="p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center"
                style={{ background: 'linear-gradient(135deg,#2563eb,#4f46e5)', boxShadow: '0 3px 10px rgba(37,99,235,0.35)' }}>
                <Brain size={15} className="text-white" />
              </div>
              <div>
                <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14, color: 'var(--text-primary)' }}>
                  AI Executive Summary
                </h3>
                <p style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-body)' }}>
                  Powered by Groq · llama-3.3-70b-versatile
                </p>
              </div>
            </div>
            <button
              onClick={handleGenerateAI}
              disabled={aiLoading || !hasGroqKey}
              className="flex items-center gap-1.5 text-xs font-medium rounded-lg px-3.5 py-2 transition-all"
              style={{
                background: hasGroqKey ? 'linear-gradient(135deg,#2563eb,#4f46e5)' : 'var(--border)',
                color: hasGroqKey ? 'white' : 'var(--text-muted)',
                border: 'none',
                boxShadow: hasGroqKey ? '0 2px 8px rgba(37,99,235,0.3)' : 'none',
                opacity: aiLoading ? 0.8 : 1,
                fontFamily: 'var(--font-body)',
                cursor: hasGroqKey ? 'pointer' : 'not-allowed',
              }}
            >
              <RefreshCw size={12} className={aiLoading ? 'animate-spin' : ''} />
              {aiLoading ? 'Generating…' : aiSummary ? 'Regenerate' : 'Generate Summary'}
            </button>
          </div>

          {!hasGroqKey && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-700">
              <strong>AI summary unavailable.</strong> Please add <code className="bg-amber-100 px-1 rounded">VITE_GROQ_API_KEY=your_key</code> to your <code className="bg-amber-100 px-1 rounded">.env</code> file to enable executive summaries. Do not use fake or mock summaries.
            </div>
          )}

          {hasGroqKey && !aiSummary && !aiLoading && !aiError && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-500 text-center">
              Click "Generate Summary" to get an AI-powered executive analysis of the pharmacy inventory.
            </div>
          )}

          {aiError && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-red-700">
              {aiError}
            </div>
          )}

          {aiSummary && (
            <div className="space-y-3">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-xs font-semibold text-blue-800 mb-1">Executive Summary</p>
                <p className="text-xs text-blue-700">{aiSummary.executiveSummary}</p>
              </div>

              <button
                onClick={() => setShowAIDetails(!showAIDetails)}
                className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800"
              >
                {showAIDetails ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                {showAIDetails ? 'Hide details' : 'Show full analysis'}
              </button>

              {showAIDetails && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="bg-red-50 border border-red-100 rounded-lg p-3">
                    <p className="text-xs font-semibold text-red-700 mb-2">🚨 Top Reorder Risks</p>
                    <ul className="space-y-1">
                      {aiSummary.topReorderRisks.map((r, i) => <li key={i} className="text-xs text-red-600">• {r}</li>)}
                    </ul>
                  </div>
                  <div className="bg-amber-50 border border-amber-100 rounded-lg p-3">
                    <p className="text-xs font-semibold text-amber-700 mb-2">⏰ Top Expiry Risks</p>
                    <ul className="space-y-1">
                      {aiSummary.topExpiryRisks.map((r, i) => <li key={i} className="text-xs text-amber-600">• {r}</li>)}
                    </ul>
                  </div>
                  <div className="bg-green-50 border border-green-100 rounded-lg p-3">
                    <p className="text-xs font-semibold text-green-700 mb-2">💰 Prescription Leakage</p>
                    <ul className="space-y-1">
                      {aiSummary.topLeakageOpportunities.map((r, i) => <li key={i} className="text-xs text-green-600">• {r}</li>)}
                    </ul>
                  </div>
                  <div className="bg-purple-50 border border-purple-100 rounded-lg p-3">
                    <p className="text-xs font-semibold text-purple-700 mb-2">📦 Supplier Summary</p>
                    <p className="text-xs text-purple-600">{aiSummary.supplierSummary}</p>
                  </div>
                  <div className="bg-slate-50 border border-slate-100 rounded-lg p-3">
                    <p className="text-xs font-semibold text-slate-700 mb-2">💊 Pharmacy Manager Actions</p>
                    <ul className="space-y-1">
                      {aiSummary.pharmacyManagerActions.map((r, i) => <li key={i} className="text-xs text-slate-600">• {r}</li>)}
                    </ul>
                  </div>
                  <div className="bg-blue-50 border border-blue-100 rounded-lg p-3">
                    <p className="text-xs font-semibold text-blue-700 mb-2">🏥 Leadership Actions</p>
                    <ul className="space-y-1">
                      {aiSummary.leadershipActions.map((r, i) => <li key={i} className="text-xs text-blue-600">• {r}</li>)}
                    </ul>
                  </div>
                </div>
              )}
              <p className="text-xs text-slate-400">Generated at {aiSummary.generatedAt} · Based on mock anonymized data</p>
            </div>
          )}
        </div>
      </Card>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Demand Forecast Trend */}
        <Card className="p-4">
          <SectionHeader title="Demand Forecast Trend (Top 20 Medicines)" subtitle="Last 30 days: Sales vs Prescriptions" />
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={forecastTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="day" tick={{ fontSize: 10 }} interval={4} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip contentStyle={{ fontSize: 11 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Area type="monotone" dataKey="prescriptions" stackId="1" stroke="#3b82f6" fill="#dbeafe" name="Prescriptions" />
              <Area type="monotone" dataKey="sales" stackId="2" stroke="#10b981" fill="#d1fae5" name="Sales" />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        {/* Stock-out by Category */}
        <Card className="p-4">
          <SectionHeader title="Stock-out Risk by Category" subtitle="Medicines needing reorder" />
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={categoryStockOut} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis type="number" tick={{ fontSize: 10 }} />
              <YAxis dataKey="name" type="category" tick={{ fontSize: 9 }} width={80} />
              <Tooltip contentStyle={{ fontSize: 11 }} />
              <Bar dataKey="count" fill="#ef4444" name="At-risk medicines" radius={[0, 3, 3, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* Expiry Risk by Category */}
        <Card className="p-4">
          <SectionHeader title="Expiry Risk by Category" subtitle="Value at risk in ₹" />
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={categoryExpiry}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="name" tick={{ fontSize: 9 }} angle={-30} textAnchor="end" height={50} />
              <YAxis tick={{ fontSize: 10 }} tickFormatter={v => `₹${(v/1000).toFixed(0)}K`} />
              <Tooltip contentStyle={{ fontSize: 11 }} formatter={(v: any) => [`₹${v.toLocaleString('en-IN')}`, 'Expiry Risk']} />
              <Bar dataKey="value" fill="#8b5cf6" name="Expiry Risk Value" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* Supplier Reorder */}
        <Card className="p-4">
          <SectionHeader title="Reorder Value by Supplier" subtitle="Pending procurement" />
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={supplierReorder}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="name" tick={{ fontSize: 9 }} angle={-30} textAnchor="end" height={50} />
              <YAxis tick={{ fontSize: 10 }} tickFormatter={v => `₹${(v/1000).toFixed(0)}K`} />
              <Tooltip contentStyle={{ fontSize: 11 }} formatter={(v: any) => [`₹${v.toLocaleString('en-IN')}`, 'Order Value']} />
              <Bar dataKey="value" fill="#3b82f6" name="Order Value" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* ABC Distribution */}
        <Card className="p-4">
          <SectionHeader title="ABC Class Distribution" subtitle="By number of medicines" />
          <div className="flex items-center justify-center gap-8">
            <ResponsiveContainer width="50%" height={180}>
              <PieChart>
                <Pie data={abcDist} cx="50%" cy="50%" innerRadius={45} outerRadius={75} dataKey="value" nameKey="name">
                  {abcDist.map((e, i) => <Cell key={i} fill={e.color} />)}
                </Pie>
                <Tooltip contentStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="space-y-2">
              {abcDist.map(d => (
                <div key={d.name} className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ background: d.color }} />
                  <span className="text-xs text-slate-600">{d.name}</span>
                  <span className="text-xs font-semibold text-slate-800 ml-1">{d.value}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* XYZ Distribution */}
        <Card className="p-4">
          <SectionHeader title="XYZ Class Distribution" subtitle="By demand variability" />
          <div className="flex items-center justify-center gap-8">
            <ResponsiveContainer width="50%" height={180}>
              <PieChart>
                <Pie data={xyzDist} cx="50%" cy="50%" innerRadius={45} outerRadius={75} dataKey="value" nameKey="name">
                  {xyzDist.map((e, i) => <Cell key={i} fill={e.color} />)}
                </Pie>
                <Tooltip contentStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="space-y-2">
              {xyzDist.map(d => (
                <div key={d.name} className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ background: d.color }} />
                  <span className="text-xs text-slate-600">{d.name}</span>
                  <span className="text-xs font-semibold text-slate-800 ml-1">{d.value}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* Movement Distribution */}
        <Card className="p-4">
          <SectionHeader title="Movement Class Distribution" subtitle="Fast / Medium / Slow / Non-moving" />
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={movementDist}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip contentStyle={{ fontSize: 11 }} />
              {movementDist.map((d, i) => (
                <Bar key={i} dataKey="count" fill={d.color} name={d.name} radius={[3, 3, 0, 0]} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* ABC-XYZ Matrix Preview */}
        <Card className="p-4">
          <SectionHeader title="ABC–XYZ Priority Matrix" subtitle="Combined classification count" />
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr>
                  <th className="text-left py-2 px-2 text-slate-500"></th>
                  {['X (Stable)', 'Y (Moderate)', 'Z (Variable)'].map(h => (
                    <th key={h} className="text-center py-2 px-2 text-slate-600 font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(['A', 'B', 'C'] as const).map(abc => (
                  <tr key={abc}>
                    <td className="py-2 px-2 font-semibold text-slate-700">{abc}</td>
                    {(['X', 'Y', 'Z'] as const).map(xyz => {
                      const combo = `${abc}${xyz}`;
                      const count = medicines.filter(m => m.combinedClass === combo).length;
                      const bgColor = abc === 'A' && xyz === 'Z' ? 'bg-red-100 text-red-700' :
                        abc === 'A' && xyz === 'X' ? 'bg-green-100 text-green-700' :
                        abc === 'A' ? 'bg-amber-100 text-amber-700' :
                        count > 3 ? 'bg-slate-100 text-slate-700' : 'bg-slate-50 text-slate-500';
                      return (
                        <td key={xyz} className="py-2 px-2 text-center">
                          <span className={`inline-block px-2 py-1 rounded font-bold ${bgColor}`}>
                            {combo}: {count}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Top Critical Medicines */}
      <Card>
        <div className="p-4 border-b" style={{ borderColor: 'var(--border)' }}>
          <SectionHeader title="Top Priority Medicines" subtitle="Sorted by action priority score" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full data-table" style={{ fontSize: 12 }}>
            <thead>
              <tr>
                <th className="text-left">Medicine</th>
                <th className="text-left">Category</th>
                <th className="text-center">Stock</th>
                <th className="text-center">Days Cover</th>
                <th className="text-center">Status</th>
                <th className="text-center">Score</th>
              </tr>
            </thead>
            <tbody>
              {medicines
                .filter(m => ['Critical Stock-out Risk', 'Reorder This Week', 'Watch List'].includes(m.actionStatus))
                .sort((a, b) => b.actionPriorityScore - a.actionPriorityScore)
                .slice(0, 10)
                .map(m => (
                  <tr key={m.id} style={{ cursor: 'pointer' }} onClick={() => onSelectMedicine(m.id)}>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-body)' }}>{m.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{m.clinicalCriticality}</div>
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{m.category}</td>
                    <td className="text-center" style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>{m.currentStock}</td>
                    <td className="text-center">
                      <span style={{
                        fontFamily: 'var(--font-mono)', fontWeight: 600,
                        color: m.daysOfCover <= 7 ? 'var(--red)' : m.daysOfCover <= 14 ? 'var(--amber)' : 'var(--green)',
                      }}>
                        {m.daysOfCover}d
                      </span>
                    </td>
                    <td className="text-center">
                      <ActionBadge status={m.actionStatus} />
                    </td>
                    <td className="text-center">
                      <div className="flex items-center justify-center gap-2">
                        <div style={{ height: 4, width: 56, background: 'var(--border)', borderRadius: 4, overflow: 'hidden' }}>
                          <div style={{
                            height: '100%', borderRadius: 4,
                            width: `${m.actionPriorityScore}%`,
                            background: m.actionPriorityScore >= 60 ? 'var(--red)' : m.actionPriorityScore >= 40 ? 'var(--amber)' : 'var(--green)',
                          }} />
                        </div>
                        <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 500, color: 'var(--text-primary)', fontSize: 12 }}>{m.actionPriorityScore}</span>
                      </div>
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
