package weatherhttp

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/oryjk/registration_system/registration_system_go/internal/weather/domain"
)

type fakeUseCase struct {
	gotCoords *domain.Coordinates
	gotDays   int
	result    domain.DailyForecastResult
}

func (f *fakeUseCase) GetDaily(_ context.Context, coords *domain.Coordinates, days int) domain.DailyForecastResult {
	f.gotCoords = coords
	f.gotDays = days
	return f.result
}

func TestHandlerGetDailyParsesQueryAndFormatsEnvelope(t *testing.T) {
	gin.SetMode(gin.TestMode)
	uc := &fakeUseCase{
		result: domain.DailyForecastResult{
			Available: true,
			Provider:  domain.ProviderAppleName,
			Timezone:  domain.DefaultTimezone,
			Days: []domain.DailyForecast{
				{
					Date:          "2026-12-14",
					ConditionCode: "Clear",
					Icon:          domain.IconSunny,
					Label:         "晴",
					TempMinC:      6,
					TempMaxC:      16,
					PrecipChance:  0.05,
				},
			},
		},
	}

	router := gin.New()
	NewHandler(uc).RegisterPublicRoutes(router.Group("/api/v1/app"))

	req := httptest.NewRequest(http.MethodGet, "/api/v1/app/weather/daily?lat=30.657&lon=104.066&days=6", nil)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("status=%d, want 200", rec.Code)
	}
	if uc.gotCoords == nil || uc.gotCoords.Latitude != 30.657 || uc.gotCoords.Longitude != 104.066 {
		t.Fatalf("unexpected coords: %+v", uc.gotCoords)
	}
	if uc.gotDays != 6 {
		t.Fatalf("got days=%d, want 6", uc.gotDays)
	}

	var envelope struct {
		Code int                  `json:"code"`
		Data DailyWeatherResponse `json:"data"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &envelope); err != nil {
		t.Fatalf("decode response: %v", err)
	}
	if envelope.Code != 0 || !envelope.Data.Available || len(envelope.Data.Days) != 1 {
		t.Fatalf("unexpected envelope: %+v", envelope)
	}
	if envelope.Data.Days[0].Icon != "sunny" || envelope.Data.Days[0].TempMaxC != 16 {
		t.Fatalf("unexpected day item: %+v", envelope.Data.Days[0])
	}
}

func TestHandlerGetDailyIgnoresInvalidCoordinates(t *testing.T) {
	gin.SetMode(gin.TestMode)
	uc := &fakeUseCase{
		result: domain.DailyForecastResult{
			Available: false,
			Provider:  domain.ProviderAppleName,
			Timezone:  domain.DefaultTimezone,
			Days:      []domain.DailyForecast{},
		},
	}
	router := gin.New()
	NewHandler(uc).RegisterPublicRoutes(router.Group("/api/v1/app"))

	req := httptest.NewRequest(http.MethodGet, "/api/v1/app/weather/daily?lat=999&lon=abc", nil)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("status=%d, want 200", rec.Code)
	}
	if uc.gotCoords != nil {
		t.Fatalf("expected nil coords on invalid input, got %+v", uc.gotCoords)
	}
}
