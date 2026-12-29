package mailer

import (
	"context"
	"fmt"
	"net"
	"net/mail"
	"net/smtp"
	"strconv"
	"strings"
	"time"
)

type Config struct {
	Host     string
	Port     int
	Username string
	Password string
	From     string
}

type Mailer struct {
	cfg Config
}

func New(cfg Config) *Mailer {
	return &Mailer{cfg: cfg}
}

func (m *Mailer) SendGuestPIN(ctx context.Context, to, guestName, roomNumber, pin string, expectedCheckout time.Time) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	fromAddr, err := mail.ParseAddress(m.cfg.From)
	if err != nil {
		return fmt.Errorf("invalid MAIL_FROM: %w", err)
	}
	toAddr, err := mail.ParseAddress(to)
	if err != nil {
		return fmt.Errorf("invalid recipient address: %w", err)
	}

	subject := fmt.Sprintf("Your Smart Hotel Hub PIN - Room %s", roomNumber)
	body := fmt.Sprintf(
		"Hello %s,\r\n\r\n"+
			"Your room %s is checked in.\r\n\r\n"+
			"Guest Session PIN: %s\r\n\r\n"+
			"Scan the QR code in your room, then enter this 6-digit PIN to open the guest hub. "+
			"The PIN is valid until check-out (%s).\r\n\r\n"+
			"Expected check-out: %s\r\n\r\n"+
			"If you did not expect this email, please contact the front office.\r\n",
		guestName,
		roomNumber,
		pin,
		expectedCheckout.Format("02 Jan 2006 15:04 MST"),
		expectedCheckout.Format("02 Jan 2006 15:04 MST"),
	)

	headers := []string{
		"From: " + m.cfg.From,
		"To: " + toAddr.String(),
		"Subject: " + subject,
		"Date: " + time.Now().Format(time.RFC1123Z),
		"MIME-Version: 1.0",
		"Content-Type: text/plain; charset=UTF-8",
	}
	message := strings.Join(headers, "\r\n") + "\r\n\r\n" + body

	addr := net.JoinHostPort(m.cfg.Host, strconv.Itoa(m.cfg.Port))
	var smtpAuth smtp.Auth
	if m.cfg.Username != "" {
		smtpAuth = smtp.PlainAuth("", m.cfg.Username, m.cfg.Password, m.cfg.Host)
	}

	if err := ctx.Err(); err != nil {
		return err
	}
	if err := smtp.SendMail(addr, smtpAuth, fromAddr.Address, []string{toAddr.Address}, []byte(message)); err != nil {
		return fmt.Errorf("send guest PIN email: %w", err)
	}
	return nil
}
