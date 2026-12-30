package handler

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/redis/go-redis/v9"

	"github.com/abel1494/smart-hotel-hub/backend/internal/auth"
	"github.com/abel1494/smart-hotel-hub/backend/internal/dbgen"
	"github.com/abel1494/smart-hotel-hub/backend/internal/events"
	"github.com/abel1494/smart-hotel-hub/backend/internal/pgconv"
)

type FacilityHandler struct {
	queries *dbgen.Queries
	redis   *redis.Client
	events  *events.Publisher
}

func NewFacilityHandler(queries *dbgen.Queries, rdb *redis.Client, publisher *events.Publisher) *FacilityHandler {
	return &FacilityHandler{queries: queries, redis: rdb, events: publisher}
}

func (h *FacilityHandler) List(c *gin.Context) {
	facilities, err := h.queries.ListFacilities(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to list facilities"})
		return
	}
	if _, isStaff := auth.GetStaffClaims(c); !isStaff {
		out := make([]dbgen.ListFacilitiesRow, 0, len(facilities))
		for _, f := range facilities {
			if f.IsActive {
				out = append(out, f)
			}
		}
		facilities = out
	}
	c.JSON(http.StatusOK, gin.H{"facilities": facilities})
}

func (h *FacilityHandler) ListBookings(c *gin.Context) {
	bookings, err := h.queries.ListFacilityBookings(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to list facility bookings"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"bookings": bookings})
}

type guestBookingResponse struct {
	ID            string     `json:"id"`
	FacilityID    string     `json:"facility_id"`
	FacilityName  string     `json:"facility_name"`
	StayID        string     `json:"stay_id"`
	SlotStart     *time.Time `json:"slot_start"`
	SlotEnd       *time.Time `json:"slot_end"`
	QrPassToken   string     `json:"qr_pass_token"`
	Status        string     `json:"status"`
	CheckedInAt   *time.Time `json:"checked_in_at"`
	FeeAmount     float64    `json:"fee_amount"`
	PaymentStatus string     `json:"payment_status"`
	PaymentMethod *string    `json:"payment_method"`
	PaidAt        *time.Time `json:"paid_at"`
	CreatedAt     *time.Time `json:"created_at"`
}

func (h *FacilityHandler) GuestListBookings(c *gin.Context) {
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
	rows, err := h.queries.ListFacilityBookingsByStayID(c.Request.Context(), stayUUID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to list facility bookings"})
		return
	}
	bookings := make([]guestBookingResponse, 0, len(rows))
	for _, row := range rows {
		bookings = append(bookings, guestBookingResponse{
			ID:            row.ID,
			FacilityID:    row.FacilityID,
			FacilityName:  row.FacilityName,
			StayID:        row.StayID,
			SlotStart:     pgconv.TimestamptzPtr(row.SlotStart),
			SlotEnd:       pgconv.TimestamptzPtr(row.SlotEnd),
			QrPassToken:   row.QrPassToken,
			Status:        row.Status,
			CheckedInAt:   pgconv.TimestamptzPtr(row.CheckedInAt),
			FeeAmount:     row.FeeAmount,
			PaymentStatus: row.PaymentStatus,
			PaymentMethod: row.PaymentMethod,
			PaidAt:        pgconv.TimestamptzPtr(row.PaidAt),
			CreatedAt:     pgconv.TimestamptzPtr(row.CreatedAt),
		})
	}
	c.JSON(http.StatusOK, gin.H{"bookings": bookings})
}

type createFacilityRequest struct {
	Name                string  `json:"name" binding:"required"`
	Description         string  `json:"description"`
	Capacity            int     `json:"capacity" binding:"gte=0"`
	PricePerSlot        float64 `json:"price_per_slot" binding:"gte=0"`
	OpenTime            string  `json:"open_time" binding:"required"`
	CloseTime           string  `json:"close_time" binding:"required"`
	SlotDurationMinutes int     `json:"slot_duration_minutes" binding:"required,gt=0"`
	IsActive            *bool   `json:"is_active"`
}

func (h *FacilityHandler) Create(c *gin.Context) {
	var req createFacilityRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request", "message": err.Error()})
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	if req.Name == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "name is required"})
		return
	}
	openTime, err := pgconv.TimeOfDay(req.OpenTime)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "open_time must be HH:MM or HH:MM:SS"})
		return
	}
	closeTime, err := pgconv.TimeOfDay(req.CloseTime)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "close_time must be HH:MM or HH:MM:SS"})
		return
	}
	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}
	facility, err := h.queries.CreateFacility(c.Request.Context(), dbgen.CreateFacilityParams{
		Name:                req.Name,
		Description:         strings.TrimSpace(req.Description),
		Capacity:            int32(req.Capacity),
		PricePerSlot:        pgconv.Numeric(req.PricePerSlot),
		OpenTime:            openTime,
		CloseTime:           closeTime,
		SlotDurationMinutes: int32(req.SlotDurationMinutes),
		IsActive:            isActive,
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create facility"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"facility": facility})
}

func (h *FacilityHandler) UpdateActive(c *gin.Context) {
	facilityUUID, err := pgconv.UUID(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid facility id"})
		return
	}
	var req struct {
		IsActive *bool `json:"is_active" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request", "message": err.Error()})
		return
	}
	facility, err := h.queries.UpdateFacilityActive(c.Request.Context(), dbgen.UpdateFacilityActiveParams{
		ID:       facilityUUID,
		IsActive: *req.IsActive,
	})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			c.JSON(http.StatusNotFound, gin.H{"error": "facility not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update facility"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"facility": facility})
}

type createBookingRequest struct {
	FacilityID      string `json:"facility_id"`
	SlotStart       string `json:"slot_start"`
	StartTime       string `json:"start_time"`
	DurationMinutes int    `json:"duration_minutes"`
}

func (h *FacilityHandler) CreateBooking(c *gin.Context) {
	claims, ok := auth.GetGuestClaims(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "guest authentication required"})
		return
	}
	var req createBookingRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request", "message": err.Error()})
		return
	}
	facilityUUID, err := pgconv.UUID(req.FacilityID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid facility_id"})
		return
	}
	startRaw := strings.TrimSpace(req.SlotStart)
	if startRaw == "" {
		startRaw = strings.TrimSpace(req.StartTime)
	}
	if startRaw == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "slot_start is required (RFC3339)"})
		return
	}
	slotStart, err := time.Parse(time.RFC3339, startRaw)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "slot_start must be RFC3339 (example: 2026-12-30T10:00:00Z)"})
		return
	}

	ctx := c.Request.Context()
	stayUUID, err := pgconv.UUID(claims.StayID)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid guest session"})
		return
	}
	stay, err := h.queries.GetStayByID(ctx, stayUUID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			c.JSON(http.StatusNotFound, gin.H{"error": "stay not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load stay"})
		return
	}
	if stay.Status != "ACTIVE" {
		c.JSON(http.StatusConflict, gin.H{"error": "stay is not active"})
		return
	}

	facility, err := h.queries.GetFacilityByID(ctx, facilityUUID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			c.JSON(http.StatusNotFound, gin.H{"error": "facility not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load facility"})
		return
	}
	if !facility.IsActive {
		c.JSON(http.StatusConflict, gin.H{"error": "facility is not active"})
		return
	}

	duration := req.DurationMinutes
	if duration <= 0 {
		duration = int(facility.SlotDurationMinutes)
	}
	if duration > 12*60 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "duration_minutes is too large"})
		return
	}
	slotEnd := slotStart.Add(time.Duration(duration) * time.Minute)

	lockToken, err := randomToken(16)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create booking lock"})
		return
	}
	lockKey := fmt.Sprintf("lock:facility:%s", facility.ID)
	locked, err := acquireRedisLock(ctx, h.redis, lockKey, lockToken, 5*time.Second)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to acquire facility lock"})
		return
	}
	if !locked {
		c.JSON(http.StatusConflict, gin.H{"error": "facility is busy, please retry"})
		return
	}
	defer func() {
		releaseCtx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		defer cancel()
		_ = releaseRedisLock(releaseCtx, h.redis, lockKey, lockToken)
	}()

	occupied, err := h.queries.CountOverlappingBookings(ctx, dbgen.CountOverlappingBookingsParams{
		FacilityID: facilityUUID,
		NewStart:   pgconv.Timestamptz(slotStart),
		NewEnd:     pgconv.Timestamptz(slotEnd),
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to check facility availability"})
		return
	}
	if occupied >= facility.Capacity {
		c.JSON(http.StatusConflict, gin.H{
			"error":         "facility slot is full",
			"capacity":      facility.Capacity,
			"booked":        occupied,
			"facility_name": facility.Name,
		})
		return
	}

	qrToken, err := randomToken(24)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to generate QR pass token"})
		return
	}
	booking, err := h.queries.CreateFacilityBooking(ctx, dbgen.CreateFacilityBookingParams{
		FacilityID:  facilityUUID,
		StayID:      stayUUID,
		SlotStart:   pgconv.Timestamptz(slotStart),
		SlotEnd:     pgconv.Timestamptz(slotEnd),
		QrPassToken: qrToken,
		FeeAmount:   pgconv.Numeric(facility.PricePerSlot),
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create booking"})
		return
	}
	publishEvent(ctx, h.events, nil, events.Event{
		Type:   events.TypeFacilityBookingUpdated,
		StayID: booking.StayID,
		RoomID: stay.RoomID,
		Status: booking.Status,
		Data:   booking,
	})
	c.JSON(http.StatusCreated, gin.H{"booking": booking, "facility_name": facility.Name})
}

type verifyQRRequest struct {
	QRPassToken string `json:"qr_pass_token"`
	Token       string `json:"token"`
}

func (h *FacilityHandler) VerifyQR(c *gin.Context) {
	var req verifyQRRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request", "message": err.Error()})
		return
	}
	token := strings.TrimSpace(req.QRPassToken)
	if token == "" {
		token = strings.TrimSpace(req.Token)
	}
	if token == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "qr_pass_token is required"})
		return
	}

	ctx := c.Request.Context()
	booking, err := h.queries.GetFacilityBookingByToken(ctx, token)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			c.JSON(http.StatusNotFound, gin.H{"status": "INVALID", "error": "QR pass not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to verify QR pass"})
		return
	}
	if booking.Status == "CANCELLED" {
		c.JSON(http.StatusOK, gin.H{"status": "CANCELLED", "booking": booking})
		return
	}
	if booking.Status == "USED" {
		c.JSON(http.StatusOK, gin.H{
			"status":        "ALREADY_USED",
			"checked_in_at": pgconv.TimestamptzPtr(booking.CheckedInAt),
			"booking":       booking,
		})
		return
	}
	now := time.Now()
	if now.Before(booking.SlotStart.Time) || !now.Before(booking.SlotEnd.Time) {
		c.JSON(http.StatusOK, gin.H{
			"status":  "EXPIRED",
			"reason":  "outside of the booked slot window",
			"booking": booking,
		})
		return
	}
	bookingUUID, err := pgconv.UUID(booking.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "invalid booking id"})
		return
	}
	used, err := h.queries.MarkFacilityBookingUsed(ctx, bookingUUID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			latest, getErr := h.queries.GetFacilityBookingByToken(ctx, token)
			if getErr == nil && latest.Status == "USED" {
				c.JSON(http.StatusOK, gin.H{
					"status":        "ALREADY_USED",
					"checked_in_at": pgconv.TimestamptzPtr(latest.CheckedInAt),
					"booking":       latest,
				})
				return
			}
			c.JSON(http.StatusConflict, gin.H{"status": "ALREADY_USED", "error": "QR pass is no longer valid"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to mark QR pass as used"})
		return
	}
	booking.Status = used.Status
	booking.CheckedInAt = used.CheckedInAt
	publishEvent(ctx, h.events, nil, events.Event{
		Type:   events.TypeFacilityBookingUpdated,
		StayID: used.StayID,
		Status: used.Status,
		Data:   used,
	})
	c.JSON(http.StatusOK, gin.H{
		"status":        "VALID",
		"checked_in_at": pgconv.TimestamptzPtr(used.CheckedInAt),
		"booking":       booking,
	})
}

func acquireRedisLock(ctx context.Context, rdb *redis.Client, key, token string, ttl time.Duration) (bool, error) {
	ok, err := rdb.SetNX(ctx, key, token, ttl).Result()
	if err != nil {
		return false, err
	}
	if ok {
		return true, nil
	}
	for i := 0; i < 4; i++ {
		select {
		case <-ctx.Done():
			return false, ctx.Err()
		case <-time.After(50 * time.Millisecond):
		}
		ok, err := rdb.SetNX(ctx, key, token, ttl).Result()
		if err != nil {
			return false, err
		}
		if ok {
			return true, nil
		}
	}
	return false, nil
}

var releaseLockScript = redis.NewScript(`
if redis.call("GET", KEYS[1]) == ARGV[1] then
	return redis.call("DEL", KEYS[1])
end
return 0
`)

func releaseRedisLock(ctx context.Context, rdb *redis.Client, key, token string) error {
	return releaseLockScript.Run(ctx, rdb, []string{key}, token).Err()
}

func (h *FacilityHandler) Update(c *gin.Context) {
	facilityUUID, err := pgconv.UUID(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid facility id"})
		return
	}
	var req createFacilityRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request", "message": err.Error()})
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	if req.Name == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "name is required"})
		return
	}
	openTime, err := pgconv.TimeOfDay(req.OpenTime)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "open_time must be HH:MM or HH:MM:SS"})
		return
	}
	closeTime, err := pgconv.TimeOfDay(req.CloseTime)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "close_time must be HH:MM or HH:MM:SS"})
		return
	}
	facility, err := h.queries.UpdateFacility(c.Request.Context(), dbgen.UpdateFacilityParams{
		ID:                  facilityUUID,
		Name:                req.Name,
		Description:         strings.TrimSpace(req.Description),
		Capacity:            int32(req.Capacity),
		PricePerSlot:        pgconv.Numeric(req.PricePerSlot),
		OpenTime:            openTime,
		CloseTime:           closeTime,
		SlotDurationMinutes: int32(req.SlotDurationMinutes),
	})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			c.JSON(http.StatusNotFound, gin.H{"error": "facility not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update facility"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"facility": facility})
}
