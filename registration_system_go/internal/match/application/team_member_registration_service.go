package application

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/oryjk/registration_system/registration_system_go/internal/match/domain"
	"github.com/oryjk/registration_system/registration_system_go/internal/match/ports"
	sharedauth "github.com/oryjk/registration_system/registration_system_go/internal/shared/auth"
	sharederror "github.com/oryjk/registration_system/registration_system_go/internal/shared/domain"
)

// TeamMemberRegistrationService 允许球队管理者（队长/领队）或比赛管理员在小程序比赛详情管理页
// 代改本队队员的报名状态（参加/请假/未表态/缺席），复用与管理端一致的出勤修正与人数上限校验。
type TeamMemberRegistrationService struct {
	repository  ports.UserRegistrationRepository
	authorizer  TeamManagerAuthorizer
	adminAccess ports.MatchAdminAccess
	clock       ports.Clock
}

func NewTeamMemberRegistrationService(
	repository ports.UserRegistrationRepository,
	authorizer TeamManagerAuthorizer,
	adminAccess ports.MatchAdminAccess,
	clock ports.Clock,
) TeamMemberRegistrationService {
	return TeamMemberRegistrationService{
		repository:  repository,
		authorizer:  authorizer,
		adminAccess: adminAccess,
		clock:       clock,
	}
}

func (s TeamMemberRegistrationService) Put(
	ctx context.Context,
	actor sharedauth.Actor,
	matchID, groupID uuid.UUID,
	userID int64,
	status domain.RegistrationStatus,
) (domain.Registration, error) {
	if !actor.IsUser() {
		return domain.Registration{}, sharederror.ErrForbidden
	}
	return putTeamMemberRegistration(ctx, s.repository, s.clock, matchID, groupID, userID, status, func(ctx context.Context, teamID int64) error {
		managerErr := s.authorizer.EnsureManager(ctx, teamID, actor.ID)
		if managerErr == nil {
			return nil
		}
		if !errors.Is(managerErr, sharederror.ErrForbidden) {
			return managerErr
		}
		if s.adminAccess != nil {
			if adminErr := s.adminAccess.EnsureMatchAdmin(ctx, actor.ID); adminErr == nil {
				return nil
			} else if !errors.Is(adminErr, sharederror.ErrForbidden) {
				return adminErr
			}
		}
		return managerErr
	})
}
