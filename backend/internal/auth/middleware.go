package auth

import (
	"context"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

const (
	staffClaimsKey = "auth.staff_claims"
	guestClaimsKey = "auth.guest_claims"
)

type GuestSessionChecker interface {
	IsActive(ctx context.Context, roomID, stayID string) (bool, error)
}

func RequireAuth(m *Manager) gin.HandlerFunc {
	return func(c *gin.Context) {
		token := extractBearer(c.GetHeader("Authorization"))
		if token == "" {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "missing bearer token"})
			return
		}
		claims, err := m.ParseStaffToken(token)
		if err != nil {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "invalid or expired token"})
			return
		}
		c.Set(staffClaimsKey, claims)
		c.Next()
	}
}

func RequireRoles(roles ...string) gin.HandlerFunc {
	allowed := make(map[string]struct{}, len(roles))
	for _, role := range roles {
		allowed[role] = struct{}{}
	}

	return func(c *gin.Context) {
		claims, ok := GetStaffClaims(c)
		if !ok {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "authentication required"})
			return
		}
		if _, ok := allowed[claims.Role]; !ok {
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
				"error":   "forbidden",
				"message": "role is not permitted to access this resource",
			})
			return
		}
		c.Next()
	}
}

func RequireGuestAuth(m *Manager, sessions GuestSessionChecker) gin.HandlerFunc {
	return func(c *gin.Context) {
		token := extractBearer(c.GetHeader("Authorization"))
		if token == "" {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "missing bearer token"})
			return
		}
		claims, err := m.ParseGuestToken(token)
		if err != nil {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "invalid or expired guest token"})
			return
		}
		if sessions != nil {
			active, err := sessions.IsActive(c.Request.Context(), claims.RoomID, claims.StayID)
			if err != nil {
				c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{"error": "failed to validate guest session"})
				return
			}
			if !active {
				c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "guest session is no longer active"})
				return
			}
		}
		c.Set(guestClaimsKey, claims)
		c.Next()
	}
}

func RequireStaffOrGuest(m *Manager, sessions GuestSessionChecker) gin.HandlerFunc {
	return func(c *gin.Context) {
		token := extractBearer(c.GetHeader("Authorization"))
		if token == "" {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "missing bearer token"})
			return
		}
		if staffClaims, err := m.ParseStaffToken(token); err == nil {
			c.Set(staffClaimsKey, staffClaims)
			c.Next()
			return
		}
		guestClaims, err := m.ParseGuestToken(token)
		if err != nil {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "invalid or expired token"})
			return
		}
		if sessions != nil {
			active, err := sessions.IsActive(c.Request.Context(), guestClaims.RoomID, guestClaims.StayID)
			if err != nil {
				c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{"error": "failed to validate guest session"})
				return
			}
			if !active {
				c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "guest session is no longer active"})
				return
			}
		}
		c.Set(guestClaimsKey, guestClaims)
		c.Next()
	}
}

func GetStaffClaims(c *gin.Context) (*StaffClaims, bool) {
	v, ok := c.Get(staffClaimsKey)
	if !ok {
		return nil, false
	}
	claims, ok := v.(*StaffClaims)
	return claims, ok
}

func GetGuestClaims(c *gin.Context) (*GuestClaims, bool) {
	v, ok := c.Get(guestClaimsKey)
	if !ok {
		return nil, false
	}
	claims, ok := v.(*GuestClaims)
	return claims, ok
}

func extractBearer(header string) string {
	parts := strings.SplitN(header, " ", 2)
	if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") {
		return ""
	}
	return strings.TrimSpace(parts[1])
}
