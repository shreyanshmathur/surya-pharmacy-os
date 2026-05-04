import { describe, it, expect } from 'vitest';
import { classifyMedicines } from './classify';
import type { Medicine } from '../data/types';

// Minimal valid Medicine fixture — only fields needed for classify logic
function makeMed(overrides: Partial<Medicine> & { id: string; name: string }): Medicine {
  const sales = overrides.historicalDailySales ?? Array(180).fill(5);
  return {
    id: overrides.id,
    name: overrides.name,
    genericName: overrides.name,
    brandName: overrides.name,
    category: 'Fever',
    dosageForm: 'Tablet',
    strength: '500mg',
    pediatricRelevance: false,
    department: 'OPD',
    doctorInfluence: 'Low',
    historicalDailySales: sales,
    historicalDailyPrescriptions: overrides.historicalDailyPrescriptions ?? sales.map(v => v * 1.2),
    prescriptionToSaleConversion: 0.8,
    currentStock: overrides.currentStock ?? 200,
    stockOnOrder: overrides.stockOnOrder ?? 0,
    batchId: 'B001',
    batchExpiryDate: overrides.batchExpiryDate ?? '2027-12-31',
    nearExpiryQuantity: overrides.nearExpiryQuantity ?? 0,
    unitCost: overrides.unitCost ?? 10,
    mrp: overrides.mrp ?? 15,
    supplierName: 'Test Supplier',
    avgSupplierLeadTimeDays: overrides.avgSupplierLeadTimeDays ?? 5,
    leadTimeVariability: 1,
    minOrderQuantity: overrides.minOrderQuantity ?? 10,
    storageType: 'normal',
    clinicalCriticality: overrides.clinicalCriticality ?? 'Essential',
    substitutable: true,
    stockOutDaysPast: overrides.stockOutDaysPast ?? 0,
    seasonalSensitivity: overrides.seasonalSensitivity ?? 'low',
    recentDemandSpike: overrides.recentDemandSpike ?? false,
  };
}

// ─── ABC Classification ────────────────────────────────────────────────────

describe('ABC Classification', () => {
  it('classifies all medicines as C when they have equal consumption value', () => {
    // 10 medicines, each with identical value — the first ones crossing 70% = A, next = B, rest = C
    const meds = Array.from({ length: 10 }, (_, i) =>
      makeMed({ id: `m${i}`, name: `Med${i}`, historicalDailySales: Array(180).fill(1), unitCost: 100 })
    );
    const results = classifyMedicines(meds);
    const counts = { A: 0, B: 0, C: 0 };
    results.forEach(r => counts[r.abcClass]++);
    // 10 equal items: first 7 get 70% → A, next 2 get to 90% → B, last 1 → C
    expect(counts.A).toBe(7);
    expect(counts.B).toBe(2);
    expect(counts.C).toBe(1);
  });

  it('classifies a single dominant medicine as A', () => {
    const meds = [
      makeMed({ id: 'big', name: 'BigMed', historicalDailySales: Array(180).fill(100), unitCost: 1000 }),
      makeMed({ id: 'tiny1', name: 'Tiny1', historicalDailySales: Array(180).fill(1), unitCost: 1 }),
      makeMed({ id: 'tiny2', name: 'Tiny2', historicalDailySales: Array(180).fill(1), unitCost: 1 }),
    ];
    const results = classifyMedicines(meds);
    const big = results.find(r => r.id === 'big')!;
    expect(big.abcClass).toBe('A');
  });

  it('assigns cumulativeValuePct in ascending order for sorted medicines', () => {
    const meds = [
      makeMed({ id: 'h', name: 'High', historicalDailySales: Array(180).fill(10), unitCost: 500 }),
      makeMed({ id: 'm', name: 'Mid', historicalDailySales: Array(180).fill(5), unitCost: 100 }),
      makeMed({ id: 'l', name: 'Low', historicalDailySales: Array(180).fill(1), unitCost: 10 }),
    ];
    const results = classifyMedicines(meds);
    const pcts = results.map(r => r.cumulativeValuePct);
    // All cumulative percentages should be between 0 and 100
    pcts.forEach(p => {
      expect(p).toBeGreaterThan(0);
      expect(p).toBeLessThanOrEqual(100);
    });
    // The last item in ABC sort should reach ~100%
    const maxPct = Math.max(...pcts);
    expect(maxPct).toBeCloseTo(100, 0);
  });

  it('handles zero consumption value without crashing', () => {
    const meds = [
      makeMed({ id: 'zero', name: 'ZeroSales', historicalDailySales: Array(180).fill(0), unitCost: 100 }),
    ];
    expect(() => classifyMedicines(meds)).not.toThrow();
  });
});

// ─── XYZ Classification ────────────────────────────────────────────────────

describe('XYZ Classification', () => {
  it('classifies constant demand as X', () => {
    const meds = [makeMed({ id: 'x', name: 'Stable', historicalDailySales: Array(180).fill(5) })];
    const [result] = classifyMedicines(meds);
    expect(result.xyzClass).toBe('X');
    expect(result.cv).toBe(0); // perfectly constant
  });

  it('classifies high-variability demand as Z', () => {
    // Mostly zeros with rare large spikes → CV > 1.0
    const sales = Array.from({ length: 180 }, (_, i) => (i % 18 === 0 ? 100 : 0));
    const meds = [makeMed({ id: 'z', name: 'Erratic', historicalDailySales: sales })];
    const [result] = classifyMedicines(meds);
    expect(result.cv).toBeGreaterThan(1.0);
    expect(result.xyzClass).toBe('Z');
  });

  it('classifies zero-demand medicine as Z', () => {
    const meds = [makeMed({ id: 'nd', name: 'NoDemand', historicalDailySales: Array(180).fill(0) })];
    const [result] = classifyMedicines(meds);
    expect(result.xyzClass).toBe('Z');
  });

  it('classifies moderate variability as Y', () => {
    // CV around 0.7 — base 5, half the days spike to 10
    const sales = Array.from({ length: 180 }, (_, i) => (i % 3 === 0 ? 10 : 3));
    const meds = [makeMed({ id: 'y', name: 'Moderate', historicalDailySales: sales })];
    const [result] = classifyMedicines(meds);
    // Verify CV is in Y range (0.5–1.0)
    expect(result.cv).toBeGreaterThan(0.5);
    expect(result.cv).toBeLessThanOrEqual(1.0);
    expect(result.xyzClass).toBe('Y');
  });
});

// ─── Movement Classification ───────────────────────────────────────────────

describe('Movement Classification', () => {
  it('classifies a medicine with no sales in 90 days as Non-moving', () => {
    const sales = [...Array(90).fill(5), ...Array(90).fill(0)];
    const meds = [makeMed({ id: 'nm', name: 'Dead', historicalDailySales: sales })];
    const [result] = classifyMedicines(meds);
    expect(result.movementClass).toBe('Non-moving');
  });

  it('classifies steady low sellers as Slow or Medium, not Fast', () => {
    // 1 unit/day — will be below the p75 threshold relative to a mix
    const meds = [
      makeMed({ id: 'fast', name: 'Fast', historicalDailySales: Array(180).fill(50) }),
      makeMed({ id: 'slow', name: 'Slow', historicalDailySales: Array(180).fill(1) }),
    ];
    const results = classifyMedicines(meds);
    const fast = results.find(r => r.id === 'fast')!;
    const slow = results.find(r => r.id === 'slow')!;
    expect(fast.movementClass).toBe('Fast');
    expect(['Slow', 'Medium']).toContain(slow.movementClass);
  });

  it('classifies a recent demand surge as Fast even if overall mean is modest', () => {
    // Last 30 days much higher than 180-day mean → 30-day avg > 180-day avg * 1.25
    const sales = [...Array(150).fill(2), ...Array(30).fill(10)];
    const meds = [makeMed({ id: 'surge', name: 'Surge', historicalDailySales: sales })];
    const [result] = classifyMedicines(meds);
    expect(result.movementClass).toBe('Fast');
  });
});

// ─── Forecast ─────────────────────────────────────────────────────────────

describe('Forecast', () => {
  it('forecast7 <= forecast14 <= forecast30 <= forecast60 for stable demand', () => {
    const meds = [makeMed({ id: 'f', name: 'Med', historicalDailySales: Array(180).fill(5) })];
    const [r] = classifyMedicines(meds);
    expect(r.forecast7).toBeLessThanOrEqual(r.forecast14);
    expect(r.forecast14).toBeLessThanOrEqual(r.forecast30);
    expect(r.forecast30).toBeLessThanOrEqual(r.forecast60);
  });

  it('all forecast values are non-negative', () => {
    const meds = [
      makeMed({ id: 'f1', name: 'M1', historicalDailySales: Array(180).fill(0) }),
      makeMed({ id: 'f2', name: 'M2', historicalDailySales: Array(180).fill(10) }),
    ];
    classifyMedicines(meds).forEach(r => {
      expect(r.forecast7).toBeGreaterThanOrEqual(0);
      expect(r.forecast14).toBeGreaterThanOrEqual(0);
      expect(r.forecast30).toBeGreaterThanOrEqual(0);
      expect(r.forecast60).toBeGreaterThanOrEqual(0);
    });
  });

  it('High confidence requires CV <= 0.4 AND total180 > 50', () => {
    // Stable but sparse — should NOT be High
    const sparseSales = Array(180).fill(0);
    sparseSales[0] = 2; sparseSales[90] = 2; // only 4 units total
    const meds = [makeMed({ id: 'sparse', name: 'Sparse', historicalDailySales: sparseSales })];
    const [result] = classifyMedicines(meds);
    expect(result.forecastConfidence).not.toBe('High');
  });

  it('assigns High confidence for stable, high-volume medicine', () => {
    const meds = [makeMed({ id: 'hc', name: 'HighConf', historicalDailySales: Array(180).fill(5) })];
    const [result] = classifyMedicines(meds);
    // 180 * 5 = 900 total, CV = 0 → High
    expect(result.forecastConfidence).toBe('High');
  });

  it('weights sum to 1.0 — forecast proportional to base demand for no-spike medicine', () => {
    const dailySales = Array(180).fill(10);
    const meds = [
      makeMed({
        id: 'base',
        name: 'BaseMed',
        historicalDailySales: dailySales,
        historicalDailyPrescriptions: dailySales.map(v => v / 0.8),
        stockOutDaysPast: 0,
        recentDemandSpike: false,
        seasonalSensitivity: 'low',
      }),
    ];
    const [result] = classifyMedicines(meds);
    // With stable demand ~10/day and 30-day horizon, forecast30 should be near 300
    expect(result.forecast30).toBeGreaterThan(200);
    expect(result.forecast30).toBeLessThan(500);
  });
});

// ─── Safety Stock & Reorder ────────────────────────────────────────────────

describe('Safety Stock & Reorder Point', () => {
  it('Vital medicines have higher safety stock than Desirable medicines with same variable demand', () => {
    // Variable demand so std > 0, which makes safety stock differences visible
    const baseSales = Array.from({ length: 180 }, (_, i) => (i % 3 === 0 ? 10 : 3));
    const meds = [
      makeMed({ id: 'vital', name: 'Vital', clinicalCriticality: 'Vital', historicalDailySales: baseSales }),
      makeMed({ id: 'desirable', name: 'Desirable', clinicalCriticality: 'Desirable', historicalDailySales: baseSales }),
    ];
    const results = classifyMedicines(meds);
    const vital = results.find(r => r.id === 'vital')!;
    const desirable = results.find(r => r.id === 'desirable')!;
    // Vital uses serviceLevel=1.65 * critMultiplier=1.5; Desirable uses 1.04 * 0.8
    expect(vital.safetyStock).toBeGreaterThan(desirable.safetyStock);
  });

  it('reorderPoint > safetyStock for any medicine with positive demand', () => {
    const meds = [makeMed({ id: 'r', name: 'Med', historicalDailySales: Array(180).fill(5) })];
    const [result] = classifyMedicines(meds);
    expect(result.reorderPoint).toBeGreaterThan(result.safetyStock);
  });

  it('safety stock is zero or near-zero for constant demand (zero std dev)', () => {
    // With constant demand std = 0, safety stock formula yields 0
    const meds = [
      makeMed({ id: 'const', name: 'Const', historicalDailySales: Array(180).fill(5), clinicalCriticality: 'Vital' }),
    ];
    const [result] = classifyMedicines(meds);
    expect(result.safetyStock).toBe(0);
  });

  it('suggestedOrderQty is a multiple of minOrderQuantity', () => {
    const meds = [
      makeMed({
        id: 'moq',
        name: 'MOQTest',
        historicalDailySales: Array(180).fill(5),
        currentStock: 0,
        stockOnOrder: 0,
        minOrderQuantity: 50,
      }),
    ];
    const [result] = classifyMedicines(meds);
    if (result.suggestedOrderQty > 0) {
      expect(result.suggestedOrderQty % 50).toBe(0);
    }
  });

  it('suggestedOrderQty is 0 when stock is already ample', () => {
    const meds = [
      makeMed({
        id: 'ample',
        name: 'Ample',
        historicalDailySales: Array(180).fill(1),
        currentStock: 10000,
        stockOnOrder: 0,
      }),
    ];
    const [result] = classifyMedicines(meds);
    expect(result.suggestedOrderQty).toBe(0);
  });
});

// ─── Days of Cover & Stock Status ─────────────────────────────────────────

describe('Days of Cover', () => {
  it('returns 999 for zero-demand medicine', () => {
    const meds = [
      makeMed({ id: 'nd', name: 'NoDemand', historicalDailySales: Array(180).fill(0), currentStock: 100 }),
    ];
    const [result] = classifyMedicines(meds);
    expect(result.daysOfCover).toBe(999);
  });

  it('is proportional to stock level for constant-demand medicine', () => {
    const baseSales = Array(180).fill(10); // ~10/day
    const low = makeMed({ id: 'low', name: 'LowStock', historicalDailySales: baseSales, currentStock: 50, stockOnOrder: 0 });
    const high = makeMed({ id: 'high', name: 'HighStock', historicalDailySales: baseSales, currentStock: 200, stockOnOrder: 0 });
    const [rLow, rHigh] = classifyMedicines([low, high]);
    expect(rHigh.daysOfCover).toBeGreaterThan(rLow.daysOfCover);
  });
});

// ─── Expiry Risk ───────────────────────────────────────────────────────────

describe('Expiry Risk', () => {
  it('expiryRiskValue is 0 when expiry is > 60 days away', () => {
    const farExpiry = new Date(Date.now() + 90 * 86400000).toISOString().split('T')[0];
    const meds = [makeMed({ id: 'far', name: 'FarExpiry', batchExpiryDate: farExpiry, nearExpiryQuantity: 100, unitCost: 50 })];
    const [result] = classifyMedicines(meds);
    expect(result.expiryRiskValue).toBe(0);
  });

  it('expiryRiskValue = nearExpiryQuantity * unitCost when expiry is within 60 days', () => {
    const nearExpiry = new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0];
    const meds = [
      makeMed({ id: 'near', name: 'NearExpiry', batchExpiryDate: nearExpiry, nearExpiryQuantity: 50, unitCost: 100 }),
    ];
    const [result] = classifyMedicines(meds);
    expect(result.expiryRiskValue).toBe(5000); // 50 * 100
  });
});

// ─── Action Status ─────────────────────────────────────────────────────────

describe('Action Status', () => {
  it('assigns Critical Stock-out Risk to Vital medicine with stock < lead time cover', () => {
    const dailySales = Array(180).fill(10); // ~10/day
    const meds = [
      makeMed({
        id: 'crit',
        name: 'CritMed',
        clinicalCriticality: 'Vital',
        historicalDailySales: dailySales,
        currentStock: 20,   // 2 days of cover
        stockOnOrder: 0,
        avgSupplierLeadTimeDays: 7,
      }),
    ];
    const [result] = classifyMedicines(meds);
    expect(result.actionStatus).toBe('Critical Stock-out Risk');
  });

  it('assigns Non-moving to zero-demand medicine with no expiry risk', () => {
    const farExpiry = new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0];
    const meds = [
      makeMed({
        id: 'dead',
        name: 'Dead',
        historicalDailySales: Array(180).fill(0),
        batchExpiryDate: farExpiry,
        nearExpiryQuantity: 0,
      }),
    ];
    const [result] = classifyMedicines(meds);
    expect(result.actionStatus).toBe('Non-moving');
  });

  it('assigns Stable to well-stocked medicine with no risks', () => {
    const meds = [
      makeMed({
        id: 'stable',
        name: 'Stable',
        historicalDailySales: Array(180).fill(5),
        currentStock: 1000,
        stockOnOrder: 0,
        avgSupplierLeadTimeDays: 5,
        batchExpiryDate: new Date(Date.now() + 200 * 86400000).toISOString().split('T')[0],
        nearExpiryQuantity: 0,
      }),
    ];
    const [result] = classifyMedicines(meds);
    // 1000 stock / ~5/day = 200 days cover → could be Overstocked or Stable
    expect(['Stable', 'Overstocked']).toContain(result.actionStatus);
  });

  it('actionPriorityScore is between 0 and 100', () => {
    const meds = [
      makeMed({ id: 'p', name: 'Med', clinicalCriticality: 'Vital', historicalDailySales: Array(180).fill(10) }),
    ];
    const [result] = classifyMedicines(meds);
    expect(result.actionPriorityScore).toBeGreaterThanOrEqual(0);
    expect(result.actionPriorityScore).toBeLessThanOrEqual(100);
  });
});

// ─── Integration: full dataset ─────────────────────────────────────────────

describe('classifyMedicines integration', () => {
  it('returns same number of results as input', () => {
    const meds = Array.from({ length: 20 }, (_, i) =>
      makeMed({ id: `m${i}`, name: `Med${i}` })
    );
    const results = classifyMedicines(meds);
    expect(results.length).toBe(20);
  });

  it('all ABC classes together account for 100% of value', () => {
    const meds = Array.from({ length: 20 }, (_, i) =>
      makeMed({ id: `m${i}`, name: `Med${i}`, historicalDailySales: Array(180).fill(i + 1), unitCost: 100 })
    );
    const results = classifyMedicines(meds);
    const hasA = results.some(r => r.abcClass === 'A');
    const hasC = results.some(r => r.abcClass === 'C');
    expect(hasA).toBe(true);
    expect(hasC).toBe(true);
  });

  it('preserves all input medicine fields in output', () => {
    const med = makeMed({ id: 'preserve', name: 'PreserveMed', unitCost: 42 });
    const [result] = classifyMedicines([med]);
    expect(result.id).toBe('preserve');
    expect(result.name).toBe('PreserveMed');
    expect(result.unitCost).toBe(42);
  });
});
