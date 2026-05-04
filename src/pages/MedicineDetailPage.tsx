import React from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  BarChart, Bar, ReferenceLine
} from 'recharts';
import { ClassifiedMedicine } from '../data/types';
import { ABCBadge, XYZBadge, MovementBadge, ConfidenceBadge, ActionBadge, formatINR, Card, Badge } from '../components/ui';
import { ArrowLeft, Info } from 'lucide-react';

interface Props {
  medicine: ClassifiedMedicine;
  onBack: () => void;
}

export default function MedicineDetailPage({ medicine: m, onBack }: Props) {
  // Build chart data (last 60 days + 30 day forecast)
  const historyData = m.historicalDailySales.slice(-60).map((val, i) => ({
    day: `D-${60 - i}`,
    sales: val,
    prescriptions: m.historicalDailyPrescriptions[120 + i] || 0,
  }));

  const dailyForecast = m.forecast30 / 30;
  const forecastData = Array.from({ length: 30 }, (_, i) => ({
    day: `F+${i + 1}`,
    forecast: Math.round(dailyForecast + (Math.sin(i / 5) * dailyForecast * 0.1)),
    reorderPoint: m.reorderPoint / 30,
  }));

  const stockProjection = Array.from({ length: 60 }, (_, i) => {
    const remaining = Math.max(0, m.currentStock + m.stockOnOrder - Math.round(dailyForecast * (i + 1)));
    return {
      day: `D+${i + 1}`,
      stock: remaining,
      safetyStock: m.safetyStock,
      reorderPoint: m.reorderPoint,
    };
  });

  const expiryDate = new Date(m.batchExpiryDate);
  const daysToExpiry = Math.max(0, Math.floor((expiryDate.getTime() - Date.now()) / 86400000));

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start gap-3">
        <button onClick={onBack} className="mt-1 p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50">
          <ArrowLeft size={16} />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 style={{ fontFamily: "var(--font-display)", fontSize: 24, fontWeight: 800, letterSpacing: "-0.03em", color: "var(--text-primary)", lineHeight: 1.15 }}>{m.name}</h1>
            <ABCBadge cls={m.abcClass} />
            <XYZBadge cls={m.xyzClass} />
            <MovementBadge cls={m.movementClass} />
            <ActionBadge status={m.actionStatus} />
          </div>
          <p className="text-sm text-slate-500 mt-0.5">{m.genericName} · {m.brandName} · {m.dosageForm} · {m.strength}</p>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            <Badge variant={m.clinicalCriticality === 'Vital' ? 'danger' : m.clinicalCriticality === 'Essential' ? 'warning' : 'neutral'}>{m.clinicalCriticality}</Badge>
            <Badge variant="info">{m.category}</Badge>
            <Badge variant="neutral">{m.storageType}</Badge>
            {m.pediatricRelevance && <Badge variant="success">Pediatric</Badge>}
            {m.substitutable && <Badge variant="neutral">Substitutable</Badge>}
          </div>
        </div>
      </div>

      {/* Why This Recommendation Panel */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
        <div className="flex items-start gap-2">
          <Info size={16} className="text-blue-600 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-blue-800 mb-1">Why this recommendation?</p>
            <p className="text-sm text-blue-700">{m.actionExplanation}</p>
            <div className="mt-2 grid grid-cols-1 md:grid-cols-3 gap-2">
              <div className="bg-white rounded-lg p-2 border border-blue-100">
                <p className="text-xs font-medium text-blue-600">ABC Classification</p>
                <p className="text-xs text-blue-700 mt-0.5">{m.abcExplanation}</p>
              </div>
              <div className="bg-white rounded-lg p-2 border border-blue-100">
                <p className="text-xs font-medium text-blue-600">XYZ Classification</p>
                <p className="text-xs text-blue-700 mt-0.5">{m.xyzExplanation}</p>
              </div>
              <div className="bg-white rounded-lg p-2 border border-blue-100">
                <p className="text-xs font-medium text-blue-600">Movement Classification</p>
                <p className="text-xs text-blue-700 mt-0.5">{m.movementExplanation}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
        {[
          { label: 'Current Stock', value: m.currentStock, unit: 'units' },
          { label: 'On Order', value: m.stockOnOrder, unit: 'units' },
          { label: 'Days of Cover', value: m.daysOfCover === 999 ? '∞' : m.daysOfCover, unit: 'days', highlight: m.daysOfCover <= 7 ? 'red' : m.daysOfCover <= 14 ? 'amber' : undefined },
          { label: 'Reorder Point', value: m.reorderPoint, unit: 'units' },
          { label: 'Safety Stock', value: m.safetyStock, unit: 'units' },
          { label: 'Suggest Order', value: m.suggestedOrderQty, unit: 'units' },
          { label: 'Order Value', value: formatINR(m.suggestedOrderValue), unit: '' },
          { label: 'Priority Score', value: m.actionPriorityScore, unit: '/100' },
        ].map(({ label, value, unit, highlight }) => (
          <div key={label} className={`bg-white border rounded-lg p-3 ${highlight === 'red' ? 'border-red-200 bg-red-50' : highlight === 'amber' ? 'border-amber-200 bg-amber-50' : 'border-slate-200'}`}>
            <p className="text-xs text-slate-500">{label}</p>
            <p className={`text-lg font-bold ${highlight === 'red' ? 'text-red-600' : highlight === 'amber' ? 'text-amber-600' : 'text-slate-800'}`}>{value}<span className="text-xs font-normal ml-0.5 text-slate-400">{unit}</span></p>
          </div>
        ))}
      </div>

      {/* Forecast Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { period: '7-Day', value: m.forecast7 },
          { period: '14-Day', value: m.forecast14 },
          { period: '30-Day', value: m.forecast30 },
          { period: '60-Day', value: m.forecast60 },
        ].map(({ period, value }) => (
          <div key={period} className="bg-white border border-slate-200 rounded-xl p-4 text-center">
            <p className="text-xs text-slate-500 uppercase tracking-wide">{period} Forecast</p>
            <p className="text-2xl font-bold text-blue-600 mt-1">{value}</p>
            <p className="text-xs text-slate-400">units</p>
            <div className="mt-2"><ConfidenceBadge conf={m.forecastConfidence} /></div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Historical Sales vs Prescriptions */}
        <Card className="p-4">
          <h3 className="text-sm font-semibold text-slate-800 mb-3">180-Day History: Sales vs Prescriptions (last 60 shown)</h3>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={historyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="day" tick={{ fontSize: 9 }} interval={9} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip contentStyle={{ fontSize: 11 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="prescriptions" stroke="#3b82f6" dot={false} name="Prescribed" strokeWidth={2} />
              <Line type="monotone" dataKey="sales" stroke="#10b981" dot={false} name="Sold" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
          <p className="text-xs text-slate-400 mt-1">
            Prescription-to-sale conversion: <strong>{Math.round(m.prescriptionToSaleConversion * 100)}%</strong> ·
            Gap represents leakage to outside pharmacy
          </p>
        </Card>

        {/* Stock Projection */}
        <Card className="p-4">
          <h3 className="text-sm font-semibold text-slate-800 mb-3">60-Day Stock Projection</h3>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={stockProjection}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="day" tick={{ fontSize: 9 }} interval={9} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip contentStyle={{ fontSize: 11 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="stock" stroke="#3b82f6" dot={false} name="Projected Stock" strokeWidth={2} />
              <ReferenceLine y={m.reorderPoint} stroke="#f59e0b" strokeDasharray="4 4" label={{ value: 'Reorder Point', position: 'right', fontSize: 9 }} />
              <ReferenceLine y={m.safetyStock} stroke="#ef4444" strokeDasharray="4 4" label={{ value: 'Safety Stock', position: 'right', fontSize: 9 }} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      </div>

      {/* Details Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Classification Details */}
        <Card className="p-4">
          <h3 className="text-sm font-semibold text-slate-800 mb-3">Classification Details</h3>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between border-b border-slate-50 pb-2">
              <span className="text-slate-500">ABC Class</span>
              <ABCBadge cls={m.abcClass} />
            </div>
            <div className="flex justify-between border-b border-slate-50 pb-2">
              <span className="text-slate-500">Annualized Value</span>
              <span className="font-semibold text-slate-700">{formatINR(m.annualizedConsumptionValue)}/yr</span>
            </div>
            <div className="flex justify-between border-b border-slate-50 pb-2">
              <span className="text-slate-500">Cumulative %</span>
              <span className="font-semibold text-slate-700">{m.cumulativeValuePct.toFixed(1)}%</span>
            </div>
            <div className="flex justify-between border-b border-slate-50 pb-2">
              <span className="text-slate-500">XYZ Class</span>
              <XYZBadge cls={m.xyzClass} />
            </div>
            <div className="flex justify-between border-b border-slate-50 pb-2">
              <span className="text-slate-500">Mean Daily Demand</span>
              <span className="font-semibold text-slate-700">{m.meanDailyDemand} units</span>
            </div>
            <div className="flex justify-between border-b border-slate-50 pb-2">
              <span className="text-slate-500">Std Dev</span>
              <span className="font-semibold text-slate-700">{m.stdDailyDemand}</span>
            </div>
            <div className="flex justify-between border-b border-slate-50 pb-2">
              <span className="text-slate-500">CV (Coefficient of Variation)</span>
              <span className="font-semibold text-slate-700">{m.cv}</span>
            </div>
            <div className="flex justify-between border-b border-slate-50 pb-2">
              <span className="text-slate-500">Movement Class</span>
              <MovementBadge cls={m.movementClass} />
            </div>
            <div className="flex justify-between border-b border-slate-50 pb-2">
              <span className="text-slate-500">30d Avg Daily</span>
              <span className="font-semibold text-slate-700">{m.avgDaily30}</span>
            </div>
            <div className="flex justify-between border-b border-slate-50 pb-2">
              <span className="text-slate-500">Sales days (last 90)</span>
              <span className="font-semibold text-slate-700">{m.salesFrequency90}/90</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Combined Class</span>
              <span className="font-bold text-blue-700">{m.combinedClass}</span>
            </div>
          </div>
        </Card>

        {/* Inventory & Supply */}
        <Card className="p-4">
          <h3 className="text-sm font-semibold text-slate-800 mb-3">Inventory & Supply</h3>
          <div className="space-y-2 text-xs">
            {[
              ['Current Stock', `${m.currentStock} units`],
              ['Stock on Order', `${m.stockOnOrder} units`],
              ['Near-expiry Qty', `${m.nearExpiryQuantity} units`],
              ['Batch ID', m.batchId],
              ['Batch Expiry', m.batchExpiryDate],
              ['Days to Expiry', `${daysToExpiry} days`],
              ['Expiry Risk Value', formatINR(m.expiryRiskValue)],
              ['Supplier', m.supplierName],
              ['Lead Time (avg)', `${m.avgSupplierLeadTimeDays} days`],
              ['Lead Time Variability', `±${m.leadTimeVariability} days`],
              ['Min Order Qty', `${m.minOrderQuantity} units`],
              ['Storage Type', m.storageType],
              ['Stock-out Days (past)', `${m.stockOutDaysPast} days`],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between border-b border-slate-50 pb-1.5">
                <span className="text-slate-500">{label}</span>
                <span className={`font-medium ${label === 'Days to Expiry' && daysToExpiry <= 30 ? 'text-red-600' : label === 'Days to Expiry' && daysToExpiry <= 60 ? 'text-amber-600' : 'text-slate-700'}`}>{value}</span>
              </div>
            ))}
          </div>
        </Card>

        {/* Pricing & Risk */}
        <Card className="p-4">
          <h3 className="text-sm font-semibold text-slate-800 mb-3">Pricing & Risk</h3>
          <div className="space-y-2 text-xs">
            {[
              ['Unit Cost', `₹${m.unitCost}`],
              ['MRP', `₹${m.mrp}`],
              ['Margin', `${Math.round(((m.mrp - m.unitCost) / m.mrp) * 100)}%`],
              ['Annualized Value', formatINR(m.annualizedConsumptionValue)],
              ['Suggested Order Qty', `${m.suggestedOrderQty} units`],
              ['Suggested Order Value', formatINR(m.suggestedOrderValue)],
              ['Overstock Risk', m.overstockRisk],
              ['Understock Risk', m.understockRisk],
              ['Forecast Confidence', m.forecastConfidence],
              ['Expected Stock-out', m.expectedStockOutDate || 'Not at risk'],
              ['Seasonal Sensitivity', m.seasonalSensitivity],
              ['Recent Demand Spike', m.recentDemandSpike ? 'Yes ⚠' : 'No'],
              ['Rx-to-Sale Conversion', `${Math.round(m.prescriptionToSaleConversion * 100)}%`],
              ['Doctor Influence', m.doctorInfluence],
              ['Department', m.department],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between border-b border-slate-50 pb-1.5">
                <span className="text-slate-500">{label}</span>
                <span className={`font-medium ${
                  (label === 'Overstock Risk' && value === 'High') || (label === 'Understock Risk' && value === 'High') ? 'text-red-600' :
                  label === 'Recent Demand Spike' && value !== 'No' ? 'text-amber-600' : 'text-slate-700'
                }`}>{value as string}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
