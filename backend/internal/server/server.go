package server

import (
	"context"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgxpool"
	amqp "github.com/rabbitmq/amqp091-go"
	"github.com/redis/go-redis/v9"

	"github.com/abel1494/smart-hotel-hub/backend/internal/auth"
	"github.com/abel1494/smart-hotel-hub/backend/internal/config"
	"github.com/abel1494/smart-hotel-hub/backend/internal/dbgen"
	"github.com/abel1494/smart-hotel-hub/backend/internal/guest"
	"github.com/abel1494/smart-hotel-hub/backend/internal/handler"
)

type Server struct {
	cfg    *config.Config
	db     *pgxpool.Pool
	redis  *redis.Client
	rabbit *amqp.Connection
	engine *gin.Engine
}

func New(cfg *config.Config, db *pgxpool.Pool, rdb *redis.Client, rabbit *amqp.Connection) *Server {
	if cfg.AppEnv == "production" {
		gin.SetMode(gin.ReleaseMode)
	}

	s := &Server{cfg: cfg, db: db, redis: rdb, rabbit: rabbit}
	engine := gin.New()
	engine.Use(gin.Logger(), gin.Recovery(), corsMiddleware(cfg.CORSAllowedOrigins))

	queries := dbgen.New(db)
	authManager := auth.NewManager(cfg.JWTSecret, cfg.JWTTTL, cfg.GuestTokenTTL)
	guestSessions := guest.NewService(rdb)

	authHandler := handler.NewAuthHandler(queries, authManager)
	guestHandler := handler.NewGuestHandler(queries, guestSessions, authManager, cfg.GuestTokenTTL)

	engine.GET("/health", s.health)

	api := engine.Group("/api")
	{
		api.POST("/auth/login", authHandler.Login)
		api.GET("/auth/me", auth.RequireAuth(authManager), authHandler.Me)

		api.POST("/guest/verify-pin", guestHandler.VerifyPIN)
		api.GET("/guest/me", auth.RequireGuestAuth(authManager, guestSessions), guestHandler.Me)
	}

	s.engine = engine
	return s
}

func (s *Server) Handler() http.Handler {
	return s.engine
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
