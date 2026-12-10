export function ensureString(param: any, defaultValue: string = ''): string {
  if (param === undefined || param === null) return defaultValue;
  if (Array.isArray(param)) {
    const first = param[0];
    if (typeof first === 'string') return first;
    return defaultValue;
  }
  if (typeof param === 'string') return param;
  return defaultValue;
}

export function ensureNumber(param: any, defaultValue: number = 0): number {
  if (typeof param === "number") return Number.isFinite(param) ? param : defaultValue;
  const str = ensureString(param);
  const num = parseInt(str, 10);
  return isNaN(num) ? defaultValue : num;
}

export function ensureFloat(param: any, defaultValue: number = 0): number {
  if (typeof param === "number") return Number.isFinite(param) ? param : defaultValue;
  const str = ensureString(param);
  const num = parseFloat(str);
  return isNaN(num) ? defaultValue : num;
}

export function parseFiniteNumber(param: unknown): number | undefined {
  if (typeof param !== "number" && (typeof param !== "string" || !param.trim())) return undefined;
  const value = Number(param);
  return Number.isFinite(value) ? value : undefined;
}

export function ensureBoolean(param: any, defaultValue: boolean = false): boolean {
  if (typeof param === "boolean") return param;
  const str = ensureString(param).toLowerCase();
  if (str === 'true' || str === '1') return true;
  if (str === 'false' || str === '0') return false;
  return defaultValue;
}

export function ensureArray(param: any, defaultValue: string[] = []): string[] {
  if (param === undefined || param === null) return defaultValue;
  if (Array.isArray(param)) {
    return param.filter(item => typeof item === 'string') as string[];
  }
  if (typeof param === 'string') return [param];
  return defaultValue;
}

export function parsePagination(query: Record<string, any>, defaultLimit: number = 20, maxLimit: number = 100): { page: number; limit: number; offset: number } {
  const page = ensureNumber(query.page, 1);
  const limit = ensureNumber(query.limit, defaultLimit);
  const safeLimit = Math.min(limit, maxLimit);
  const offset = (page - 1) * safeLimit;
  return { page, limit: safeLimit, offset };
}
