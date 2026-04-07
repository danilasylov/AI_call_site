package yandex

import (
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

func SynthesizeREST(folderID, apiKey, text, voiceID string, speed float64, emotion string) ([]byte, error) {
	apiURL := "https://tts.api.cloud.yandex.net/speech/v1/tts:synthesize"
	
	data := url.Values{}
	data.Set("text", text)
	data.Set("voice", voiceID)
	data.Set("folderId", folderID)
	data.Set("format", "mp3")
	
	if speed > 0 {
		data.Set("speed", fmt.Sprintf("%.1f", speed))
	}
	if emotion != "" {
		data.Set("emotion", emotion)
	}

	req, err := http.NewRequest("POST", apiURL, strings.NewReader(data.Encode()))
	if err != nil {
		return nil, err
	}

	req.Header.Set("Authorization", "Api-Key "+apiKey)
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	// Устанавливаем разумный таймаут
	client := &http.Client{Timeout: 15 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("TTS status %d: %s", resp.StatusCode, string(body))
	}

	audioData, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}

	return audioData, nil
}
