package yandex

import (
	"bytes"
	"fmt"
	"io"
	"log"
	"net/http"
	"regexp"
	"strings"
	"time"
)

func AddCalendarEvent(email, appPassword, summary, startStr, description string) error {
    // Исправляем возможную ошибку ИИ: заменяем кириллическую "Т" на латинскую "T"
    startStr = strings.ReplaceAll(startStr, "Т", "T") // Русскую Т на английскую T

	// Список возможных форматов, которые может прислать ИИ
	formats := []string{
		"2006-01-02T15:04:05",
		"2006-01-02T15:04",
		"2006-01-02",
	}

	// Загружаем московское время, так как пользователь живет по нему
	loc, _ := time.LoadLocation("Europe/Moscow")
	if loc == nil {
		loc = time.FixedZone("MSK", 3*3600)
	}

	var t time.Time
	var err error
	for _, f := range formats {
		t, err = time.ParseInLocation(f, startStr, loc)
		if err == nil {
			break
		}
	}
	if err != nil {
		return fmt.Errorf("could not parse date '%s': %v", startStr, err)
	}

	// Формируем ICS контент (стандарт требует UTC с буквой Z и переносы CRLF)
	tUTC := t.UTC()
	// UID должен быть уникальным и часто сервера любят, когда он совпадает с именем файла
	uid := fmt.Sprintf("%d-ai-assistant", time.Now().UnixNano())
	fileName := uid + ".ics"
	
	lines := []string{
		"BEGIN:VCALENDAR",
		"VERSION:2.0",
		"PRODID:-//Yandex//NONSGML v1.0//EN",
		"BEGIN:VEVENT",
		"UID:" + uid, // Пробуем без расширения сначала
		"DTSTAMP:" + time.Now().UTC().Format("20060102T150405Z"),
		"DTSTART:" + tUTC.Format("20060102T150405Z"),
		"DTEND:" + tUTC.Add(time.Hour).Format("20060102T150405Z"),
		"SUMMARY:" + summary,
		"DESCRIPTION:" + description,
		"END:VEVENT",
		"END:VCALENDAR",
		"",
	}
	ics := strings.Join(lines, "\r\n")

	// Пытаемся найти все доступные календари через PROPFIND
	// Это самый надежный способ найти правильный путь вместо гадания
	findUrl := fmt.Sprintf("https://caldav.yandex.ru/calendars/%s/", email)
	findBody := `<?xml version="1.0" encoding="utf-8" ?>
<d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav">
  <d:prop>
    <d:displayname />
    <d:resourcetype />
  </d:prop>
</d:propfind>`

	findReq, _ := http.NewRequest("PROPFIND", findUrl, bytes.NewBufferString(findBody))
	findReq.SetBasicAuth(email, appPassword)
	findReq.Header.Set("Content-Type", "text/xml")
	findReq.Header.Set("Depth", "1")

	client := &http.Client{Timeout: 30 * time.Second}
	findResp, err := client.Do(findReq)
	
	targetPath := "events-personal" // Значение по умолчанию
	if err == nil {
		defer findResp.Body.Close()
		b, _ := io.ReadAll(findResp.Body)
		sBody := string(b)
		// Ищем путь вида events-XXXXXX в XML ответе
		re := regexp.MustCompile(`events-[0-9]+`)
		foundPath := re.FindString(sBody)
		if foundPath != "" {
			targetPath = foundPath
		} else if strings.Contains(sBody, "/calendar/") {
			targetPath = "calendar"
		}
		log.Printf("Discovery Success: Используем путь '%s'\n", targetPath)
	} else {
		log.Printf("Discovery Warning: Ошибка при поиске пути (%v). Используем default.\n", err)
	}

	// Отправляем запись по найденному пути
	uid = fmt.Sprintf("%d-4444-8888-%d", time.Now().Unix(), time.Now().UnixNano()%10000)
	fileName = uid + ".ics"
	
	urlStr := fmt.Sprintf("https://caldav.yandex.ru/calendars/%s/%s/%s", email, targetPath, fileName)
	
	req, _ := http.NewRequest("PUT", urlStr, bytes.NewBufferString(ics))
	req.SetBasicAuth(email, appPassword)
	req.Header.Set("Content-Type", "text/calendar; charset=utf-8")
	req.Header.Set("User-Agent", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
	req.Header.Set("If-None-Match", "*")

	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	
	if resp.StatusCode == 201 || resp.StatusCode == 204 || resp.StatusCode == 200 {
		log.Printf(">>> УСПЕХ: Запись добавлена! URL: %s <<<\n", urlStr)
		return nil
	}
	
	body, _ := io.ReadAll(resp.Body)
	log.Printf("!!! ОШИБКА КАЛЕНДАРЯ: Статус %d\nОтвет Яндекса: %s\n", resp.StatusCode, string(body))
	return fmt.Errorf("CalDAV Error: %d", resp.StatusCode)
}
