package guest

import (
	"context"
	"errors"
	"regexp"
	"testing"
	"time"

	"github.com/alicebob/miniredis/v2"
	"github.com/redis/go-redis/v9"
)

func newTestService(t *testing.T) (*Service, *miniredis.Miniredis) {
	t.Helper()
	mr := miniredis.RunT(t)
	rdb := redis.NewClient(&redis.Options{Addr: mr.Addr()})
	t.Cleanup(func() { _ = rdb.Close() })
	return NewService(rdb), mr
}

func TestGeneratePIN(t *testing.T) {
	pattern := regexp.MustCompile(`^\d{6}$`)
	seen := make(map[string]struct{})
	for i := 0; i < 100; i++ {
		pin, err := GeneratePIN()
		if err != nil {
			t.Fatalf("generate pin: %v", err)
		}
		if !pattern.MatchString(pin) {
			t.Fatalf("pin %q is not 6 digits", pin)
		}
		seen[pin] = struct{}{}
	}
	if len(seen) < 2 {
		t.Fatal("expected PINs to vary across generations")
	}
}

func TestCreateVerifyAndRevokeSession(t *testing.T) {
	svc, _ := newTestService(t)
	ctx := context.Background()

	pin, err := svc.CreateSession(ctx, "stay-1", "room-1", "101", time.Now().Add(time.Hour))
	if err != nil {
		t.Fatalf("create session: %v", err)
	}

	session, ttl, err := svc.VerifyPIN(ctx, "room-1", pin)
	if err != nil {
		t.Fatalf("verify pin: %v", err)
	}
	if session.StayID != "stay-1" || session.RoomNumber != "101" {
		t.Fatalf("unexpected session: %+v", session)
	}
	if ttl <= 0 || ttl > time.Hour {
		t.Fatalf("unexpected ttl: %v", ttl)
	}

	if _, _, err := svc.VerifyPIN(ctx, "room-1", "000000"); !errors.Is(err, ErrInvalidPIN) {
		t.Fatalf("expected ErrInvalidPIN, got %v", err)
	}

	active, err := svc.IsActive(ctx, "room-1", "stay-1")
	if err != nil || !active {
		t.Fatalf("expected active session, got active=%v err=%v", active, err)
	}
	active, err = svc.IsActive(ctx, "room-1", "stay-other")
	if err != nil || active {
		t.Fatalf("expected inactive for different stay, got active=%v err=%v", active, err)
	}

	if err := svc.RevokeSession(ctx, "room-1"); err != nil {
		t.Fatalf("revoke session: %v", err)
	}
	if _, _, err := svc.VerifyPIN(ctx, "room-1", pin); !errors.Is(err, ErrSessionNotFound) {
		t.Fatalf("expected ErrSessionNotFound after revoke, got %v", err)
	}
	active, err = svc.IsActive(ctx, "room-1", "stay-1")
	if err != nil || active {
		t.Fatalf("expected inactive after revoke, got active=%v err=%v", active, err)
	}
}

func TestSessionExpiresWithTTL(t *testing.T) {
	svc, mr := newTestService(t)
	ctx := context.Background()

	pin, err := svc.CreateSession(ctx, "stay-1", "room-1", "101", time.Now().Add(10*time.Minute))
	if err != nil {
		t.Fatalf("create session: %v", err)
	}

	mr.FastForward(11 * time.Minute)

	if _, _, err := svc.VerifyPIN(ctx, "room-1", pin); !errors.Is(err, ErrSessionNotFound) {
		t.Fatalf("expected expired session, got %v", err)
	}
}

func TestCreateSessionRejectsPastCheckout(t *testing.T) {
	svc, _ := newTestService(t)
	if _, err := svc.CreateSession(context.Background(), "stay-1", "room-1", "101", time.Now().Add(-time.Minute)); err == nil {
		t.Fatal("expected error for past checkout time")
	}
}
