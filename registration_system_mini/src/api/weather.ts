import { requestApi } from "@/utils/request";

export type WeatherIconKey =
  | "sunny"
  | "partly_cloudy"
  | "cloudy"
  | "rain"
  | "moderate_rain"
  | "heavy_rain"
  | "storm"
  | "snow"
  | "fog"
  | "wind";

export interface AppDailyWeatherItem {
  date: string;
  condition_code: string;
  icon: WeatherIconKey | string;
  label: string;
  temp_min_c: number;
  temp_max_c: number;
  precip_chance: number;
  precip_amount_mm?: number;
}

export interface AppDailyWeatherResponse {
  available: boolean;
  provider: string;
  timezone: string;
  days: AppDailyWeatherItem[];
}

export interface GetDailyWeatherParams {
  lat?: number;
  lon?: number;
  days?: number;
}

/** 获取当天及未来数日的每日天气预报（后端代理 Apple WeatherKit 并做缓存）。 */
export function getDailyWeather(params?: GetDailyWeatherParams) {
  const query: string[] = [];
  if (typeof params?.lat === "number" && Number.isFinite(params.lat) &&
      typeof params?.lon === "number" && Number.isFinite(params.lon)) {
    query.push(`lat=${encodeURIComponent(params.lat.toFixed(4))}`);
    query.push(`lon=${encodeURIComponent(params.lon.toFixed(4))}`);
  }
  if (typeof params?.days === "number" && Number.isFinite(params.days) && params.days > 0) {
    query.push(`days=${Math.round(params.days)}`);
  }
  const suffix = query.length ? `?${query.join("&")}` : "";
  return requestApi<AppDailyWeatherResponse>({
    url: `/weather/daily${suffix}`,
  });
}
