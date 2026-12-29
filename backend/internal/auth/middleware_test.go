package auth

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
)

type fakeSessionChecker struct {
	active bool
	err    error
}

func (f fakeSessionChecker) IsActive(_ context.Context, _, _ string) (bool, error) {
	return f.active, f.err
}

func init() {
	gin.SetMode(gin.TestMode)
}

func TestRequireRoles(t *testing.T) {
	m := NewManager("test-secret", time.Hour, time.Hour)

	engine := gin.New()
	engine.GET("/admin/ping", RequireAuth(m), RequireRoles("admin", "front_office"), func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"ok": true})
	})

	cases := []struct {
		name       string
		role       string
		wantStatus int
	}{
		{name: "admin allowed", role: "admin", wantStatus: http.StatusOK},
		{name: "front office allowed", role: "front_office", wantStatus: http.StatusOK},
		{name: "kitchen forbidden", role: "kitchen", wantStatus: http.StatusForbidden},
		{name: "housekeeping forbidden", role: "housekeeping", wantStatus: http.StatusForbidden},
		{name: "runner forbidden", role: "runner", wantStatus: http.StatusForbidden},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			token, _, err := m.GenerateStaffToken("user-1", tc.role+"@hotel.test", tc.role)
			if err != nil {
				t.Fatalf("generate token: %v", err)
			}
			req := httptest.NewRequest(http.MethodGet, "/admin/ping", nil)
			req.Header.Set("Authorization", "Bearer "+token)
			rec := httptest.NewRecorder()
			engine.ServeHTTP(rec, req)
			if rec.Code != tc.wantStatus {
				t.Fatalf("expected %d, got %d: %s", tc.wantStatus, rec.Code, rec.Body.String())
			}
		})
	}
}

func TestRequireAuthRejectsMissingOrInvalidTokens(t *testing.T) {
	m := NewManager("test-secret", time.Hour, time.Hour)

	engine := gin.New()
	engine.GET("/secure", RequireAuth(m), func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"ok": true})
	})

	t.Run("missing header", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/secure", nil)
		rec := httptest.NewRecorder()
		engine.ServeHTTP(rec, req)
		if rec.Code != http.StatusUnauthorized {
			t.Fatalf("expected 401, got %d", rec.Code)
		}
	})

	t.Run("invalid token", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/secure", nil)
		req.Header.Set("Authorization", "Bearer not-a-token")
		rec := httptest.NewRecorder()
		engine.ServeHTTP(rec, req)
		if rec.Code != http.StatusUnauthorized {
			t.Fatalf("expected 401, got %d", rec.Code)
		}
	})

	t.Run("guest token rejected on staff route", func(t *testing.T) {
		token, _, err := m.GenerateGuestToken("stay-1", "room-1", "101", time.Minute)
		if err != nil {
			t.Fatalf("generate guest token: %v", err)
		}
		req := httptest.NewRequest(http.MethodGet, "/secure", nil)
		req.Header.Set("Authorization", "Bearer "+token)
		rec := httptest.NewRecorder()
		engine.ServeHTTP(rec, req)
		if rec.Code != http.StatusUnauthorized {
			t.Fatalf("expected 401, got %d", rec.Code)
		}
	})
}

func TestRequireGuestAuth(t *testing.T) {
	m := NewManager("test-secret", time.Hour, time.Hour)

	newEngine := func(checker GuestSessionChecker) *gin.Engine {
		engine := gin.New()
		engine.GET("/guest/me", RequireGuestAuth(m, checker), func(c *gin.Context) {
			claims, ok := GetGuestClaims(c)
			if !ok {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "missing claims"})
				return
			}
			c.JSON(http.StatusOK, gin.H{"stay_id": claims.StayID, "room_number": claims.RoomNumber})
		})
		return engine
	}

	guestToken, _, err := m.GenerateGuestToken("stay-1", "room-1", "101", time.Minute)
	if err != nil {
		t.Fatalf("generate guest token: %v", err)
	}
	staffToken, _, err := m.GenerateStaffToken("user-1", "admin@hotel.test", "admin")
	if err != nil {
		t.Fatalf("generate staff token: %v", err)
	}

	t.Run("active session passes", func(t *testing.T) {
		engine := newEngine(fakeSessionChecker{active: true})
		req := httptest.NewRequest(http.MethodGet, "/guest/me", nil)
		req.Header.Set("Authorization", "Bearer "+guestToken)
		rec := httptest.NewRecorder()
		engine.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("expected 200, got %d: %s", rec.Code, rec.Body.String())
		}
	})

	t.Run("revoked session rejected", func(t *testing.T) {
		engine := newEngine(fakeSessionChecker{active: false})
		req := httptest.NewRequest(http.MethodGet, "/guest/me", nil)
		req.Header.Set("Authorization", "Bearer "+guestToken)
		rec := httptest.NewRecorder()
		engine.ServeHTTP(rec, req)
		if rec.Code != http.StatusUnauthorized {
			t.Fatalf("expected 401, got %d", rec.Code)
		}
	})

	t.Run("staff token rejected", func(t *testing.T) {
		engine := newEngine(fakeSessionChecker{active: true})
		req := httptest.NewRequest(http.MethodGet, "/guest/me", nil)
		req.Header.Set("Authorization", "Bearer "+staffToken)
		rec := httptest.NewRecorder()
		engine.ServeHTTP(rec, req)
		if rec.Code != http.StatusUnauthorized {
			t.Fatalf("expected 401, got %d", rec.Code)
		}
	})

	t.Run("checker error returns 500", func(t *testing.T) {
		engine := newEngine(fakeSessionChecker{err: errors.New("redis down")})
		req := httptest.NewRequest(http.MethodGet, "/guest/me", nil)
		req.Header.Set("Authorization", "Bearer "+guestToken)
		rec := httptest.NewRecorder()
		engine.ServeHTTP(rec, req)
		if rec.Code != http.StatusInternalServerError {
			t.Fatalf("expected 500, got %d", rec.Code)
		}
	})
}
