package application

import (
	"context"
	"fmt"
	"log/slog"
	"sync"
	"time"

	"github.com/oryjk/registration_system/registration_system_go/internal/weather/domain"
	"github.com/oryjk/registration_system/registration_system_go/internal/weather/ports"
	"golang.org/x/sync/singleflight"
)

const (
	defaultCacheTTL    = 30 * time.Minute
	maxStaleCacheAge   = 6 * time.Hour
	maxCacheEntries    = 2000
	defaultChengduLat  = 30.6570
	defaultChengduLong = 104.0660
)

type cacheEntry struct {
	days      []domain.DailyForecast
	fetchedAt time.Time
	expiresAt time.Time
}

// Options 配置天气查询服务的默认坐标与缓存周期。
type Options struct {
	DefaultCoords domain.Coordinates
	CacheTTL      time.Duration
	Now           func() time.Time
	Logger        *slog.Logger
}

// Service 编排首页按日天气查询：坐标归一化、TTL 缓存、并发合并、失败降级与日期裁剪。
type Service struct {
	provider      ports.ForecastProvider
	defaultCoords domain.Coordinates
	cacheTTL      time.Duration
	now           func() time.Time
	logger        *slog.Logger

	mu    sync.RWMutex
	cache map[string]cacheEntry
	group singleflight.Group
}

func NewService(provider ports.ForecastProvider, opts Options) *Service {
	defaultCoords := opts.DefaultCoords
	if !defaultCoords.IsValid() {
		defaultCoords = domain.Coordinates{Latitude: defaultChengduLat, Longitude: defaultChengduLong}
	}
	cacheTTL := opts.CacheTTL
	if cacheTTL <= 0 {
		cacheTTL = defaultCacheTTL
	}
	nowFn := opts.Now
	if nowFn == nil {
		nowFn = time.Now
	}
	logger := opts.Logger
	if logger == nil {
		logger = slog.Default()
	}
	return &Service{
		provider:      provider,
		defaultCoords: defaultCoords,
		cacheTTL:      cacheTTL,
		now:           nowFn,
		logger:        logger,
		cache:         make(map[string]cacheEntry),
	}
}

// GetDaily 返回指定坐标当天及未来最多 days 天的每日天气（按北京时间）。
// 未配置上游提供方或上游临时不可用时，优雅降级返回 Available=false，不阻塞首页主链路。
func (s *Service) GetDaily(ctx context.Context, coords *domain.Coordinates, days int) domain.DailyForecastResult {
	limit := domain.ClampDays(days)
	if s.provider == nil {
		return domain.DailyForecastResult{
			Available: false,
			Provider:  domain.ProviderAppleName,
			Timezone:  domain.DefaultTimezone,
			Days:      []domain.DailyForecast{},
		}
	}

	target := s.defaultCoords
	if coords != nil && coords.IsValid() {
		target = *coords
	}
	grid := target.QuantizeToGrid()
	cacheKey := fmt.Sprintf("%.1f,%.1f", grid.Latitude, grid.Longitude)

	now := s.now()
	if entry, ok := s.getCached(cacheKey); ok && now.Before(entry.expiresAt) {
		return s.buildResult(entry.days, now, limit)
	}

	raw, err, _ := s.group.Do(cacheKey, func() (any, error) {
		currentNow := s.now()
		if entry, ok := s.getCached(cacheKey); ok && currentNow.Before(entry.expiresAt) {
			return entry.days, nil
		}
		fetched, fetchErr := s.provider.FetchDaily(ctx, grid)
		if fetchErr != nil {
			return nil, fetchErr
		}
		s.putCached(cacheKey, cacheEntry{
			days:      cloneDays(fetched),
			fetchedAt: currentNow,
			expiresAt: currentNow.Add(s.cacheTTL),
		})
		return fetched, nil
	})
	if err != nil {
		s.logger.Warn("fetch daily weather failed", "grid", cacheKey, "err", err)
		if stale, ok := s.getCached(cacheKey); ok && now.Sub(stale.fetchedAt) <= maxStaleCacheAge {
			return s.buildResult(stale.days, now, limit)
		}
		return domain.DailyForecastResult{
			Available: false,
			Provider:  domain.ProviderAppleName,
			Timezone:  domain.DefaultTimezone,
			Days:      []domain.DailyForecast{},
		}
	}

	fetchedDays, _ := raw.([]domain.DailyForecast)
	return s.buildResult(fetchedDays, s.now(), limit)
}

func (s *Service) buildResult(days []domain.DailyForecast, now time.Time, limit int) domain.DailyForecastResult {
	todayKey := domain.BeijingDateKey(now)
	filtered := make([]domain.DailyForecast, 0, limit)
	for _, day := range days {
		if day.Date < todayKey {
			continue
		}
		filtered = append(filtered, day)
		if len(filtered) >= limit {
			break
		}
	}
	return domain.DailyForecastResult{
		Available: len(filtered) > 0,
		Provider:  domain.ProviderAppleName,
		Timezone:  domain.DefaultTimezone,
		Days:      filtered,
	}
}

func (s *Service) getCached(key string) (cacheEntry, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	entry, ok := s.cache[key]
	return entry, ok
}

func (s *Service) putCached(key string, entry cacheEntry) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(s.cache) >= maxCacheEntries {
		if _, exists := s.cache[key]; !exists {
			s.evictExpiredOrOldestLocked(entry.fetchedAt)
		}
	}
	s.cache[key] = entry
}

func (s *Service) evictExpiredOrOldestLocked(now time.Time) {
	for k, v := range s.cache {
		if now.After(v.expiresAt) {
			delete(s.cache, k)
		}
	}
	if len(s.cache) < maxCacheEntries {
		return
	}
	var oldestKey string
	var oldestTime time.Time
	first := true
	for k, v := range s.cache {
		if first || v.fetchedAt.Before(oldestTime) {
			oldestKey = k
			oldestTime = v.fetchedAt
			first = false
		}
	}
	if !first {
		delete(s.cache, oldestKey)
	}
}

func cloneDays(items []domain.DailyForecast) []domain.DailyForecast {
	if len(items) == 0 {
		return nil
	}
	out := make([]domain.DailyForecast, len(items))
	copy(out, items)
	return out
}
