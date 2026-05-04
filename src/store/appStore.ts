import { generateMedicines } from '../data/generateData';
import { classifyMedicines } from '../engine/classify';
import { ClassifiedMedicine, ScenarioParams, ActionStatus } from '../data/types';

const rawMedicines = generateMedicines();
export const allMedicines = classifyMedicines(rawMedicines);

export const DEFAULT_SCENARIO: ScenarioParams = {
  supplierLeadTimeMultiplier: 1.0,
  serviceLevel: 0.95,
  safetyStockMultiplier: 1.0,
  seasonalSpikePercent: 0,
  budgetCap: 200000,
  prescriptionConversionImprovement: 0,
  opdVolumeChange: 0,
};

export function applyScenario(medicines: ClassifiedMedicine[], scenario: ScenarioParams): ClassifiedMedicine[] {
  const demandMultiplier = 1 + scenario.seasonalSpikePercent / 100 + scenario.opdVolumeChange / 100;
  const convMultiplier = 1 + scenario.prescriptionConversionImprovement / 100;
  // Scale safety stock by both the explicit multiplier and the service-level shift
  // relative to the default (0.95). This makes the service-level slider meaningful.
  const serviceLevelRatio = scenario.serviceLevel / DEFAULT_SCENARIO.serviceLevel;
  const today = new Date();

  return medicines.map(m => {
    const adjForecast30 = Math.ceil(m.forecast30 * demandMultiplier * convMultiplier);
    const adjForecast60 = Math.ceil(m.forecast60 * demandMultiplier * convMultiplier);
    const adjLeadTime = Math.ceil(m.avgSupplierLeadTimeDays * scenario.supplierLeadTimeMultiplier);
    const adjSafety = Math.ceil(m.safetyStock * scenario.safetyStockMultiplier * serviceLevelRatio);
    const adjReorderPt = Math.ceil((adjForecast30 / 30) * adjLeadTime + adjSafety);
    const rawQty = Math.max(0, adjForecast60 + adjSafety - m.currentStock - m.stockOnOrder);
    const adjOrderQty = rawQty > 0
      ? Math.ceil(rawQty / m.minOrderQuantity) * m.minOrderQuantity
      : 0;
    const adjOrderValue = adjOrderQty * m.unitCost;
    const adjDOC = adjForecast30 > 0
      ? Math.floor((m.currentStock + m.stockOnOrder) / (adjForecast30 / 30))
      : m.daysOfCover;

    // Recompute risk levels based on adjusted DoC and lead time
    const adjUnderstockRisk: 'High' | 'Medium' | 'Low' | 'None' =
      adjDOC <= adjLeadTime ? 'High'
        : adjDOC <= adjLeadTime * 2 ? 'Medium'
        : adjDOC <= 14 ? 'Low'
        : 'None';
    const adjOverstockRisk: 'High' | 'Medium' | 'Low' | 'None' =
      adjDOC > 120 && adjForecast30 > 0 ? 'High'
        : adjDOC > 60 ? 'Medium'
        : adjDOC > 30 ? 'Low'
        : 'None';

    // Recompute expiry info so Near-expiry status stays accurate
    const expiryDate = new Date(m.batchExpiryDate);
    const daysToExpiry = Math.max(0, Math.floor((expiryDate.getTime() - today.getTime()) / 86400000));

    let adjActionStatus: ActionStatus;
    if (m.movementClass === 'Non-moving' && m.expiryRiskValue === 0) {
      adjActionStatus = 'Non-moving';
    } else if (adjDOC <= adjLeadTime && m.clinicalCriticality === 'Vital') {
      adjActionStatus = 'Critical Stock-out Risk';
    } else if (adjDOC <= adjLeadTime + 3) {
      adjActionStatus = 'Reorder This Week';
    } else if (daysToExpiry <= 30 && m.expiryRiskValue > 0) {
      adjActionStatus = 'Near-expiry Risk';
    } else if (adjOverstockRisk === 'High') {
      adjActionStatus = 'Overstocked';
    } else if (adjDOC <= 21 || adjUnderstockRisk === 'Medium') {
      adjActionStatus = 'Watch List';
    } else {
      adjActionStatus = 'Stable';
    }

    return {
      ...m,
      forecast30: adjForecast30,
      forecast60: adjForecast60,
      avgSupplierLeadTimeDays: adjLeadTime,
      safetyStock: adjSafety,
      reorderPoint: adjReorderPt,
      suggestedOrderQty: adjOrderQty,
      suggestedOrderValue: adjOrderValue,
      daysOfCover: adjDOC,
      understockRisk: adjUnderstockRisk,
      overstockRisk: adjOverstockRisk,
      actionStatus: adjActionStatus,
    };
  });
}
