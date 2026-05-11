import * as XLSX from 'xlsx';
import { ClassifiedMedicine } from '../data/types';
import { AISummary } from './groqService';

function daysLeft(expiryDate: string): number {
  return Math.max(0, Math.floor((new Date(expiryDate).getTime() - Date.now()) / 86400000));
}

export function exportToExcel(medicines: ClassifiedMedicine[], aiSummary?: AISummary | null): void {
  const wb = XLSX.utils.book_new();
  const today = new Date().toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' });

  // ── Sheet 1: Executive Dashboard ──────────────────────────────────────────
  const critical = medicines.filter(m => m.actionStatus === 'Critical Stock-out Risk').length;
  const reorderWeek = medicines.filter(m => m.actionStatus === 'Reorder This Week').length;
  const totalOrderValue = medicines.reduce((s, m) => s + m.suggestedOrderValue, 0);
  const totalExpiryRisk = medicines.reduce((s, m) => s + m.expiryRiskValue, 0);
  const avgConversion = medicines.reduce((s, m) => s + m.prescriptionToSaleConversion, 0) / medicines.length;
  const leakageValue = medicines.reduce((s, m) => {
    const gap = Math.max(0, Math.round(m.forecast30 / Math.max(0.01, m.prescriptionToSaleConversion)) - m.forecast30);
    return s + gap * m.mrp;
  }, 0);

  const dashData = [
    ['GENERAL HEALTHCARE PHARMACY — EXECUTIVE DASHBOARD', ''],
    [`Report Date: ${today}`, ''],
    ['Mock Data PoC — not for clinical use', ''],
    ['', ''],
    ['METRIC', 'VALUE'],
    ['Total Medicines Tracked', medicines.length],
    ['Critical Stock-out Risk', critical],
    ['Reorder This Week', reorderWeek],
    ['Near-expiry Risk', medicines.filter(m => m.actionStatus === 'Near-expiry Risk').length],
    ['Overstocked', medicines.filter(m => m.actionStatus === 'Overstocked').length],
    ['Total Suggested Reorder Value', `₹${totalOrderValue.toLocaleString('en-IN')}`],
    ['Total Expiry Risk Value', `₹${totalExpiryRisk.toLocaleString('en-IN')}`],
    ['Estimated Monthly Leakage Opportunity', `₹${leakageValue.toLocaleString('en-IN')}`],
    ['Avg Prescription-to-Sale Conversion', `${Math.round(avgConversion * 100)}%`],
    ['Fast-moving Medicines', medicines.filter(m => m.movementClass === 'Fast').length],
    ['Non-moving Medicines', medicines.filter(m => m.movementClass === 'Non-moving').length],
    ['Class A Medicines', medicines.filter(m => m.abcClass === 'A').length],
    ['AZ (High-risk) Medicines', medicines.filter(m => m.combinedClass === 'AZ').length],
    ['', ''],
  ];

  if (aiSummary) {
    dashData.push(['AI EXECUTIVE SUMMARY', '']);
    dashData.push([aiSummary.executiveSummary, '']);
    dashData.push(['', '']);
    dashData.push(['PHARMACY MANAGER ACTIONS', '']);
    aiSummary.pharmacyManagerActions.forEach((a, i) => dashData.push([`${i + 1}. ${a}`, '']));
    dashData.push(['', '']);
    dashData.push(['LEADERSHIP ACTIONS', '']);
    aiSummary.leadershipActions.forEach((a, i) => dashData.push([`${i + 1}. ${a}`, '']));
  }

  const wsDash = XLSX.utils.aoa_to_sheet(dashData);
  wsDash['!cols'] = [{ wch: 50 }, { wch: 30 }];
  XLSX.utils.book_append_sheet(wb, wsDash, 'Executive Dashboard');

  // ── Sheet 2: Critical & Reorder Medicines ─────────────────────────────────
  const critMeds = medicines
    .filter(m => ['Critical Stock-out Risk', 'Reorder This Week', 'Watch List'].includes(m.actionStatus))
    .sort((a, b) => b.actionPriorityScore - a.actionPriorityScore);

  const critRows = [
    ['Medicine', 'Category', 'Criticality', 'ABC', 'XYZ', 'Status', 'Days Cover', 'Lead Time (d)', 'Current Stock', 'Reorder Qty', 'Order Value (₹)', 'Supplier', 'Priority Score'],
    ...critMeds.map(m => [
      m.name, m.category, m.clinicalCriticality, m.abcClass, m.xyzClass,
      m.actionStatus, m.daysOfCover, m.avgSupplierLeadTimeDays,
      m.currentStock, m.suggestedOrderQty, m.suggestedOrderValue,
      m.supplierName, m.actionPriorityScore,
    ]),
  ];
  const wsCrit = XLSX.utils.aoa_to_sheet(critRows);
  wsCrit['!cols'] = [{ wch: 28 }, { wch: 18 }, { wch: 12 }, { wch: 5 }, { wch: 5 }, { wch: 22 }, { wch: 11 }, { wch: 13 }, { wch: 13 }, { wch: 11 }, { wch: 14 }, { wch: 22 }, { wch: 13 }];
  XLSX.utils.book_append_sheet(wb, wsCrit, 'Critical & Reorder');

  // ── Sheet 3: Expiry Risk ──────────────────────────────────────────────────
  const expiryMeds = medicines
    .filter(m => daysLeft(m.batchExpiryDate) <= 90 || m.nearExpiryQuantity > 0)
    .sort((a, b) => daysLeft(a.batchExpiryDate) - daysLeft(b.batchExpiryDate));

  const expiryRows = [
    ['Medicine', 'Category', 'Batch ID', 'Expiry Date', 'Days Left', 'Near-Expiry Qty', 'Risk Value (₹)', 'Movement', 'ABC', 'Suggested Action'],
    ...expiryMeds.map(m => {
      const dl = daysLeft(m.batchExpiryDate);
      const action = m.movementClass === 'Non-moving' ? 'Return to supplier or write off'
        : m.movementClass === 'Slow' ? 'Reduce next order; bundle/discount'
        : dl <= 14 ? 'Urgent: internal transfer or use first'
        : 'Monitor; reduce purchase cycle';
      return [m.name, m.category, m.batchId, m.batchExpiryDate, dl, m.nearExpiryQuantity, m.expiryRiskValue, m.movementClass, m.abcClass, action];
    }),
  ];
  const wsExpiry = XLSX.utils.aoa_to_sheet(expiryRows);
  wsExpiry['!cols'] = [{ wch: 28 }, { wch: 18 }, { wch: 10 }, { wch: 12 }, { wch: 10 }, { wch: 14 }, { wch: 15 }, { wch: 12 }, { wch: 5 }, { wch: 38 }];
  XLSX.utils.book_append_sheet(wb, wsExpiry, 'Expiry Risk');

  // ── Sheet 4: Purchase Recommendations ────────────────────────────────────
  const purchaseMeds = medicines
    .filter(m => m.suggestedOrderQty > 0)
    .sort((a, b) => b.actionPriorityScore - a.actionPriorityScore);

  const purchaseRows = [
    ['Medicine', 'Supplier', 'Category', 'ABC-XYZ', 'Criticality', 'Order Qty', 'MOQ', 'Unit Cost (₹)', 'Order Value (₹)', 'Days Cover', 'Lead Time (d)', 'Safety Stock', 'Reorder Point'],
    ...purchaseMeds.map(m => [
      m.name, m.supplierName, m.category, m.combinedClass, m.clinicalCriticality,
      m.suggestedOrderQty, m.minOrderQuantity, m.unitCost, m.suggestedOrderValue,
      m.daysOfCover, m.avgSupplierLeadTimeDays, m.safetyStock, m.reorderPoint,
    ]),
  ];
  const wsPurchase = XLSX.utils.aoa_to_sheet(purchaseRows);
  wsPurchase['!cols'] = [{ wch: 28 }, { wch: 22 }, { wch: 18 }, { wch: 8 }, { wch: 12 }, { wch: 10 }, { wch: 6 }, { wch: 14 }, { wch: 14 }, { wch: 11 }, { wch: 13 }, { wch: 13 }, { wch: 13 }];
  XLSX.utils.book_append_sheet(wb, wsPurchase, 'Purchase Recommendations');

  // ── Sheet 5: Prescription Leakage ────────────────────────────────────────
  const leakageMeds = [...medicines]
    .map(m => {
      const prescribedQty30 = Math.round(m.forecast30 / Math.max(0.01, m.prescriptionToSaleConversion));
      const soldQty30 = m.forecast30;
      const lostQty30 = Math.max(0, prescribedQty30 - soldQty30);
      const lostRevenue30 = lostQty30 * m.mrp;
      return { ...m, prescribedQty30, soldQty30, lostQty30, lostRevenue30 };
    })
    .filter(m => m.lostRevenue30 > 0)
    .sort((a, b) => b.lostRevenue30 - a.lostRevenue30);

  const leakageRows = [
    ['Medicine', 'Category', 'Conversion Rate', 'Forecast 30d Sales', 'Est. Prescriptions 30d', 'Lost Qty 30d', 'Lost Revenue 30d (₹)', 'MRP (₹)', 'ABC'],
    ...leakageMeds.slice(0, 30).map(m => [
      m.name, m.category,
      `${Math.round(m.prescriptionToSaleConversion * 100)}%`,
      m.soldQty30, m.prescribedQty30, m.lostQty30, m.lostRevenue30, m.mrp, m.abcClass,
    ]),
  ];
  const wsLeakage = XLSX.utils.aoa_to_sheet(leakageRows);
  wsLeakage['!cols'] = [{ wch: 28 }, { wch: 18 }, { wch: 15 }, { wch: 18 }, { wch: 20 }, { wch: 14 }, { wch: 20 }, { wch: 10 }, { wch: 5 }];
  XLSX.utils.book_append_sheet(wb, wsLeakage, 'Prescription Leakage');

  // ── Sheet 6: ABC-XYZ Classification ──────────────────────────────────────
  const classRows = [
    ['Medicine', 'Category', 'ABC', 'XYZ', 'Combined', 'Movement', 'Annual Value (₹)', 'CV', 'Mean Daily Demand', 'Forecast Confidence', 'Criticality'],
    ...medicines
      .sort((a, b) => b.annualizedConsumptionValue - a.annualizedConsumptionValue)
      .map(m => [
        m.name, m.category, m.abcClass, m.xyzClass, m.combinedClass, m.movementClass,
        m.annualizedConsumptionValue, m.cv, m.meanDailyDemand, m.forecastConfidence, m.clinicalCriticality,
      ]),
  ];
  const wsClass = XLSX.utils.aoa_to_sheet(classRows);
  wsClass['!cols'] = [{ wch: 28 }, { wch: 18 }, { wch: 5 }, { wch: 5 }, { wch: 9 }, { wch: 12 }, { wch: 18 }, { wch: 8 }, { wch: 17 }, { wch: 19 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, wsClass, 'Classification');

  // ── Download ──────────────────────────────────────────────────────────────
  const filename = `GeneralHealthcarePharmacy_Report_${new Date().toISOString().split('T')[0]}.xlsx`;
  XLSX.writeFile(wb, filename);
}
