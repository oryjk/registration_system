package ports

import (
	"context"

	"github.com/oryjk/registration_system/registration_system_go/internal/weather/domain"
)

// ForecastProvider 定义外部按日天气预报提供方端口。
type ForecastProvider interface {
	FetchDaily(ctx context.Context, coords domain.Coordinates) ([]domain.DailyForecast, error)
}
