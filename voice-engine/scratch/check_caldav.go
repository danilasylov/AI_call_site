package main

import (
	"bytes"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
)

func main() {
	// Подставьте ваши данные для проверки вручную или через аргументы
	email := "asylov.daniel@yandex.ru"
	password := "ВАШ_ПАРОЛЬ_ПРИЛОЖЕНИЯ" // Замените на актуальный для теста или укажите в коде

	if len(os.Args) > 1 {
		password = os.Args[1]
	}

	if password == "ВАШ_ПАРОЛЬ_ПРИЛОЖЕНИЯ" {
		log.Fatal("Пожалуйста, укажите пароль приложения как аргумент: go run check_caldav.go ПАРОЛЬ")
	}

	fmt.Printf("--- Диагностика CalDAV для %s ---\n", email)

	// 1. Пытаемся найти Principal URL
	body := `<?xml version="1.0" encoding="utf-8" ?>
<d:propfind xmlns:d="DAV:">
  <d:prop>
    <d:current-user-principal />
  </d:prop>
</d:propfind>`

	req, _ := http.NewRequest("PROPFIND", "https://caldav.yandex.ru/", bytes.NewBufferString(body))
	req.SetBasicAuth(email, password)
	req.Header.Set("Content-Type", "text/xml")
	req.Header.Set("Depth", "0")

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		log.Fatal(err)
	}
	
	respBody, _ := io.ReadAll(resp.Body)
	resp.Body.Close()

	fmt.Printf("Status: %d\n", resp.StatusCode)
	fmt.Printf("Response: %s\n", string(respBody))
	
	fmt.Println("\n--- Конец диагностики ---")
}
