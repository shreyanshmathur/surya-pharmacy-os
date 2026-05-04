export interface Medicine {
  id: string;
  name: string;
  genericName: string;
  brandName: string;
  category: MedicineCategory;
  dosageForm: string;
  strength: string;
  pediatricRelevance: boolean;
  department: string;
  doctorInfluence: string;
  historicalDailySales: number[];      // 180 values
  historicalDailyPrescriptions: number[]; // 180 values
  prescriptionToSaleConversion: number; // 0-1
  currentStock: number;
  stockOnOrder: number;
  batchId: string;
  batchExpiryDate: string;
  nearExpiryQuantity: number;
  unitCost: number;
  mrp: number;
  supplierName: string;
  avgSupplierLeadTimeDays: number;
  leadTimeVariability: number;
  minOrderQuantity: number;
  storageType: 'normal' | 'refrigerated' | 'controlled';
  clinicalCriticality: 'Vital' | 'Essential' | 'Desirable';
  substitutable: boolean;
  stockOutDaysPast: number;
  seasonalSensitivity: 'high' | 'medium' | 'low';
  recentDemandSpike: boolean;
}

export type MedicineCategory =
  | 'Fever'
  | 'Antibiotics'
  | 'Cough & Cold'
  | 'Gastrointestinal'
  | 'Supplements'
  | 'Vaccines'
  | 'Emergency'
  | 'Maternity'
  | 'Pediatric Chronic'
  | 'Pain Management'
  | 'Respiratory'
  | 'Dermatology'
  | 'Neonatal Care';

export interface ClassifiedMedicine extends Medicine {
  // ABC
  totalUnitsSold180: number;
  annualizedConsumptionValue: number;
  cumulativeValuePct: number;
  abcClass: 'A' | 'B' | 'C';
  abcExplanation: string;

  // XYZ
  meanDailyDemand: number;
  stdDailyDemand: number;
  cv: number;
  xyzClass: 'X' | 'Y' | 'Z';
  xyzExplanation: string;

  // Movement
  avgDaily180: number;
  avgDaily30: number;
  salesFrequency90: number;
  daysSinceLastSale: number;
  movementClass: 'Fast' | 'Medium' | 'Slow' | 'Non-moving';
  movementExplanation: string;

  // Combined
  combinedClass: string;

  // Forecast
  forecast7: number;
  forecast14: number;
  forecast30: number;
  forecast60: number;
  forecastConfidence: 'High' | 'Medium' | 'Low';
  daysOfCover: number;
  expectedStockOutDate: string | null;
  reorderPoint: number;
  safetyStock: number;
  suggestedOrderQty: number;
  suggestedOrderValue: number;
  expiryRiskValue: number;
  overstockRisk: 'High' | 'Medium' | 'Low' | 'None';
  understockRisk: 'High' | 'Medium' | 'Low' | 'None';

  // Action
  actionPriorityScore: number;
  actionStatus: ActionStatus;
  actionExplanation: string;
}

export type ActionStatus =
  | 'Critical Stock-out Risk'
  | 'Reorder This Week'
  | 'Watch List'
  | 'Near-expiry Risk'
  | 'Overstocked'
  | 'Stable'
  | 'Non-moving';

export interface ABCXYZCell {
  abcClass: 'A' | 'B' | 'C';
  xyzClass: 'X' | 'Y' | 'Z';
  medicines: ClassifiedMedicine[];
  totalInventoryValue: number;
  stockOutRiskCount: number;
  expiryRiskCount: number;
  strategy: string;
}

export interface ScenarioParams {
  supplierLeadTimeMultiplier: number;
  serviceLevel: number;
  safetyStockMultiplier: number;
  seasonalSpikePercent: number;
  budgetCap: number;
  prescriptionConversionImprovement: number;
  opdVolumeChange: number;
}
