package application

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/oryjk/registration_system/registration_system_go/internal/match/domain"
	sharedauth "github.com/oryjk/registration_system/registration_system_go/internal/shared/auth"
	sharederror "github.com/oryjk/registration_system/registration_system_go/internal/shared/domain"
)

type stubTeamManagerAuthorizer struct {
	managers map[int64]map[int64]bool
	err      error
}

func (s stubTeamManagerAuthorizer) EnsureManager(_ context.Context, teamID, userID int64) error {
	if s.err != nil {
		return s.err
	}
	if s.managers[teamID][userID] {
		return nil
	}
	return sharederror.ErrForbidden
}

type stubMatchAdminAccess struct {
	admins map[int64]bool
	err    error
}

func (s stubMatchAdminAccess) EnsureMatchAdmin(_ context.Context, userID int64) error {
	if s.err != nil {
		return s.err
	}
	if s.admins[userID] {
		return nil
	}
	return sharederror.ErrForbidden
}

func TestTeamMemberRegistrationAllowsTeamManagerAndMatchAdmin(t *testing.T) {
	now := time.Date(2026, 12, 12, 2, 0, 0, 0, time.UTC)

	t.Run("host captain updates member status after deadline", func(t *testing.T) {
		repository := adminRegistrationFixture(now)
		deadline := now.Add(-time.Hour)
		repository.match.RegistrationEndAt = &deadline
		service := NewTeamMemberRegistrationService(
			repository,
			stubTeamManagerAuthorizer{managers: map[int64]map[int64]bool{7: {10: true}}},
			stubMatchAdminAccess{},
			fakeClock{now: now},
		)
		result, err := service.Put(context.Background(), userActor(10), repository.match.ID, repository.group.ID, 42, domain.RegistrationAttending)
		if err != nil {
			t.Fatalf("expected captain update to succeed, got %v", err)
		}
		if result.UserID != 42 || result.Status != domain.RegistrationAttending || result.RegistrationCount != 1 {
			t.Fatalf("unexpected registration: %+v", result)
		}

		// 再改为请假与未表态
		for _, nextStatus := range []domain.RegistrationStatus{domain.RegistrationLeave, domain.RegistrationUnknown} {
			updated, err := service.Put(context.Background(), userActor(10), repository.match.ID, repository.group.ID, 42, nextStatus)
			if err != nil {
				t.Fatalf("transition to %s failed: %v", nextStatus, err)
			}
			if updated.Status != nextStatus {
				t.Fatalf("expected %s, got %s", nextStatus, updated.Status)
			}
		}
	})

	t.Run("match admin can update team member status", func(t *testing.T) {
		repository := adminRegistrationFixture(now)
		service := NewTeamMemberRegistrationService(
			repository,
			stubTeamManagerAuthorizer{},
			stubMatchAdminAccess{admins: map[int64]bool{99: true}},
			fakeClock{now: now},
		)
		result, err := service.Put(context.Background(), userActor(99), repository.match.ID, repository.group.ID, 42, domain.RegistrationLeave)
		if err != nil {
			t.Fatalf("expected match admin to succeed, got %v", err)
		}
		if result.Status != domain.RegistrationLeave {
			t.Fatalf("unexpected status: %s", result.Status)
		}
	})

	t.Run("confirmed guest team manager can update guest member", func(t *testing.T) {
		repository := newFakeUserRegistrationRepository(teamRegistrationFixture(now, domain.GroupGuestTeam, 8))
		repository.match.AwayTeamID = int64Pointer(8)
		repository.match.OpponentState = domain.OpponentConfirmed
		repository.members = map[int64]map[int64]bool{8: {42: true}}
		service := NewTeamMemberRegistrationService(
			repository,
			stubTeamManagerAuthorizer{managers: map[int64]map[int64]bool{8: {20: true}}},
			stubMatchAdminAccess{},
			fakeClock{now: now},
		)
		result, err := service.Put(context.Background(), userActor(20), repository.match.ID, repository.group.ID, 42, domain.RegistrationAttending)
		if err != nil {
			t.Fatalf("expected guest manager to succeed, got %v", err)
		}
		if result.Status != domain.RegistrationAttending {
			t.Fatalf("unexpected status: %s", result.Status)
		}
	})
}

func TestTeamMemberRegistrationRejectsUnauthorizedAndInvalid(t *testing.T) {
	now := time.Date(2026, 12, 12, 2, 0, 0, 0, time.UTC)

	t.Run("ordinary member forbidden", func(t *testing.T) {
		repository := adminRegistrationFixture(now)
		service := NewTeamMemberRegistrationService(
			repository,
			stubTeamManagerAuthorizer{managers: map[int64]map[int64]bool{7: {10: true}}},
			stubMatchAdminAccess{},
			fakeClock{now: now},
		)
		_, err := service.Put(context.Background(), userActor(42), repository.match.ID, repository.group.ID, 43, domain.RegistrationAttending)
		if !errors.Is(err, sharederror.ErrForbidden) {
			t.Fatalf("expected forbidden, got %v", err)
		}
	})

	t.Run("admin token actor rejected on user endpoint", func(t *testing.T) {
		repository := adminRegistrationFixture(now)
		service := NewTeamMemberRegistrationService(
			repository,
			stubTeamManagerAuthorizer{managers: map[int64]map[int64]bool{7: {1: true}}},
			stubMatchAdminAccess{},
			fakeClock{now: now},
		)
		_, err := service.Put(context.Background(), sharedauth.Actor{Kind: sharedauth.ActorAdmin, ID: 1}, repository.match.ID, repository.group.ID, 42, domain.RegistrationAttending)
		if !errors.Is(err, sharederror.ErrForbidden) {
			t.Fatalf("expected forbidden for non-user actor, got %v", err)
		}
	})

	t.Run("capacity full conflict", func(t *testing.T) {
		repository := adminRegistrationFixture(now)
		repository.group.MaxPlayers = intPointer(1)
		existing, _ := domain.NewRegistration(repository.group.ID, 43, domain.RegistrationAttending, 1, now)
		repository.registrations[repository.group.ID] = []domain.Registration{existing}
		service := NewTeamMemberRegistrationService(
			repository,
			stubTeamManagerAuthorizer{managers: map[int64]map[int64]bool{7: {10: true}}},
			stubMatchAdminAccess{},
			fakeClock{now: now},
		)
		_, err := service.Put(context.Background(), userActor(10), repository.match.ID, repository.group.ID, 42, domain.RegistrationAttending)
		if !errors.Is(err, sharederror.ErrConflict) {
			t.Fatalf("expected conflict when full, got %v", err)
		}
	})

	t.Run("cancelled match conflict", func(t *testing.T) {
		repository := adminRegistrationFixture(now)
		repository.match.Status = domain.MatchCancelled
		service := NewTeamMemberRegistrationService(
			repository,
			stubTeamManagerAuthorizer{managers: map[int64]map[int64]bool{7: {10: true}}},
			stubMatchAdminAccess{},
			fakeClock{now: now},
		)
		_, err := service.Put(context.Background(), userActor(10), repository.match.ID, repository.group.ID, 42, domain.RegistrationAttending)
		if !errors.Is(err, sharederror.ErrConflict) {
			t.Fatalf("expected conflict on cancelled match, got %v", err)
		}
	})
}
