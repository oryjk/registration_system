package application

import (
	"context"
	"errors"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/oryjk/registration_system/registration_system_go/internal/weather/domain"
)

type stubProvider struct {
	mu      sync.Mutex
	calls   atomic.Int32
	lastLoc domain.Coordinates
	delay   time.Duration
	days    []domain.DailyForecast
	err     error
}

func (p *stubProvider) FetchDaily(ctx context.Context, coords domain.Coordinates) ([]domain.DailyForecast, error) {
	p.calls.Add(1)
	p.mu.Lock()
	p.lastLoc = coords
	delay := p.delay
	days := p.days
	err := p.err
	p.mu.Unlock()

	if delay > 0 {
		select {
		case <-time.After(delay):
		case <-ctx.Done():
			return nil, ctx.Err()
		}
	}
	if err != nil {
		return nil, err
	}
	return days, nil
}

func TestServiceFiltersPastDaysAndRespectsCacheAndGridQuantization(t *testing.T) {
	now := time.Date(2026, 12, 14, 10, 0, 0, 0, domain.BeijingLocation())
	provider := &stubProvider{
		days: []domain.DailyForecast{
			{Date: "2026-12-13", ConditionCode: "Rain", Icon: domain.IconRain, Label: "雨", TempMinC: 5, TempMaxC: 10},
			{Date: "2026-12-14", ConditionCode: "Clear", Icon: domain.IconSunny, Label: "晴", TempMinC: 6, TempMaxC: 16},
			{Date: "2026-12-15", ConditionCode: "Cloudy", Icon: domain.IconCloudy, Label: "阴", TempMinC: 7, TempMaxC: 14},
			{Date: "2026-12-16", ConditionCode: "PartlyCloudy", Icon: domain.IconPartlyCloudy, Label: "多云", TempMinC: 8, TempMaxC: 15},
		},
	}

	svc := NewService(provider, Options{
		CacheTTL: 30 * time.Minute,
		Now:      func() time.Time { return now },
	})

	// 两个相邻点落入同一个 0.1 度网格 (30.7, 104.1)，应共用一次上游请求。
	c1 := domain.Coordinates{Latitude: 30.67, Longitude: 104.08}
	c2 := domain.Coordinates{Latitude: 30.72, Longitude: 104.12}

	r1 := svc.GetDaily(context.Background(), &c1, 2)
	if !r1.Available || len(r1.Days) != 2 {
		t.Fatalf("unexpected r1: %+v", r1)
	}
	if r1.Days[0].Date != "2026-12-14" || r1.Days[1].Date != "2026-12-15" {
		t.Fatalf("past date not filtered or wrong order: %+v", r1.Days)
	}

	r2 := svc.GetDaily(context.Background(), &c2, 6)
	if !r2.Available || len(r2.Days) != 3 {
		t.Fatalf("unexpected r2: %+v", r2)
	}
	if provider.calls.Load() != 1 {
		t.Fatalf("expected 1 provider call for same grid within TTL, got %d", provider.calls.Load())
	}

	// 跨北京时间午夜（仍在缓存 TTL 内），应实时过滤掉已经变成昨天的 2026-12-14。
	now = time.Date(2026, 12, 15, 0, 5, 0, 0, domain.BeijingLocation())
	r3 := svc.GetDaily(context.Background(), &c1, 6)
	if !r3.Available || len(r3.Days) != 2 || r3.Days[0].Date != "2026-12-15" {
		t.Fatalf("expected cached days filtered after midnight, got %+v", r3)
	}
}

func TestServiceDeduplicatesConcurrentRequestsViaSingleflight(t *testing.T) {
	now := time.Date(2026, 12, 14, 10, 0, 0, 0, domain.BeijingLocation())
	provider := &stubProvider{
		delay: 30 * time.Millisecond,
		days: []domain.DailyForecast{
			{Date: "2026-12-14", ConditionCode: "Clear", Icon: domain.IconSunny, Label: "晴", TempMinC: 6, TempMaxC: 16},
		},
	}
	svc := NewService(provider, Options{
		CacheTTL: 30 * time.Minute,
		Now:      func() time.Time { return now },
	})

	var wg sync.WaitGroup
	for i := 0; i < 8; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			res := svc.GetDaily(context.Background(), nil, 6)
			if !res.Available || len(res.Days) != 1 {
				t.Errorf("unexpected concurrent result: %+v", res)
			}
		}()
	}
	wg.Wait()
	if provider.calls.Load() != 1 {
		t.Fatalf("expected 1 singleflight upstream call, got %d", provider.calls.Load())
	}
}

func TestServiceFallsBackToStaleCacheAndHandlesUnconfiguredProvider(t *testing.T) {
	now := time.Date(2026, 12, 14, 10, 0, 0, 0, domain.BeijingLocation())
	provider := &stubProvider{
		days: []domain.DailyForecast{
			{Date: "2026-12-14", ConditionCode: "Clear", Icon: domain.IconSunny, Label: "晴", TempMinC: 6, TempMaxC: 16},
		},
	}
	svc := NewService(provider, Options{
		CacheTTL: 30 * time.Minute,
		Now:      func() time.Time { return now },
	})

	if res := svc.GetDaily(context.Background(), nil, 6); !res.Available {
		t.Fatalf("expected initial success")
	}

	// TTL 过期后上游异常，在 6 小时容忍期内应回退陈旧缓存。
	now = now.Add(45 * time.Minute)
	provider.mu.Lock()
	provider.err = errors.New("apple upstream timeout")
	provider.mu.Unlock()

	stale := svc.GetDaily(context.Background(), nil, 6)
	if !stale.Available || len(stale.Days) != 1 {
		t.Fatalf("expected stale cache fallback, got %+v", stale)
	}

	// 未配置 provider 时优雅降级。
	disabled := NewService(nil, Options{})
	res := disabled.GetDaily(context.Background(), nil, 6)
	if res.Available || len(res.Days) != 0 {
		t.Fatalf("expected unavailable empty result, got %+v", res)
	}
}
