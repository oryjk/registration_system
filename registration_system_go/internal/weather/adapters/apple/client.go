package apple

import (
	"context"
	"crypto/ecdsa"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"fmt"
	"io"
	"math"
	"net/http"
	"net/url"
	"os"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/oryjk/registration_system/registration_system_go/internal/weather/domain"
)

const (
	DefaultBaseURL  = "https://weatherkit.apple.com"
	defaultLanguage = "zh_CN"
	tokenTTL        = 30 * time.Minute
	tokenRefreshGap = 5 * time.Minute
	maxBodyBytes    = 1 << 20 // 1 MiB
)

// Config 描述 Apple WeatherKit REST API 所需的认证与连接配置。
type Config struct {
	TeamID         string
	ServiceID      string
	KeyID          string
	PrivateKeyPEM  string
	PrivateKeyPath string
	BaseURL        string
}

// Client 通过 ES256 JWT 调用 Apple WeatherKit REST API。
type Client struct {
	httpClient *http.Client
	baseURL    string
	teamID     string
	serviceID  string
	keyID      string
	privateKey *ecdsa.PrivateKey
	now        func() time.Time

	tokenMu     sync.Mutex
	cachedToken string
	tokenExp    time.Time
}

func NewClient(httpClient *http.Client, cfg Config) (*Client, error) {
	teamID := strings.TrimSpace(cfg.TeamID)
	serviceID := strings.TrimSpace(cfg.ServiceID)
	keyID := strings.TrimSpace(cfg.KeyID)
	if teamID == "" || serviceID == "" || keyID == "" {
		return nil, fmt.Errorf("apple weatherkit team_id, service_id and key_id are required")
	}

	rawKey, err := loadPrivateKeyBytes(cfg.PrivateKeyPEM, cfg.PrivateKeyPath)
	if err != nil {
		return nil, err
	}
	privateKey, err := parseECPrivateKey(rawKey)
	if err != nil {
		return nil, err
	}

	baseURL := strings.TrimRight(strings.TrimSpace(cfg.BaseURL), "/")
	if baseURL == "" {
		baseURL = DefaultBaseURL
	}
	parsedURL, err := url.Parse(baseURL)
	if err != nil || (parsedURL.Scheme != "http" && parsedURL.Scheme != "https") || parsedURL.Host == "" {
		return nil, fmt.Errorf("invalid apple weatherkit base url")
	}

	if httpClient == nil {
		httpClient = &http.Client{Timeout: 8 * time.Second}
	}
	return &Client{
		httpClient: httpClient,
		baseURL:    baseURL,
		teamID:     teamID,
		serviceID:  serviceID,
		keyID:      keyID,
		privateKey: privateKey,
		now:        time.Now,
	}, nil
}

// WithClock 仅用于测试注入可控时钟。
func (c *Client) WithClock(now func() time.Time) *Client {
	if now != nil {
		c.now = now
	}
	return c
}

type weatherKitResponse struct {
	ForecastDaily *struct {
		Days []weatherKitDay `json:"days"`
	} `json:"forecastDaily"`
}

type weatherKitDay struct {
	ForecastStart       string  `json:"forecastStart"`
	ConditionCode       string  `json:"conditionCode"`
	TemperatureMax      float64 `json:"temperatureMax"`
	TemperatureMin      float64 `json:"temperatureMin"`
	PrecipitationChance float64 `json:"precipitationChance"`
	PrecipitationAmount float64 `json:"precipitationAmount"`
}

func (c *Client) FetchDaily(ctx context.Context, coords domain.Coordinates) ([]domain.DailyForecast, error) {
	token, err := c.bearerToken()
	if err != nil {
		return nil, fmt.Errorf("sign apple weatherkit token: %w", err)
	}

	endpoint := fmt.Sprintf(
		"%s/api/v1/weather/%s/%.4f/%.4f?dataSets=forecastDaily&timezone=%s",
		c.baseURL,
		defaultLanguage,
		coords.Latitude,
		coords.Longitude,
		url.QueryEscape(domain.DefaultTimezone),
	)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return nil, fmt.Errorf("build weatherkit request: %w", err)
	}
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Accept", "application/json")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("request weatherkit: %w", err)
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(io.LimitReader(resp.Body, maxBodyBytes))
	if err != nil {
		return nil, fmt.Errorf("read weatherkit response: %w", err)
	}
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("weatherkit returned status %d", resp.StatusCode)
	}

	var payload weatherKitResponse
	if err := json.Unmarshal(body, &payload); err != nil {
		return nil, fmt.Errorf("decode weatherkit response: %w", err)
	}
	if payload.ForecastDaily == nil {
		return nil, nil
	}

	byDate := make(map[string]domain.DailyForecast, len(payload.ForecastDaily.Days))
	for _, raw := range payload.ForecastDaily.Days {
		startTime, err := time.Parse(time.RFC3339, strings.TrimSpace(raw.ForecastStart))
		if err != nil {
			continue
		}
		dateKey := domain.BeijingDateKey(startTime)
		precipAmount := raw.PrecipitationAmount
		if math.IsNaN(precipAmount) || precipAmount < 0 {
			precipAmount = 0
		}
		icon, label := domain.MapConditionWithPrecipitation(raw.ConditionCode, precipAmount)
		tempMin := int(math.Round(raw.TemperatureMin))
		tempMax := int(math.Round(raw.TemperatureMax))
		if tempMin > tempMax {
			tempMin, tempMax = tempMax, tempMin
		}
		precip := raw.PrecipitationChance
		if math.IsNaN(precip) || precip < 0 {
			precip = 0
		} else if precip > 1 {
			precip = 1
		}
		byDate[dateKey] = domain.DailyForecast{
			Date:           dateKey,
			ConditionCode:  strings.TrimSpace(raw.ConditionCode),
			Icon:           icon,
			Label:          label,
			TempMinC:       tempMin,
			TempMaxC:       tempMax,
			PrecipChance:   math.Round(precip*100) / 100,
			PrecipAmountMM: math.Round(precipAmount*10) / 10,
		}
	}

	days := make([]domain.DailyForecast, 0, len(byDate))
	for _, day := range byDate {
		days = append(days, day)
	}
	sort.Slice(days, func(i, j int) bool {
		return days[i].Date < days[j].Date
	})
	return days, nil
}

func (c *Client) bearerToken() (string, error) {
	now := c.now().UTC()
	c.tokenMu.Lock()
	defer c.tokenMu.Unlock()

	if c.cachedToken != "" && now.Add(tokenRefreshGap).Before(c.tokenExp) {
		return c.cachedToken, nil
	}

	exp := now.Add(tokenTTL)
	token := jwt.NewWithClaims(jwt.SigningMethodES256, jwt.MapClaims{
		"iss": c.teamID,
		"sub": c.serviceID,
		"iat": now.Unix(),
		"exp": exp.Unix(),
	})
	token.Header["kid"] = c.keyID
	token.Header["id"] = c.teamID + "." + c.serviceID

	signed, err := token.SignedString(c.privateKey)
	if err != nil {
		return "", err
	}
	c.cachedToken = signed
	c.tokenExp = exp
	return signed, nil
}

func loadPrivateKeyBytes(inlinePEM, filePath string) ([]byte, error) {
	trimmedInline := strings.TrimSpace(inlinePEM)
	if trimmedInline != "" {
		// 支持 .env 中用 \n 写单行 PEM 或直接传 Base64 编码的 PEM。
		normalized := strings.ReplaceAll(trimmedInline, `\n`, "\n")
		if strings.Contains(normalized, "BEGIN") {
			return []byte(normalized), nil
		}
		decoded, err := base64.StdEncoding.DecodeString(trimmedInline)
		if err == nil && strings.Contains(string(decoded), "BEGIN") {
			return decoded, nil
		}
		return []byte(normalized), nil
	}
	trimmedPath := strings.TrimSpace(filePath)
	if trimmedPath == "" {
		return nil, fmt.Errorf("apple weatherkit private key is required")
	}
	data, err := os.ReadFile(trimmedPath)
	if err != nil {
		return nil, fmt.Errorf("read apple weatherkit private key file: %w", err)
	}
	return data, nil
}

func parseECPrivateKey(pemBytes []byte) (*ecdsa.PrivateKey, error) {
	block, _ := pem.Decode(pemBytes)
	if block == nil {
		return nil, fmt.Errorf("apple weatherkit private key must be PEM encoded")
	}
	if parsed, err := x509.ParsePKCS8PrivateKey(block.Bytes); err == nil {
		ecKey, ok := parsed.(*ecdsa.PrivateKey)
		if !ok {
			return nil, fmt.Errorf("apple weatherkit private key must be ECDSA")
		}
		return ecKey, nil
	}
	ecKey, err := x509.ParseECPrivateKey(block.Bytes)
	if err != nil {
		return nil, fmt.Errorf("parse apple weatherkit EC private key: %w", err)
	}
	return ecKey, nil
}
