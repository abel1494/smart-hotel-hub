package realtime

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
	amqp "github.com/rabbitmq/amqp091-go"

	"github.com/abel1494/smart-hotel-hub/backend/internal/auth"
	"github.com/abel1494/smart-hotel-hub/backend/internal/events"
	"github.com/abel1494/smart-hotel-hub/backend/internal/guest"
)

const (
	writeWait      = 10 * time.Second
	pongWait       = 60 * time.Second
	pingPeriod     = 54 * time.Second
	maxMessageSize = 1024
	sendBufferSize = 32
)

type Hub struct {
	logger  *slog.Logger
	auth    *auth.Manager
	guests  *guest.Service
	origins []string
	closed  bool

	mu      sync.RWMutex
	clients map[*Client]struct{}
}

type Client struct {
	hub    *Hub
	conn   *websocket.Conn
	send   chan []byte
	role   string
	stayID string
}

func NewHub(logger *slog.Logger, authManager *auth.Manager, guests *guest.Service, origins []string) *Hub {
	if logger == nil {
		logger = slog.Default()
	}
	normalized := make([]string, 0, len(origins))
	for _, origin := range origins {
		origin = strings.ToLower(strings.TrimSpace(origin))
		if origin != "" {
			normalized = append(normalized, strings.TrimRight(origin, "/"))
		}
	}
	return &Hub{
		logger:  logger,
		auth:    authManager,
		guests:  guests,
		origins: normalized,
		clients: make(map[*Client]struct{}),
	}
}

func (h *Hub) ServeWS(c *gin.Context) {
	token := extractToken(c.Request)
	if token == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "missing token"})
		return
	}

	role, stayID, ok := h.authenticate(c.Request.Context(), token)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid token"})
		return
	}

	h.mu.RLock()
	closed := h.closed
	h.mu.RUnlock()
	if closed {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "realtime service unavailable"})
		return
	}

	upgrader := websocket.Upgrader{
		ReadBufferSize:  1024,
		WriteBufferSize: 1024,
		CheckOrigin:     h.checkOrigin,
	}
	conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		h.logger.Warn("websocket upgrade failed", "error", err)
		return
	}

	client := &Client{
		hub:    h,
		conn:   conn,
		send:   make(chan []byte, sendBufferSize),
		role:   role,
		stayID: stayID,
	}
	if !h.register(client) {
		_ = conn.Close()
		return
	}

	go client.writePump()
	client.readPump()
}

func extractToken(r *http.Request) string {
	if header := strings.TrimSpace(r.Header.Get("Authorization")); header != "" {
		parts := strings.SplitN(header, " ", 2)
		if len(parts) == 2 && strings.EqualFold(parts[0], "Bearer") {
			return strings.TrimSpace(parts[1])
		}
	}
	return strings.TrimSpace(r.URL.Query().Get("token"))
}

func (h *Hub) authenticate(ctx context.Context, token string) (string, string, bool) {
	if staff, err := h.auth.ParseStaffToken(token); err == nil {
		if !staffRoleAllowed(staff.Role) {
			return "", "", false
		}
		return staff.Role, "", true
	}

	claims, err := h.auth.ParseGuestToken(token)
	if err != nil {
		return "", "", false
	}
	if h.guests == nil {
		return "", "", false
	}
	active, err := h.guests.IsActive(ctx, claims.RoomID, claims.StayID)
	if err != nil || !active {
		return "", "", false
	}
	return "guest", claims.StayID, true
}

func staffRoleAllowed(role string) bool {
	switch role {
	case "admin", "front_office", "kitchen", "runner", "housekeeping", "facility_guard", "guard":
		return true
	default:
		return false
	}
}

func (h *Hub) checkOrigin(r *http.Request) bool {
	origin := strings.ToLower(strings.TrimSpace(r.Header.Get("Origin")))
	if origin == "" {
		return true
	}
	origin = strings.TrimRight(origin, "/")
	if parsed, err := url.Parse(origin); err == nil && strings.EqualFold(parsed.Host, r.Host) {
		return true
	}
	for _, allowed := range h.origins {
		if allowed == "*" || allowed == origin {
			return true
		}
	}
	return false
}

func (h *Hub) register(client *Client) bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.closed {
		return false
	}
	h.clients[client] = struct{}{}
	return true
}

func (h *Hub) unregister(client *Client) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if _, ok := h.clients[client]; !ok {
		return
	}
	delete(h.clients, client)
	close(client.send)
}

func (h *Hub) Close() {
	h.mu.Lock()
	if h.closed {
		h.mu.Unlock()
		return
	}
	h.closed = true
	clients := make([]*Client, 0, len(h.clients))
	for client := range h.clients {
		clients = append(clients, client)
	}
	h.mu.Unlock()

	for _, client := range clients {
		_ = client.conn.Close()
	}
}

func (h *Hub) DisconnectGuest(stayID string) {
	if stayID == "" {
		return
	}
	h.mu.RLock()
	clients := make([]*Client, 0)
	for client := range h.clients {
		if client.role == "guest" && client.stayID == stayID {
			clients = append(clients, client)
		}
	}
	h.mu.RUnlock()

	for _, client := range clients {
		_ = client.conn.Close()
	}
}

func (c *Client) readPump() {
	defer func() {
		c.hub.unregister(c)
		_ = c.conn.Close()
	}()
	c.conn.SetReadLimit(maxMessageSize)
	_ = c.conn.SetReadDeadline(time.Now().Add(pongWait))
	c.conn.SetPongHandler(func(string) error {
		return c.conn.SetReadDeadline(time.Now().Add(pongWait))
	})
	for {
		if _, _, err := c.conn.ReadMessage(); err != nil {
			return
		}
	}
}

func (c *Client) writePump() {
	ticker := time.NewTicker(pingPeriod)
	defer func() {
		ticker.Stop()
		_ = c.conn.Close()
	}()
	for {
		select {
		case message, ok := <-c.send:
			_ = c.conn.SetWriteDeadline(time.Now().Add(writeWait))
			if !ok {
				_ = c.conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}
			if err := c.conn.WriteMessage(websocket.TextMessage, message); err != nil {
				return
			}
		case <-ticker.C:
			_ = c.conn.SetWriteDeadline(time.Now().Add(writeWait))
			if err := c.conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}

func (h *Hub) broadcast(raw []byte) {
	var event events.Event
	if err := json.Unmarshal(raw, &event); err != nil || event.Type == "" {
		return
	}

	h.mu.RLock()
	defer h.mu.RUnlock()
	for client := range h.clients {
		if !allow(client.role, client.stayID, event) {
			continue
		}
		select {
		case client.send <- raw:
		default:
		}
	}
}

func allow(role, guestStayID string, event events.Event) bool {
	switch role {
	case "admin", "front_office":
		return isOperationalEvent(event.Type)
	case "kitchen":
		switch event.Type {
		case events.TypeOrderCreated, events.TypeOrderStatusUpdated, events.TypeMenuAvailabilityUpdated:
			return true
		default:
			return false
		}
	case "runner":
		if event.Type == events.TypeOrderCreated {
			return event.Status == "ON_THE_WAY"
		}
		if event.Type != events.TypeOrderStatusUpdated {
			return false
		}
		switch event.Status {
		case "READY", "ON_THE_WAY", "DELIVERED", "CANCELLED":
			return true
		default:
			return false
		}
	case "housekeeping":
		return event.Type == events.TypeRoomStatusUpdated
	case "facility_guard", "guard":
		return event.Type == events.TypeFacilityBookingUpdated
	case "guest":
		if event.Type == events.TypeMenuAvailabilityUpdated {
			return true
		}
		if guestStayID == "" || event.StayID != guestStayID {
			return false
		}
		return event.Type == events.TypeOrderStatusUpdated || event.Type == events.TypeOrderCreated
	default:
		return false
	}
}

func isOperationalEvent(eventType string) bool {
	switch eventType {
	case events.TypeOrderCreated, events.TypeOrderStatusUpdated, events.TypeRoomStatusUpdated,
		events.TypeMenuAvailabilityUpdated, events.TypeFacilityBookingUpdated:
		return true
	default:
		return false
	}
}

func (h *Hub) Run(ctx context.Context, conn *amqp.Connection) {
	if conn == nil {
		h.logger.Error("realtime consumer disabled: rabbitmq connection is nil")
		return
	}
	for {
		if ctx.Err() != nil {
			return
		}
		err := h.consume(ctx, conn)
		if ctx.Err() != nil {
			return
		}
		if err != nil {
			h.logger.Warn("realtime consumer stopped", "error", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(time.Second):
		}
	}
}

func (h *Hub) consume(ctx context.Context, conn *amqp.Connection) error {
	if conn == nil || conn.IsClosed() {
		return errors.New("rabbitmq connection is closed")
	}
	ch, err := conn.Channel()
	if err != nil {
		return fmt.Errorf("open consumer channel: %w", err)
	}
	defer func() { _ = ch.Close() }()
	if err := events.DeclareExchange(ch); err != nil {
		return err
	}
	queue, err := ch.QueueDeclare("", false, true, true, false, nil)
	if err != nil {
		return fmt.Errorf("declare consumer queue: %w", err)
	}
	if err := ch.QueueBind(queue.Name, "#", events.ExchangeName, true, nil); err != nil {
		return fmt.Errorf("bind consumer queue: %w", err)
	}
	deliveries, err := ch.Consume(queue.Name, "", true, true, false, false, nil)
	if err != nil {
		return fmt.Errorf("consume event queue: %w", err)
	}

	for {
		select {
		case <-ctx.Done():
			return nil
		case delivery, ok := <-deliveries:
			if !ok {
				return errors.New("event delivery channel closed")
			}
			h.broadcast(delivery.Body)
		}
	}
}
