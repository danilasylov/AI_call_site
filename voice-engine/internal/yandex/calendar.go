package yandex

import (
	"bytes"
	"fmt"
	"log"
	"net/http"
	"time"
)

func AddCalendarEvent(email, appPassword, summary, startStr, description string) error {
	// Формат старта от GPT: 2024-04-01T10:00:00
	t, err := time.Parse("2006-01-02T15:04:05", startStr)
	if err != nil {
		return fmt.Errorf("invalid time format: %v", err)
	}

	// Формируем ICS контент (стандарт календарей)
	uid := fmt.Sprintf("%d-%s", time.Now().UnixNano(), email)
	ics := fmt.Sprintf(`BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//AI Assistant//NONSGML v1.0//EN
BEGIN:VEVENT
UID:%s
DTSTAMP:%s
DTSTART:%s
DTEND:%s
SUMMARY:%s
DESCRIPTION:%s
END:VEVENT
END:VCALENDAR`,
		uid,
		time.Now().Format("20060102T150405Z"),
		t.Format("20060102T150405"),
		t.Add(time.Hour).Format("20060102T150405"), // Встреча на 1 час
		summary,
		description,
	)

	// URL для личного календаря Яндекса
	url := fmt.Sprintf("https://caldav.yandex.ru/calendars/%s/events/%s.ics", email, uid)
	
	req, _ := http.NewRequest("PUT", url, bytes.NewBufferString(ics))
	req.SetBasicAuth(email, appPassword)
	req.Header.Set("Content-Type", "text/calendar; charset=utf-8")

	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != 201 && resp.StatusCode != 204 && resp.StatusCode != 200 {
		log.Printf("CalDAV Error: Status %d for URL %s\n", resp.StatusCode, url)
		return fmt.Errorf("CalDAV Error: %d", resp.StatusCode)
	}

	log.Printf("Successfully added event to Yandex Calendar for %s\n", email)
	return nil
}
