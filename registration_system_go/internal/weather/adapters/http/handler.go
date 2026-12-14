package weatherhttp

import (
	"context"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
	sharedhttpapi "github.com/oryjk/registration_system/registration_system_go/internal/shared/adapters/httpapi"
	"github.com/oryjk/registration_system/registration_system_go/internal/weather/domain"
)

type DailyWeatherUseCase interface {
	GetDaily(ctx context.Context, coords *domain.Coordinates, days int) domain.DailyForecastResult
}

type Handler struct {
	service DailyWeatherUseCase
}

func NewHandler(service DailyWeatherUseCase) *Handler {
	return &Handler{service: service}
}

func (h *Handler) RegisterPublicRoutes(group *gin.RouterGroup) {
	group.GET("/weather/daily", h.GetDaily)
}

type DailyForecastItemResponse struct {
	Date           string  `json:"date"`
	ConditionCode  string  `json:"condition_code"`
	Icon           string  `json:"icon"`
	Label          string  `json:"label"`
	TempMinC       int     `json:"temp_min_c"`
	TempMaxC       int     `json:"temp_max_c"`
	PrecipChance   float64 `json:"precip_chance"`
	PrecipAmountMM float64 `json:"precip_amount_mm"`
}

type DailyWeatherResponse struct {
	Available bool                        `json:"available"`
	Provider  string                      `json:"provider"`
	Timezone  string                      `json:"timezone"`
	Days      []DailyForecastItemResponse `json:"days"`
}

func (h *Handler) GetDaily(c *gin.Context) {
	var coords *domain.Coordinates
	rawLat := strings.TrimSpace(c.Query("lat"))
	rawLon := strings.TrimSpace(c.Query("lon"))
	if rawLat != "" && rawLon != "" {
		lat, latErr := strconv.ParseFloat(rawLat, 64)
		lon, lonErr := strconv.ParseFloat(rawLon, 64)
		if latErr == nil && lonErr == nil {
			candidate := domain.Coordinates{Latitude: lat, Longitude: lon}
			if candidate.IsValid() {
				coords = &candidate
			}
		}
	}

	days := 0
	if rawDays := strings.TrimSpace(c.Query("days")); rawDays != "" {
		if parsed, err := strconv.Atoi(rawDays); err == nil {
			days = parsed
		}
	}

	result := h.service.GetDaily(c.Request.Context(), coords, days)
	items := make([]DailyForecastItemResponse, 0, len(result.Days))
	for _, day := range result.Days {
		items = append(items, DailyForecastItemResponse{
			Date:           day.Date,
			ConditionCode:  day.ConditionCode,
			Icon:           string(day.Icon),
			Label:          day.Label,
			TempMinC:       day.TempMinC,
			TempMaxC:       day.TempMaxC,
			PrecipChance:   day.PrecipChance,
			PrecipAmountMM: day.PrecipAmountMM,
		})
	}
	sharedhttpapi.WriteSuccess(c, DailyWeatherResponse{
		Available: result.Available,
		Provider:  result.Provider,
		Timezone:  result.Timezone,
		Days:      items,
	})
}
