import { Medicine, ClassifiedMedicine, ActionStatus } from '../data/types';

function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function std(arr: number[]): number {
  if (arr.length === 0) return 0;
  const m = mean(arr);
  const variance = arr.reduce((sum, x) => sum + (x - m) ** 2, 0) / arr.length;
  return Math.sqrt(variance);
}

function percentile(sortedArr: number[], p: number): number {
  const idx = (p / 100) * (sortedArr.length - 1);
  const lower = Math.floor(idx);
  const upper = Math.ceil(idx);
  if (lower === upper) return sortedArr[lower];
  return sortedArr[lower] + (idx - lower) * (sortedArr[upper] - sortedArr[lower]);
}

function daysSinceLastSale(sales: number[]): number {
  for (let i = sales.length - 1; i >= 0; i--) {
    if (sales[i] > 0) return sales.length - 1 - i;
  }
  return sales.length;
}

function countSalesDays(sales: number[], lastN: number): number {
  const slice = sales.slice(-lastN);
  return slice.filter(x => x > 0).length;
}

export function classifyMedicines(medicines: Medicine[]): ClassifiedMedicine[] {
  // ── Step 1: Compute base stats ──────────────────────────────────────────────
  const stats = medicines.map(m => {
    const total180 = m.historicalDailySales.reduce((a, b) => a + b, 0);
    const annualizedCV = total180 * 2 * m.unitCost;
    const meanD = mean(m.historicalDailySales);
    const stdD = std(m.historicalDailySales);
    const cv = meanD > 0.01 ? stdD / meanD : 999;
    const avg30 = mean(m.historicalDailySales.slice(-30));
    const salesDays90 = countSalesDays(m.historicalDailySales, 90);
    const lastSale = daysSinceLastSale(m.historicalDailySales);
    return { total180, annualizedCV, meanD, stdD, cv, avg30, salesDays90, lastSale };
  });

  // ── Step 2: ABC Classification ──────────────────────────────────────────────
  const totalCV = stats.reduce((a, s) => a + s.annualizedCV, 0);
  const sortedIdxByCV = stats
    .map((s, i) => ({ i, cv: s.annualizedCV }))
    .sort((a, b) => b.cv - a.cv);

  let cumulative = 0;
  const abcMap = new Map<number, { abcClass: 'A' | 'B' | 'C'; cumPct: number }>();
  for (const { i, cv } of sortedIdxByCV) {
    const preCumPct = totalCV > 0 ? (cumulative / totalCV) * 100 : 0;
    cumulative += cv;
    const cumPct = totalCV > 0 ? (cumulative / totalCV) * 100 : 0;
    // Classify based on where the item *starts* (pre-addition) so that a single
    // dominant item that spans multiple thresholds still lands in A, not C.
    let abcClass: 'A' | 'B' | 'C';
    if (preCumPct < 70) abcClass = 'A';
    else if (preCumPct < 90) abcClass = 'B';
    else abcClass = 'C';
    abcMap.set(i, { abcClass, cumPct });
  }

  // ── Step 3: XYZ Classification ──────────────────────────────────────────────

  // ── Step 4: Movement percentile thresholds ──────────────────────────────────
  const allAvgDaily = stats.map(s => s.meanD).sort((a, b) => a - b);
  const p25 = percentile(allAvgDaily, 75); // top 25% threshold
  const p40 = percentile(allAvgDaily, 40);

  // ── Step 5: Forecast ─────────────────────────────────────────────────────────
  const results: ClassifiedMedicine[] = medicines.map((m, i) => {
    const s = stats[i];
    const abc = abcMap.get(i)!;

    // ABC
    let abcClass = abc.abcClass;
    let abcExplanation = '';
    if (abcClass === 'A') {
      abcExplanation = `${m.name} is classified as A because it contributes to the top 70% of annual pharmacy consumption value (₹${s.annualizedCV.toLocaleString('en-IN', { maximumFractionDigits: 0 })}/year).`;
    } else if (abcClass === 'B') {
      abcExplanation = `${m.name} is classified as B because it falls in the 70–90% band of annual consumption value (₹${s.annualizedCV.toLocaleString('en-IN', { maximumFractionDigits: 0 })}/year).`;
    } else {
      abcExplanation = `${m.name} is classified as C because it falls in the bottom 10% of annual consumption value (₹${s.annualizedCV.toLocaleString('en-IN', { maximumFractionDigits: 0 })}/year).`;
    }

    // XYZ
    let xyzClass: 'X' | 'Y' | 'Z';
    let xyzExplanation: string;
    const cvRounded = Math.round(s.cv * 100) / 100;
    if (s.meanD < 0.01 || s.total180 === 0) {
      xyzClass = 'Z';
      xyzExplanation = `${m.name} is classified as Z because it has negligible or zero demand.`;
    } else if (s.cv <= 0.5) {
      xyzClass = 'X';
      xyzExplanation = `${m.name} is classified as X because its demand is highly stable with a coefficient of variation (CV) of ${cvRounded}.`;
    } else if (s.cv <= 1.0) {
      xyzClass = 'Y';
      xyzExplanation = `${m.name} is classified as Y because its demand has moderate variability with a CV of ${cvRounded}.`;
    } else {
      xyzClass = 'Z';
      xyzExplanation = `${m.name} is classified as Z because its demand is highly unpredictable with a CV of ${cvRounded}.`;
    }

    // Movement
    const noSale60 = s.lastSale >= 60;
    const noSale90 = s.salesDays90 === 0;
    let movementClass: 'Fast' | 'Medium' | 'Slow' | 'Non-moving';
    let movementExplanation: string;

    if (noSale60 || noSale90) {
      movementClass = 'Non-moving';
      movementExplanation = `${m.name} is Non-moving because there has been no sale in the last ${s.lastSale} days.`;
    } else if (s.meanD >= p25 || (s.avg30 > s.meanD * 1.25)) {
      movementClass = 'Fast';
      if (s.avg30 > s.meanD * 1.25) {
        const pctHigher = Math.round(((s.avg30 / s.meanD) - 1) * 100);
        movementExplanation = `${m.name} is Fast-moving because its last 30-day average demand is ${pctHigher}% higher than its 180-day average.`;
      } else {
        movementExplanation = `${m.name} is Fast-moving because its average daily sales (${s.meanD.toFixed(1)} units) are in the top 25% of all medicines.`;
      }
    } else if (s.meanD >= p40 && s.salesDays90 >= 20) {
      movementClass = 'Medium';
      movementExplanation = `${m.name} is Medium-moving with average daily sales of ${s.meanD.toFixed(1)} units and ${s.salesDays90} sales days in the last 90 days.`;
    } else {
      movementClass = 'Slow';
      if (s.salesDays90 < 20) {
        movementExplanation = `${m.name} is Slow-moving because it sold on only ${s.salesDays90} days in the last 90 days.`;
      } else {
        movementExplanation = `${m.name} is Slow-moving because its average daily sales (${s.meanD.toFixed(1)} units) are below the 40th percentile.`;
      }
    }

    // Combined
    const combinedClass = `${abcClass}${xyzClass}`;

    // ── Forecast Logic ────────────────────────────────────────────────────────
    const w_sales = 0.30;
    const w_rx = 0.20;
    const w_trend = 0.15;
    const w_season = 0.12;
    const w_opd = 0.10;
    const w_stockout = 0.05;
    const w_doctor = 0.05;
    const w_external = 0.03;

    const sales180 = s.total180;
    const baseDaily = mean(m.historicalDailySales);
    const rx180 = m.historicalDailyPrescriptions.reduce((a, b) => a + b, 0);
    const trueDaily = rx180 > 0 ? (rx180 / 180) : baseDaily;

    const trend7 = mean(m.historicalDailySales.slice(-7));
    const trend14 = mean(m.historicalDailySales.slice(-14));
    const trend28 = mean(m.historicalDailySales.slice(-28));
    const trendAdj = (trend7 * 0.5 + trend14 * 0.3 + trend28 * 0.2);

    const seasonAdj = m.seasonalSensitivity === 'high' ? baseDaily * 1.15
      : m.seasonalSensitivity === 'medium' ? baseDaily * 1.05
      : baseDaily;

    const opdProxy = baseDaily * 1.08;

    const stockOutLostSales = m.stockOutDaysPast > 0
      ? baseDaily * (1 + m.stockOutDaysPast / 180 * 0.5)
      : baseDaily;

    const doctorAdj = baseDaily * 1.02;

    const externalAdj = m.recentDemandSpike ? baseDaily * 1.08 : baseDaily;

    const forecastDaily =
      w_sales * baseDaily +
      w_rx * trueDaily +
      w_trend * trendAdj +
      w_season * seasonAdj +
      w_opd * opdProxy +
      w_stockout * stockOutLostSales +
      w_doctor * doctorAdj +
      w_external * externalAdj;

    const f7 = Math.ceil(forecastDaily * 7);
    const f14 = Math.ceil(forecastDaily * 14);
    const f30 = Math.ceil(forecastDaily * 30);
    const f60 = Math.ceil(forecastDaily * 60);

    // Confidence drops if demand history is too sparse (< 20 units in 180 days)
    const confidence: 'High' | 'Medium' | 'Low' =
      s.cv <= 0.4 && s.total180 > 50 ? 'High'
        : s.cv <= 0.8 && s.total180 >= 20 ? 'Medium'
        : 'Low';

    // Safety stock
    const critMultiplier = m.clinicalCriticality === 'Vital' ? 1.5
      : m.clinicalCriticality === 'Essential' ? 1.2 : 0.8;
    const serviceLevel = m.clinicalCriticality === 'Vital' ? 1.65
      : m.clinicalCriticality === 'Essential' ? 1.28 : 1.04;
    const safetyStock = Math.ceil(
      serviceLevel * s.stdD * Math.sqrt(m.avgSupplierLeadTimeDays) * critMultiplier
    );

    const reorderPoint = Math.ceil(forecastDaily * m.avgSupplierLeadTimeDays + safetyStock);

    const availableStock = m.currentStock + m.stockOnOrder - m.nearExpiryQuantity;
    const daysOfCover = forecastDaily > 0
      ? Math.floor(Math.max(0, m.currentStock + m.stockOnOrder) / forecastDaily)
      : 999;

    const todayDate = new Date();
    const stockOutDate = forecastDaily > 0 && m.currentStock + m.stockOnOrder > 0
      ? new Date(todayDate.getTime() + daysOfCover * 86400000).toISOString().split('T')[0]
      : null;

    const demandIn60 = f60;
    const rawOrderQty = Math.max(0, demandIn60 + safetyStock - m.currentStock - m.stockOnOrder + m.nearExpiryQuantity);
    const suggestedOrderQty = rawOrderQty > 0
      ? Math.ceil(rawOrderQty / m.minOrderQuantity) * m.minOrderQuantity
      : 0;
    const suggestedOrderValue = suggestedOrderQty * m.unitCost;

    const expiryDate = new Date(m.batchExpiryDate);
    const daysToExpiry = Math.max(0, Math.floor((expiryDate.getTime() - todayDate.getTime()) / 86400000));
    const expiryRiskValue = daysToExpiry <= 60 ? m.nearExpiryQuantity * m.unitCost : 0;

    const overstockRisk: 'High' | 'Medium' | 'Low' | 'None' =
      daysOfCover > 120 && forecastDaily > 0 ? 'High'
        : daysOfCover > 60 ? 'Medium'
        : daysOfCover > 30 ? 'Low'
        : 'None';

    const understockRisk: 'High' | 'Medium' | 'Low' | 'None' =
      daysOfCover <= m.avgSupplierLeadTimeDays ? 'High'
        : daysOfCover <= m.avgSupplierLeadTimeDays * 2 ? 'Medium'
        : daysOfCover <= 14 ? 'Low'
        : 'None';

    // ── Action Priority Score ─────────────────────────────────────────────────
    const critScore = m.clinicalCriticality === 'Vital' ? 25
      : m.clinicalCriticality === 'Essential' ? 15 : 5;

    const stockOutScore = understockRisk === 'High' ? 20
      : understockRisk === 'Medium' ? 12
      : understockRisk === 'Low' ? 6 : 0;

    const expiryScore = daysToExpiry <= 30 ? 15
      : daysToExpiry <= 60 ? 10
      : daysToExpiry <= 90 ? 5 : 0;

    const cvScore = Math.min(15, (s.annualizedCV / 50000) * 15);

    const varScore = s.cv > 1.0 ? 10 : s.cv > 0.5 ? 6 : 2;

    const leadScore = m.avgSupplierLeadTimeDays > 7 ? 8 : m.avgSupplierLeadTimeDays > 4 ? 5 : 2;

    const subsScore = m.substitutable ? 1 : 4;

    const storageScore = m.storageType === 'controlled' ? 3
      : m.storageType === 'refrigerated' ? 2 : 1;

    const actionPriorityScore = Math.min(100, Math.round(
      critScore + stockOutScore + expiryScore + cvScore + varScore + leadScore + subsScore + storageScore
    ));

    // ── Action Status ─────────────────────────────────────────────────────────
    let actionStatus: ActionStatus;
    let actionExplanation: string;

    if (movementClass === 'Non-moving' && expiryRiskValue === 0) {
      actionStatus = 'Non-moving';
      actionExplanation = `${m.name} has had no movement in over 60 days. Review for disposal or return to supplier.`;
    } else if (daysOfCover <= m.avgSupplierLeadTimeDays && m.clinicalCriticality === 'Vital') {
      actionStatus = 'Critical Stock-out Risk';
      actionExplanation = `${m.name} has only ${daysOfCover} days of cover but supplier lead time is ${m.avgSupplierLeadTimeDays} days. Critical stock-out risk for a Vital medicine. Reorder immediately.`;
    } else if (daysOfCover <= m.avgSupplierLeadTimeDays + 3) {
      actionStatus = 'Reorder This Week';
      actionExplanation = `${m.name} has ${daysOfCover} days of cover. With a ${m.avgSupplierLeadTimeDays}-day lead time, reorder is urgent this week.`;
    } else if (daysToExpiry <= 30 && expiryRiskValue > 0) {
      actionStatus = 'Near-expiry Risk';
      actionExplanation = `${m.name} has ₹${expiryRiskValue.toLocaleString('en-IN')} at expiry risk within 30 days. Reduce reorder and consider returning or bundling.`;
    } else if (overstockRisk === 'High') {
      actionStatus = 'Overstocked';
      actionExplanation = `${m.name} has ${daysOfCover} days of cover, far exceeding the 60-day target. Pause purchases.`;
    } else if (daysOfCover <= 21 || understockRisk === 'Medium') {
      actionStatus = 'Watch List';
      actionExplanation = `${m.name} has ${daysOfCover} days of cover. Monitor closely and plan reorder within 7 days.`;
    } else {
      actionStatus = 'Stable';
      actionExplanation = `${m.name} has adequate stock (${daysOfCover} days cover) with no immediate risk.`;
    }

    return {
      ...m,
      totalUnitsSold180: s.total180,
      annualizedConsumptionValue: s.annualizedCV,
      cumulativeValuePct: abc.cumPct,
      abcClass,
      abcExplanation,
      meanDailyDemand: Math.round(s.meanD * 100) / 100,
      stdDailyDemand: Math.round(s.stdD * 100) / 100,
      cv: Math.round(s.cv * 100) / 100,
      xyzClass,
      xyzExplanation,
      avgDaily180: Math.round(s.meanD * 10) / 10,
      avgDaily30: Math.round(s.avg30 * 10) / 10,
      salesFrequency90: s.salesDays90,
      daysSinceLastSale: s.lastSale,
      movementClass,
      movementExplanation,
      combinedClass,
      forecast7: f7,
      forecast14: f14,
      forecast30: f30,
      forecast60: f60,
      forecastConfidence: confidence,
      daysOfCover,
      expectedStockOutDate: stockOutDate,
      reorderPoint,
      safetyStock,
      suggestedOrderQty,
      suggestedOrderValue,
      expiryRiskValue,
      overstockRisk,
      understockRisk,
      actionPriorityScore,
      actionStatus,
      actionExplanation,
    };
  });

  return results;
}
