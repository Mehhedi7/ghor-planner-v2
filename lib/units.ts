import { PlotUnit } from "./types";

export const KATHA_SQFT = 720;
export const DECIMAL_SQFT = 435.6;

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function formatFeetInches(feet: number): string {
  const totalInches = Math.round(feet * 12);
  const ft = Math.floor(totalInches / 12);
  const inch = totalInches % 12;
  if (inch === 0) return `${ft}'`;
  return `${ft}' ${inch}"`;
}

export function feetInchesToFeet(
  feet: number,
  inches: number,
  minFeet = 0.5
): number {
  return Math.max(minFeet, feet + inches / 12);
}

export function sqFtToAllUnits(sqft: number) {
  return {
    sqft: round2(sqft),
    katha: round2(sqft / KATHA_SQFT),
    decimal: round2(sqft / DECIMAL_SQFT),
  };
}

export function convertPlotInputToFeet(
  valueA: number,
  valueB: number,
  unit: PlotUnit
): { lengthFt: number; widthFt: number; areaSqFt: number } {
  const a = Math.max(1, valueA || 0);
  const b = Math.max(1, valueB || 0);

  if (unit === "feet") {
    return {
      lengthFt: round2(a),
      widthFt: round2(b),
      areaSqFt: round2(a * b),
    };
  }

  let areaSqFt = a;
  if (unit === "katha") areaSqFt = a * KATHA_SQFT;
  if (unit === "decimal") areaSqFt = a * DECIMAL_SQFT;

  const widthFt = b > 5 ? b : Math.sqrt(areaSqFt * 0.75);
  const lengthFt = areaSqFt / widthFt;

  return {
    lengthFt: round2(lengthFt),
    widthFt: round2(widthFt),
    areaSqFt: round2(areaSqFt),
  };
}
