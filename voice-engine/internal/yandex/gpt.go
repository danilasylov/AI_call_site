package yandex

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"strings"
)

type GPTRequest struct {
	ModelUri          string             `json:"modelUri"`
	CompletionOptions CompletionOptions  `json:"completionOptions"`
	Messages          []Message          `json:"messages"`
}

type CompletionOptions struct {
	Stream      bool    `json:"stream"`
	Temperature float64 `json:"temperature"`
	MaxTokens   int     `json:"maxTokens,omitempty"`
}

type Message struct {
	Role string `json:"role"`
	Text string `json:"text"`
}

type GPTResponse struct {
	Result struct {
		Alternatives []struct {
			Message struct {
				Role string `json:"role"`
				Text string `json:"text"`
			} `json:"message"`
			Status string `json:"status"`
		} `json:"alternatives"`
	} `json:"result"`
}

func ChatGPTStream(ctx context.Context, folderID, apiKey, modelVersion string, temperature float64, maxTokens int, messages []Message) (<-chan string, error) {
	url := "https://llm.api.cloud.yandex.net/foundationModels/v1/completion"
	
	var modelUri string
	if modelVersion == "yandexgpt-lite" {
		modelUri = "gpt://" + folderID + "/yandexgpt-lite/latest"
	} else if modelVersion == "yandexgpt-pro" || modelVersion == "yandexgpt" || modelVersion == "" {
		modelUri = "gpt://" + folderID + "/yandexgpt/latest"
	} else if !strings.HasPrefix(modelVersion, "gpt://") {
		// Если передано что-то другое без префикса, верим пользователю или фолбэк
		modelUri = "gpt://" + folderID + "/" + modelVersion + "/latest"
	} else {
		modelUri = modelVersion
	}

	reqBody := GPTRequest{
		ModelUri: modelUri,
		CompletionOptions: CompletionOptions{
			Stream:      true,
			Temperature: temperature,
			MaxTokens:   maxTokens,
		},
		Messages: messages,
	}

	jsonData, err := json.Marshal(reqBody)
	if err != nil {
		return nil, err
	}

	req, err := http.NewRequestWithContext(ctx, "POST", url, bytes.NewBuffer(jsonData))
	if err != nil {
		return nil, err
	}

	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Api-Key "+apiKey)

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		resp.Body.Close()
		return nil, fmt.Errorf("YandexGPT error: %d - %s", resp.StatusCode, string(body))
	}

	ch := make(chan string)
	go func() {
		defer resp.Body.Close()
		defer close(ch)
		
		reader := bufio.NewReader(resp.Body)
		var fullText string
		for {
			line, err := reader.ReadString('\n')
			if err != nil {
				if err != io.EOF {
					log.Printf("GPT Stream Read Error: %v\n", err)
				}
				break
			}
			
			line = strings.TrimSpace(line)
			if line == "" {
				continue
			}
			
			data := strings.TrimPrefix(line, "data:")
			data = strings.TrimSpace(data)

			var gptResp GPTResponse
			if err := json.Unmarshal([]byte(data), &gptResp); err != nil {
				log.Printf("GPT JSON parse error: %v. Line: %s\n", err, line)
				continue
			}
			
			if len(gptResp.Result.Alternatives) > 0 {
				newText := gptResp.Result.Alternatives[0].Message.Text
				// YandexGPT в стриминге часто присылает ВЕСЬ накопленный текст
				// Нам нужно вычислять только дельту для отправки на фронт,
				// но для TTS проще отправлять предложения. 
				// Для начала просто отправим текущий полный текст ассистента из чанка.
				// В стриминговом API Яндекса поле Text содержит накопленный результат.
				
				delta := strings.TrimPrefix(newText, fullText)
				if delta != "" {
					ch <- delta
					fullText = newText
				}
				
				if gptResp.Result.Alternatives[0].Status == "ALTERNATIVE_STATUS_FINAL" {
					break
				}
			}
		}
	}()

	return ch, nil
}
