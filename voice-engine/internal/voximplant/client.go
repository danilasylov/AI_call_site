package voximplant

import (
	"crypto/rsa"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v4"
)

// VoxConfig хранит настройки для работы с Voximplant Management API.
type VoxConfig struct {
	AccountID  string
	KeyID      string
	PrivateKey *rsa.PrivateKey
}

// PhoneNumber описывает структуру купленного телефонного номера
type PhoneNumber struct {
	ID          string `json:"id"`
	Phone       string `json:"phone"`
	Region      string `json:"region"`
	Purpose     string `json:"purpose"`
	IsActive    bool   `json:"is_active"`
	AssistantID string `json:"assistant_id,omitempty"`
}

var Config VoxConfig

// InitConfig инициализирует API ключи.
func InitConfig(accountID, keyID, privateKeyStr string) {
	Config.AccountID = accountID
	Config.KeyID = keyID
	
	// Очищаем строку ключа от лишних экранирований, если они есть из .env
	privateKeyStr = strings.ReplaceAll(privateKeyStr, "\\n", "\n")
	
	key, err := jwt.ParseRSAPrivateKeyFromPEM([]byte(privateKeyStr))
	if err != nil {
		log.Printf("Voximplant Init Error: Не удалось разобрать Private Key: %v\n", err)
	} else {
		Config.PrivateKey = key
		log.Printf("Voximplant API Init (Account: %s). Key загружен успешно.\n", accountID)
	}
}

func generateJWT() (string, error) {
	if Config.PrivateKey == nil {
		return "", fmt.Errorf("Private key is missing or invalid")
	}

	token := jwt.NewWithClaims(jwt.SigningMethodRS256, jwt.MapClaims{
		"iss": Config.AccountID,
		"iat": time.Now().Unix(),
		"exp": time.Now().Add(time.Minute * 10).Unix(),
	})
	token.Header["kid"] = Config.KeyID

	return token.SignedString(Config.PrivateKey)
}

// GetNumbers возвращает список реальных номеров из платформы
func GetNumbers() ([]PhoneNumber, error) {
	log.Println("[Voximplant API]: Fetching real numbers for account...")

	token, err := generateJWT()
	if err != nil {
		log.Println("Voximplant Auth Error:", err)
		return nil, err
	}

	url := fmt.Sprintf("https://api.voximplant.com/platform_api/GetPhoneNumbers?account_id=%s", Config.AccountID)
	req, _ := http.NewRequest("GET", url, nil)
	req.Header.Set("Authorization", "Bearer "+token)

	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	bodyBytes, _ := io.ReadAll(resp.Body)
	log.Printf("[Voximplant RAW Response]: %s\n", string(bodyBytes))

	var apiResult struct {
		Result []struct {
			PhoneNumber string `json:"phone_number"`
			PhoneRegion string `json:"phone_region_name"`
			Active      bool   `json:"active"`
		} `json:"result"`
	}

	if err := json.Unmarshal(bodyBytes, &apiResult); err != nil {
		return nil, fmt.Errorf("не удалось распарсить ответ API: %v", err)
	}

	var numbers []PhoneNumber
	for i, n := range apiResult.Result {
		numbers = append(numbers, PhoneNumber{
			ID:       fmt.Sprintf("vox_%d", i),
			Phone:    n.PhoneNumber,
			Region:   n.PhoneRegion,
			Purpose:  "Voximplant Number",
			IsActive: n.Active,
		})
	}

	return numbers, nil
}

// GetCategories получает категории номеров для страны
func GetCategories(countryCode string) ([]map[string]interface{}, error) {
	token, err := generateJWT()
	if err != nil { return nil, err }
	url := fmt.Sprintf("https://api.voximplant.com/platform_api/GetPhoneNumberCategories/?account_id=%s&country_code=%s", Config.AccountID, countryCode)
	req, _ := http.NewRequest("GET", url, nil)
	req.Header.Set("Authorization", "Bearer "+token)
	resp, err := (&http.Client{Timeout: 10 * time.Second}).Do(req)
	if err != nil { return nil, err }
	defer resp.Body.Close()
	bytes, _ := io.ReadAll(resp.Body)
	var apiResult struct { Result []map[string]interface{} `json:"result"` }
	json.Unmarshal(bytes, &apiResult)
	return apiResult.Result, nil
}

// GetRegions получает регионы для выбранной категории
func GetRegions(countryCode, category string) ([]map[string]interface{}, error) {
	token, err := generateJWT()
	if err != nil { return nil, err }
	url := fmt.Sprintf("https://api.voximplant.com/platform_api/GetPhoneNumberRegions/?account_id=%s&country_code=%s&phone_category_name=%s", Config.AccountID, countryCode, category)
	req, _ := http.NewRequest("GET", url, nil)
	req.Header.Set("Authorization", "Bearer "+token)
	resp, err := (&http.Client{Timeout: 10 * time.Second}).Do(req)
	if err != nil { return nil, err }
	defer resp.Body.Close()
	bytes, _ := io.ReadAll(resp.Body)
	var apiResult struct { Result []map[string]interface{} `json:"result"` }
	json.Unmarshal(bytes, &apiResult)
	return apiResult.Result, nil
}

// GetAvailableNumbers ищет свободные для покупки номера с фильтром по региону (опционально)
func GetAvailableNumbers(countryCode, category, regionId string) ([]PhoneNumber, error) {
	token, err := generateJWT()
	if err != nil {
		return nil, err
	}

	url := fmt.Sprintf("https://api.voximplant.com/platform_api/GetNewPhoneNumbers/?account_id=%s&country_code=%s&phone_category_name=%s&count=20", Config.AccountID, countryCode, category)
	if regionId != "" {
		url += fmt.Sprintf("&phone_region_id=%s", regionId)
	}

	req, _ := http.NewRequest("GET", url, nil)
	req.Header.Set("Authorization", "Bearer "+token)

	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	bodyBytes, _ := io.ReadAll(resp.Body)
	log.Printf("[Voximplant GetNewPhoneNumbers]: %s\n", string(bodyBytes))

	var apiResult struct {
		Result []struct {
			PhoneNumber string `json:"phone_number"`
			PhoneRegion string `json:"phone_region_name"`
		} `json:"result"`
	}

	if err := json.Unmarshal(bodyBytes, &apiResult); err != nil {
		return nil, fmt.Errorf("ошибка парсинга доступных номеров: %v", err)
	}

	var numbers []PhoneNumber
	for i, n := range apiResult.Result {
		numbers = append(numbers, PhoneNumber{
			ID:      fmt.Sprintf("avail_%d", i),
			Phone:   n.PhoneNumber,
			Region:  n.PhoneRegion,
			Purpose: "Доступен к покупке",
		})
	}

	return numbers, nil
}

// BuyNumber симулирует или делает реальную покупку нового номера.
func BuyNumber(countryCode, category, number string) error {
	log.Printf("[Voximplant API]: Purchasing new number %s in %s...\n", number, countryCode)
	token, err := generateJWT()
	if err != nil {
		return err
	}

	url := fmt.Sprintf("https://api.voximplant.com/platform_api/AttachPhoneNumber/?account_id=%s&country_code=%s&phone_category_name=%s&phone_number=%s", Config.AccountID, countryCode, category, number)
	req, _ := http.NewRequest("POST", url, nil)
	req.Header.Set("Authorization", "Bearer "+token)

	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	bodyBytes, _ := io.ReadAll(resp.Body)
	log.Printf("[Voximplant AttachPhoneNumber]: %s\n", string(bodyBytes))

	if resp.StatusCode != 200 {
		return fmt.Errorf("ошибка при покупке номера, код %d", resp.StatusCode)
	}

	return nil
}
