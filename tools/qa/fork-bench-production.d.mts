export function calibrationWorkload(): number;
export function calibratedRate(measuredMs: number, referenceMs?: number): { raw: number; rate: number };
export function runProductionBench(): Promise<number>;
