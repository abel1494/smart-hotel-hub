package realtime

import (
	"encoding/json"
	"testing"
	"time"

	"github.com/abel1494/smart-hotel-hub/backend/internal/events"
)

func TestAllow(t *testing.T) {
	orderEvent := events.Event{Type: events.TypeOrderStatusUpdated, StayID: "stay-1", Status: "READY"}
	cookingEvent := events.Event{Type: events.TypeOrderStatusUpdated, StayID: "stay-1", Status: "COOKING"}
	menuEvent := events.Event{Type: events.TypeMenuAvailabilityUpdated}
	roomEvent := events.Event{Type: events.TypeRoomStatusUpdated}
	bookingEvent := events.Event{Type: events.TypeFacilityBookingUpdated}

	tests := []struct {
		name      string
		role      string
		guestStay string
		event     events.Event
		wantAllow bool
	}{
		{"admin order", "admin", "", orderEvent, true},
		{"front office menu", "front_office", "", menuEvent, true},
		{"admin unknown", "admin", "", events.Event{Type: "unknown"}, false},
		{"kitchen order created", "kitchen", "", events.Event{Type: events.TypeOrderCreated}, true},
		{"kitchen order status", "kitchen", "", orderEvent, true},
		{"kitchen menu", "kitchen", "", menuEvent, true},
		{"kitchen room blocked", "kitchen", "", roomEvent, false},
		{"kitchen booking blocked", "kitchen", "", bookingEvent, false},
		{"runner ready", "runner", "", orderEvent, true},
		{"runner on the way", "runner", "", events.Event{Type: events.TypeOrderStatusUpdated, Status: "ON_THE_WAY"}, true},
		{"runner delivered", "runner", "", events.Event{Type: events.TypeOrderStatusUpdated, Status: "DELIVERED"}, true},
		{"runner cancelled", "runner", "", events.Event{Type: events.TypeOrderStatusUpdated, Status: "CANCELLED"}, true},
		{"runner cooking blocked", "runner", "", cookingEvent, false},
		{"runner created blocked", "runner", "", events.Event{Type: events.TypeOrderCreated, Status: "PENDING"}, false},
		{"runner amenities created", "runner", "", events.Event{Type: events.TypeOrderCreated, Status: "ON_THE_WAY"}, true},
		{"housekeeping room", "housekeeping", "", roomEvent, true},
		{"housekeeping order blocked", "housekeeping", "", orderEvent, false},
		{"facility guard booking", "facility_guard", "", bookingEvent, true},
		{"facility guard room blocked", "facility_guard", "", roomEvent, false},
		{"guard alias booking", "guard", "", bookingEvent, true},
		{"guest own order", "guest", "stay-1", orderEvent, true},
		{"guest own order created", "guest", "stay-1", events.Event{Type: events.TypeOrderCreated, StayID: "stay-1"}, true},
		{"guest other stay order", "guest", "stay-2", orderEvent, false},
		{"guest other stay order created", "guest", "stay-2", events.Event{Type: events.TypeOrderCreated, StayID: "stay-1"}, false},
		{"guest menu", "guest", "stay-1", menuEvent, true},
		{"guest room blocked", "guest", "stay-1", roomEvent, false},
		{"guest booking blocked", "guest", "stay-1", bookingEvent, false},
		{"guest missing stay", "guest", "", orderEvent, false},
		{"unknown role", "unknown", "", orderEvent, false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := allow(tt.role, tt.guestStay, tt.event); got != tt.wantAllow {
				t.Fatalf("allow(%q, %q, %+v) = %v, want %v", tt.role, tt.guestStay, tt.event, got, tt.wantAllow)
			}
		})
	}
}

func TestBroadcastFiltersByRoleAndStay(t *testing.T) {
	hub := NewHub(nil, nil, nil, nil)
	admin := &Client{hub: hub, send: make(chan []byte, 2), role: "admin"}
	kitchen := &Client{hub: hub, send: make(chan []byte, 2), role: "kitchen"}
	guest := &Client{hub: hub, send: make(chan []byte, 2), role: "guest", stayID: "stay-1"}
	otherGuest := &Client{hub: hub, send: make(chan []byte, 2), role: "guest", stayID: "stay-2"}
	guard := &Client{hub: hub, send: make(chan []byte, 2), role: "facility_guard"}
	slow := &Client{hub: hub, send: make(chan []byte), role: "admin"}
	for _, c := range []*Client{admin, kitchen, guest, otherGuest, guard, slow} {
		hub.clients[c] = struct{}{}
	}

	raw, err := json.Marshal(events.Event{
		ID:     "e1",
		Type:   events.TypeOrderStatusUpdated,
		Status: "READY",
		StayID: "stay-1",
	})
	if err != nil {
		t.Fatal(err)
	}
	done := make(chan struct{})
	go func() {
		hub.broadcast(raw)
		close(done)
	}()
	select {
	case <-done:
	case <-time.After(time.Second):
		t.Fatal("broadcast blocked on slow client")
	}

	for name, client := range map[string]*Client{
		"admin":      admin,
		"kitchen":    kitchen,
		"guest":      guest,
		"otherGuest": otherGuest,
		"guard":      guard,
	} {
		got := false
		select {
		case msg := <-client.send:
			if string(msg) != string(raw) {
				t.Fatalf("%s got %q, want %q", name, msg, raw)
			}
			got = true
		default:
		}
		want := name == "admin" || name == "kitchen" || name == "guest"
		if got != want {
			t.Fatalf("%s received message = %v, want %v", name, got, want)
		}
	}
}

func TestUnregisterAndClose(t *testing.T) {
	hub := NewHub(nil, nil, nil, nil)
	client := &Client{hub: hub, send: make(chan []byte, 1), role: "runner"}
	if !hub.register(client) {
		t.Fatal("register failed")
	}
	hub.unregister(client)
	hub.unregister(client)
	select {
	case _, ok := <-client.send:
		if ok {
			t.Fatal("send channel should be closed")
		}
	default:
		t.Fatal("send channel should be closed and readable")
	}

	hub.Close()
	if hub.register(&Client{send: make(chan []byte, 1)}) {
		t.Fatal("register should fail after hub close")
	}
}
