package bootstrap

import (
	"context"
	"fmt"
	"github.com/oryjk/registration_system/registration_system_go/internal/shared/adapters/wechatcode"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	authhttp "github.com/oryjk/registration_system/registration_system_go/internal/auth/adapters/http"
	"github.com/oryjk/registration_system/registration_system_go/internal/auth/adapters/jwt"
	"github.com/oryjk/registration_system/registration_system_go/internal/auth/adapters/password"
	authpostgres "github.com/oryjk/registration_system/registration_system_go/internal/auth/adapters/postgres"
	"github.com/oryjk/registration_system/registration_system_go/internal/auth/adapters/wechat"
	authapplication "github.com/oryjk/registration_system/registration_system_go/internal/auth/application"
	"github.com/oryjk/registration_system/registration_system_go/internal/match/adapters/defaults"
	matchhttp "github.com/oryjk/registration_system/registration_system_go/internal/match/adapters/http"
	matchpostgres "github.com/oryjk/registration_system/registration_system_go/internal/match/adapters/postgres"
	matchapplication "github.com/oryjk/registration_system/registration_system_go/internal/match/application"
	minilinkhttp "github.com/oryjk/registration_system/registration_system_go/internal/minilink/adapters/http"
	minilinkapplication "github.com/oryjk/registration_system/registration_system_go/internal/minilink/application"
	minireviewhttp "github.com/oryjk/registration_system/registration_system_go/internal/minireview/adapters/http"
	minireviewpostgres "github.com/oryjk/registration_system/registration_system_go/internal/minireview/adapters/postgres"
	minireviewapplication "github.com/oryjk/registration_system/registration_system_go/internal/minireview/application"
	notificationhttp "github.com/oryjk/registration_system/registration_system_go/internal/notification/adapters/http"
	notificationpostgres "github.com/oryjk/registration_system/registration_system_go/internal/notification/adapters/postgres"
	notificationapplication "github.com/oryjk/registration_system/registration_system_go/internal/notification/application"
	paymenthttp "github.com/oryjk/registration_system/registration_system_go/internal/payment/adapters/http"
	paymentmock "github.com/oryjk/registration_system/registration_system_go/internal/payment/adapters/mock"
	paymentorder "github.com/oryjk/registration_system/registration_system_go/internal/payment/adapters/order"
	paymentpostgres "github.com/oryjk/registration_system/registration_system_go/internal/payment/adapters/postgres"
	"github.com/oryjk/registration_system/registration_system_go/internal/payment/adapters/wechatv2"
	paymentapplication "github.com/oryjk/registration_system/registration_system_go/internal/payment/application"
	paymentports "github.com/oryjk/registration_system/registration_system_go/internal/payment/ports"
	"github.com/oryjk/registration_system/registration_system_go/internal/shared/adapters/clock"
	sharedauth "github.com/oryjk/registration_system/registration_system_go/internal/shared/auth"
	systemassetstore "github.com/oryjk/registration_system/registration_system_go/internal/system/adapters/assetstore"
	systemhttp "github.com/oryjk/registration_system/registration_system_go/internal/system/adapters/http"
	systempostgres "github.com/oryjk/registration_system/registration_system_go/internal/system/adapters/postgres"
	systemapplication "github.com/oryjk/registration_system/registration_system_go/internal/system/application"
	systemports "github.com/oryjk/registration_system/registration_system_go/internal/system/ports"
	teamhttp "github.com/oryjk/registration_system/registration_system_go/internal/team/adapters/http"
	"github.com/oryjk/registration_system/registration_system_go/internal/team/adapters/logostore"
	teampassword "github.com/oryjk/registration_system/registration_system_go/internal/team/adapters/password"
	teampostgres "github.com/oryjk/registration_system/registration_system_go/internal/team/adapters/postgres"
	teamapplication "github.com/oryjk/registration_system/registration_system_go/internal/team/application"
	teamfundhttp "github.com/oryjk/registration_system/registration_system_go/internal/teamfund/adapters/http"
	teamfundpostgres "github.com/oryjk/registration_system/registration_system_go/internal/teamfund/adapters/postgres"
	teamfundapplication "github.com/oryjk/registration_system/registration_system_go/internal/teamfund/application"
	"github.com/oryjk/registration_system/registration_system_go/internal/user/adapters/avatarstore"
	userhttp "github.com/oryjk/registration_system/registration_system_go/internal/user/adapters/http"
	userpostgres "github.com/oryjk/registration_system/registration_system_go/internal/user/adapters/postgres"
	userapplication "github.com/oryjk/registration_system/registration_system_go/internal/user/application"
	venuehttp "github.com/oryjk/registration_system/registration_system_go/internal/venue/adapters/http"
	venuepostgres "github.com/oryjk/registration_system/registration_system_go/internal/venue/adapters/postgres"
	venueapplication "github.com/oryjk/registration_system/registration_system_go/internal/venue/application"
	wallethttp "github.com/oryjk/registration_system/registration_system_go/internal/wallet/adapters/http"
	walletpostgres "github.com/oryjk/registration_system/registration_system_go/internal/wallet/adapters/postgres"
	walletapplication "github.com/oryjk/registration_system/registration_system_go/internal/wallet/application"
	weatherapple "github.com/oryjk/registration_system/registration_system_go/internal/weather/adapters/apple"
	weatherhttp "github.com/oryjk/registration_system/registration_system_go/internal/weather/adapters/http"
	weatherapplication "github.com/oryjk/registration_system/registration_system_go/internal/weather/application"
	weatherdomain "github.com/oryjk/registration_system/registration_system_go/internal/weather/domain"
	weatherports "github.com/oryjk/registration_system/registration_system_go/internal/weather/ports"
)

const (
	jwtTTL         = 24 * time.Hour
	wechatEndpoint = "https://api.weixin.qq.com/sns/jscode2session"
)

func BuildDependencies(ctx context.Context, config Config) (Dependencies, func(), error) {
	poolConfig, err := postgresPoolConfig(config.DatabaseURL)
	if err != nil {
		return Dependencies{}, nil, fmt.Errorf("configure PostgreSQL pool: %w", err)
	}
	pool, err := pgxpool.NewWithConfig(ctx, poolConfig)
	if err != nil {
		return Dependencies{}, nil, fmt.Errorf("open PostgreSQL pool: %w", err)
	}
	closePool := func() { pool.Close() }
	if err := pool.Ping(ctx); err != nil {
		closePool()
		return Dependencies{}, nil, fmt.Errorf("ping PostgreSQL: %w", err)
	}

	tokens, err := jwt.NewService(config.JWTSecret, jwtTTL)
	if err != nil {
		closePool()
		return Dependencies{}, nil, fmt.Errorf("create JWT service: %w", err)
	}
	adminRepository := authpostgres.NewAdminRepository(pool)
	adminService := authapplication.NewAdminService(adminRepository, password.Bcrypt{}, tokens)
	adminAuthHandler := authhttp.NewAdminHandler(adminService)
	authMiddleware := authhttp.NewMiddleware(tokens)

	userRepository := userpostgres.NewRepository(pool)
	profileService := userapplication.NewProfileService(userRepository)
	adminUserService := userapplication.NewAdminUserService(userRepository)
	userProfileHandler := userhttp.NewHandler(profileService, adminUserService)
	appUserService := userapplication.NewAppService(userRepository)
	avatarStore, err := avatarstore.NewLocal(config.UploadDir)
	if err != nil {
		closePool()
		return Dependencies{}, nil, fmt.Errorf("create avatar store: %w", err)
	}
	appUserHandler := userhttp.NewAppHandler(appUserService, avatarStore, config.PublicBaseURL)
	wechatClient := wechat.NewClient(&http.Client{Timeout: 10 * time.Second}, wechatEndpoint, config.WechatAppID, config.WechatAppSecret)
	wechatLogin := authapplication.NewWechatLogin(wechatClient, userRepository, tokens)
	userAuthHandler := authhttp.NewHandler(wechatLogin)
	testLoginService := authapplication.NewTestLoginService(userRepository, tokens)
	testAuthHandler := authhttp.NewTestHandler(testLoginService, config.H5TestDefaultUserID)
	webviewCodeRepository := authpostgres.NewWebviewCodeRepository(pool)
	webviewCodeService := authapplication.NewWebviewCodeService(webviewCodeRepository, tokens)
	webviewCodeHandler := authhttp.NewWebviewCodeHandler(webviewCodeService)
	impersonationService := authapplication.NewImpersonationService(userRepository, tokens, config.ImpersonationAllowedUserIDs)
	impersonationHandler := authhttp.NewImpersonationHandler(impersonationService)

	teamRepository := teampostgres.NewRepository(pool)
	teamService := teamapplication.NewQueryService(teamRepository, teampassword.Bcrypt{})
	teamMemberService := teamapplication.NewMemberService(teamRepository)
	teamHandler := teamhttp.NewHandler(teamService, teamMemberService)
	appTeamService := teamapplication.NewAppQueryService(teamRepository)
	appTeamAttendance := teamapplication.NewAppAttendanceService(teamRepository, teamService)
	appTeamHandler := teamhttp.NewAppHandler(appTeamService, appTeamAttendance)
	appTeamManageService := teamapplication.NewAppManageService(teamRepository, teampassword.Bcrypt{}, buildTeamLogoStore(config))
	appTeamManageHandler := teamhttp.NewAppManageHandler(appTeamManageService)
	teamVipService := teamapplication.NewVipService(teamRepository)
	appTeamVipHandler := teamhttp.NewAppVipHandler(teamVipService)

	matchRepository := matchpostgres.NewRepository(pool)
	matchClock := clock.System{}
	createMatch := matchapplication.NewCreateMatch(matchRepository, teamService, defaults.Service{}, matchClock).
		WithVenueAccess(appUserService).
		WithTeamVip(teamVipService)
	finishMatch := matchapplication.NewFinishMatch(matchRepository, teamService, matchClock)
	recordMatchScore := matchapplication.NewRecordMatchScore(matchRepository, appUserService, matchClock)
	userMatches := matchapplication.NewUserMatchQueryService(matchRepository)
	userMatchUpdates := matchapplication.NewUserMatchUpdateService(matchRepository, teamService, matchClock.Now)
	userMatchHandler := matchhttp.NewUserHandler(userMatches, createMatch, finishMatch, userMatchUpdates, recordMatchScore)
	matchShareBgService := matchapplication.NewShareBgService(matchRepository, teamService, matchTeamVipAdapter{vip: teamVipService}, buildSystemAssetStore(config))
	matchShareBgHandler := matchhttp.NewShareBgHandler(matchShareBgService)
	venueRepository := venuepostgres.NewRepository(pool)
	venueHandler := venuehttp.NewHandler(
		venueapplication.NewQueryService(venueRepository),
		venueapplication.NewImageService(venueRepository, buildSystemAssetStore(config)),
	)
	adminMatches := matchapplication.NewAdminMatchService(matchRepository, matchClock, adminService)
	adminMatchHandler := matchhttp.NewAdminHandler(adminMatches, createMatch, matchapplication.NewCoverImageService(buildSystemAssetStore(config)))
	adminRegistrations := matchapplication.NewAdminRegistrationService(matchRepository, matchClock)
	adminRegistrationHandler := matchhttp.NewAdminRegistrationHandler(adminRegistrations)
	teamApplications := matchapplication.NewTeamApplicationService(matchRepository, teamService, matchClock)
	teamApplicationHandler := matchhttp.NewTeamApplicationHandler(teamApplications)
	userRegistrations := matchapplication.NewUserRegistrationService(matchRepository, matchClock)
	teamMemberRegistrations := matchapplication.NewTeamMemberRegistrationService(matchRepository, teamService, appUserService, matchClock)
	userRegistrationHandler := matchhttp.NewUserRegistrationHandler(userRegistrations).WithMemberManager(teamMemberRegistrations)

	paymentRepository := paymentpostgres.NewRepository(pool)
	var paymentGateway paymentports.Gateway
	if config.WechatPayUseMock {
		paymentGateway = paymentmock.NewGateway(config.WechatAppID, matchClock.Now)
	} else {
		paymentGateway, err = wechatv2.NewClient(&http.Client{Timeout: 10 * time.Second}, wechatv2.Config{
			AppID: config.WechatAppID, MerchantID: config.WechatPayMerchantID,
			APIKey: config.WechatPayAPIKey, BaseURL: config.WechatPayAPIBaseURL,
			NotifyURL: config.PublicBaseURL + config.WechatPayNotifyPath,
		})
		if err != nil {
			closePool()
			return Dependencies{}, nil, fmt.Errorf("create WeChat Pay gateway: %w", err)
		}
	}
	registrationFees := matchapplication.NewRegistrationFeeService(matchRepository)
	paymentService := paymentapplication.NewService(paymentRepository, paymentRepository, paymentRepository, paymentGateway, paymentRepository, paymentRepository, teamService, registrationFees, paymentRepository, paymentRepository, paymentorder.Generator{}, matchClock).
		WithTeamVip(teamVipPlanAdapter{vip: teamVipService}, paymentRepository)
	paymentHandler := paymenthttp.NewHandler(paymentService)
	walletRepository := walletpostgres.NewRepository(pool)
	walletService := walletapplication.NewService(walletRepository)
	walletHandler := wallethttp.NewHandler(walletService)
	miniReviewRepository := minireviewpostgres.NewRepository(pool)
	miniReviewService := minireviewapplication.NewService(miniReviewRepository, miniReviewRepository, miniReviewRepository, clock.System{}, config.MiniReviewControlUserIDs)
	miniReviewHandler := minireviewhttp.NewHandler(miniReviewService, config.MiniReviewAPIKey)
	systemSettingsRepository := systempostgres.NewSettingsRepository(pool)
	systemSettingsService := systemapplication.NewSettingsService(systemSettingsRepository)
	// 上传存储只在 UPLOAD_STORAGE_BACKEND=minio 时启用；nil 时上传接口返回「未配置」，
	// 配置读取与开关更新不受影响。
	var systemHomeAssets systemhttp.HomeAssetUploadService
	if assetStore := buildSystemAssetStore(config); assetStore != nil {
		systemHomeAssets = systemapplication.NewHomeAssetService(assetStore, systemSettingsService)
	}

	notificationRepository := notificationpostgres.NewRepository(pool)
	notificationService := notificationapplication.NewService(notificationRepository)
	notificationHandler := notificationhttp.NewHandler(notificationService)
	venueSideHandler := matchhttp.NewVenueSideHandler(matchapplication.NewVenueSideService(
		matchRepository, teamService, defaults.Service{}, venueSideNotifier{notifications: notificationService}, matchClock))
	appTeamSelfService := teamapplication.NewAppTeamSelfService(teamRepository, teampassword.Bcrypt{}, notificationService)
	appTeamSelfHandler := teamhttp.NewAppSelfHandler(appTeamSelfService)
	appTeamInviteService := teamapplication.NewAppInviteService(teamRepository, []byte(config.JWTSecret))
	appTeamInviteHandler := teamhttp.NewAppInviteHandler(appTeamInviteService)
	honorCodes := wechatcode.New(&http.Client{Timeout: 20 * time.Second}, "https://api.weixin.qq.com", config.WechatAppID, config.WechatAppSecret, buildSystemAssetStore(config))
	honorShareHandler := teamhttp.NewHonorShareHandler(teamapplication.NewHonorShareService(teamRepository, honorCodes))
	miniLinkHandler := minilinkhttp.NewHandler(minilinkapplication.NewService(honorCodes))
	matchLineups := matchapplication.NewLineupService(matchRepository, teamService, honorCodes, matchClock)
	matchLineupHandler := matchhttp.NewLineupHandler(matchLineups)
	captainMessages := matchapplication.NewCaptainMessageService(matchRepository, matchRepository, teamService)
	captainMessageHandler := matchhttp.NewCaptainMessageHandler(captainMessages)
	teamFundRepository := teamfundpostgres.NewRepository(pool)
	teamFundSettlement := teamfundapplication.NewSettlementService(teamFundRepository,
		matchapplication.NewSettlementRosterService(matchRepository), teamService, notificationService)
	teamFundQueries := teamfundapplication.NewQueryService(teamFundRepository, appTeamManagerAuthorizer{manage: appTeamManageService})
	// 队费人工动作（充值/消费/冲正）的管理端与队长端共用一个服务；
	// 队长/领队权限校验复用 team 模块的 AppManageService 规则。
	teamFundManualFund := teamfundapplication.NewManualFundService(
		teamFundRepository, appTeamManagerAuthorizer{manage: appTeamManageService}, notificationService)
	teamFundHandler := teamfundhttp.NewHandler(teamFundSettlement, teamFundQueries, teamFundManualFund)
	weatherHandler := weatherhttp.NewHandler(buildWeatherService(config))

	return Dependencies{
		AuthMiddleware: &authMiddleware,
		UserAuth:       userAuthHandler, AdminAuth: adminAuthHandler,
		WebviewCodes:  webviewCodeHandler,
		MiniLinks:     miniLinkHandler,
		Impersonation: impersonationHandler,
		TestAuth:      testAuthHandler, H5TestLoginEnabled: config.H5TestLoginEnabled(),
		UserProfiles: userProfileHandler, AppUsers: appUserHandler, ActiveUsers: appUserService, Teams: teamHandler, AppTeams: appTeamHandler,
		AppTeamManage: appTeamManageHandler, AppTeamSelf: appTeamSelfHandler, AppTeamInvites: appTeamInviteHandler,
		AppTeamVip:     appTeamVipHandler,
		AppHonorShares: honorShareHandler,
		UserMatches:    userMatchHandler, MatchLineups: matchLineupHandler, MatchShareBgs: matchShareBgHandler, Venues: venueHandler, UserRegistrations: userRegistrationHandler,
		AdminMatches: adminMatchHandler, AdminRegistrations: adminRegistrationHandler, TeamApplications: teamApplicationHandler, VenueSides: venueSideHandler,
		CaptainMessages: captainMessageHandler,
		Payments:        paymentHandler, Wallets: walletHandler, MiniReviews: miniReviewHandler,
		SystemRuntime: systemhttp.NewHandler(systemSettingsService, systemHomeAssets),
		TeamFunds:     teamFundHandler, Notifications: notificationHandler,
		Weather:   weatherHandler,
		UploadDir: config.UploadDir,
	}, closePool, nil
}

// buildTeamLogoStore 按 UPLOAD_STORAGE_BACKEND 选择球队 Logo 存储：minio 或本地目录。
// appTeamManagerAuthorizer 把 team 模块的队长/领队管理权限校验适配为
// teamfund 的记账权限端口：普通队员不能替别人记账。
type appTeamManagerAuthorizer struct {
	manage teamapplication.AppManageService
}

func (a appTeamManagerAuthorizer) AuthorizeTeamManager(ctx context.Context, actor sharedauth.Actor, teamID int64) error {
	return a.manage.AuthorizeManager(ctx, actor, teamID)
}

// teamVipPlanAdapter 把 team 领域的会员套餐规格适配给 payment 用例，避免 payment 硬编码价格。
type teamVipPlanAdapter struct {
	vip *teamapplication.VipService
}

func (a teamVipPlanAdapter) ResolveTeamVipPlan(code string) (paymentports.TeamVipPlan, error) {
	spec, err := a.vip.ResolveVipPlan(code)
	if err != nil {
		return paymentports.TeamVipPlan{}, err
	}
	return paymentports.TeamVipPlan{
		Code:         string(spec.Code),
		Name:         spec.Name,
		AmountCents:  spec.PriceCents,
		DurationDays: spec.DurationDays,
		Credits:      spec.Credits,
	}, nil
}

// matchTeamVipAdapter 把 team 领域 VIP 与资源库服务适配为 match 领域的 TeamVipEntitlement 端口。
type matchTeamVipAdapter struct {
	vip *teamapplication.VipService
}

func (a matchTeamVipAdapter) HasCustomShareBgAccess(ctx context.Context, teamID int64, matchUnlocked bool) (bool, error) {
	return a.vip.HasCustomShareBgAccess(ctx, teamID, matchUnlocked)
}

func (a matchTeamVipAdapter) ConsumeCreditForCustomShareBg(ctx context.Context, teamID int64) (bool, error) {
	return a.vip.ConsumeCreditForCustomShareBg(ctx, teamID)
}

func (a matchTeamVipAdapter) RecordShareBackground(ctx context.Context, teamID int64, imageURL string, uploadedByUserID int64) error {
	var userID *int64
	if uploadedByUserID > 0 {
		id := uploadedByUserID
		userID = &id
	}
	return a.vip.RecordShareBackground(ctx, teamID, imageURL, userID)
}

func (a matchTeamVipAdapter) HasTeamShareBackground(ctx context.Context, teamID int64, imageURL string) (bool, error) {
	return a.vip.HasTeamShareBackground(ctx, teamID, imageURL)
}

func (a matchTeamVipAdapter) ResolveDefaultShareBgForNewMatch(ctx context.Context, teamID int64) (string, bool, error) {
	return a.vip.ResolveDefaultShareBgForNewMatch(ctx, teamID)
}

func buildWeatherService(config Config) *weatherapplication.Service {
	var provider weatherports.ForecastProvider
	if config.AppleWeatherKitTeamID != "" &&
		config.AppleWeatherKitServiceID != "" &&
		config.AppleWeatherKitKeyID != "" &&
		(config.AppleWeatherKitPrivateKeyPEM != "" || config.AppleWeatherKitPrivateKeyPath != "") {
		client, err := weatherapple.NewClient(&http.Client{Timeout: 8 * time.Second}, weatherapple.Config{
			TeamID:         config.AppleWeatherKitTeamID,
			ServiceID:      config.AppleWeatherKitServiceID,
			KeyID:          config.AppleWeatherKitKeyID,
			PrivateKeyPEM:  config.AppleWeatherKitPrivateKeyPEM,
			PrivateKeyPath: config.AppleWeatherKitPrivateKeyPath,
			BaseURL:        config.AppleWeatherKitBaseURL,
		})
		if err != nil {
			slog.Warn("init apple weatherkit client failed; weather endpoint degraded", "err", err)
		} else {
			provider = client
		}
	}
	return weatherapplication.NewService(provider, weatherapplication.Options{
		DefaultCoords: weatherdomain.Coordinates{
			Latitude:  config.WeatherDefaultLatitude,
			Longitude: config.WeatherDefaultLongitude,
		},
		CacheTTL: time.Duration(config.WeatherCacheTTLSeconds) * time.Second,
	})
}

func buildTeamLogoStore(config Config) teamapplication.TeamLogoStore {
	if strings.EqualFold(strings.TrimSpace(config.UploadStorage), "minio") {
		store, err := logostore.NewMinio(config.UploadMinioEndpoint, config.UploadMinioAccessKey,
			config.UploadMinioSecretKey, config.UploadMinioBucket, config.UploadMinioRegion,
			config.UploadMinioPublicURLPrefix)
		if err != nil {
			panic(fmt.Errorf("初始化 MinIO Logo 存储: %w", err))
		}
		return store
	}
	return logostore.NewLocal(config.UploadDir, config.PublicBaseURL)
}

// buildSystemAssetStore 按 UPLOAD_STORAGE_BACKEND 提供首页运营资源的对象存储；
// 仅 minio 后端支持（管理端上传是运营行为，本地目录不对外可达），其余返回 nil。
func buildSystemAssetStore(config Config) systemports.AssetStore {
	if strings.EqualFold(strings.TrimSpace(config.UploadStorage), "minio") {
		store, err := systemassetstore.NewMinio(config.UploadMinioEndpoint, config.UploadMinioAccessKey,
			config.UploadMinioSecretKey, config.UploadMinioBucket, config.UploadMinioRegion,
			config.UploadMinioPublicURLPrefix)
		if err != nil {
			panic(fmt.Errorf("初始化 MinIO 运营资源存储: %w", err))
		}
		return store
	}
	return nil
}

// venueSideNotifier 把场馆移出球队的事件写入站内通知。
type venueSideNotifier struct {
	notifications *notificationapplication.Service
}

func (n venueSideNotifier) NotifyVenueTeamRemoved(ctx context.Context, userID int64, matchID uuid.UUID, matchName string) error {
	return n.notifications.Notify(ctx, notificationapplication.SystemNotification{
		UserID: userID, Kind: "venue_team_removed", Title: "球队已被移出比赛",
		Content:     fmt.Sprintf("你的球队已被场馆移出「%s」，队员报名已失效。", matchName),
		RelatedType: "match", RelatedID: matchID.String(),
	})
}
