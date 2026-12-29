package handler

import (
	"context"
	"log/slog"
	"time"

	"github.com/abel1494/smart-hotel-hub/backend/internal/events"
)

func publishEvent(ctx context.Context, publisher *events.Publisher, logger *slog.Logger, event events.Event) {
	if publisher == nil {
		return
	}
	pubCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)
	defer cancel()
	if err := publisher.Publish(pubCtx, event); err != nil {
		if logger == nil {
			logger = slog.Default()
		}
		logger.Error("failed to publish event", "type", event.Type, "error", err)
	}
}
