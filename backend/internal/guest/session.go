package guest

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"fmt"
	"math/big"
	"time"

	"github.com/redis/go-redis/v9"
)

const sessionKeyPrefix = "session:"

var (
	ErrSessionNotFound = errors.New("guest session not found")
	ErrInvalidPIN      = errors.New("invalid PIN")
)

type Session struct {
	StayID     string `json:"stay_id"`
	RoomID     string `json:"room_id"`
	RoomNumber string `json:"room_number"`
	PIN        string `json:"pin"`
}

type Service struct {
	rdb *redis.Client
}

func NewService(rdb *redis.Client) *Service {
	return &Service{rdb: rdb}
}

func GeneratePIN() (string, error) {
	n, err := rand.Int(rand.Reader, big.NewInt(1_000_000))
	if err != nil {
		return "", fmt.Errorf("generate pin: %w", err)
	}
	return fmt.Sprintf("%06d", n.Int64()), nil
}

func (s *Service) CreateSession(ctx context.Context, stayID, roomID, roomNumber string, expectedCheckout time.Time) (string, error) {
	ttl := time.Until(expectedCheckout)
	if ttl <= 0 {
		return "", fmt.Errorf("cannot create session: stay expiry is in the past")
	}
	pin, err := GeneratePIN()
	if err != nil {
		return "", err
	}
	session := Session{StayID: stayID, RoomID: roomID, RoomNumber: roomNumber, PIN: pin}
	if err := s.SaveSession(ctx, session, ttl); err != nil {
		return "", err
	}
	return pin, nil
}

func (s *Service) SaveSession(ctx context.Context, session Session, ttl time.Duration) error {
	if ttl <= 0 {
		return fmt.Errorf("invalid session ttl")
	}
	payload, err := json.Marshal(session)
	if err != nil {
		return fmt.Errorf("marshal session: %w", err)
	}
	if err := s.rdb.Set(ctx, s.key(session.RoomID), payload, ttl).Err(); err != nil {
		return fmt.Errorf("save guest session: %w", err)
	}
	return nil
}

func (s *Service) GetSession(ctx context.Context, roomID string) (*Session, error) {
	raw, err := s.rdb.Get(ctx, s.key(roomID)).Bytes()
	if errors.Is(err, redis.Nil) {
		return nil, ErrSessionNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("get guest session: %w", err)
	}
	var session Session
	if err := json.Unmarshal(raw, &session); err != nil {
		return nil, fmt.Errorf("decode guest session: %w", err)
	}
	return &session, nil
}

func (s *Service) VerifyPIN(ctx context.Context, roomID, pin string) (*Session, time.Duration, error) {
	session, err := s.GetSession(ctx, roomID)
	if err != nil {
		return nil, 0, err
	}
	if subtle.ConstantTimeCompare([]byte(session.PIN), []byte(pin)) != 1 {
		return nil, 0, ErrInvalidPIN
	}
	ttl, err := s.rdb.TTL(ctx, s.key(roomID)).Result()
	if err != nil {
		return nil, 0, fmt.Errorf("get session ttl: %w", err)
	}
	if ttl <= 0 {
		return nil, 0, ErrSessionNotFound
	}
	return session, ttl, nil
}

func (s *Service) RevokeSession(ctx context.Context, roomID string) error {
	if err := s.rdb.Del(ctx, s.key(roomID)).Err(); err != nil {
		return fmt.Errorf("revoke guest session: %w", err)
	}
	return nil
}

func (s *Service) IsActive(ctx context.Context, roomID, stayID string) (bool, error) {
	session, err := s.GetSession(ctx, roomID)
	if errors.Is(err, ErrSessionNotFound) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	return session.StayID == stayID, nil
}

func (s *Service) key(roomID string) string {
	return sessionKeyPrefix + roomID
}
