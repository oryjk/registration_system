package apple

import (
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/x509"
	"encoding/pem"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/oryjk/registration_system/registration_system_go/internal/weather/domain"
)

func generateTestP8(t *testing.T) (*ecdsa.PrivateKey, string) {
	t.Helper()
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatalf("generate ecdsa key: %v", err)
	}
	der, err := x509.MarshalPKCS8PrivateKey(key)
	if err != nil {
		t.Fatalf("marshal pkcs8 key: %v", err)
	}
	pemBytes := pem.EncodeToMemory(&pem.Block{Type: "PRIVATE KEY", Bytes: der})
	return key, string(pemBytes)
}

func TestClientSignsES256TokenAndParsesDailyForecast(t *testing.T) {
	privKey, pemText := generateTestP8(t)
	now := time.Date(2026, 12, 14, 7, 0, 0, 0, time.UTC)

	var capturedAuth string
	var capturedPath string
	var capturedQuery string
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		capturedAuth = r.Header.Get("Authorization")
		capturedPath = r.URL.Path
		capturedQuery = r.URL.RawQuery
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{
			"forecastDaily": {
				"days": [
					{
						"forecastStart": "2026-12-13T16:00:00Z",
						"conditionCode": "PartlyCloudy",
						"temperatureMin": 6.4,
						"temperatureMax": 15.6,
						"precipitationChance": 0.15
					},
					{
						"forecastStart": "2026-12-14T16:00:00Z",
						"conditionCode": "Rain",
						"temperatureMin": 8.2,
						"temperatureMax": 12.1,
						"precipitationChance": 0.65,
						"precipitationAmount": 16.4
					}
				]
			}
		}`))
	}))
	defer server.Close()

	// 同时验证单行 \n 转义 PEM 可正常解析。
	escapedPEM := strings.ReplaceAll(strings.TrimSpace(pemText), "\n", `\n`)
	client, err := NewClient(server.Client(), Config{
		TeamID:        "TEAM123456",
		ServiceID:     "cn.oryjk.match.weather",
		KeyID:         "KEY1234567",
		PrivateKeyPEM: escapedPEM,
		BaseURL:       server.URL,
	})
	if err != nil {
		t.Fatalf("new client: %v", err)
	}
	client.WithClock(func() time.Time { return now })

	days, err := client.FetchDaily(context.Background(), domain.Coordinates{Latitude: 30.7, Longitude: 104.1})
	if err != nil {
		t.Fatalf("fetch daily: %v", err)
	}

	if capturedPath != "/api/v1/weather/zh_CN/30.7000/104.1000" {
		t.Fatalf("unexpected path: %q", capturedPath)
	}
	if !strings.Contains(capturedQuery, "dataSets=forecastDaily") || !strings.Contains(capturedQuery, "timezone=Asia%2FShanghai") {
		t.Fatalf("unexpected query: %q", capturedQuery)
	}
	if !strings.HasPrefix(capturedAuth, "Bearer ") {
		t.Fatalf("missing bearer token: %q", capturedAuth)
	}

	tokenStr := strings.TrimPrefix(capturedAuth, "Bearer ")
	parsed, err := jwt.Parse(tokenStr, func(token *jwt.Token) (any, error) {
		if token.Method != jwt.SigningMethodES256 {
			t.Fatalf("unexpected alg: %v", token.Header["alg"])
		}
		if token.Header["kid"] != "KEY1234567" {
			t.Fatalf("unexpected kid: %v", token.Header["kid"])
		}
		if token.Header["id"] != "TEAM123456.cn.oryjk.match.weather" {
			t.Fatalf("unexpected header id: %v", token.Header["id"])
		}
		return &privKey.PublicKey, nil
	}, jwt.WithTimeFunc(func() time.Time { return now }))
	if err != nil || !parsed.Valid {
		t.Fatalf("verify weatherkit jwt: %v", err)
	}
	claims := parsed.Claims.(jwt.MapClaims)
	if claims["iss"] != "TEAM123456" || claims["sub"] != "cn.oryjk.match.weather" {
		t.Fatalf("unexpected claims: %+v", claims)
	}

	if len(days) != 2 {
		t.Fatalf("got %d days, want 2", len(days))
	}
	if days[0].Date != "2026-12-14" || days[0].Icon != domain.IconPartlyCloudy || days[0].Label != "多云" || days[0].TempMinC != 6 || days[0].TempMaxC != 16 {
		t.Fatalf("unexpected day[0]: %+v", days[0])
	}
	if days[1].Date != "2026-12-15" || days[1].Icon != domain.IconModerateRain || days[1].Label != "中雨" || days[1].TempMinC != 8 || days[1].TempMaxC != 12 || days[1].PrecipAmountMM != 16.4 {
		t.Fatalf("unexpected day[1]: %+v", days[1])
	}
}

func TestNewClientLoadsPrivateKeyFromFilePath(t *testing.T) {
	_, pemText := generateTestP8(t)
	keyPath := filepath.Join(t.TempDir(), "AuthKey_TEST.p8")
	if err := os.WriteFile(keyPath, []byte(pemText), 0o600); err != nil {
		t.Fatalf("write p8 file: %v", err)
	}
	client, err := NewClient(nil, Config{
		TeamID:         "TEAM123456",
		ServiceID:      "cn.oryjk.match.weather",
		KeyID:          "KEY1234567",
		PrivateKeyPath: keyPath,
	})
	if err != nil {
		t.Fatalf("new client from file: %v", err)
	}
	if _, err := client.bearerToken(); err != nil {
		t.Fatalf("sign token: %v", err)
	}
}

func TestClientReturnsErrorOnNon200Status(t *testing.T) {
	_, pemText := generateTestP8(t)
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusUnauthorized)
	}))
	defer server.Close()

	client, err := NewClient(server.Client(), Config{
		TeamID:        "TEAM123456",
		ServiceID:     "cn.oryjk.match.weather",
		KeyID:         "KEY1234567",
		PrivateKeyPEM: pemText,
		BaseURL:       server.URL,
	})
	if err != nil {
		t.Fatalf("new client: %v", err)
	}
	if _, err := client.FetchDaily(context.Background(), domain.Coordinates{Latitude: 30.7, Longitude: 104.1}); err == nil {
		t.Fatalf("expected error on 401 response")
	}
}
