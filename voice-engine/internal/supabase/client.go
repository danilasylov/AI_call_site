package supabase

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
)

type SupabaseClient struct {
	Url    string
	Key    string
}

type ChunkMatch struct {
	ID         string  `json:"id"`
	Content    string  `json:"content"`
	Similarity float64 `json:"similarity"`
}

func NewClient(url, key string) *SupabaseClient {
	return &SupabaseClient{Url: url, Key: key}
}

func (c *SupabaseClient) MatchDocuments(embedding []float64, threshold float64, count int, docIds []string) ([]ChunkMatch, error) {
	rpcUrl := fmt.Sprintf("%s/rest/v1/rpc/match_documents", c.Url)
	
	payload := map[string]interface{}{
		"query_embedding":     embedding,
		"match_threshold":     threshold,
		"match_count":         count,
		"active_document_ids": docIds,
	}
	
	body, _ := json.Marshal(payload)
	req, _ := http.NewRequest("POST", rpcUrl, bytes.NewBuffer(body))
	req.Header.Set("Authorization", "Bearer " + c.Key)
	req.Header.Set("apikey", c.Key)
	req.Header.Set("Content-Type", "application/json")
	
	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	
	if resp.StatusCode != 200 {
		b, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("Supabase RPC error %d: %s", resp.StatusCode, string(b))
	}
	
	var matches []ChunkMatch
	if err := json.NewDecoder(resp.Body).Decode(&matches); err != nil {
		return nil, err
	}
	
	return matches, nil
}
