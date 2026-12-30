package handler

import (
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"

	"github.com/abel1494/smart-hotel-hub/backend/internal/auth"
	"github.com/abel1494/smart-hotel-hub/backend/internal/dbgen"
	"github.com/abel1494/smart-hotel-hub/backend/internal/guest"
	"github.com/abel1494/smart-hotel-hub/backend/internal/pgconv"
)

type GuestHandler struct {
	queries  *dbgen.Queries
	sessions *guest.Service
	auth     *auth.Manager
	guestTTL time.Duration
}

func NewGuestHandler(queries *dbgen.Queries, sessions *guest.Service, manager *auth.Manager, guestTTL time.Duration) *GuestHandler {
	return &GuestHandler{queries: queries, sessions: sessions, auth: manager, guestTTL: guestTTL}
}

type verifyPINRequest struct {
	RoomNumber string `json:"room_number" binding:"required"`
	PIN        string `json:"pin" binding:"required,len=6,numeric"`
}

func (h *GuestHandler) VerifyPIN(c *gin.Context) {
	var req verifyPINRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request", "message": err.Error()})
		return
	}

	roomNumber := strings.TrimSpace(req.RoomNumber)
	room, err := h.queries.GetRoomByNumber(c.Request.Context(), roomNumber)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			c.JSON(http.StatusNotFound, gin.H{"error": "room not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "internal server error"})
		return
	}

	session, ttl, err := h.sessions.VerifyPIN(c.Request.Context(), room.ID, req.PIN)
	if err != nil {
		switch {
		case errors.Is(err, guest.ErrSessionNotFound):
			c.JSON(http.StatusNotFound, gin.H{"error": "no active guest session for this room"})
		case errors.Is(err, guest.ErrInvalidPIN):
			c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid PIN"})
		default:
			c.JSON(http.StatusInternalServerError, gin.H{"error": "internal server error"})
		}
		return
	}

	if h.guestTTL > 0 && ttl > h.guestTTL {
		ttl = h.guestTTL
	}
	token, expiresAt, err := h.auth.GenerateGuestToken(session.StayID, session.RoomID, session.RoomNumber, ttl)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to issue guest token"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"token":       token,
		"token_type":  "Bearer",
		"expires_at":  expiresAt.UTC().Format(time.RFC3339),
		"stay_id":     session.StayID,
		"room_id":     session.RoomID,
		"room_number": session.RoomNumber,
	})
}

func (h *GuestHandler) Me(c *gin.Context) {
	claims, ok := auth.GetGuestClaims(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "guest authentication required"})
		return
	}
	stayUUID, err := pgconv.UUID(claims.StayID)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid guest session"})
		return
	}
	stay, err := h.queries.GetStayByID(c.Request.Context(), stayUUID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			c.JSON(http.StatusNotFound, gin.H{"error": "stay not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load guest stay"})
		return
	}
	body := gin.H{
		"stay_id":              claims.StayID,
		"room_id":              claims.RoomID,
		"room_number":          stay.RoomNumber,
		"guest_name":           stay.GuestName,
		"guest_email":          stay.GuestEmail,
		"status":               stay.Status,
		"checked_in_at":        pgconv.TimestamptzPtr(stay.CheckedInAt),
		"expected_checkout_at": pgconv.TimestamptzPtr(stay.ExpectedCheckoutAt),
		"room_paid":            stay.RoomPaid,
	}
	if claims.ExpiresAt != nil {
		body["expires_at"] = claims.ExpiresAt.Time.UTC().Format(time.RFC3339)
	}
	c.JSON(http.StatusOK, body)
}
