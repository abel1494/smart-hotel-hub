package auth

import (
	"errors"
	"fmt"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

const (
	StaffTokenType = "staff"
	GuestTokenType = "guest"
	tokenIssuer    = "smart-hotel-hub"
)

var (
	ErrInvalidToken = errors.New("invalid token")
	ErrExpiredToken = errors.New("token expired")
)

type StaffClaims struct {
	UserID    string `json:"user_id"`
	Email     string `json:"email"`
	Role      string `json:"role"`
	TokenType string `json:"token_type"`
	jwt.RegisteredClaims
}

type GuestClaims struct {
	StayID     string `json:"stay_id"`
	RoomID     string `json:"room_id"`
	RoomNumber string `json:"room_number"`
	TokenType  string `json:"token_type"`
	jwt.RegisteredClaims
}

type Manager struct {
	secret   []byte
	staffTTL time.Duration
	guestTTL time.Duration
}

func NewManager(secret string, staffTTL, guestTTL time.Duration) *Manager {
	return &Manager{secret: []byte(secret), staffTTL: staffTTL, guestTTL: guestTTL}
}

func (m *Manager) GenerateStaffToken(userID, email, role string) (string, time.Time, error) {
	now := time.Now()
	expiresAt := now.Add(m.staffTTL)
	claims := StaffClaims{
		UserID:    userID,
		Email:     email,
		Role:      role,
		TokenType: StaffTokenType,
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:   userID,
			Issuer:    tokenIssuer,
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(expiresAt),
		},
	}
	token, err := m.sign(claims)
	if err != nil {
		return "", time.Time{}, err
	}
	return token, expiresAt, nil
}

func (m *Manager) GenerateGuestToken(stayID, roomID, roomNumber string, ttl time.Duration) (string, time.Time, error) {
	if ttl <= 0 {
		return "", time.Time{}, fmt.Errorf("guest token ttl must be positive")
	}
	if m.guestTTL > 0 && ttl > m.guestTTL {
		ttl = m.guestTTL
	}
	now := time.Now()
	expiresAt := now.Add(ttl)
	claims := GuestClaims{
		StayID:     stayID,
		RoomID:     roomID,
		RoomNumber: roomNumber,
		TokenType:  GuestTokenType,
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:   stayID,
			Issuer:    tokenIssuer,
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(expiresAt),
		},
	}
	token, err := m.sign(claims)
	if err != nil {
		return "", time.Time{}, err
	}
	return token, expiresAt, nil
}

func (m *Manager) ParseStaffToken(tokenString string) (*StaffClaims, error) {
	claims := &StaffClaims{}
	if err := m.parse(tokenString, claims); err != nil {
		return nil, err
	}
	if claims.TokenType != StaffTokenType || claims.UserID == "" || claims.Email == "" || claims.Role == "" {
		return nil, ErrInvalidToken
	}
	return claims, nil
}

func (m *Manager) ParseGuestToken(tokenString string) (*GuestClaims, error) {
	claims := &GuestClaims{}
	if err := m.parse(tokenString, claims); err != nil {
		return nil, err
	}
	if claims.TokenType != GuestTokenType || claims.StayID == "" || claims.RoomID == "" || claims.RoomNumber == "" {
		return nil, ErrInvalidToken
	}
	return claims, nil
}

func (m *Manager) sign(claims jwt.Claims) (string, error) {
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	signed, err := token.SignedString(m.secret)
	if err != nil {
		return "", fmt.Errorf("sign token: %w", err)
	}
	return signed, nil
}

func (m *Manager) parse(tokenString string, claims jwt.Claims) error {
	token, err := jwt.ParseWithClaims(
		tokenString,
		claims,
		func(t *jwt.Token) (any, error) {
			if t.Method.Alg() != jwt.SigningMethodHS256.Alg() {
				return nil, fmt.Errorf("unexpected signing method: %s", t.Method.Alg())
			}
			return m.secret, nil
		},
		jwt.WithValidMethods([]string{jwt.SigningMethodHS256.Alg()}),
		jwt.WithExpirationRequired(),
		jwt.WithIssuer(tokenIssuer),
	)
	if err != nil {
		if errors.Is(err, jwt.ErrTokenExpired) {
			return ErrExpiredToken
		}
		return fmt.Errorf("%w: %v", ErrInvalidToken, err)
	}
	if !token.Valid {
		return ErrInvalidToken
	}
	return nil
}
