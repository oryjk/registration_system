package authhttp

import (
	"context"
	"encoding/json"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/oryjk/registration_system/registration_system_go/internal/auth/application"
	sharedauth "github.com/oryjk/registration_system/registration_system_go/internal/shared/auth"
	sharederror "github.com/oryjk/registration_system/registration_system_go/internal/shared/domain"
)

type singleUseWebviewService struct{ used bool }

func (*singleUseWebviewService) Issue(context.Context, sharedauth.Actor) (application.WebviewCodeIssueResult, error) {
	return application.WebviewCodeIssueResult{}, nil
}
func (s *singleUseWebviewService) Exchange(_ context.Context, code string) (application.WebviewCodeExchangeResult, error) {
	if s.used || code != "one-time-code" {
		return application.WebviewCodeExchangeResult{}, sharederror.ErrUnauthorized
	}
	s.used = true
	return application.WebviewCodeExchangeResult{Token: "existing-token", UserID: 37}, nil
}

func TestWebviewCodeExchangeResponseAndReplay(t *testing.T) {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	NewWebviewCodeHandler(&singleUseWebviewService{}).RegisterPublicRoutes(router.Group("/api/v1/app"))
	for attempt := 0; attempt < 2; attempt++ {
		req := httptest.NewRequest("POST", "/api/v1/app/auth/webview-codes/exchange", strings.NewReader(`{"code":"one-time-code"}`))
		req.Header.Set("Content-Type", "application/json")
		recorder := httptest.NewRecorder()
		router.ServeHTTP(recorder, req)
		if attempt == 1 {
			if recorder.Code != 401 {
				t.Fatalf("replay status=%d", recorder.Code)
			}
			continue
		}
		var body struct {
			Code int `json:"code"`
			Data struct {
				Token  string `json:"token"`
				UserID int64  `json:"user_id"`
			} `json:"data"`
		}
		if err := json.Unmarshal(recorder.Body.Bytes(), &body); err != nil {
			t.Fatal(err)
		}
		if recorder.Code != 200 || body.Code != 0 || body.Data.Token != "existing-token" || body.Data.UserID != 37 {
			t.Fatalf("unexpected response: %s", recorder.Body.String())
		}
	}
}
