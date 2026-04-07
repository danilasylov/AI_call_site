package yandex

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
)

type EmbeddingRequest struct {
	ModelUri string `json:"modelUri"`
	Text     string `json:"text"`
}

type EmbeddingResponse struct {
	Embedding []float64 `json:"embedding"`
}

func GetEmbeddings(folderID, apiKey, text string) ([]float64, error) {
	url := "https://llm.api.cloud.yandex.net/foundationModels/v1/textEmbedding"
	
	// Используем модель text-search-query для поиска
	modelUri := fmt.Sprintf("emb://%s/text-search-query/latest", folderID)
	
	reqBody := EmbeddingRequest{
		ModelUri: modelUri,
		Text:     text,
	}
	
	body, _ := json.Marshal(reqBody)
	req, _ := http.NewRequest("POST", url, bytes.NewBuffer(body))
	req.Header.Set("Authorization", "Api-Key " + apiKey)
	req.Header.Set("x-folder-id", folderID)
	req.Header.Set("Content-Type", "application/json")
	
	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	
	if resp.StatusCode != 200 {
		b, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("Embedding error %d: %s", resp.StatusCode, string(b))
	}
	
	var res EmbeddingResponse
	if err := json.NewDecoder(resp.Body).Decode(&res); err != nil {
		return nil, err
	}
	
	return res.Embedding, nil
}
