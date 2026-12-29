package handler

import (
	"errors"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"

	"github.com/abel1494/smart-hotel-hub/backend/internal/dbgen"
	"github.com/abel1494/smart-hotel-hub/backend/internal/events"
	"github.com/abel1494/smart-hotel-hub/backend/internal/pgconv"
)

var validRoomStatuses = map[string]struct{}{
	"VACANT":      {},
	"OCCUPIED":    {},
	"CLEANING":    {},
	"AVAILABLE":   {},
	"MAINTENANCE": {},
}

type RoomHandler struct {
	queries *dbgen.Queries
	events  *events.Publisher
}

func NewRoomHandler(queries *dbgen.Queries, publisher *events.Publisher) *RoomHandler {
	return &RoomHandler{queries: queries, events: publisher}
}

func (h *RoomHandler) List(c *gin.Context) {
	rooms, err := h.queries.ListRooms(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to list rooms"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"rooms": rooms})
}

func (h *RoomHandler) UpdateStatus(c *gin.Context) {
	roomUUID, err := pgconv.UUID(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid room id"})
		return
	}
	var req struct {
		Status string `json:"status" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request", "message": err.Error()})
		return
	}
	status := strings.ToUpper(strings.TrimSpace(req.Status))
	if _, ok := validRoomStatuses[status]; !ok {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":          "invalid room status",
			"allowed_status": []string{"VACANT", "OCCUPIED", "CLEANING", "AVAILABLE", "MAINTENANCE"},
		})
		return
	}
	room, err := h.queries.UpdateRoomStatus(c.Request.Context(), dbgen.UpdateRoomStatusParams{
		ID:     roomUUID,
		Status: status,
	})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			c.JSON(http.StatusNotFound, gin.H{"error": "room not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update room status"})
		return
	}
	publishEvent(c.Request.Context(), h.events, nil, events.Event{
		Type:   events.TypeRoomStatusUpdated,
		RoomID: room.ID,
		Status: room.Status,
		Data:   room,
	})
	c.JSON(http.StatusOK, gin.H{"room": room})
}
