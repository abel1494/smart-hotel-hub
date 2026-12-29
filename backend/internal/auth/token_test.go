package auth

import (
	"errors"
	"testing"
	"time"
)

func TestStaffTokenLifecycle(t *testing.T) {
	m := NewManager("test-secret", time.Hour, time.Hour)

	token, expiresAt, err := m.GenerateStaffToken("user-1", "admin@hotel.test", "admin")
	if err != nil {
		t.Fatalf("generate staff token: %v", err)
	}
	if token == "" {
		t.Fatal("expected non-empty token")
	}
	if !expiresAt.After(time.Now()) {
		t.Fatalf("expected future expiry, got %v", expiresAt)
	}

	claims, err := m.ParseStaffToken(token)
	if err != nil {
		t.Fatalf("parse staff token: %v", err)
	}
	if claims.UserID != "user-1" || claims.Email != "admin@hotel.test" || claims.Role != "admin" {
		t.Fatalf("unexpected claims: %+v", claims)
	}
	if claims.TokenType != StaffTokenType {
		t.Fatalf("expected staff token type, got %q", claims.TokenType)
	}
}

func TestGuestTokenLifecycle(t *testing.T) {
	m := NewManager("test-secret", time.Hour, 12*time.Hour)

	token, _, err := m.GenerateGuestToken("stay-1", "room-1", "101", time.Hour)
	if err != nil {
		t.Fatalf("generate guest token: %v", err)
	}

	claims, err := m.ParseGuestToken(token)
	if err != nil {
		t.Fatalf("parse guest token: %v", err)
	}
	if claims.StayID != "stay-1" || claims.RoomID != "room-1" || claims.RoomNumber != "101" {
		t.Fatalf("unexpected guest claims: %+v", claims)
	}
}

func TestGuestTokenTTLIsCapped(t *testing.T) {
	m := NewManager("test-secret", time.Hour, 30*time.Minute)

	_, expiresAt, err := m.GenerateGuestToken("stay-1", "room-1", "101", 5*time.Hour)
	if err != nil {
		t.Fatalf("generate guest token: %v", err)
	}
	if remaining := time.Until(expiresAt); remaining > 31*time.Minute {
		t.Fatalf("expected ttl capped to ~30m, got %v", remaining)
	}
}

func TestParseRejectsWrongTokenTypeAndSecret(t *testing.T) {
	m := NewManager("test-secret", time.Hour, time.Hour)

	staffToken, _, err := m.GenerateStaffToken("user-1", "admin@hotel.test", "admin")
	if err != nil {
		t.Fatalf("generate staff token: %v", err)
	}
	if _, err := m.ParseGuestToken(staffToken); !errors.Is(err, ErrInvalidToken) {
		t.Fatalf("expected ErrInvalidToken when parsing staff token as guest, got %v", err)
	}

	guestToken, _, err := m.GenerateGuestToken("stay-1", "room-1", "101", time.Minute)
	if err != nil {
		t.Fatalf("generate guest token: %v", err)
	}
	if _, err := m.ParseStaffToken(guestToken); !errors.Is(err, ErrInvalidToken) {
		t.Fatalf("expected ErrInvalidToken when parsing guest token as staff, got %v", err)
	}

	other := NewManager("other-secret", time.Hour, time.Hour)
	if _, err := other.ParseStaffToken(staffToken); !errors.Is(err, ErrInvalidToken) {
		t.Fatalf("expected ErrInvalidToken with wrong secret, got %v", err)
	}
}

func TestParseRejectsExpiredToken(t *testing.T) {
	m := NewManager("test-secret", -time.Minute, time.Hour)

	token, _, err := m.GenerateStaffToken("user-1", "admin@hotel.test", "admin")
	if err != nil {
		t.Fatalf("generate expired token: %v", err)
	}
	if _, err := m.ParseStaffToken(token); !errors.Is(err, ErrExpiredToken) {
		t.Fatalf("expected ErrExpiredToken, got %v", err)
	}
}

func TestPasswordHashAndCompare(t *testing.T) {
	hash, err := HashPassword("password123")
	if err != nil {
		t.Fatalf("hash password: %v", err)
	}
	if hash == "password123" {
		t.Fatal("password must not be stored in plaintext")
	}
	if err := ComparePassword(hash, "password123"); err != nil {
		t.Fatalf("expected password match: %v", err)
	}
	if err := ComparePassword(hash, "wrong-password"); err == nil {
		t.Fatal("expected mismatch for wrong password")
	}
}
