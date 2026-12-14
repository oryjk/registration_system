package domain

import (
	"math"
	"strings"
	"time"
)

const (
	DefaultTimezone   = "Asia/Shanghai"
	ProviderAppleName = "apple_weatherkit"
	MinDays           = 1
	MaxDays           = 10
	DefaultDays       = 6
)

var beijingLocation = time.FixedZone("Asia/Shanghai", 8*60*60)

// IconKey 表示前端日历条消费的归一化天气图标标识。
type IconKey string

const (
	IconSunny        IconKey = "sunny"
	IconPartlyCloudy IconKey = "partly_cloudy"
	IconCloudy       IconKey = "cloudy"
	IconRain         IconKey = "rain"
	IconModerateRain IconKey = "moderate_rain"
	IconHeavyRain    IconKey = "heavy_rain"
	IconStorm        IconKey = "storm"
	IconSnow         IconKey = "snow"
	IconFog          IconKey = "fog"
	IconWind         IconKey = "wind"
)

// Coordinates 表示经纬度坐标。
type Coordinates struct {
	Latitude  float64
	Longitude float64
}

// IsValid 校验经纬度是否在合法范围内且不是零点占位坐标。
func (c Coordinates) IsValid() bool {
	if math.IsNaN(c.Latitude) || math.IsInf(c.Latitude, 0) ||
		math.IsNaN(c.Longitude) || math.IsInf(c.Longitude, 0) {
		return false
	}
	if c.Latitude < -90 || c.Latitude > 90 || c.Longitude < -180 || c.Longitude > 180 {
		return false
	}
	if c.Latitude == 0 && c.Longitude == 0 {
		return false
	}
	return true
}

// QuantizeToGrid 将经纬度四舍五入到 0.1 度网格（约 11km），
// 让同片区用户共享同一份按日预报缓存，最大化节省 Apple WeatherKit 额度。
func (c Coordinates) QuantizeToGrid() Coordinates {
	return Coordinates{
		Latitude:  math.Round(c.Latitude*10) / 10,
		Longitude: math.Round(c.Longitude*10) / 10,
	}
}

// DailyForecast 表示单日天气预报（日期严格按北京时间 YYYY-MM-DD）。
type DailyForecast struct {
	Date           string
	ConditionCode  string
	Icon           IconKey
	Label          string
	TempMinC       int
	TempMaxC       int
	PrecipChance   float64
	PrecipAmountMM float64
}

// DailyForecastResult 表示首页日历天气查询结果。
type DailyForecastResult struct {
	Available bool
	Provider  string
	Timezone  string
	Days      []DailyForecast
}

// BeijingLocation 返回固定东八区时区（不依赖宿主机 tzdata）。
func BeijingLocation() *time.Location {
	return beijingLocation
}

// BeijingDateKey 将任意时间转换为北京时间 YYYY-MM-DD。
func BeijingDateKey(t time.Time) string {
	return t.In(beijingLocation).Format("2006-01-02")
}

// ClampDays 约束请求天数在 [1, 10]，未传或非法时使用默认值。
func ClampDays(days int) int {
	if days <= 0 {
		return DefaultDays
	}
	if days < MinDays {
		return MinDays
	}
	if days > MaxDays {
		return MaxDays
	}
	return days
}

// MapConditionCode 将 Apple WeatherKit conditionCode 映射为归一化图标与简短中文描述。
func MapConditionCode(code string) (IconKey, string) {
	return MapConditionWithPrecipitation(code, 0)
}

// MapConditionWithPrecipitation 结合 Apple WeatherKit conditionCode 与 24 小时降水量（mm），
// 按中国气象局 24h 降水量标准区分小雨（<10mm）、中雨（10~24.9mm）、大雨（25~49.9mm）与暴雨（>=50mm）。
func MapConditionWithPrecipitation(code string, precipAmountMM float64) (IconKey, string) {
	trimmed := strings.TrimSpace(code)
	if math.IsNaN(precipAmountMM) || precipAmountMM < 0 {
		precipAmountMM = 0
	}
	switch trimmed {
	case "Clear", "MostlyClear":
		return IconSunny, "晴"
	case "Hot":
		return IconSunny, "晴热"
	case "PartlyCloudy", "MostlyCloudy":
		return IconPartlyCloudy, "多云"
	case "Cloudy":
		return IconCloudy, "阴"
	case "Drizzle", "Rain", "SunShowers", "HeavyRain":
		if precipAmountMM >= 50 {
			return IconHeavyRain, "暴雨"
		}
		if precipAmountMM >= 25 {
			return IconHeavyRain, "大雨"
		}
		if precipAmountMM >= 10 {
			return IconModerateRain, "中雨"
		}
		if precipAmountMM > 0 {
			return IconRain, "小雨"
		}
		// 降水量字段缺失（0）时按原始状态码保底分级。
		switch trimmed {
		case "HeavyRain":
			return IconHeavyRain, "大雨"
		case "Drizzle":
			return IconRain, "小雨"
		default:
			return IconModerateRain, "中雨"
		}
	case "TropicalStorm", "Hurricane":
		return IconHeavyRain, "暴雨"
	case "Thunderstorms", "StrongStorms", "IsolatedThunderstorms", "ScatteredThunderstorms":
		return IconStorm, "雷阵雨"
	case "Snow", "Flurries", "HeavySnow", "Blizzard", "BlowingSnow", "SunFlurries":
		return IconSnow, "雪"
	case "Sleet", "FreezingRain", "FreezingDrizzle", "MixedRainAndSnow", "MixedRainAndSleet", "MixedRainfall", "WintryMix", "Hail":
		return IconSnow, "雨夹雪"
	case "Frigid":
		return IconSnow, "严寒"
	case "Foggy":
		return IconFog, "雾"
	case "Haze", "Smoky", "BlowingDust":
		return IconFog, "霾"
	case "Windy", "Breezy":
		return IconWind, "大风"
	default:
		return IconCloudy, "多云"
	}
}
