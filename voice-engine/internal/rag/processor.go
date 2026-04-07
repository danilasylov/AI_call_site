package rag

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"voice-engine/internal/yandex"
)

type KnowledgeDoc struct {
	ID          string `json:"id"`
	Filename    string `json:"filename"`
	StoragePath string `json:"storage_path"`
}

func ProcessPendingDocuments(folderID, apiKey, supabaseUrl, supabaseKey string) error {
	// 1. Получаем список документов
	req, _ := http.NewRequest("GET", supabaseUrl+"/rest/v1/knowledge_documents", nil)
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
		// Проверяем наличие чанков
		if hasChunks(supabaseUrl, supabaseKey, doc.ID) {
			continue
		}

		log.Printf("Авто-векторизация: Обработка %s...\n", doc.Filename)

		// Скачиваем
		storageUrl := fmt.Sprintf("%s/storage/v1/object/public/%s", supabaseUrl, doc.StoragePath)
		sResp, err := http.Get(storageUrl)
		if err != nil || sResp.StatusCode != 200 {
			continue
		}
		
		b, _ := io.ReadAll(sResp.Body)
		content := string(b)
		sResp.Body.Close()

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
	for i := 0; i < len(runes); i += size {
		end := i + size
		if end > len(runes) {
			end = len(runes)
		}
		chunks = append(chunks, string(runes[i:end]))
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
	resp, _ := http.DefaultClient.Do(req)
	if resp != nil {
		resp.Body.Close()
	}
}
