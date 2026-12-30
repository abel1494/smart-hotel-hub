package server

import (
	"context"
	"log/slog"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgxpool"
	amqp "github.com/rabbitmq/amqp091-go"
	"github.com/redis/go-redis/v9"

	"github.com/abel1494/smart-hotel-hub/backend/internal/auth"
	"github.com/abel1494/smart-hotel-hub/backend/internal/config"
	"github.com/abel1494/smart-hotel-hub/backend/internal/dbgen"
	"github.com/abel1494/smart-hotel-hub/backend/internal/events"
	"github.com/abel1494/smart-hotel-hub/backend/internal/guest"
	"github.com/abel1494/smart-hotel-hub/backend/internal/handler"
	"github.com/abel1494/smart-hotel-hub/backend/internal/mailer"
	"github.com/abel1494/smart-hotel-hub/backend/internal/realtime"
)

type Server struct {
	cfg    *config.Config
	db     *pgxpool.Pool
	redis  *redis.Client
	rabbit *amqp.Connection
	hub    *realtime.Hub
	engine *gin.Engine
}

func New(cfg *config.Config, db *pgxpool.Pool, rdb *redis.Client, rabbit *amqp.Connection, publisher *events.Publisher) *Server {
	if cfg.AppEnv == "production" {
		gin.SetMode(gin.ReleaseMode)
	}

	s := &Server{cfg: cfg, db: db, redis: rdb, rabbit: rabbit}
	engine := gin.New()
	engine.Use(gin.Logger(), gin.Recovery(), corsMiddleware(cfg.CORSAllowedOrigins))

	queries := dbgen.New(db)
	authManager := auth.NewManager(cfg.JWTSecret, cfg.JWTTTL, cfg.GuestTokenTTL)
	guestSessions := guest.NewService(rdb)

	mailerSvc := mailer.New(mailer.Config{
		Host:     cfg.SMTPHost,
		Port:     cfg.SMTPPort,
		Username: cfg.SMTPUsername,
		Password: cfg.SMTPPassword,
		From:     cfg.MailFrom,
	})
	logger := slog.Default()
	hub := realtime.NewHub(logger, authManager, guestSessions, cfg.CORSAllowedOrigins)
	s.hub = hub

	authHandler := handler.NewAuthHandler(queries, authManager)
	guestHandler := handler.NewGuestHandler(queries, guestSessions, authManager, cfg.GuestTokenTTL)
	roomHandler := handler.NewRoomHandler(queries, publisher)
	stayHandler := handler.NewStayHandler(db, queries, guestSessions, mailerSvc, logger, publisher, hub)
	menuHandler := handler.NewMenuHandler(queries, publisher)
	orderHandler := handler.NewOrderHandler(db, queries, publisher)
	facilityHandler := handler.NewFacilityHandler(queries, rdb, publisher)
	folioHandler := handler.NewFolioHandler(queries)

	engine.GET("/health", s.health)
	engine.Static("/uploads", "./uploads")
	engine.GET("/ws", hub.ServeWS)

	api := engine.Group("/api")
	{
		api.POST("/auth/login", authHandler.Login)
		api.GET("/auth/me", auth.RequireAuth(authManager), authHandler.Me)

		api.POST("/guest/verify-pin", guestHandler.VerifyPIN)
		api.GET("/guest/me", auth.RequireGuestAuth(authManager, guestSessions), guestHandler.Me)
		api.GET("/guest/orders", auth.RequireGuestAuth(authManager, guestSessions), orderHandler.GuestList)
		api.GET("/guest/bookings", auth.RequireGuestAuth(authManager, guestSessions), facilityHandler.GuestListBookings)
		api.GET("/guest/folio", auth.RequireGuestAuth(authManager, guestSessions), folioHandler.GuestFolio)

		api.GET("/rooms", auth.RequireAuth(authManager), roomHandler.List)
		api.POST("/rooms", auth.RequireAuth(authManager), auth.RequireRoles("admin"), roomHandler.Create)
		api.PUT("/rooms/:id", auth.RequireAuth(authManager), auth.RequireRoles("admin"), roomHandler.Update)
		api.PATCH("/rooms/:id/status", auth.RequireAuth(authManager),
			auth.RequireRoles("admin", "front_office", "housekeeping"), roomHandler.UpdateStatus)

		api.GET("/stays", auth.RequireAuth(authManager),
			auth.RequireRoles("admin", "front_office"), stayHandler.ListActive)
		api.POST("/stays/check-in", auth.RequireAuth(authManager),
			auth.RequireRoles("admin", "front_office"), stayHandler.CheckIn)
		api.POST("/stays/:id/check-out", auth.RequireAuth(authManager),
			auth.RequireRoles("admin", "front_office"), stayHandler.CheckOut)
		api.GET("/stays/:id/folio", auth.RequireAuth(authManager),
			auth.RequireRoles("admin", "front_office"), folioHandler.StaffFolio)
		api.POST("/stays/:id/folio/mark-paid", auth.RequireAuth(authManager),
			auth.RequireRoles("admin", "front_office"), folioHandler.MarkPaid)

		api.GET("/menu", auth.RequireStaffOrGuest(authManager, guestSessions), menuHandler.List)
		api.POST("/menu/upload", auth.RequireAuth(authManager), auth.RequireRoles("admin"), menuHandler.UploadImage)
		api.POST("/menu", auth.RequireAuth(authManager),
			auth.RequireRoles("admin"), menuHandler.Create)
		api.PUT("/menu/:id", auth.RequireAuth(authManager),
			auth.RequireRoles("admin"), menuHandler.Update)
		api.PATCH("/menu/:id", auth.RequireAuth(authManager),
			auth.RequireRoles("admin"), menuHandler.Update)
		api.DELETE("/menu/:id", auth.RequireAuth(authManager),
			auth.RequireRoles("admin"), menuHandler.Delete)
		api.PATCH("/menu/:id/availability", auth.RequireAuth(authManager),
			auth.RequireRoles("admin", "kitchen"), menuHandler.SetAvailability)

		api.POST("/orders", auth.RequireGuestAuth(authManager, guestSessions), orderHandler.Create)
		api.GET("/orders", auth.RequireAuth(authManager),
			auth.RequireRoles("admin", "front_office", "kitchen", "runner"), orderHandler.List)
		api.PATCH("/orders/:id/status", auth.RequireAuth(authManager),
			auth.RequireRoles("admin", "front_office", "kitchen", "runner"), orderHandler.UpdateStatus)

		api.GET("/facilities", auth.RequireStaffOrGuest(authManager, guestSessions), facilityHandler.List)
		api.POST("/facilities", auth.RequireAuth(authManager),
			auth.RequireRoles("admin"), facilityHandler.Create)
		api.PUT("/facilities/:id", auth.RequireAuth(authManager),
			auth.RequireRoles("admin"), facilityHandler.Update)
		api.PATCH("/facilities/:id", auth.RequireAuth(authManager),
			auth.RequireRoles("admin"), facilityHandler.UpdateActive)
		api.GET("/facilities/bookings", auth.RequireAuth(authManager),
			auth.RequireRoles("admin", "front_office"), facilityHandler.ListBookings)
		api.POST("/facilities/bookings", auth.RequireGuestAuth(authManager, guestSessions), facilityHandler.CreateBooking)
		api.POST("/facilities/verify-qr", auth.RequireAuth(authManager),
			auth.RequireRoles("facility_guard", "guard", "runner", "admin"), facilityHandler.VerifyQR)
	}

	s.engine = engine
	return s
}

func (s *Server) Handler() http.Handler {
	return s.engine
}

func (s *Server) StartRealtime(ctx context.Context) {
	if s.hub != nil {
		go s.hub.Run(ctx, s.rabbit)
	}
}

func (s *Server) Close() {
	if s.hub != nil {
		s.hub.Close()
	}
}

func (s *Server) health(c *gin.Context) {
	ctx, cancel := context.WithTimeout(c.Request.Context(), 3*time.Second)
	defer cancel()

	status := http.StatusOK
	services := gin.H{
		"postgres": "ok",
		"redis":    "ok",
		"rabbitmq": "ok",
	}

	if err := s.db.Ping(ctx); err != nil {
		services["postgres"] = "down"
		status = http.StatusServiceUnavailable
	}
	if err := s.redis.Ping(ctx).Err(); err != nil {
		services["redis"] = "down"
		status = http.StatusServiceUnavailable
	}
	if s.rabbit == nil || s.rabbit.IsClosed() {
		services["rabbitmq"] = "down"
		status = http.StatusServiceUnavailable
	}

	body := gin.H{"status": "ok", "services": services}
	if status != http.StatusOK {
		body["status"] = "degraded"
	}
	c.JSON(status, body)
}
