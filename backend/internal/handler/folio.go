package handler

import (
	"context"
	"errors"
	"math"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/abel1494/smart-hotel-hub/backend/internal/auth"
	"github.com/abel1494/smart-hotel-hub/backend/internal/dbgen"
	"github.com/abel1494/smart-hotel-hub/backend/internal/pgconv"
)

type folioRoomCharge struct {
	RatePerNight float64 `json:"rate_per_night"`
	Nights       int     `json:"nights"`
	Total        float64 `json:"total"`
	Status       string  `json:"status"`
	Due          float64 `json:"due"`
}

type folioOrderItem struct {
	ID         string  `json:"id"`
	MenuItemID string  `json:"menu_item_id"`
	Name       string  `json:"name"`
	Quantity   int32   `json:"quantity"`
	UnitPrice  float64 `json:"unit_price"`
	Subtotal   float64 `json:"subtotal"`
}

type folioOrder struct {
	ID            string           `json:"id"`
	Type          string           `json:"type"`
	Status        string           `json:"status"`
	Note          string           `json:"note"`
	TotalAmount   float64          `json:"total_amount"`
	PaymentStatus string           `json:"payment_status"`
	PaymentMethod *string          `json:"payment_method"`
	PaidAt        *time.Time       `json:"paid_at"`
	CreatedAt     *time.Time       `json:"created_at"`
	Items         []folioOrderItem `json:"items"`
}

type folioBooking struct {
	ID            string     `json:"id"`
	FacilityID    string     `json:"facility_id"`
	FacilityName  string     `json:"facility_name"`
	QRPassToken   string     `json:"qr_pass_token"`
	Status        string     `json:"status"`
	SlotStart     *time.Time `json:"slot_start"`
	SlotEnd       *time.Time `json:"slot_end"`
	CheckedInAt   *time.Time `json:"checked_in_at"`
	FeeAmount     float64    `json:"fee_amount"`
	PaymentStatus string     `json:"payment_status"`
	PaymentMethod *string    `json:"payment_method"`
	PaidAt        *time.Time `json:"paid_at"`
}

type folioSummary struct {
	StayID             string          `json:"stay_id"`
	RoomID             string          `json:"room_id"`
	RoomNumber         string          `json:"room_number"`
	GuestName          string          `json:"guest_name"`
	RoomPaid           bool            `json:"room_paid"`
	Room               folioRoomCharge `json:"room"`
	Orders             []folioOrder    `json:"orders"`
	FacilityBookings   []folioBooking  `json:"facility_bookings"`
	SubtotalOrders     float64         `json:"subtotal_orders"`
	SubtotalFacilities float64         `json:"subtotal_facilities"`
	OutstandingBalance float64         `json:"outstanding_balance"`
	Currency           string          `json:"currency"`
}

func buildFolio(ctx context.Context, q *dbgen.Queries, stay dbgen.GetStayByIDRow) (*folioSummary, error) {
	stayUUID, err := pgconv.UUID(stay.ID)
	if err != nil {
		return nil, err
	}

	orderRows, err := q.ListOrdersByStayID(ctx, stayUUID)
	if err != nil {
		return nil, err
	}
	bookingRows, err := q.ListFacilityBookingsByStayID(ctx, stayUUID)
	if err != nil {
		return nil, err
	}

	summary := &folioSummary{
		StayID:           stay.ID,
		RoomID:           stay.RoomID,
		RoomNumber:       stay.RoomNumber,
		GuestName:        stay.GuestName,
		RoomPaid:         stay.RoomPaid,
		Orders:           make([]folioOrder, 0),
		FacilityBookings: make([]folioBooking, 0),
		Currency:         "IDR",
	}

	for _, o := range orderRows {
		if strings.EqualFold(o.Status, "CANCELLED") {
			continue
		}
		orderUUID, err := pgconv.UUID(o.ID)
		if err != nil {
			return nil, err
		}
		itemRows, err := q.ListOrderItems(ctx, orderUUID)
		if err != nil {
			return nil, err
		}
		items := make([]folioOrderItem, 0, len(itemRows))
		for _, it := range itemRows {
			items = append(items, folioOrderItem{
				ID:         it.ID,
				MenuItemID: it.MenuItemID,
				Name:       it.Name,
				Quantity:   it.Quantity,
				UnitPrice:  it.UnitPrice,
				Subtotal:   it.Subtotal,
			})
		}
		summary.Orders = append(summary.Orders, folioOrder{
			ID:            o.ID,
			Type:          o.Type,
			Status:        o.Status,
			Note:          o.Note,
			TotalAmount:   o.TotalAmount,
			PaymentStatus: o.PaymentStatus,
			PaymentMethod: o.PaymentMethod,
			PaidAt:        pgconv.TimestamptzPtr(o.PaidAt),
			CreatedAt:     pgconv.TimestamptzPtr(o.CreatedAt),
			Items:         items,
		})
		summary.SubtotalOrders += o.TotalAmount
		if o.PaymentStatus == "UNPAID" {
			summary.OutstandingBalance += o.TotalAmount
		}
	}

	for _, b := range bookingRows {
		if strings.EqualFold(b.Status, "CANCELLED") {
			continue
		}
		summary.FacilityBookings = append(summary.FacilityBookings, folioBooking{
			ID:            b.ID,
			FacilityID:    b.FacilityID,
			FacilityName:  b.FacilityName,
			QRPassToken:   b.QrPassToken,
			Status:        b.Status,
			SlotStart:     pgconv.TimestamptzPtr(b.SlotStart),
			SlotEnd:       pgconv.TimestamptzPtr(b.SlotEnd),
			CheckedInAt:   pgconv.TimestamptzPtr(b.CheckedInAt),
			FeeAmount:     b.FeeAmount,
			PaymentStatus: b.PaymentStatus,
			PaymentMethod: b.PaymentMethod,
			PaidAt:        pgconv.TimestamptzPtr(b.PaidAt),
		})
		summary.SubtotalFacilities += b.FeeAmount
		if b.PaymentStatus == "UNPAID" {
			summary.OutstandingBalance += b.FeeAmount
		}
	}

	nights := int(math.Ceil(stay.ExpectedCheckoutAt.Time.Sub(stay.CheckedInAt.Time).Hours() / 24.0))
	if nights < 1 {
		nights = 1
	}
	roomTotal := stay.RoomRatePerNight * float64(nights)
	roomDue := 0.0
	roomStatus := "UNPAID"
	if stay.RoomPaid {
		roomStatus = "PREPAID"
	} else {
		roomDue = roomTotal
		summary.OutstandingBalance += roomDue
	}
	summary.Room = folioRoomCharge{
		RatePerNight: stay.RoomRatePerNight,
		Nights:       nights,
		Total:        roomTotal,
		Status:       roomStatus,
		Due:          roomDue,
	}

	return summary, nil
}

type FolioHandler struct {
	queries *dbgen.Queries
}

func NewFolioHandler(queries *dbgen.Queries) *FolioHandler {
	return &FolioHandler{queries: queries}
}

func (h *FolioHandler) GuestFolio(c *gin.Context) {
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
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load folio"})
		return
	}
	summary, err := buildFolio(c.Request.Context(), h.queries, stay)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to build folio"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"folio": summary})
}

func (h *FolioHandler) StaffFolio(c *gin.Context) {
	stayUUID, err := pgconv.UUID(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid stay id"})
		return
	}
	stay, err := h.queries.GetStayByID(c.Request.Context(), stayUUID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			c.JSON(http.StatusNotFound, gin.H{"error": "stay not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load folio"})
		return
	}
	summary, err := buildFolio(c.Request.Context(), h.queries, stay)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to build folio"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"folio": summary})
}

func (h *FolioHandler) MarkPaid(c *gin.Context) {
	stayUUID, err := pgconv.UUID(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid stay id"})
		return
	}
	var req struct {
		PaymentMethod string `json:"payment_method"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request", "message": err.Error()})
		return
	}
	method := strings.ToUpper(strings.TrimSpace(req.PaymentMethod))
	if !validPaymentMethod(method) {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":           "invalid payment_method",
			"payment_methods": []string{"CASH", "QRIS", "CARD"},
		})
		return
	}

	stay, err := h.queries.GetStayByID(c.Request.Context(), stayUUID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			c.JSON(http.StatusNotFound, gin.H{"error": "stay not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load folio"})
		return
	}

	before, err := buildFolio(c.Request.Context(), h.queries, stay)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to build folio"})
		return
	}

	if before.OutstandingBalance > 0 {
		if err := markFolioPaid(c.Request.Context(), h.queries, stayUUID, method); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to mark folio paid"})
			return
		}
		if !stay.RoomPaid {
			if err := h.queries.MarkStayRoomPaid(c.Request.Context(), stayUUID); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to mark room paid"})
				return
			}
		}
	}

	refreshed, err := h.queries.GetStayByID(c.Request.Context(), stayUUID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to reload folio"})
		return
	}
	after, err := buildFolio(c.Request.Context(), h.queries, refreshed)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to build folio"})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"amount_paid":    before.OutstandingBalance,
		"payment_method": method,
		"folio":          after,
	})
}

func markFolioPaid(ctx context.Context, q *dbgen.Queries, stayUUID pgtype.UUID, method string) error {
	if _, err := q.MarkStayOrdersPaid(ctx, dbgen.MarkStayOrdersPaidParams{
		StayID:        stayUUID,
		PaymentMethod: &method,
	}); err != nil {
		return err
	}
	if _, err := q.MarkStayFacilityBookingsPaid(ctx, dbgen.MarkStayFacilityBookingsPaidParams{
		StayID:        stayUUID,
		PaymentMethod: &method,
	}); err != nil {
		return err
	}
	return nil
}

func validPaymentMethod(method string) bool {
	switch method {
	case "CASH", "QRIS", "CARD":
		return true
	default:
		return false
	}
}
