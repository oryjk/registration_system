package domain

import (
	"math"
	"testing"
	"time"
)

func TestCoordinatesValidationAndGridQuantization(t *testing.T) {
	valid := Coordinates{Latitude: 30.657, Longitude: 104.066}
	if !valid.IsValid() {
		t.Fatalf("expected valid coordinates")
	}
	grid := valid.QuantizeToGrid()
	if grid.Latitude != 30.7 || grid.Longitude != 104.1 {
		t.Fatalf("unexpected grid coordinates: %+v", grid)
	}

	invalids := []Coordinates{
		{Latitude: 0, Longitude: 0},
		{Latitude: 91, Longitude: 104},
		{Latitude: 30, Longitude: 181},
		{Latitude: math.NaN(), Longitude: 104},
		{Latitude: 30, Longitude: math.Inf(1)},
	}
	for _, c := range invalids {
		if c.IsValid() {
			t.Fatalf("expected invalid coordinates: %+v", c)
		}
	}
}

func TestBeijingDateKeyAcrossUTCDayBoundary(t *testing.T) {
	// 2026-12-13T17:30:00Z == 北京时间 2026-12-14 01:30:00
	utc := time.Date(2026, 12, 13, 17, 30, 0, 0, time.UTC)
	if got := BeijingDateKey(utc); got != "2026-12-14" {
		t.Fatalf("got %q, want 2026-12-14", got)
	}
}

func TestMapConditionCode(t *testing.T) {
	cases := []struct {
		code  string
		icon  IconKey
		label string
	}{
		{"Clear", IconSunny, "晴"},
		{"PartlyCloudy", IconPartlyCloudy, "多云"},
		{"Cloudy", IconCloudy, "阴"},
		{"Drizzle", IconRain, "小雨"},
		{"HeavyRain", IconHeavyRain, "大雨"},
		{"Thunderstorms", IconStorm, "雷阵雨"},
		{"Snow", IconSnow, "雪"},
		{"Sleet", IconSnow, "雨夹雪"},
		{"Foggy", IconFog, "雾"},
		{"Windy", IconWind, "大风"},
		{"UnknownCode", IconCloudy, "多云"},
	}
	for _, tc := range cases {
		icon, label := MapConditionCode(tc.code)
		if icon != tc.icon || label != tc.label {
			t.Fatalf("code %q: got (%q, %q), want (%q, %q)", tc.code, icon, label, tc.icon, tc.label)
		}
	}
}

func TestMapConditionWithPrecipitationLevels(t *testing.T) {
	cases := []struct {
		code   string
		amount float64
		icon   IconKey
		label  string
	}{
		{"Drizzle", 0.67, IconRain, "小雨"},
		{"Rain", 4.5, IconRain, "小雨"},
		{"Rain", 12.8, IconModerateRain, "中雨"},
		{"Drizzle", 18.0, IconModerateRain, "中雨"},
		{"Rain", 32.0, IconHeavyRain, "大雨"},
		{"HeavyRain", 58.2, IconHeavyRain, "暴雨"},
		{"Rain", 0, IconModerateRain, "中雨"},
		{"HeavyRain", 0, IconHeavyRain, "大雨"},
		{"Thunderstorms", 28.0, IconStorm, "雷阵雨"},
	}
	for _, tc := range cases {
		icon, label := MapConditionWithPrecipitation(tc.code, tc.amount)
		if icon != tc.icon || label != tc.label {
			t.Fatalf("code=%q amount=%.2f: got (%q, %q), want (%q, %q)", tc.code, tc.amount, icon, label, tc.icon, tc.label)
		}
	}
}
