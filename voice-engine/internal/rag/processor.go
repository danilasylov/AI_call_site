package rag

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"regexp"
	"strings"
	"voice-engine/internal/yandex"
)

type KnowledgeDoc struct {
	ID          string `json:"id"`
	Filename    string `json:"filename"`
	StoragePath string `json:"storage_path"`
}

func stripRTF(rtf string) string {
	// Базовое удаление RTF тегов (начинаются с \) и групп (в фигурных скобках)
	re := regexp.MustCompile(`\{[^{}]*\}|\\\w+[\d-]* ?|[\r\n]`)
	clean := re.ReplaceAllString(rtf, "")
	// Удаляем лишние скобки, которые могли остаться
	clean = strings.ReplaceAll(clean, "{", "")
	clean = strings.ReplaceAll(clean, "}", "")
	return strings.TrimSpace(clean)
}

func ProcessPendingDocuments(folderID, apiKey, supabaseUrl, supabaseKey string) error {
	// 1. Получаем только те документы, которые еще не векторизованы
	queryUrl := fmt.Sprintf("%s/rest/v1/knowledge_documents?vectorized_at=is.null", supabaseUrl)
	req, _ := http.NewRequest("GET", queryUrl, nil)
	req.Header.Set("apikey", supabaseKey)
	req.Header.Set("Authorization", "Bearer "+supabaseKey)

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	var docs []KnowledgeDoc
	json.NewDecoder(resp.Body).Decode(&docs)

	for _, doc := range docs {
		log.Printf("Авто-векторизация: Обработка %s...\n", doc.Filename)

		// Скачиваем файл (добавляем 'knowledge' bucket в путь)
		storageUrl := fmt.Sprintf("%s/storage/v1/object/authenticated/knowledge/%s", supabaseUrl, doc.StoragePath)
		sReq, _ := http.NewRequest("GET", storageUrl, nil)
		sReq.Header.Set("apikey", supabaseKey)
		sReq.Header.Set("Authorization", "Bearer "+supabaseKey)

		sResp, err := http.DefaultClient.Do(sReq)
		if err != nil || sResp.StatusCode != 200 {
			log.Printf("Ошибка скачивания %s: %v (Status: %d)\n", doc.Filename, err, sResp.StatusCode)
			continue
		}
		
		b, _ := io.ReadAll(sResp.Body)
		content := string(b)
		sResp.Body.Close()

		if strings.HasSuffix(strings.ToLower(doc.Filename), ".rtf") {
			content = stripRTF(content)
			log.Printf("RTF очищен для %s (размер после очистки: %d)\n", doc.Filename, len(content))
		}

		// Режем
		chunks := splitIntoChunks(content, 1000)

		// Векторизуем
		for _, chunkText := range chunks {
			emb, err := yandex.GetEmbeddings(folderID, apiKey, chunkText)
			if err != nil {
				continue
			}

			saveChunk(supabaseUrl, supabaseKey, doc.ID, chunkText, emb)
		}

		// Помечаем документ как готовый
		markAsVectorized(supabaseUrl, supabaseKey, doc.ID)
		log.Printf("Авто-векторизация: Документ %s обработан\n", doc.Filename)
	}
	return nil
}

func markAsVectorized(url, key, docID string) {
	updateUrl := fmt.Sprintf("%s/rest/v1/knowledge_documents?id=eq.%s", url, docID)
	payload := map[string]interface{}{"vectorized_at": "now()"}
	body, _ := json.Marshal(payload)
	req, _ := http.NewRequest("PATCH", updateUrl, bytes.NewBuffer(body))
	req.Header.Set("apikey", key)
	req.Header.Set("Authorization", "Bearer "+key)
	req.Header.Set("Content-Type", "application/json")
	resp, _ := http.DefaultClient.Do(req)
	if resp != nil {
		resp.Body.Close()
	}
}


func hasChunks(url, key, docID string) bool {
	queryUrl := fmt.Sprintf("%s/rest/v1/document_chunks?document_id=eq.%s&select=id&limit=1", url, docID)
	req, _ := http.NewRequest("GET", queryUrl, nil)
	req.Header.Set("apikey", key)
	req.Header.Set("Authorization", "Bearer "+key)
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return false
	}
	defer resp.Body.Close()
	var r []interface{}
	json.NewDecoder(resp.Body).Decode(&r)
	return len(r) > 0
}

func splitIntoChunks(text string, size int) []string {
	var chunks []string
	runes := []rune(text)
	overlap := 200 // Перекрытие для сохранения целостности данных

	if len(runes) == 0 {
		return chunks
	}

	for i := 0; i < len(runes); {
		end := i + size
		if end > len(runes) {
			end = len(runes)
		}
		
		chunks = append(chunks, string(runes[i:end]))
		
		if end >= len(runes) {
			break
		}
		
		// Сдвигаемся на размер чанка минус перекрытие
		i += (size - overlap)
	}
	return chunks
}

func saveChunk(url, key, docID, content string, embedding []float64) {
	payload := map[string]interface{}{
		"document_id": docID,
		"content":     content,
		"embedding":   embedding,
	}
	body, _ := json.Marshal(payload)
	req, _ := http.NewRequest("POST", url+"/rest/v1/document_chunks", bytes.NewBuffer(body))
	req.Header.Set("apikey", key)
	req.Header.Set("Authorization", "Bearer "+key)
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Prefer", "return=minimal")
	
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		log.Printf(">>> КРИТИЧЕСКАЯ ОШИБКА сохранения чанка: %v <<<", err)
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode == 201 || resp.StatusCode == 204 || resp.StatusCode == 200 {
		log.Printf("   [OK] Чанк успешно сохранен в базу знаний")
	} else {
		b, _ := io.ReadAll(resp.Body)
		log.Printf("   [ERROR] База не приняла чанк (Status: %d): %s", resp.StatusCode, string(b))
	}
}
