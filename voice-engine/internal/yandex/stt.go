package yandex

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
)

type STTResponse struct {
	Result string `json:"result"`
}

func RecognizeREST(folderID, apiKey string, audioData []byte) (string, error) {
	// LPCM 16kHz - стандарт для распознавания
	url := fmt.Sprintf("https://stt.api.cloud.yandex.net/speech/v1/stt:recognize?folderId=%s&lang=ru-RU&format=lpcm&sampleRateHertz=16000", folderID)
	
	req, err := http.NewRequest("POST", url, bytes.NewBuffer(audioData))
	if err != nil {
		return "", err
	}

	req.Header.Set("Authorization", "Api-Key "+apiKey)
	req.Header.Set("Content-Type", "application/octet-stream")

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	body, _ := io.ReadAll(resp.Body)
	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("STT error: %s", string(body))
	}

	var sttResp STTResponse
	if err := json.Unmarshal(body, &sttResp); err != nil {
		return "", err
	}

	return sttResp.Result, nil
}
