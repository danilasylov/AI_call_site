package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"regexp"
	"strings"
	"sync"
	"time"
	"voice-engine/internal/rag"
	"voice-engine/internal/supabase"
	"voice-engine/internal/yandex"

	"github.com/gorilla/websocket"
	"github.com/joho/godotenv"
	"github.com/yandex-cloud/go-genproto/yandex/cloud/ai/stt/v3"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool { return true },
}

// Yandex Cloud Тарифы (в рублях)
const (
	RateSTTPerMin    = 1.10   // 1.10 р / мин
	RateTTSPerChar   = 0.0003  // 300 р / 1 млн симв
	RateGPTLiteToken = 0.0001  // 100 р / 1 млн токенов
	RateGPTProToken  = 0.0010  // 1000 р / 1 млн токенов
)

type AssistantConfig struct {
	SystemPrompt     string  `json:"system_prompt"`
	VoiceID          string  `json:"voice_id"`
	FolderID         string  `json:"folder_id"`
	ApiKey           string  `json:"api_key"`
	Temperature      float64 `json:"temperature"`
	MaxTokens        int     `json:"max_tokens"`
	ModelVersion     string  `json:"model_version"`
	FirstMessageText string  `json:"first_message_text"`
	FirstMessageMode string  `json:"first_message_mode"`
	VoiceSpeed       float64 `json:"voice_speed"`
	VoiceEmotion     string   `json:"voice_emotion"`
	KnowledgeContext string   `json:"knowledge_context"`
	SupabaseUrl      string   `json:"supabase_url"`
	SupabaseKey      string   `json:"supabase_key"`
	ActiveDocIds       []string `json:"active_document_ids"`
	AssistantID        string   `json:"assistant_id"`
	WorkspaceID        string   `json:"workspace_id"`
	PostAnalysisPrompt string   `json:"post_analysis_prompt"`
	YandexEmail        string   `json:"yandex_email"`
	YandexAppPassword   string  `json:"yandex_app_password"`
	ChatMode           bool     `json:"chat_mode"`
}

type WSMessage struct {
	Type    string `json:"type"` // "text", "audio", "status"
	Text    string `json:"text,omitempty"`
	Content string `json:"content,omitempty"`
}

func handleTestCall(w http.ResponseWriter, r *http.Request) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Println("WS Upgrade Error:", err)
		return
	}
	defer conn.Close()

	log.Println("Клиент подключился")
	assistantID := r.URL.Query().Get("assistant_id")
	workspaceID := r.URL.Query().Get("workspace_id")
	log.Printf(">>> НОВОЕ ПОДКЛЮЧЕНИЕ: assistant_id=%s, workspace_id=%s <<<\n", assistantID, workspaceID)

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	
	startTime := time.Now()

	_, firstMsg, err := conn.ReadMessage()
	if err != nil {
		return
	}

	var config AssistantConfig
	json.Unmarshal(firstMsg, &config)
	if config.FolderID == "" {
		config.FolderID = os.Getenv("YANDEX_FOLDER_ID")
		if config.FolderID == "" {
			config.FolderID = "b1gt9ear1kuib5fkbumb" 
		}
	}
	if config.ApiKey == "" {
		config.ApiKey = os.Getenv("YANDEX_API_KEY")
	}

	apiKeyShort := ""
	if len(config.ApiKey) > 4 {
		apiKeyShort = config.ApiKey[len(config.ApiKey)-4:]
	}

	log.Printf(">>> ИСПОЛЬЗУЕМЫЕ КЛЮЧИ: FolderID='%s', ApiKey='...%s' (len=%d) <<<", 
		config.FolderID, apiKeyShort, len(config.ApiKey))

	if config.MaxTokens <= 0 {
		config.MaxTokens = 50 // Значение по умолчанию для коротких голосовых ответов
	}

	skClient, err := yandex.NewSpeechKitClient(ctx, config.ApiKey)
	if err != nil {
		log.Println("SpeechKit Client Error:", err)
		return
	}

	var history []yandex.Message
	fullPrompt := config.SystemPrompt
	if config.KnowledgeContext != "" {
		fullPrompt = fullPrompt + "\n\n### БАЗА ЗНАНИЙ (ИСПОЛЬЗУЙ ЭТИ ДАННЫЕ ДЛЯ ОТВЕТА):\n" + config.KnowledgeContext
	}
	// Инструкция для календаря
	if config.YandexEmail != "" && config.YandexAppPassword != "" {
		now := time.Now().Format("2006-01-02T15:04")
		fullPrompt = fullPrompt + "\n\n### ПРАВИЛО ЗАПИСИ В КАЛЕНДАРЬ:\nЕсли клиент просит записать его на встречу, в самом конце своего ответа добавь метку: [[YANDEX_CAL: ГГГГ-ММ-ДДTЧЧ:ММ:СС | Название]]. Текущая дата и время для расчета: " + now + ". ПРИМЕР: [[YANDEX_CAL: 2024-04-01T10:00:00 | Консультация]]."
	}
	
	// ОСОБЫЕ ИНСТРУКЦИИ ДЛЯ ЖИВОЙ РЕЧИ
	fullPrompt = fullPrompt + `
	### ОСОБЫЕ ИНСТРУКЦИИ ДЛЯ РЕЧИ:
	- Говори как человек, а не робот. Добавляй паузы для выразительности. 
	- Пиши время и даты СЛОВАМИ, а не цифрами (например, "в восемь утра" вместо "08:00", "десятого апреля"). Это критично для правильной озвучки.
	- ОТВЕЧАЙ ТОЛЬКО ЗА СЕБЯ (АССИСТЕНТА). Никогда не пиши реплики пользователя ("User:", "Пользователь:"). Останавливайся сразу после своей фразы.
	- Чтобы сделать паузу, используй троеточия... или техническую метку [[ sil 500 ]] (где 500 - миллисекунды).
	- Если нужно что-то выделить, ставь знак + перед гласной для ударения (например, при+вет, как дел+а?).
	- Говори четко и выговаривай звуки, когда это важно.
	
	### ПРАВИЛО ИГНОРИРОВАНИЯ ШУМА:
	Если ты видишь в фразе пользователя бессмысленный текст, отдельные звуки, междометия (ага, угу, э-э, кхм) или слова, которые выглядят как случайный фоновый шум без смысла — ИГНОРИРУЙ ИХ И ПРОДОЛЖАЙ СВОЮ ПРЕДЫДУЩУЮ МЫСЛЬ. Не извиняйся, не обращай внимания на шум и не переспрашивай "что вы сказали?". Представь, что собеседник просто кашлянул.
	`
	history = append(history, yandex.Message{Role: "system", Text: fullPrompt})

	// Вместо одного глобального стрима, мы будем создавать стрим на каждую utterance
	var (
		sttStream stt.Recognizer_RecognizeStreamingClient
		sttCtx    context.Context
		sttCancel context.CancelFunc
		gptCancel context.CancelFunc // Контекст для прерывания генерации GPT
		mu        sync.Mutex // Синхронизация состояния (history, sttStream)
		wsMu      sync.Mutex // Синхронизация записи в WebSocket
		
		// Биллинг-счетчики
		totalCharsUsed = 0
		totalTokens    = 0
		totalSTTSeconds = 0 // Учитывает кратные 15 секундам сессии
		currentSTTStart time.Time // Время старта текущего STT-вещания
	)
	
	// ОТЛАДКА: Проверяем подключение базы знаний
	if config.SupabaseUrl != "" && len(config.ActiveDocIds) > 0 {
		log.Printf(">>> ТЕСТ С БАЗОЙ ЗНАНИЙ: %d док. (IDs: %v) <<<", len(config.ActiveDocIds), config.ActiveDocIds)
	}


	// Запуск первого сообщения
	if config.FirstMessageMode == "bot_speaks_first" && config.FirstMessageText != "" {
		mu.Lock()
		history = append(history, yandex.Message{Role: "assistant", Text: config.FirstMessageText})
		mu.Unlock()

		go func(text string) {
			wsMu.Lock()
			conn.WriteJSON(WSMessage{Type: "bot_text_chunk", Text: text})
			conn.WriteJSON(WSMessage{Type: "bot_text_finished", Text: text})
			wsMu.Unlock()

			voiceID := config.VoiceID
			if voiceID == "" {
				voiceID = "alena"
			}
			speed := config.VoiceSpeed
			if speed <= 0 {
				speed = 1.0
			}
			
			emotion := config.VoiceEmotion
			if emotion == "" {
				emotion = "neutral"
			}
			audio, err := yandex.SynthesizeREST(config.FolderID, config.ApiKey, text, voiceID, speed, emotion)
			if err == nil {
				mu.Lock()
				totalCharsUsed += len(text)
				mu.Unlock()
				wsMu.Lock()
				conn.WriteMessage(websocket.BinaryMessage, audio)
				wsMu.Unlock()
			} else {
				log.Println("First message TTS err:", err)
			}
		}(config.FirstMessageText)
	}

	handleGPTAndTTS := func(gptCtx context.Context, text string) {
		log.Printf("User (STT): %s\n", text)
		mu.Lock()
		history = append(history, yandex.Message{Role: "user", Text: text})
		mu.Unlock()

		wsMu.Lock()
		conn.WriteJSON(WSMessage{Type: "user_text", Text: text})
		wsMu.Unlock()

		// Динамический RAG: Ищем релевантные куски в базе знаний
		var dynamicContext string
		if config.SupabaseUrl != "" && len(config.ActiveDocIds) > 0 {
			sbClient := supabase.NewClient(config.SupabaseUrl, config.SupabaseKey)
			
			// СТРАТЕГИЯ: Если документов мало, берем всё (Full Context Mode)
			// Это намного надежнее векторного поиска для небольших баз знаний
			if len(config.ActiveDocIds) <= 5 {
				log.Printf(">>> Режим полного контекста (Документов: %d) <<<", len(config.ActiveDocIds))
				
				// Формируем запрос для получения всех чанков этих документов
				var quotedIds []string
				for _, id := range config.ActiveDocIds {
					quotedIds = append(quotedIds, id)
				}
				idsStr := strings.Join(quotedIds, ",")
				queryUrl := fmt.Sprintf("%s/rest/v1/document_chunks?document_id=in.(%s)&select=content", config.SupabaseUrl, idsStr)
				
				req, _ := http.NewRequest("GET", queryUrl, nil)
				req.Header.Set("apikey", config.SupabaseKey)
				req.Header.Set("Authorization", "Bearer "+config.SupabaseKey)
				
				resp, err := http.DefaultClient.Do(req)
				if err == nil && resp != nil {
					if resp.StatusCode == 200 {
						var rawChunks []struct{ Content string `json:"content"` }
						if err := json.NewDecoder(resp.Body).Decode(&rawChunks); err == nil {
							var allTexts []string
							for _, c := range rawChunks {
								allTexts = append(allTexts, c.Content)
							}
							dynamicContext = strings.Join(allTexts, "\n\n")
							log.Printf(">>> УСПЕХ: Взято %d фрагментов напрямую из базы <<<", len(allTexts))
						}
						resp.Body.Close()
					} else {
						b, _ := io.ReadAll(resp.Body)
						resp.Body.Close()
						log.Printf(">>> Ошибка Supabase (Status: %d): %s <<<", resp.StatusCode, string(b))
					}
				} else {
					log.Printf(">>> Ошибка сети к Supabase: %v <<<", err)
				}
			} else {
				// Векторный поиск для больших баз (RAG Mode)
				log.Printf(">>> Режим векторного поиска (Текст: %s) <<<", text)
				emb, err := yandex.GetEmbeddings(config.FolderID, config.ApiKey, text)
				if err == nil {
					matches, err := sbClient.MatchDocuments(emb, 0.2, 5, config.ActiveDocIds)
					if err == nil && len(matches) > 0 {
						var chunks []string
						for _, m := range matches {
							log.Printf("   [RAG Match] score: %.4f | text: %s...", m.Similarity, m.Content[:50])
							chunks = append(chunks, m.Content)
						}
						dynamicContext = strings.Join(chunks, "\n\n---\n")
						log.Printf(">>> Найдено %d релевантных кусков (AI Mode) <<<\n", len(matches))
					}
				}
			}
		}

		// Запускаем GPT стриминг
		mu.Lock()
		currentHistory := make([]yandex.Message, len(history))
		copy(currentHistory, history)
		mu.Unlock()

		// Если нашли динамический контекст, добавляем его в историю как системную вставку для текущего хода
		if dynamicContext != "" {
			// Добавляем контекст в САМЫЙ КОНЕЦ перед генерацией как системную инструкцию
			currentHistory = append(currentHistory, yandex.Message{
				Role: "system",
				Text: "### СПРАВОЧНЫЕ ДАННЫЕ ИЗ БАЗЫ ЗНАНИЙ (ОБЯЗАТЕЛЬНО ИСПОЛЬЗУЙ ДЛЯ ОТВЕТА):\n" + dynamicContext,
			})
			log.Printf(">>> Контекст RAG добавлен в историю запроса <<<")
		}

		gptChan, err := yandex.ChatGPTStream(gptCtx, config.FolderID, config.ApiKey, config.ModelVersion, config.Temperature, config.MaxTokens, currentHistory)
		if err != nil {
			log.Println("GPT Stream Error:", err)
			return
		}

		// Разделяем токены на входящие (примерно 1 токен = 3.5 символа) и считаем их сразу
		var currentInputChars int
		for _, m := range currentHistory {
			currentInputChars += len(m.Text)
		}
		mu.Lock()
		totalTokens += (currentInputChars / 3) + 10 // + входящий контекст
		mu.Unlock()

		var fullAssistantReply strings.Builder
		var sentenceBuffer strings.Builder
		commandExecuted := false

		for chunk := range gptChan {
			mu.Lock()
			totalTokens += len([]rune(chunk)) / 3 // приблизительно исходящие токены
			mu.Unlock()

			// ПРЕДОХРАНИТЕЛЬ ОТ ГАЛЛЮЦИНАЦИЙ: если ИИ начал писать за пользователя - обрываем
			fullAssistantReply.WriteString(chunk)
			currentFullText := fullAssistantReply.String()
			if strings.Contains(currentFullText, "Пользователь:") || strings.Contains(currentFullText, "User:") || strings.Contains(currentFullText, "пользователь:") {
				log.Printf(">>> ПРЕДОХРАНИТЕЛЬ: ИИ начал галлюцинировать (самодиалог). Генерация прервана. <<<")
				break 
			}

			sentenceBuffer.WriteString(chunk)

			// Перехват команды календаря из потока
			totalText := fullAssistantReply.String()
			if strings.Contains(totalText, "[[YANDEX_CAL:") && strings.Contains(totalText, "]]") && !commandExecuted {
				commandExecuted = true
				startIdx := strings.Index(totalText, "[[")
				endIdx := strings.Index(totalText, "]]") + 2
				command := totalText[startIdx:endIdx]
				
				// Вырезаем команду из sentenceBuffer, чтобы её не озвучило TTS
				cleanChunk := strings.ReplaceAll(chunk, command, "")
				_ = cleanChunk // (временно, так как всё равно идет sentence)
				
				// Запускаем запись в календарь асинхронно
				if config.YandexEmail != "" && config.YandexAppPassword != "" {
					// Убираем внешние скобки [[ ... ]]
                    inner := strings.TrimSpace(strings.Trim(command, "[]"))
                    // Ожидается YANDEX_CAL: YYYY-MM-DDTHH:MM:SS | Название
                    if strings.HasPrefix(inner, "YANDEX_CAL:") {
                        content := strings.TrimPrefix(inner, "YANDEX_CAL:")
                        dataParts := strings.Split(content, "|")
                        if len(dataParts) >= 1 {
                            dateStr := strings.TrimSpace(dataParts[0])
                            summary := "Запись от Ассистента"
                            if len(dataParts) > 1 {
                                summary = strings.TrimSpace(dataParts[1])
                            }
                            log.Printf(">>> ЗАПУСК ЗАПИСИ (CalDAV): %s на %s <<<\n", summary, dateStr)
                            go func() {
                                err := yandex.AddCalendarEvent(config.YandexEmail, config.YandexAppPassword, summary, dateStr, "Звонок через АИ Ассистента")
                                if err != nil {
                                    log.Printf("!!! ОШИБКА КАЛЕНДАРЯ: %v !!!\n", err)
                                }
                            }()
                        }
                    }
				}
				
				// Очищаем sentenceBuffer от команды (оставляем только текст до команды)
				currentSentenceText := sentenceBuffer.String()
				cleanSentence := strings.ReplaceAll(currentSentenceText, command, "")
				sentenceBuffer.Reset()
				sentenceBuffer.WriteString(cleanSentence)
				
				// Помечаем в истории, что команда была (но из финальной истории тоже вырежем)
			}

			// Прячем от пользователя технические метки
			reDisplay := regexp.MustCompile(`(?i)\[\[.*?\]\]|sil<.*?>|sil\s?\d+|сил\s?\d+|пауза\s?\d+`)
			displayChunk := reDisplay.ReplaceAllString(chunk, "")
			
			// Если после очистки остался только мусор от скобок
			displayChunk = strings.ReplaceAll(displayChunk, "[[", "")
			displayChunk = strings.ReplaceAll(displayChunk, "]]", "")
			
			if displayChunk != "" || !strings.Contains(chunk, "[") {
				wsMu.Lock()
				conn.WriteJSON(WSMessage{Type: "bot_text_chunk", Text: displayChunk})
				wsMu.Unlock()
			}

			// Если накопилось предложение
			if strings.ContainsAny(chunk, ".!?\n") {
				sentence := strings.TrimSpace(sentenceBuffer.String())
				if sentence != "" {
					voiceID := config.VoiceID
					if voiceID == "" {
						voiceID = "alena"
					}
					speed := config.VoiceSpeed
					if speed <= 0 {
						speed = 1.0
					}
					emotion := config.VoiceEmotion
					if emotion == "" {
						emotion = "neutral"
					}

					// Очистка текста от технических тегов перед синтезом
					// Удаляем [[...]], sil<...>, sil ... и кириллические варианты "сил 500"
					reTags := regexp.MustCompile(`(?i)\[\[.*?\]\]|sil<.*?>|sil\s?\d+|сил\s?\d+|пауза\s?\d+`)
					cleanSentence := reTags.ReplaceAllString(sentence, "")
					
					cleanSentence = strings.ReplaceAll(cleanSentence, "[[", "")
					cleanSentence = strings.ReplaceAll(cleanSentence, "]]", "")
					
					// Нормализация времени для голоса (08:00 -> 8 часов)
					reTime := regexp.MustCompile(`(\d{1,2}):00`)
					cleanSentence = reTime.ReplaceAllStringFunc(cleanSentence, func(s string) string {
						return strings.TrimPrefix(strings.Split(s, ":")[0], "0") + " часов"
					})
					cleanSentence = regexp.MustCompile(`\b0(\d)\b`).ReplaceAllString(cleanSentence, "$1")
					
					cleanSentence = strings.TrimSpace(cleanSentence)

					if cleanSentence == "" || cleanSentence == "." || cleanSentence == "!" || cleanSentence == "?" {
						sentenceBuffer.Reset()
						continue
					}

					if !config.ChatMode {
						log.Printf(">>> TTS (Cleaned): %s <<<", cleanSentence)
						audio, err := yandex.SynthesizeREST(config.FolderID, config.ApiKey, cleanSentence, voiceID, speed, emotion)
						if err == nil {
							mu.Lock()
							totalCharsUsed += len(sentence)
							mu.Unlock()
							// Отправляем чанк аудио на фронт
							select {
							case <-gptCtx.Done():
								// Прервано, не отправляем аудио
							default:
								wsMu.Lock()
								conn.WriteMessage(websocket.BinaryMessage, audio)
								wsMu.Unlock()
							}
						}
					} else {
						// В режиме чата просто логируем текст предложения
						log.Printf(">>> CHAT REPLY CHUNK: %s <<<", cleanSentence)
					}
					sentenceBuffer.Reset()
				}
			}
		}

		// Добавляем прерванный или полный ответ в историю
		finalReply := fullAssistantReply.String()
		if finalReply != "" {
			mu.Lock()
			history = append(history, yandex.Message{Role: "assistant", Text: finalReply})
			mu.Unlock()
			
			wsMu.Lock()
			conn.WriteJSON(WSMessage{Type: "bot_text_finished", Text: finalReply})
			wsMu.Unlock()
		}
	}

	startSTTStream := func() {
		if sttCancel != nil {
			sttCancel()
		}
		sttCtx, sttCancel = context.WithCancel(ctx)
		stream, err := skClient.StreamSTT(config.FolderID)
		if err != nil {
			log.Println("STT Stream Init Error:", err)
			return
		}
		sttStream = stream
		currentSTTStart = time.Now()

		go func(currentStream stt.Recognizer_RecognizeStreamingClient, cCtx context.Context) {
			hasFinal := false
			var lastInterruptTime time.Time

			for {
				resp, err := currentStream.Recv()
				if err != nil {
					if err != io.EOF && cCtx.Err() == nil {
						log.Println("STT Recv Error:", err)
					}
					return
				}

				if partial := resp.GetPartial(); partial != nil && !hasFinal {
					mu.Lock()
					if gptCancel != nil {
						var text string
						for _, alt := range partial.GetAlternatives() {
							text += alt.GetText()
						}
						text = strings.TrimSpace(text)
						
						if len([]rune(text)) > 4 {
							gptCancel()
							gptCancel = nil
							lastInterruptTime = time.Now()
							
							log.Printf(">>> ИИ ПРЕРВАН: Услышал '%s' <<<", text)
							wsMu.Lock()
							conn.WriteJSON(WSMessage{Type: "interrupt"})
							wsMu.Unlock()
						}
					}
					mu.Unlock()
				}

				if final := resp.GetFinal(); final != nil {
					hasFinal = true
					for _, variant := range final.GetAlternatives() {
						text := variant.GetText()
						if text == "" {
							continue
						}
						
						mu.Lock()
						if gptCancel != nil {
							gptCancel()
							lastInterruptTime = time.Now()
						}
						
						// Если прерывание было совсем недавно, выждем паузу в 2 секунды
						// чтобы бот не "перебивал" эхо или остатки фразы
						if !lastInterruptTime.IsZero() {
							elapsed := time.Since(lastInterruptTime)
							if elapsed < 2*time.Second {
								waitTime := 2*time.Second - elapsed
								log.Printf(">>> Пауза после прерывания: %v <<<", waitTime)
								time.Sleep(waitTime)
							}
						}

						wsMu.Lock()
						conn.WriteJSON(WSMessage{Type: "interrupt"})
						wsMu.Unlock()

						var gptCtx context.Context
						gptCtx, gptCancel = context.WithCancel(ctx)
						mu.Unlock()

						go handleGPTAndTTS(gptCtx, text)
					}
				}
			}
		}(sttStream, sttCtx)
	}

	defer func() {
		// Даем небольшую паузу, чтобы GPT успел дописать последний ответ в историю
		time.Sleep(1500 * time.Millisecond)
		
		mu.Lock()
		if sttCancel != nil { sttCancel() }
		if gptCancel != nil { gptCancel() }

		// Собираем транскрипт (пропуская system)
		var transcriptBuffer strings.Builder
		for _, msg := range history {
			if msg.Role == "user" {
				transcriptBuffer.WriteString("Вы: " + msg.Text + "\n")
			} else if msg.Role == "assistant" {
				transcriptBuffer.WriteString("Ассистент: " + msg.Text + "\n\n")
			}
		}
		transcript := transcriptBuffer.String()
		mu.Unlock()

		conn.Close()
		log.Println(">>> Тестовая сессия закрыта, ресурсы очищены <<<")

		// Сохраняем лог в БД
		sUrl := config.SupabaseUrl
		if sUrl == "" { sUrl = os.Getenv("SUPABASE_URL") }
		sKey := config.SupabaseKey
		if sKey == "" { sKey = os.Getenv("SUPABASE_KEY") }

		if sUrl != "" && sKey != "" && workspaceID != "" && transcript != "" {
			log.Printf(">>> СОХРАНЕНИЕ В SUPABASE: Workspace=%s, Assistant=%s, Symbols=%d <<<", workspaceID, assistantID, len(transcript))
			duration := int(time.Since(startTime).Seconds())
			
			// Более точный расчет стоимости (примерные цены Яндекса)
			sttCost := float64(totalSTTSeconds) * (0.4 / 15.0)
			ttsCost := float64(totalCharsUsed) * (0.4 / 1000.0)
			gptCost := float64(totalTokens) * (0.4 / 1000.0)
			totalCost := sttCost + ttsCost + gptCost
			
			targetLabel := "Голосовой тест"
			callType := "voice_test"
			if config.ChatMode {
				targetLabel = "Текстовый тест"
				callType = "chat_test"
			}

			sbClient := supabase.NewClient(sUrl, sKey)
			err := sbClient.SaveCallLog(supabase.CallLog{
				WorkspaceID:     workspaceID,
				AssistantID:     assistantID,
				CallType:        callType,
				Status:          "completed",
				DurationSeconds: duration,
				Transcript:      transcript,
				Cost:            totalCost,
				TargetPhone:     targetLabel,
			})
			if err != nil {
				log.Printf("!!! ОШИБКА СОХРАНЕНИЯ В SUPABASE: %v !!!\n", err)
			} else {
				log.Println(">>> УСПЕХ: Лог звонка сохранен в историю <<<")
			}
		} else {
			log.Printf(">>> ПРОПУСК СОХРАНЕНИЯ: URL=%v, Key=%v, Workspace=%v, TranscriptLen=%d <<<", 
				sUrl != "", sKey != "", workspaceID != "", len(transcript))
		}
	}()

	for {
		messageType, p, err := conn.ReadMessage()
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				log.Printf("WS Read Error: %v\n", err)
			}
			break
		}

		if messageType == websocket.TextMessage {
			log.Printf("Received Text Message: %s\n", string(p))
			var msg WSMessage
			if err := json.Unmarshal(p, &msg); err == nil {
				if msg.Type == "audio_start" {
					log.Println(">>> Frontend sent audio_start")
					mu.Lock()
					startSTTStream()
					mu.Unlock()
				} else if msg.Type == "audio_stop" {
					log.Println(">>> Frontend sent audio_stop")
					mu.Lock()
					if sttStream != nil {
						sttStream.CloseSend() // ВАЖНО: говорим Яндексу, что мы закончили отправлять аудио
						sttStream = nil
						// STT тарифицируется кратно 15 секундам (минимум 15)
						sessionSeconds := int(time.Since(currentSTTStart).Seconds())
						if sessionSeconds < 15 {
							sessionSeconds = 15
						} else {
							sessionSeconds = ((sessionSeconds / 15) + 1) * 15
						}
						totalSTTSeconds += sessionSeconds
					}
					mu.Unlock()
				} else if msg.Type == "user_text" && msg.Text != "" {
					log.Printf(">>> ПОЛУЧЕН ТЕКСТ ИЗ ЧАТА: %s <<<", msg.Text)
					
					mu.Lock()
					if gptCancel != nil {
						gptCancel()
					}
					
					// Прерываем воспроизведение на фронтенде
					wsMu.Lock()
					conn.WriteJSON(WSMessage{Type: "interrupt"})
					wsMu.Unlock()

					var gptCtx context.Context
					gptCtx, gptCancel = context.WithCancel(ctx)
					mu.Unlock()

					go handleGPTAndTTS(gptCtx, msg.Text)
				}
			} else {
				log.Printf("JSON Unmarshal error: %v\n", err)
			}
		} else if messageType == websocket.BinaryMessage {
			mu.Lock()
			if sttStream == nil {
				// Если стрим еще не создан (напр. фронт не прислал audio_start), создаем его
				startSTTStream()
			}
			err = sttStream.Send(&stt.StreamingRequest{
				Event: &stt.StreamingRequest_Chunk{
					Chunk: &stt.AudioChunk{
						Data: p,
					},
				},
			})
			mu.Unlock()

			if err != nil {
				log.Println("STT Send Error:", err)
			}
		}
	}
	// Конец основной функции
}

func saveCallAndAnalyze(config AssistantConfig, transcript string, durationSec int, charsUsed int, tokensUsed int, sttBillableSeconds int) {
	if config.AssistantID == "" || config.SupabaseUrl == "" {
		return
	}

	// Расчет стоимости
	sttCost := float64(sttBillableSeconds) / 60.0 * RateSTTPerMin
	ttsCost := float64(charsUsed) * RateTTSPerChar
	
	gptRate := RateGPTLiteToken
	if config.ModelVersion == "yandexgpt-pro" {
		gptRate = RateGPTProToken
	}
	gptCost := float64(tokensUsed) * gptRate
	
	totalCost := sttCost + ttsCost + gptCost

	analysis := ""
	finalStatus := "completed" // Дефолт

	// Если есть промпт для анализа — просим GPT проанализировать
	if config.PostAnalysisPrompt != "" {
		analysisPrompt := fmt.Sprintf("ПРОМПТ ДЛЯ АНАЛИЗА:\n%s\n\nТРАНСКРИПТ РАЗГОВОРА:\n%s\n\nТвоя задача: проанализируй разговор и верни ответ в формате: { \"status\": \"...\", \"summary\": \"...\" }", config.PostAnalysisPrompt, transcript)
		
		messages := []yandex.Message{{Role: "system", Text: analysisPrompt}}
		// Используем блокирующий запрос GPT (не стрим)
		respChan, err := yandex.ChatGPTStream(context.Background(), config.FolderID, config.ApiKey, config.ModelVersion, 0.3, 500, messages)
		if err == nil {
			var fullResp strings.Builder
			for chunk := range respChan {
				fullResp.WriteString(chunk)
			}
			analysis = fullResp.String()
			
			// Пытаемся вытащить статус из JSON-ответа модели
			type GPTAnalysis struct {
				Status  string `json:"status"`
				Summary string `json:"summary"`
			}
			var result GPTAnalysis
			// Очистка от markdown если есть
			cleanJson := strings.TrimSpace(fullResp.String())
			cleanJson = strings.TrimPrefix(cleanJson, "```json")
			cleanJson = strings.TrimSuffix(cleanJson, "```")
			
			if err := json.Unmarshal([]byte(cleanJson), &result); err == nil {
				if result.Status != "" {
					finalStatus = result.Status
				}
			}
		}
	}

	// Сохраняем звонок в Supabase
	payload := map[string]interface{}{
		"assistant_id":     config.AssistantID,
		"workspace_id":     config.WorkspaceID,
		"transcript":       transcript,
		"status":           finalStatus,
		"analysis":         analysis,
		"duration_seconds":  durationSec,
		"tokens_used":      tokensUsed,
		"characters_used":  charsUsed,
		"cost":             totalCost,
		"call_type":        "test",
		"target_phone":     "Browser Test", // Для базы данных, чтобы не было NULL
	}
	body, _ := json.Marshal(payload)
	req, _ := http.NewRequest("POST", config.SupabaseUrl+"/rest/v1/calls", bytes.NewBuffer(body))
	req.Header.Set("apikey", config.SupabaseKey)
	req.Header.Set("Authorization", "Bearer "+config.SupabaseKey)
	req.Header.Set("Content-Type", "application/json")
	
	resp, err := http.DefaultClient.Do(req)
	logInfo := ""
	if err != nil {
		logInfo = fmt.Sprintf("Ошибка запроса в Supabase: %v", err)
		log.Println(logInfo)
	} else if resp != nil {
		bodyBytes, _ := io.ReadAll(resp.Body)
		logInfo = fmt.Sprintf("Supabase API: HTTP %d, Response: %s\n", resp.StatusCode, string(bodyBytes))
		log.Printf(logInfo)
		resp.Body.Close()
	}
	
	f, _ := os.OpenFile("db_log.txt", os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0644)
	if f != nil {
		f.WriteString(logInfo + "\n")
		f.Close()
	}

	log.Printf(">>> Анализ завершен. Статус звонка: %s <<<\n", finalStatus)
}

func handleVectorize(w http.ResponseWriter, r *http.Request) {
	// Добавляем CORS заголовки
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusOK)
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Only POST allowed", http.StatusMethodNotAllowed)
		return
	}
	apiKey := os.Getenv("YANDEX_API_KEY")
	folderID := os.Getenv("YANDEX_FOLDER_ID")
	supabaseUrl := os.Getenv("SUPABASE_URL")
	supabaseKey := os.Getenv("SUPABASE_KEY")

	log.Println(">>> Принимаю запрос на векторизацию...")
	go func() {
		err := rag.ProcessPendingDocuments(folderID, apiKey, supabaseUrl, supabaseKey)
		if err != nil {
			log.Println("Vectorization Error:", err)
		} else {
			log.Println(">>> Векторизация завершена успешно!")
		}
	}()

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusAccepted) // Запущенно в фоне
	json.NewEncoder(w).Encode(map[string]string{"status": "processing"})
}

func main() {
	// Загружаем .env файл
	err := godotenv.Load()
	if err != nil {
		log.Println("Предупреждение: .env файл не найден, используются системные переменные")
	}

	http.HandleFunc("/ws/test-assistant", handleTestCall)
	http.HandleFunc("/api/vectorize", handleVectorize)
	
	log.Println("Voice Engine running on :8080")
	http.ListenAndServe(":8080", nil)
}
