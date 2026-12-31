package handler

import (
	"context"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/abel1494/smart-hotel-hub/backend/internal/auth"
	"github.com/abel1494/smart-hotel-hub/backend/internal/dbgen"
	"github.com/abel1494/smart-hotel-hub/backend/internal/events"
	"github.com/abel1494/smart-hotel-hub/backend/internal/pgconv"
)

var validOrderStatuses = map[string]struct{}{
	"PENDING":    {},
	"COOKING":    {},
	"READY":      {},
	"ON_THE_WAY": {},
	"DELIVERED":  {},
	"DONE":       {},
	"CANCELLED":  {},
}

var allOrderStatuses = []string{"PENDING", "COOKING", "READY", "ON_THE_WAY", "DELIVERED", "DONE", "CANCELLED"}

type OrderHandler struct {
	pool    *pgxpool.Pool
	queries *dbgen.Queries
	events  *events.Publisher
}

func NewOrderHandler(pool *pgxpool.Pool, queries *dbgen.Queries, publisher *events.Publisher) *OrderHandler {
	return &OrderHandler{pool: pool, queries: queries, events: publisher}
}

type orderItemInput struct {
	MenuItemID string `json:"menu_item_id"`
	Quantity   int    `json:"quantity"`
}

type createOrderRequest struct {
	Items []orderItemInput `json:"items"`
	Note  string           `json:"note"`
}

type orderItemResponse struct {
	ID         string  `json:"id"`
	MenuItemID string  `json:"menu_item_id"`
	Name       string  `json:"name"`
	Quantity   int32   `json:"quantity"`
	UnitPrice  float64 `json:"unit_price"`
	Subtotal   float64 `json:"subtotal"`
}

type orderDetail struct {
	ID            string              `json:"id"`
	StayID        string              `json:"stay_id"`
	RoomID        string              `json:"room_id"`
	RoomNumber    string              `json:"room_number"`
	GuestName     string              `json:"guest_name"`
	Type          string              `json:"type"`
	Status        string              `json:"status"`
	Note          string              `json:"note"`
	TotalAmount   float64             `json:"total_amount"`
	PaymentStatus string              `json:"payment_status"`
	PaymentMethod *string             `json:"payment_method"`
	PaidAt        *time.Time          `json:"paid_at"`
	CreatedAt     *time.Time          `json:"created_at"`
	UpdatedAt     *time.Time          `json:"updated_at"`
	Items         []orderItemResponse `json:"items"`
}

func loadOrderDetail(ctx context.Context, q *dbgen.Queries, orderID string) (*orderDetail, error) {
	orderUUID, err := pgconv.UUID(orderID)
	if err != nil {
		return nil, err
	}
	row, err := q.GetOrderByID(ctx, orderUUID)
	if err != nil {
		return nil, err
	}
	itemRows, err := q.ListOrderItems(ctx, orderUUID)
	if err != nil {
		return nil, err
	}
	items := make([]orderItemResponse, 0, len(itemRows))
	for _, it := range itemRows {
		items = append(items, orderItemResponse{
			ID:         it.ID,
			MenuItemID: it.MenuItemID,
			Name:       it.Name,
			Quantity:   it.Quantity,
			UnitPrice:  it.UnitPrice,
			Subtotal:   it.Subtotal,
		})
	}
	return &orderDetail{
		ID:            row.ID,
		StayID:        row.StayID,
		RoomID:        row.RoomID,
		RoomNumber:    row.RoomNumber,
		GuestName:     row.GuestName,
		Type:          row.Type,
		Status:        row.Status,
		Note:          row.Note,
		TotalAmount:   row.TotalAmount,
		PaymentStatus: row.PaymentStatus,
		PaymentMethod: row.PaymentMethod,
		PaidAt:        pgconv.TimestamptzPtr(row.PaidAt),
		CreatedAt:     pgconv.TimestamptzPtr(row.CreatedAt),
		UpdatedAt:     pgconv.TimestamptzPtr(row.UpdatedAt),
		Items:         items,
	}, nil
}

func (h *OrderHandler) Create(c *gin.Context) {
	claims, ok := auth.GetGuestClaims(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "guest authentication required"})
		return
	}
	var req createOrderRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request", "message": err.Error()})
		return
	}
	if len(req.Items) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "items must contain at least one menu item"})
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
		c.JSON(http.StatusConflict, gin.H{"error": "stay is not active", "status": stay.Status})
		return
	}

	orderCutoff := stay.ExpectedCheckoutAt.Time.Add(-time.Hour)
	if !time.Now().Before(orderCutoff) {
		c.JSON(http.StatusUnprocessableEntity, gin.H{
			"error":                "order window closed",
			"message":              "Orders can no longer be placed within 1 hour of the scheduled check-out time.",
			"expected_checkout_at": stay.ExpectedCheckoutAt.Time.UTC().Format(time.RFC3339),
			"order_cutoff_at":      orderCutoff.UTC().Format(time.RFC3339),
		})
		return
	}

	type lineItem struct {
		menuUUID  string
		name      string
		quantity  int32
		unitPrice float64
		subtotal  float64
	}

	tx, err := h.pool.Begin(ctx)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to start transaction"})
		return
	}
	defer func() { _ = tx.Rollback(ctx) }()
	qtx := h.queries.WithTx(tx)

	lines := make([]lineItem, 0, len(req.Items))
	total := 0.0
	hasAmenities := false
	hasKitchenItems := false
	for _, item := range req.Items {
		if strings.TrimSpace(item.MenuItemID) == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "menu_item_id is required for every item"})
			return
		}
		if item.Quantity <= 0 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "quantity must be greater than zero", "menu_item_id": item.MenuItemID})
			return
		}
		menuUUID, err := pgconv.UUID(item.MenuItemID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "invalid menu_item_id", "menu_item_id": item.MenuItemID})
			return
		}
		menu, err := qtx.GetMenuItemByID(ctx, menuUUID)
		if err != nil {
			if errors.Is(err, pgx.ErrNoRows) {
				c.JSON(http.StatusBadRequest, gin.H{"error": "menu item not found", "menu_item_id": item.MenuItemID})
				return
			}
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load menu item"})
			return
		}
		if !menu.IsAvailable {
			c.JSON(http.StatusUnprocessableEntity, gin.H{
				"error":        "menu item is not available",
				"menu_item_id": menu.ID,
				"name":         menu.Name,
			})
			return
		}
		subtotal := menu.Price * float64(item.Quantity)
		total += subtotal
		isAmenity := menu.Category == "amenities"
		if isAmenity {
			hasAmenities = true
		} else {
			hasKitchenItems = true
		}
		lines = append(lines, lineItem{
			menuUUID:  menu.ID,
			name:      menu.Name,
			quantity:  int32(item.Quantity),
			unitPrice: menu.Price,
			subtotal:  subtotal,
		})
	}
	if hasAmenities && hasKitchenItems {
		c.JSON(http.StatusUnprocessableEntity, gin.H{
			"error":   "mixed order categories",
			"message": "Amenities must be ordered separately from food and beverages.",
		})
		return
	}
	orderType, orderStatus := "food", "PENDING"
	if hasAmenities {
		orderType, orderStatus = "housekeeping", "ON_THE_WAY"
	}

	roomUUID, err := pgconv.UUID(stay.RoomID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "invalid room id on stay"})
		return
	}
	order, err := qtx.CreateOrder(ctx, dbgen.CreateOrderParams{
		StayID:      stayUUID,
		RoomID:      roomUUID,
		Type:        orderType,
		Status:      orderStatus,
		Note:        strings.TrimSpace(req.Note),
		TotalAmount: pgconv.Numeric(total),
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create order"})
		return
	}
	orderUUID, err := pgconv.UUID(order.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to resolve order id"})
		return
	}
	for _, line := range lines {
		menuUUID, err := pgconv.UUID(line.menuUUID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to resolve menu item id"})
			return
		}
		if _, err := qtx.CreateOrderItem(ctx, dbgen.CreateOrderItemParams{
			OrderID:    orderUUID,
			MenuItemID: menuUUID,
			Name:       line.name,
			Quantity:   line.quantity,
			UnitPrice:  pgconv.Numeric(line.unitPrice),
			Subtotal:   pgconv.Numeric(line.subtotal),
		}); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create order item"})
			return
		}
	}

	detail, err := loadOrderDetail(ctx, qtx, order.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load order"})
		return
	}
	if err := tx.Commit(ctx); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to commit order"})
		return
	}
	publishEvent(ctx, h.events, nil, events.Event{
		Type:   events.TypeOrderCreated,
		StayID: detail.StayID,
		RoomID: detail.RoomID,
		Status: detail.Status,
		Data:   detail,
	})
	c.JSON(http.StatusCreated, gin.H{"order": detail})
}

func (h *OrderHandler) GuestList(c *gin.Context) {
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
	rows, err := h.queries.ListOrdersByStayID(c.Request.Context(), stayUUID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to list orders"})
		return
	}
	orders := make([]*orderDetail, 0, len(rows))
	for _, row := range rows {
		if row.Status == "CANCELLED" {
			continue
		}
		detail, err := loadOrderDetail(c.Request.Context(), h.queries, row.ID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load order details"})
			return
		}
		orders = append(orders, detail)
	}
	c.JSON(http.StatusOK, gin.H{"orders": orders})
}

func (h *OrderHandler) List(c *gin.Context) {
	claims, ok := auth.GetStaffClaims(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "authentication required"})
		return
	}
	requestedStatus := strings.ToUpper(strings.TrimSpace(c.Query("status")))
	if requestedStatus != "" {
		if _, ok := validOrderStatuses[requestedStatus]; !ok {
			c.JSON(http.StatusBadRequest, gin.H{"error": "invalid status filter"})
			return
		}
	}

	var statuses []string
	switch claims.Role {
	case "admin", "front_office":
		if requestedStatus != "" {
			statuses = []string{requestedStatus}
		} else {
			statuses = allOrderStatuses
		}
	case "kitchen":
		kitchenAllowed := map[string]struct{}{"PENDING": {}, "COOKING": {}, "READY": {}}
		if requestedStatus != "" {
			if _, ok := kitchenAllowed[requestedStatus]; !ok {
				c.JSON(http.StatusForbidden, gin.H{
					"error":          "kitchen can only view PENDING, COOKING, and READY orders",
					"allowed_status": []string{"PENDING", "COOKING", "READY"},
				})
				return
			}
			statuses = []string{requestedStatus}
		} else {
			statuses = []string{"PENDING", "COOKING", "READY"}
		}
	case "runner":
		runnerAllowed := map[string]struct{}{"READY": {}, "ON_THE_WAY": {}}
		if requestedStatus != "" {
			if _, ok := runnerAllowed[requestedStatus]; !ok {
				c.JSON(http.StatusForbidden, gin.H{
					"error":          "runner can only view READY and ON_THE_WAY orders",
					"allowed_status": []string{"READY", "ON_THE_WAY"},
				})
				return
			}
			statuses = []string{requestedStatus}
		} else {
			statuses = []string{"READY", "ON_THE_WAY"}
		}
	default:
		c.JSON(http.StatusForbidden, gin.H{"error": "role is not permitted to view orders"})
		return
	}

	rows, err := h.queries.ListOrdersByStatuses(c.Request.Context(), statuses)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to list orders"})
		return
	}
	orders := make([]*orderDetail, 0, len(rows))
	for _, row := range rows {
		detail, err := loadOrderDetail(c.Request.Context(), h.queries, row.ID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load order details"})
			return
		}
		orders = append(orders, detail)
	}
	c.JSON(http.StatusOK, gin.H{"orders": orders})
}

func (h *OrderHandler) UpdateStatus(c *gin.Context) {
	staffClaims, isStaff := auth.GetStaffClaims(c)
	guestClaims, isGuest := auth.GetGuestClaims(c)
	if !isStaff && !isGuest {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "authentication required"})
		return
	}
	orderUUID, err := pgconv.UUID(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid order id"})
		return
	}
	var req struct {
		Status string `json:"status" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request", "message": err.Error()})
		return
	}
	nextStatus := strings.ToUpper(strings.TrimSpace(req.Status))
	if _, ok := validOrderStatuses[nextStatus]; !ok {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid order status"})
		return
	}

	ctx := c.Request.Context()
	current, err := h.queries.GetOrderByID(ctx, orderUUID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			c.JSON(http.StatusNotFound, gin.H{"error": "order not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load order"})
		return
	}

	if isGuest {
		if current.StayID != guestClaims.StayID {
			c.JSON(http.StatusForbidden, gin.H{"error": "order does not belong to this guest"})
			return
		}
		if nextStatus != "CANCELLED" {
			c.JSON(http.StatusForbidden, gin.H{"error": "guests may only cancel orders"})
			return
		}
		if current.Status != "PENDING" && current.Status != "PLACED" {
			c.JSON(http.StatusConflict, gin.H{
				"error": "order cannot be cancelled once cooking has started",
				"from":  current.Status,
				"to":    nextStatus,
			})
			return
		}
		if _, err := h.queries.CancelOrderIfPending(ctx, orderUUID); err != nil {
			if errors.Is(err, pgx.ErrNoRows) {
				from := current.Status
				if latest, loadErr := h.queries.GetOrderByID(ctx, orderUUID); loadErr == nil {
					from = latest.Status
				}
				c.JSON(http.StatusConflict, gin.H{
					"error": "order cannot be cancelled once cooking has started",
					"from":  from,
					"to":    nextStatus,
				})
				return
			}
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update order status"})
			return
		}
	} else {
		statusCode, errMsg, allowed := evaluateOrderTransition(staffClaims.Role, current.Status, nextStatus)
		if !allowed {
			c.JSON(statusCode, gin.H{
				"error": errMsg,
				"from":  current.Status,
				"to":    nextStatus,
				"role":  staffClaims.Role,
			})
			return
		}
		if _, err := h.queries.UpdateOrderStatus(ctx, dbgen.UpdateOrderStatusParams{
			ID:     orderUUID,
			Status: nextStatus,
		}); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update order status"})
			return
		}
	}

	detail, err := loadOrderDetail(ctx, h.queries, current.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load order"})
		return
	}
	publishEvent(ctx, h.events, nil, events.Event{
		Type:   events.TypeOrderStatusUpdated,
		StayID: detail.StayID,
		RoomID: detail.RoomID,
		Status: detail.Status,
		Data: gin.H{
			"order":           detail,
			"previous_status": current.Status,
		},
	})
	c.JSON(http.StatusOK, gin.H{"order": detail})
}

func evaluateOrderTransition(role, from, to string) (int, string, bool) {
	if to == "CANCELLED" {
		switch from {
		case "CANCELLED", "DELIVERED", "DONE":
			return http.StatusConflict, "order cannot be cancelled from status " + from, false
		}
		switch role {
		case "admin", "front_office":
			return 0, "", true
		case "kitchen":
			if from == "PENDING" {
				return 0, "", true
			}
			return http.StatusForbidden, "kitchen may only cancel orders before cooking (PENDING)", false
		default:
			return http.StatusForbidden, "role " + role + " is not permitted to cancel orders", false
		}
	}

	expectedNext := map[string]string{
		"PENDING":    "COOKING",
		"COOKING":    "READY",
		"READY":      "ON_THE_WAY",
		"ON_THE_WAY": "DELIVERED",
	}
	next, ok := expectedNext[from]
	if !ok || next != to {
		return http.StatusConflict, "invalid status transition from " + from + " to " + to, false
	}
	switch to {
	case "COOKING", "READY":
		if role == "kitchen" || role == "admin" {
			return 0, "", true
		}
		return http.StatusForbidden, "role " + role + " is not allowed to set status " + to, false
	case "ON_THE_WAY", "DELIVERED":
		if role == "runner" || role == "admin" {
			return 0, "", true
		}
		return http.StatusForbidden, "role " + role + " is not allowed to set status " + to, false
	default:
		return http.StatusConflict, "invalid status transition from " + from + " to " + to, false
	}
}
