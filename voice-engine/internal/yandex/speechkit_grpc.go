package yandex

import (
	"context"
	"crypto/tls"

	"github.com/yandex-cloud/go-genproto/yandex/cloud/ai/stt/v3"
	"github.com/yandex-cloud/go-genproto/yandex/cloud/ai/tts/v3"
	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials"
	"google.golang.org/grpc/metadata"
)

type SpeechKitClient struct {
	apiKey string
	ctx    context.Context
}

func NewSpeechKitClient(ctx context.Context, apiKey string) (*SpeechKitClient, error) {
	return &SpeechKitClient{apiKey: apiKey, ctx: ctx}, nil
}

func (c *SpeechKitClient) getCtx(folderID string) context.Context {
	md := metadata.New(map[string]string{
		"authorization": "Api-Key " + c.apiKey,
		"x-folder-id":    folderID,
	})
	return metadata.NewOutgoingContext(c.ctx, md)
}

func (c *SpeechKitClient) StreamSTT(folderID string) (stt.Recognizer_RecognizeStreamingClient, error) {
	// Используем безопасный TLS конфиг
	creds := credentials.NewTLS(&tls.Config{
		InsecureSkipVerify: false,
	})

	conn, err := grpc.DialContext(c.ctx, "stt.api.cloud.yandex.net:443", grpc.WithTransportCredentials(creds))
	if err != nil {
		return nil, err
	}

	sttClient := stt.NewRecognizerClient(conn)
	stream, err := sttClient.RecognizeStreaming(c.getCtx(folderID))
	if err != nil {
		return nil, err
	}

	err = stream.Send(&stt.StreamingRequest{
		Event: &stt.StreamingRequest_SessionOptions{
			SessionOptions: &stt.StreamingOptions{
				RecognitionModel: &stt.RecognitionModelOptions{
					AudioFormat: &stt.AudioFormatOptions{
						AudioFormat: &stt.AudioFormatOptions_RawAudio{
							RawAudio: &stt.RawAudio{
								AudioEncoding:    stt.RawAudio_LINEAR16_PCM,
								SampleRateHertz:  16000,
								AudioChannelCount: 1,
							},
						},
					},
				},
			},
		},
	})
	
	return stream, err
}

func (c *SpeechKitClient) SynthesizeStream(folderID, text, voiceID string) (tts.Synthesizer_UtteranceSynthesisClient, error) {
	creds := credentials.NewTLS(&tls.Config{
		InsecureSkipVerify: false,
	})

	conn, err := grpc.DialContext(c.ctx, "tts.api.cloud.yandex.net:443", grpc.WithTransportCredentials(creds))
	if err != nil {
		return nil, err
	}

	ttsClient := tts.NewSynthesizerClient(conn)
	stream, err := ttsClient.UtteranceSynthesis(c.getCtx(folderID), &tts.UtteranceSynthesisRequest{
		Utterance: &tts.UtteranceSynthesisRequest_Text{
			Text: text,
		},
		OutputAudioSpec: &tts.AudioFormatOptions{
			AudioFormat: &tts.AudioFormatOptions_RawAudio{
				RawAudio: &tts.RawAudio{
					AudioEncoding:    tts.RawAudio_LINEAR16_PCM,
					SampleRateHertz:  16000,
				},
			},
		},
	})

	return stream, err
}
