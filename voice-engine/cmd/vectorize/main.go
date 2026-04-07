package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"voice-engine/internal/yandex"
)

func main() {
	// Подтягиваем ключи
	apiKey := os.Getenv("YANDEX_API_KEY")
	folderID := "b1gt9ear1kuib5fkbumb" // Ваш Folder ID
	supabaseUrl := "https://hmslewbmtiiveudkogxz.supabase.co"
	supabaseKey := "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhtc2xld2JtdGlpdmV1ZGtvZ3h6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQyODQ0OTIsImV4cCI6MjA4OTg2MDQ5Mn0.Qg1FQug9mUtUP1nl7TQtu817xWy0gbMdGX7P9KYXxKA"

	if apiKey == "" {
		log.Fatal("YANDEX_API_KEY is not set")
	}

	// 1. Получаем список всех документов
	docs, err := getDocuments(supabaseUrl, supabaseKey)
	if err != nil {
		log.Fatal("Error fetching documents:", err)
	}

	log.Printf("Found %d documents in реестр\n", len(docs))

	for _, doc := range docs {
		// Проверяем, есть ли уже чанки для этого документа
		exists, _ := hasChunks(supabaseUrl, supabaseKey, doc.ID)
		if exists {
			log.Printf("- Doc %s already vectorized, skipping\n", doc.Filename)
			continue
		}

		log.Printf("- Processing %s...\n", doc.Filename)

		// 2. Скачиваем контент из Storage
		content, err := downloadFile(supabaseUrl, doc.StoragePath)
		if err != nil {
			log.Printf("  Error downloading %s: %v\n", doc.Filename, err)
			continue
		}

		// 3. Режем на чанки (наивный сплиттер)
		chunks := splitIntoChunks(content, 1000)
		log.Printf("  Created %d chunks\n", len(chunks))

		// 4. Векторизуем и сохраняем каждый чанк
		for _, chunkText := range chunks {
			emb, err := yandex.GetEmbeddings(folderID, apiKey, chunkText)
			if err != nil {
				log.Printf("  Embedding error: %v\n", err)
				continue
			}

			err = saveChunk(supabaseUrl, supabaseKey, doc.ID, chunkText, emb)
			if err != nil {
				log.Printf("  Save error: %v\n", err)
			}
		}
		log.Printf("  Done with %s\n", doc.Filename)
	}
	log.Println("All documents processed!")
}

type KnowledgeDoc struct {
	ID          string `json:"id"`
	Filename    string `json:"filename"`
	StoragePath string `json:"storage_path"`
}

func getDocuments(url, key string) ([]KnowledgeDoc, error) {
	req, _ := http.NewRequest("GET", url+"/rest/v1/knowledge_documents", nil)
	req.Header.Set("apikey", key)
	req.Header.Set("Authorization", "Bearer "+key)

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	var docs []KnowledgeDoc
	err = json.NewDecoder(resp.Body).Decode(&docs)
	return docs, err
}

func hasChunks(url, key, docID string) (bool, error) {
	queryUrl := fmt.Sprintf("%s/rest/v1/document_chunks?document_id=eq.%s&select=id&limit=1", url, docID)
	req, _ := http.NewRequest("GET", queryUrl, nil)
	req.Header.Set("apikey", key)
	req.Header.Set("Authorization", "Bearer "+key)

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return false, err
	}
	defer resp.Body.Close()

	var results []interface{}
	json.NewDecoder(resp.Body).Decode(&results)
	return len(results) > 0, nil
}

func downloadFile(url, path string) (string, error) {
	// Бакет knowledge - публичный
	storageUrl := fmt.Sprintf("%s/storage/v1/object/public/%s", url, path)
	resp, err := http.Get(storageUrl)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		return "", fmt.Errorf("status %d", resp.StatusCode)
	}

	b, _ := io.ReadAll(resp.Body)
	return string(b), nil
}

func splitIntoChunks(text string, size int) []string {
	var chunks []string
	runes := []rune(text)
	for i := 0; i < len(runes); i += size {
		end := i + size
		if end > len(runes) {
			end = len(runes)
		}
		chunks = append(chunks, string(runes[i:end]))
	}
	return chunks
}

func saveChunk(url, key, docID, content string, embedding []float64) error {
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

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != 201 {
		b, _ := io.ReadAll(resp.Body)
		return fmt.Errorf("save error %d: %s", resp.StatusCode, string(b))
	}
	return nil
}
