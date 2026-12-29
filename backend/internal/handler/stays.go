package handler

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/abel1494/smart-hotel-hub/backend/internal/auth"
	"github.com/abel1494/smart-hotel-hub/backend/internal/dbgen"
	"github.com/abel1494/smart-hotel-hub/backend/internal/events"
	"github.com/abel1494/smart-hotel-hub/backend/internal/guest"
	"github.com/abel1494/smart-hotel-hub/backend/internal/mailer"
	"github.com/abel1494/smart-hotel-hub/backend/internal/pgconv"
	"github.com/abel1494/smart-hotel-hub/backend/internal/realtime"
)

type StayHandler struct {
	pool    *pgxpool.Pool
	queries *dbgen.Queries
	guest   *guest.Service
	mailer  *mailer.Mailer
	logger  *slog.Logger
	events  *events.Publisher
	hub     *realtime.Hub
}

func NewStayHandler(pool *pgxpool.Pool, queries *dbgen.Queries, guestSvc *guest.Service, m *mailer.Mailer, logger *slog.Logger, publisher *events.Publisher, hub *realtime.Hub) *StayHandler {
	return &StayHandler{pool: pool, queries: queries, guest: guestSvc, mailer: m, logger: logger, events: publisher, hub: hub}
}

func (h *StayHandler) ListActive(c *gin.Context) {
	stays, err := h.queries.ListActiveStays(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to list active stays"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"stays": stays})
}

type checkInRequest struct {
	RoomID             string `json:"room_id" binding:"required"`
	GuestName          string `json:"guest_name" binding:"required"`
	GuestEmail         string `json:"guest_email" binding:"required,email"`
	ExpectedCheckoutAt string `json:"expected_checkout_at" binding:"required"`
	RoomPaid           *bool  `json:"room_paid"`
}

func (h *StayHandler) CheckIn(c *gin.Context) {
	var req checkInRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request", "message": err.Error()})
		return
	}
	req.GuestName = strings.TrimSpace(req.GuestName)
	if req.GuestName == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "guest_name is required"})
		return
	}
	roomUUID, err := pgconv.UUID(req.RoomID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid room_id"})
		return
	}
	checkoutAt, err := time.Parse(time.RFC3339, req.ExpectedCheckoutAt)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "expected_checkout_at must be RFC3339 (example: 2026-12-30T12:00:00Z)"})
		return
	}
	if !checkoutAt.After(time.Now()) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "expected_checkout_at must be in the future"})
		return
	}
	roomPaid := true
	if req.RoomPaid != nil {
		roomPaid = *req.RoomPaid
	}

	ctx := c.Request.Context()
	tx, err := h.pool.Begin(ctx)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to start transaction"})
		return
	}
	defer func() { _ = tx.Rollback(ctx) }()
	qtx := h.queries.WithTx(tx)

	room, err := qtx.GetRoomByID(ctx, roomUUID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			c.JSON(http.StatusNotFound, gin.H{"error": "room not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load room"})
		return
	}
	if room.Status != "VACANT" && room.Status != "AVAILABLE" {
		c.JSON(http.StatusConflict, gin.H{
			"error":  "room is not available for check-in",
			"status": room.Status,
		})
		return
	}
	if _, err := qtx.GetActiveStayByRoomID(ctx, roomUUID); err == nil {
		c.JSON(http.StatusConflict, gin.H{"error": "room already has an active stay"})
		return
	} else if !errors.Is(err, pgx.ErrNoRows) {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to check active stay"})
		return
	}

	pin, err := guest.GeneratePIN()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to generate PIN"})
		return
	}
	pinHash, err := auth.HashPassword(pin)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to hash PIN"})
		return
	}
	sessionToken, err := randomToken(32)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to generate session token"})
		return
	}

	stay, err := qtx.CreateStay(ctx, dbgen.CreateStayParams{
		RoomID:             roomUUID,
		GuestName:          req.GuestName,
		GuestEmail:         strings.ToLower(strings.TrimSpace(req.GuestEmail)),
		SessionToken:       sessionToken,
		PinHash:            pinHash,
		ExpectedCheckoutAt: pgconv.Timestamptz(checkoutAt),
		RoomPaid:           roomPaid,
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create stay"})
		return
	}

	ttl := time.Until(checkoutAt)
	if ttl <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "expected_checkout_at must be in the future"})
		return
	}
	if err := h.guest.SaveSession(ctx, guest.Session{
		StayID:     stay.ID,
		RoomID:     stay.RoomID,
		RoomNumber: room.RoomNumber,
		PIN:        pin,
	}, ttl); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to store guest session in Redis"})
		return
	}

	roomAfter, err := qtx.UpdateRoomStatus(ctx, dbgen.UpdateRoomStatusParams{
		ID:     roomUUID,
		Status: "OCCUPIED",
	})
	if err != nil {
		_ = h.guest.RevokeSession(ctx, stay.RoomID)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update room status"})
		return
	}
	if err := tx.Commit(ctx); err != nil {
		_ = h.guest.RevokeSession(ctx, stay.RoomID)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to commit check-in"})
		return
	}
	publishEvent(ctx, h.events, h.logger, events.Event{
		Type:   events.TypeRoomStatusUpdated,
		StayID: stay.ID,
		RoomID: roomAfter.ID,
		Status: roomAfter.Status,
		Data:   roomAfter,
	})

	emailSent := false
	if h.mailer != nil {
		mailCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		if err := h.mailer.SendGuestPIN(mailCtx, stay.GuestEmail, stay.GuestName, room.RoomNumber, pin, checkoutAt); err != nil {
			if h.logger != nil {
				h.logger.Error("failed to send guest PIN email", "stay_id", stay.ID, "error", err)
			}
		} else {
			emailSent = true
		}
	}

	c.JSON(http.StatusCreated, gin.H{
		"stay":           stay,
		"room":           roomAfter,
		"email_sent":     emailSent,
		"pin_expires_at": checkoutAt.UTC().Format(time.RFC3339),
	})
}

type checkOutRequest struct {
	Force         bool   `json:"force"`
	PaymentMethod string `json:"payment_method"`
}

func (h *StayHandler) CheckOut(c *gin.Context) {
	stayUUID, err := pgconv.UUID(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid stay id"})
		return
	}
	var req checkOutRequest
	if c.Request.Body != nil {
		if err := c.ShouldBindJSON(&req); err != nil && !errors.Is(err, io.EOF) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request", "message": err.Error()})
			return
		}
	}
	if strings.EqualFold(c.Query("force"), "true") {
		req.Force = true
	}
	method := strings.ToUpper(strings.TrimSpace(req.PaymentMethod))
	if method != "" && !validPaymentMethod(method) {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":           "invalid payment_method",
			"payment_methods": []string{"CASH", "QRIS", "CARD"},
		})
		return
	}

	ctx := c.Request.Context()
	tx, err := h.pool.Begin(ctx)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to start transaction"})
		return
	}
	defer func() { _ = tx.Rollback(ctx) }()
	qtx := h.queries.WithTx(tx)

	stay, err := qtx.GetStayByID(ctx, stayUUID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			c.JSON(http.StatusNotFound, gin.H{"error": "stay not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load stay"})
		return
	}
	if stay.Status != "ACTIVE" {
		c.JSON(http.StatusConflict, gin.H{"error": "stay is not active", "status": stay.Status})
		return
	}

	activeOrders, err := qtx.ListActiveOrdersForStay(ctx, stayUUID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to check active orders"})
		return
	}
	if len(activeOrders) > 0 && !req.Force {
		c.JSON(http.StatusConflict, gin.H{
			"error":         "stay has active orders",
			"hint":          "retry with force: true to cancel active orders automatically",
			"active_orders": activeOrders,
		})
		return
	}

	cancelled := []dbgen.CancelActiveOrdersForStayRow{}
	if len(activeOrders) > 0 && req.Force {
		cancelled, err = qtx.CancelActiveOrdersForStay(ctx, stayUUID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to cancel active orders"})
			return
		}
	}

	folio, err := buildFolio(ctx, qtx, stay)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to build folio"})
		return
	}

	paymentMade := false
	if folio.OutstandingBalance > 0 {
		if method == "" {
			c.JSON(http.StatusPaymentRequired, gin.H{
				"error":           "outstanding folio balance",
				"amount_due":      folio.OutstandingBalance,
				"payment_methods": []string{"CASH", "QRIS", "CARD"},
				"hint":            "retry with payment_method to settle the folio",
				"folio":           folio,
			})
			return
		}
		if err := markFolioPaid(ctx, qtx, stayUUID, method); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to settle folio"})
			return
		}
		if !stay.RoomPaid {
			if err := qtx.MarkStayRoomPaid(ctx, stayUUID); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to settle room charge"})
				return
			}
		}
		paymentMade = true
	}

	checkedOut, err := qtx.MarkStayCheckedOut(ctx, stayUUID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to check out stay"})
		return
	}
	roomUUID, err := pgconv.UUID(stay.RoomID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "invalid room id on stay"})
		return
	}
	roomAfter, err := qtx.UpdateRoomStatus(ctx, dbgen.UpdateRoomStatusParams{
		ID:     roomUUID,
		Status: "CLEANING",
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update room status"})
		return
	}
	if err := tx.Commit(ctx); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to commit check-out"})
		return
	}
	publishEvent(ctx, h.events, h.logger, events.Event{
		Type:   events.TypeRoomStatusUpdated,
		StayID: stay.ID,
		RoomID: roomAfter.ID,
		Status: roomAfter.Status,
		Data:   roomAfter,
	})
	for _, cancelledOrder := range cancelled {
		publishEvent(ctx, h.events, h.logger, events.Event{
			Type:   events.TypeOrderStatusUpdated,
			StayID: stay.ID,
			RoomID: cancelledOrder.RoomID,
			Status: cancelledOrder.Status,
			Data: gin.H{
				"order": gin.H{
					"id":             cancelledOrder.ID,
					"stay_id":        stay.ID,
					"room_id":        cancelledOrder.RoomID,
					"type":           cancelledOrder.Type,
					"status":         cancelledOrder.Status,
					"note":           cancelledOrder.Note,
					"total_amount":   cancelledOrder.TotalAmount,
					"payment_status": cancelledOrder.PaymentStatus,
					"created_at":     pgconv.TimestamptzPtr(cancelledOrder.CreatedAt),
				},
				"reason": "stay checked out",
			},
		})
	}
	if h.hub != nil {
		h.hub.DisconnectGuest(stay.ID)
	}

	sessionRevoked := true
	if err := h.guest.RevokeSession(ctx, stay.RoomID); err != nil {
		sessionRevoked = false
		if h.logger != nil {
			h.logger.Error("failed to revoke guest session", "stay_id", stay.ID, "error", err)
		}
	}

	resp := gin.H{
		"stay":               checkedOut,
		"room":               roomAfter,
		"cancelled_orders":   cancelled,
		"session_revoked":    sessionRevoked,
		"outstanding_before": folio.OutstandingBalance,
	}
	if paymentMade {
		resp["payment"] = gin.H{
			"method":      method,
			"amount_paid": folio.OutstandingBalance,
		}
	}
	c.JSON(http.StatusOK, resp)
}
