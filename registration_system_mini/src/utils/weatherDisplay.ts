import { getDailyWeather, type AppDailyWeatherItem, type WeatherIconKey } from "@/api/weather";
import { beijingDateKey, beijingStartOfDay } from "@/utils/datetime";

export interface DailyWeatherDisplay {
  icon: WeatherIconKey;
  iconSrc: string;
  activeIconSrc: string;
  label: string;
  tempText: string;
}

export interface WeatherCoordinates {
  latitude: number;
  longitude: number;
}

const WEATHER_CLIENT_CACHE_TTL_MS = 15 * 60 * 1000;
const DEFAULT_FETCH_DAYS = 7;

const VALID_WEATHER_ICONS: ReadonlySet<WeatherIconKey> = new Set<WeatherIconKey>([
  "sunny",
  "partly_cloudy",
  "cloudy",
  "rain",
  "moderate_rain",
  "heavy_rain",
  "storm",
  "snow",
  "fog",
  "wind",
]);

interface CachedWeatherEntry {
  fetchedAt: number;
  days: AppDailyWeatherItem[];
}

const weatherCache = new Map<string, CachedWeatherEntry>();
const inflightRequests = new Map<string, Promise<AppDailyWeatherItem[]>>();

export function isValidWeatherCoordinates(lat?: number | null, lon?: number | null): boolean {
  if (typeof lat !== "number" || typeof lon !== "number") return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return false;
  if (lat === 0 && lon === 0) return false;
  return true;
}

export function normalizeWeatherIcon(icon: string | undefined): WeatherIconKey {
  if (icon && VALID_WEATHER_ICONS.has(icon as WeatherIconKey)) {
    return icon as WeatherIconKey;
  }
  return "cloudy";
}

export function weatherGridCacheKey(coords: WeatherCoordinates | null | undefined): string {
  if (!coords || !isValidWeatherCoordinates(coords.latitude, coords.longitude)) return "default";
  const lat = (Math.round(coords.latitude * 10) / 10).toFixed(1);
  const lon = (Math.round(coords.longitude * 10) / 10).toFixed(1);
  return `${lat},${lon}`;
}

/** 将后端按日天气列表转为按北京时间日期索引的展示模型，仅保留当天及未来日期。 */
export function indexDailyWeather(
  items: readonly AppDailyWeatherItem[],
  now: Date = new Date(),
): Record<string, DailyWeatherDisplay> {
  const todayKey = beijingDateKey(beijingStartOfDay(now));
  const map: Record<string, DailyWeatherDisplay> = {};
  for (const item of items) {
    const dateKey = item.date?.trim();
    if (!dateKey || dateKey < todayKey) continue;
    if (!Number.isFinite(item.temp_min_c) || !Number.isFinite(item.temp_max_c)) continue;
    const min = Math.round(item.temp_min_c);
    const max = Math.round(item.temp_max_c);
    const low = Math.min(min, max);
    const high = Math.max(min, max);
    const icon = normalizeWeatherIcon(item.icon);
    map[dateKey] = {
      icon,
      iconSrc: `/static/weather-icons/${icon}.png`,
      activeIconSrc: `/static/weather-icons/${icon}-active.png`,
      label: item.label?.trim() || "多云",
      tempText: `${low}°/${high}°`,
    };
  }
  return map;
}

/** 按 0.1° 网格共享 15 分钟客户端缓存拉取 7 日天气，首页与创建比赛页复用零重复请求。 */
export async function fetchCachedDailyWeather(options?: {
  coords?: WeatherCoordinates | null;
  days?: number;
  force?: boolean;
}): Promise<AppDailyWeatherItem[]> {
  const validCoords =
    options?.coords && isValidWeatherCoordinates(options.coords.latitude, options.coords.longitude)
      ? options.coords
      : null;
  const days = Math.max(options?.days ?? DEFAULT_FETCH_DAYS, DEFAULT_FETCH_DAYS);
  const key = weatherGridCacheKey(validCoords);
  const nowMs = Date.now();

  if (!options?.force) {
    const cached = weatherCache.get(key);
    if (cached && nowMs - cached.fetchedAt < WEATHER_CLIENT_CACHE_TTL_MS) {
      return cached.days;
    }
    const inflight = inflightRequests.get(key);
    if (inflight) return inflight;
  }

  const task = (async () => {
    const response = await getDailyWeather({
      ...(validCoords ? { lat: validCoords.latitude, lon: validCoords.longitude } : {}),
      days,
    });
    const list = response?.available && Array.isArray(response.days) ? response.days : [];
    weatherCache.set(key, { fetchedAt: Date.now(), days: list });
    return list;
  })();

  inflightRequests.set(key, task);
  try {
    return await task;
  } finally {
    if (inflightRequests.get(key) === task) {
      inflightRequests.delete(key);
    }
  }
}
