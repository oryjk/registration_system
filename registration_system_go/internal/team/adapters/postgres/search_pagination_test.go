package postgres

import (
	"context"
	"fmt"
	"testing"
	"time"

	"github.com/oryjk/registration_system/registration_system_go/internal/team/domain"
	"github.com/oryjk/registration_system/registration_system_go/internal/testsupport"
)

func TestTeamSearchPagination(t *testing.T) {
	pool := testsupport.StartPostgres(t)
	ctx := context.Background()
	repository := NewRepository(pool)
	// Deliberately insert names backwards: pages must follow name,id, not insertion order.
	for number := 51; number > 0; number-- {
		if _, err := pool.Exec(ctx, `INSERT INTO teams (name) VALUES ($1)`, fmt.Sprintf("目录球队%02d", number)); err != nil {
			t.Fatal(err)
		}
	}
	for _, status := range []string{"frozen", "dissolved", "deleted"} {
		if _, err := pool.Exec(ctx, `INSERT INTO teams (name,status) VALUES ($1,$2)`, "目录球队00-"+status, status); err != nil {
			t.Fatal(err)
		}
	}
	first, err := repository.SearchByKeywordPage(ctx, "", 0)
	if err != nil || len(first) != 50 || first[0].Team.Name != "目录球队01" || first[49].Team.Name != "目录球队50" {
		t.Fatalf("first page: count=%d err=%v", len(first), err)
	}
	for _, item := range first {
		if item.Team.Status != domain.TeamActive {
			t.Fatalf("inactive team included: %+v", item)
		}
	}
	legacy, err := repository.SearchByKeyword(ctx, "")
	if err != nil || len(legacy) != 50 || legacy[0].Team.ID != first[0].Team.ID || legacy[49].Team.ID != first[49].Team.ID {
		t.Fatalf("legacy search must return first 50: count=%d err=%v", len(legacy), err)
	}
	second, err := repository.SearchByKeywordPage(ctx, "", 50)
	if err != nil || len(second) != 1 || second[0].Team.Name != "目录球队51" {
		t.Fatalf("second page: items=%+v err=%v", second, err)
	}
	last, err := repository.SearchByKeywordPage(ctx, "", 100)
	if err != nil || last == nil || len(last) != 0 {
		t.Fatalf("last page must be empty array: items=%+v err=%v", last, err)
	}
}

func TestTeamSearchPaginationMatchesYueVariantsAndSummary(t *testing.T) {
	pool := testsupport.StartPostgres(t)
	ctx := context.Background()
	repository := NewRepository(pool)
	for number := 1; number <= 51; number++ {
		name := fmt.Sprintf("洺悅球队%02d", number)
		if number%2 == 0 {
			name = fmt.Sprintf("洺悦球队%02d", number)
		}
		if _, err := pool.Exec(ctx, `INSERT INTO teams (name,credit_score,vip_until) VALUES ($1,88,'2030-01-01T00:00:00Z')`, name); err != nil {
			t.Fatal(err)
		}
	}
	var summaryTeamID int64
	if err := pool.QueryRow(ctx, `SELECT id FROM teams ORDER BY name,id OFFSET 50 LIMIT 1`).Scan(&summaryTeamID); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO users (openid) VALUES ('active-search-member'),('left-search-member')`); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO team_members (team_id,user_id,role,status) SELECT $1,id,'member',CASE WHEN openid = 'active-search-member' THEN 'active' ELSE 'left' END FROM users`, summaryTeamID); err != nil {
		t.Fatal(err)
	}
	// 插入 2 场未取消比赛 + 1 场已取消比赛，验证组织比赛场次只统计未取消场次，且活跃球队排在最前。
	var creatorID int64
	if err := pool.QueryRow(ctx, `SELECT id FROM users WHERE openid = 'active-search-member'`).Scan(&creatorID); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `
		INSERT INTO matches (id, name, publication_mode, opponent_state, opponent_name, status, host_team_id, players_per_team, start_time, end_time, location, created_by_user_id)
		VALUES
			('11111111-1111-1111-1111-111111111111', '测试赛1', 'offline_confirmed', 'no_recruitment', '对手队', 'registering', $1, 8, NOW() + INTERVAL '1 day', NOW() + INTERVAL '1 day 2 hours', '测试球场', $2),
			('22222222-2222-2222-2222-222222222222', '测试赛2', 'online_team', 'recruiting', NULL, 'ended', $1, 8, NOW() - INTERVAL '2 days', NOW() - INTERVAL '1 day 22 hours', '测试球场', $2),
			('33333333-3333-3333-3333-333333333333', '已取消赛', 'online_team', 'recruiting', NULL, 'cancelled', $1, 8, NOW() + INTERVAL '2 days', NOW() + INTERVAL '2 days 2 hours', '测试球场', $2)
	`, summaryTeamID, creatorID); err != nil {
		t.Fatal(err)
	}
	for _, keyword := range []string{"洺悦", "洺悅"} {
		firstPage, err := repository.SearchByKeywordPage(ctx, keyword, 0)
		if err != nil || len(firstPage) != 50 {
			t.Fatalf("keyword=%s firstPage count=%d err=%v", keyword, len(firstPage), err)
		}
		item := firstPage[0]
		if item.Team.ID != summaryTeamID || item.MemberCount != 1 || item.OrganizedMatchCount != 2 || item.CreditScore != 88 || item.VipUntil == nil || !item.VipUntil.Equal(time.Date(2030, 1, 1, 0, 0, 0, 0, time.UTC)) {
			t.Fatalf("summary mapping or activity ordering changed: %+v", item)
		}
		secondPage, err := repository.SearchByKeywordPage(ctx, keyword, 50)
		if err != nil || len(secondPage) != 1 {
			t.Fatalf("keyword=%s secondPage count=%d err=%v", keyword, len(secondPage), err)
		}
	}
}
