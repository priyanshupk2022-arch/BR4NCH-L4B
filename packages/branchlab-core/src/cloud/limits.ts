/** Application ceilings of the optional gateway (03 §5 "Limits are application ceilings"). */
export const SHARE_TTL_DAYS = 30;
export const MAX_SHARE_STORED = 64 * 1024;
export const MAX_SHARE_EXPANDED = 256 * 1024;
export const MAX_CAPSULE_STORED = 4 * 1024;
export const COMMUNITY_MINIMUM = 30;
export const CAPABILITY_BYTES = 32;
export const INSTALL_SECRET_BYTES = 32;
export const INSTALL_HEADER = "x-branchlab-install";
/** Per-capability end-to-end deadline and fallback bound (03 §4 optional service state machine). */
export const SERVICE_DEADLINE_MS = 4000;
export const FALLBACK_VISIBLE_MS = 5000;
export const CIRCUIT_FIRST_MS = 60_000;
export const CIRCUIT_MAX_MS = 10 * 60_000;
export const LIMIT_MIN_COOLDOWN_MS = 60_000;
export const GUEST_LIMITS = { publishPerHour: 5, readPerHour: 60, verifyPerDayPerSeat: 3 } as const;
export const NETWORK_LIMITS = { publishPerHour: 30, readPerHour: 300, verifyPerDay: 30 } as const;
export const GLOBAL_LIMITS = { publishPerDay: 250, verifyPerDay: 200, requestsPerDay: 3000, bytesPerMonth: 256 * 1024 * 1024 } as const;
export const CAPACITY = { shares: 1000, shareBytes: 48 * 1024 * 1024, attempts: 20_000, cohorts: 1000, rateRows: 12_000, dbBytes: 160 * 1024 * 1024 } as const;
