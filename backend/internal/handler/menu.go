package handler

import (
	"errors"
	"fmt"
	"net/http"
	"path/filepath"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"

	"github.com/abel1494/smart-hotel-hub/backend/internal/auth"
	"github.com/abel1494/smart-hotel-hub/backend/internal/dbgen"
	"github.com/abel1494/smart-hotel-hub/backend/internal/events"
	"github.com/abel1494/smart-hotel-hub/backend/internal/pgconv"
)

type MenuHandler struct {
	queries *dbgen.Queries
	events  *events.Publisher
}

func NewMenuHandler(queries *dbgen.Queries, publisher *events.Publisher) *MenuHandler {
	return &MenuHandler{queries: queries, events: publisher}
}

func (h *MenuHandler) List(c *gin.Context) {
	items, err := h.queries.ListMenuItems(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to list menu"})
		return
	}
	_, isStaff := auth.GetStaffClaims(c)
	if !isStaff {
		out := make([]dbgen.ListMenuItemsRow, 0, len(items))
		for _, item := range items {
			if item.IsAvailable {
				out = append(out, item)
			}
		}
		items = out
	}
	c.JSON(http.StatusOK, gin.H{"items": items})
}

type menuItemRequest struct {
	Name        string  `json:"name" binding:"required"`
	Description string  `json:"description"`
	Category    string  `json:"category" binding:"required,oneof=food beverage amenities"`
	Price       float64 `json:"price" binding:"gte=0"`
	IsAvailable *bool   `json:"is_available"`
	ImageURL    string  `json:"image_url"`
}

func (h *MenuHandler) Create(c *gin.Context) {
	var req menuItemRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request", "message": err.Error()})
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	if req.Name == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "name is required"})
		return
	}
	isAvailable := true
	if req.IsAvailable != nil {
		isAvailable = *req.IsAvailable
	}
	item, err := h.queries.CreateMenuItem(c.Request.Context(), dbgen.CreateMenuItemParams{
		Name:        req.Name,
		Description: req.Description,
		Category:    strings.ToLower(req.Category),
		Price:       pgconv.Numeric(req.Price),
		IsAvailable: isAvailable,
		ImageUrl:    req.ImageURL,
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create menu item"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"item": item})
}

func (h *MenuHandler) Update(c *gin.Context) {
	itemUUID, err := pgconv.UUID(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid menu item id"})
		return
	}
	var req menuItemRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request", "message": err.Error()})
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	if req.Name == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "name is required"})
		return
	}
	existing, err := h.queries.GetMenuItemByID(c.Request.Context(), itemUUID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			c.JSON(http.StatusNotFound, gin.H{"error": "menu item not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load menu item"})
		return
	}
	isAvailable := existing.IsAvailable
	if req.IsAvailable != nil {
		isAvailable = *req.IsAvailable
	}
	item, err := h.queries.UpdateMenuItem(c.Request.Context(), dbgen.UpdateMenuItemParams{
		ID:          itemUUID,
		Name:        req.Name,
		Description: req.Description,
		Category:    strings.ToLower(req.Category),
		Price:       pgconv.Numeric(req.Price),
		IsAvailable: isAvailable,
		ImageUrl:    req.ImageURL,
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update menu item"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"item": item})
}

func (h *MenuHandler) Delete(c *gin.Context) {
	itemUUID, err := pgconv.UUID(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid menu item id"})
		return
	}
	if _, err := h.queries.GetMenuItemByID(c.Request.Context(), itemUUID); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			c.JSON(http.StatusNotFound, gin.H{"error": "menu item not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load menu item"})
		return
	}
	if err := h.queries.DeleteMenuItem(c.Request.Context(), itemUUID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to delete menu item"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "menu item deleted"})
}

func (h *MenuHandler) SetAvailability(c *gin.Context) {
	itemUUID, err := pgconv.UUID(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid menu item id"})
		return
	}
	var req struct {
		IsAvailable *bool `json:"is_available" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request", "message": err.Error()})
		return
	}
	item, err := h.queries.SetMenuItemAvailability(c.Request.Context(), dbgen.SetMenuItemAvailabilityParams{
		ID:          itemUUID,
		IsAvailable: *req.IsAvailable,
	})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			c.JSON(http.StatusNotFound, gin.H{"error": "menu item not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update availability"})
		return
	}
	publishEvent(c.Request.Context(), h.events, nil, events.Event{
		Type:   events.TypeMenuAvailabilityUpdated,
		Status: boolStatus(item.IsAvailable),
		Data:   item,
	})
	c.JSON(http.StatusOK, gin.H{"item": item})
}

func boolStatus(available bool) string {
	if available {
		return "AVAILABLE"
	}
	return "UNAVAILABLE"
}

func (h *MenuHandler) UploadImage(c *gin.Context) {
	file, err := c.FormFile("image")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "image file is required", "message": err.Error()})
		return
	}
	filename := fmt.Sprintf("%d_%s", time.Now().UnixNano(), file.Filename)
	dst := filepath.Join("uploads", filename)
	if err := c.SaveUploadedFile(file, dst); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to save uploaded file"})
		return
	}
	url := fmt.Sprintf("/uploads/%s", filename)
	c.JSON(http.StatusOK, gin.H{"image_url": url})
}
