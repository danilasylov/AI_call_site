"use client";

import { useState, useRef, useEffect } from "react";
import { 
  Dialog, DialogContent, DialogTitle, DialogActions, 
  Button, IconButton, Typography, Box, CircularProgress, 
  Divider, Paper, Avatar, Tooltip, Stack, Chip
} from "@mui/material";
import { 
  Mic, MicOff, VolumeUp, Close, Refresh, CheckCircle, Receipt, 
  GraphicEq, ErrorOutline
} from "@mui/icons-material";
import { supabase } from "@/lib/supabase";

interface VoiceTestModalProps {
  isOpen: boolean;
  onClose: () => void;
  assistant: any;
  workspace?: any;
}

export function VoiceTestModal({ isOpen, onClose, assistant, workspace }: VoiceTestModalProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isAutoMode, setIsAutoMode] = useState(true);
  const [status, setStatus] = useState<"idle" | "listening" | "processing" | "speaking">("idle");
  const [isFinished, setIsFinished] = useState(false);
  const [messages, setMessages] = useState<{ role: "user" | "bot"; text: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  
  const wsRef = useRef<WebSocket | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const silenceStartRef = useRef<number | null>(null);
  
  const SILENCE_THRESHOLD = 0.035;
  const SILENCE_DURATION = 2000;
  const isProcessingRef = useRef(false);
  const audioQueueRef = useRef<Blob[]>([]);
  const isPlayingRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      const loadAndConnect = async () => {
        let context = "";
        if (assistant.knowledge_docs && assistant.knowledge_docs.length > 0) {
          const { data } = await supabase
            .from('document_chunks')
            .select('content')
            .in('document_id', assistant.knowledge_docs);
          
          if (data) {
            context = data.map(c => c.content).join("\n\n");
          }
        }
        connectWebSocket();
        audioPlayerRef.current = new Audio();
      };
      
      loadAndConnect();
    } else {
      disconnectWebSocket();
      setMessages([]);
      setStatus("idle");
      setIsFinished(false);
    }
    return () => disconnectWebSocket();
  }, [isOpen]);
  
  const handleFinishTest = () => {
    disconnectWebSocket();
    setIsFinished(true);
  };

  const connectWebSocket = () => {
    const ws = new WebSocket("ws://localhost:8080/ws/test-assistant");
    wsRef.current = ws;
    ws.onopen = () => {
      ws.binaryType = "arraybuffer";
      ws.send(JSON.stringify({
        system_prompt: assistant.system_prompt,
        voice_id: assistant.voice_id || "alena",
        voice_speed: Number(assistant.voice_speed) || 1.0,
        voice_emotion: assistant.voice_emotion || "neutral",
        folder_id: "b1gt9ear1kuib5fkbumb",
        temperature: assistant.temperature || 0.7,
        max_tokens: Number(assistant.max_tokens) || 150,
        model_version: assistant.model_version || "yandexgpt-lite",
        first_message_text: assistant.first_message_text,
        first_message_mode: assistant.first_message_mode || "bot_speaks_first",
        supabase_url: process.env.NEXT_PUBLIC_SUPABASE_URL,
        supabase_key: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
        active_document_ids: assistant.knowledge_docs || [],
        assistant_id: assistant.id,
        workspace_id: assistant.workspace_id,
        post_analysis_prompt: assistant.post_analysis_prompt,
        yandex_email: assistant.calendar_enabled ? (workspace?.yandex_calendar_email || "") : "",
        yandex_app_password: assistant.calendar_enabled ? (workspace?.yandex_calendar_password || "") : ""
      }));
      
      startRecording();
    };
    ws.onmessage = async (event) => {
      if (typeof event.data === "string") {
        const data = JSON.parse(event.data);
        if (data.type === "user_text") {
          setMessages(prev => {
            const last = prev[prev.length - 1];
            if (last && last.role === "user") {
               const newMsgs = [...prev];
               newMsgs[newMsgs.length - 1] = { role: "user", text: data.content };
               return newMsgs;
            }
            return [...prev, { role: "user", text: data.content }];
          });
        } else if (data.type === "bot_text_chunk") {
          if (!data.content || typeof data.content !== 'string') return;
          
          // Дополнительная очистка на фронте для чистоты чата
          const cleanChunk = data.content.replace(/\[\[.*?\]\]/g, '').replace(/sil\s?\d+/gi, '').replace(/sil<.*?>/g, '');
          if (!cleanChunk && data.content.includes('[')) return; // Игнорируем технические чанки

          setMessages(prev => {
            const last = prev[prev.length - 1];
            if (last && last.role === "bot" && last.text !== assistant.first_message_text) {
              const newMsgs = [...prev];
              newMsgs[newMsgs.length - 1] = { role: "bot", text: (last.text || "") + cleanChunk };
              return newMsgs;
            }
            return [...prev, { role: "bot", text: cleanChunk }];
          });
        } else if (data.type === "interrupt") {
           audioQueueRef.current = [];
           if (audioPlayerRef.current) {
             audioPlayerRef.current.pause();
             audioPlayerRef.current.src = "";
             isPlayingRef.current = false;
           }
           setStatus("processing");
        } else if (data.type === "error") {
          setError(data.content);
          setStatus("idle");
          isProcessingRef.current = false;
        }
      } else {
        const audioBlob = new Blob([event.data], { type: "audio/mpeg" });
        playAudioChunk(audioBlob);
      }
    };
  };

  const disconnectWebSocket = () => {
    if (wsRef.current) wsRef.current.close();
    stopRecording();
    if (audioPlayerRef.current) audioPlayerRef.current.pause();
  };

  const startRecording = async () => {
    try {
      if (status === "processing" || status === "speaking" || isProcessingRef.current) return;
      setError(null);
      isProcessingRef.current = false;
      
      if (audioPlayerRef.current) {
        audioPlayerRef.current.play().catch(() => {});
        audioPlayerRef.current.pause();
      }
      
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      audioContextRef.current = audioContext;

      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: "audio_start" }));
      }

      const source = audioContext.createMediaStreamSource(stream);
      const processor = audioContext.createScriptProcessor(4096, 1, 1);

      processor.onaudioprocess = (e) => {
        const input = e.inputBuffer.getChannelData(0);
        const int16Buffer = new Int16Array(input.length);
        let maxVolume = 0;
        for (let i = 0; i < input.length; i++) {
          const s = Math.max(-1, Math.min(1, input[i]));
          int16Buffer[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
          if (Math.abs(s) > maxVolume) maxVolume = Math.abs(s);
        }

        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(int16Buffer.buffer);
        }

        if (maxVolume < SILENCE_THRESHOLD) {
          if (!silenceStartRef.current) silenceStartRef.current = Date.now();
          else if (Date.now() - silenceStartRef.current > SILENCE_DURATION) {
            stopRecording(); 
          }
        } else {
          silenceStartRef.current = null;
        }
      };

      source.connect(processor);
      processor.connect(audioContext.destination);
      
      setIsRecording(true);
      setStatus("listening");
    } catch (err) {
      setError("Микрофон недоступен");
    }
  };

  const playAudioChunk = (blob: Blob) => {
    audioQueueRef.current.push(blob);
    if (!isPlayingRef.current) {
      playNextInQueue();
    }
  };

  const playNextInQueue = () => {
    if (audioQueueRef.current.length === 0) {
      isPlayingRef.current = false;
      setStatus("idle");
      if (isAutoMode && !isRecording) {
        setTimeout(startRecording, 500);
      }
      return;
    }

    isPlayingRef.current = true;
    setStatus("speaking");
    const blob = audioQueueRef.current.shift()!;
    if (audioPlayerRef.current) {
      audioPlayerRef.current.src = URL.createObjectURL(blob);
      audioPlayerRef.current.onended = () => {
        playNextInQueue();
      };
      audioPlayerRef.current.play().catch(() => playNextInQueue());
    }
  };

  const stopRecording = () => {
    setIsRecording((prev) => {
      if (!prev) return false;
      setStatus("processing");
      silenceStartRef.current = null;
      if (audioContextRef.current) audioContextRef.current.close().catch(() => {});
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: "audio_stop" }));
      }
      return false;
    });
  };

  const messagesEndRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <Dialog 
      open={isOpen} 
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: 4,
          bgcolor: 'background.paper',
          backgroundImage: 'none',
        }
      }}
    >
      {isFinished ? (
        <Box sx={{ px: 4, py: 6, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 3 }}>
          <Avatar sx={{ width: 80, height: 80, bgcolor: 'success.main', mb: 1, boxShadow: 3 }}>
            <CheckCircle sx={{ fontSize: 40 }} />
          </Avatar>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700 }} gutterBottom>Тест завершен</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 300, mx: 'auto' }}>
              Разговор сохранен. Полную детализацию, стоимость и анализ можно посмотреть в разделе <b>История звонков</b>.
            </Typography>
          </Box>
          
          <Paper variant="outlined" sx={{ width: '100%', p: 2, bgcolor: 'background.default', display: 'flex', alignItems: 'center', gap: 2, borderRadius: 3 }}>
             <Avatar sx={{ bgcolor: 'secondary.main', width: 40, height: 40 }}>
               <Receipt />
             </Avatar>
             <Box sx={{ textAlign: 'left' }}>
               <Typography variant="caption" sx={{ fontWeight: 600, display: 'block' }}>Биллинг сформирован</Typography>
               <Typography variant="caption" color="text.secondary">Дождитесь обновления логов</Typography>
             </Box>
          </Paper>

          <Button fullWidth variant="contained" size="large" onClick={onClose} sx={{ mt: 2 }}>
            Вернуться к настройкам
          </Button>
        </Box>
      ) : (
        <>
          <Box sx={{ p: 3, pb: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Box sx={{ 
                width: 10, height: 10, borderRadius: '50%', 
                bgcolor: isRecording ? 'error.main' : 'success.main',
                animation: isRecording ? 'pulse 1.5s infinite' : 'none',
                '@keyframes pulse': {
                  '0%': { transform: 'scale(0.95)', boxShadow: '0 0 0 0 rgba(244, 67, 54, 0.7)' },
                  '70%': { transform: 'scale(1)', boxShadow: '0 0 0 10px rgba(244, 67, 54, 0)' },
                  '100%': { transform: 'scale(0.95)', boxShadow: '0 0 0 0 rgba(244, 67, 54, 0)' },
                }
              }} />
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Тест: {assistant?.name}</Typography>
            </Box>
            <Stack direction="row" spacing={1} alignItems="center">
              <Chip 
                icon={<Refresh sx={{ fontSize: '14px !important', animation: isAutoMode ? 'spin 3s linear infinite' : 'none', '@keyframes spin': { from: { transform: 'rotate(0deg)' }, to: { transform: 'rotate(360deg)' } } }} />}
                label={isAutoMode ? "Hands-free: ON" : "Hands-free: OFF"}
                onClick={() => setIsAutoMode(!isAutoMode)}
                size="small"
                color={isAutoMode ? "success" : "default"}
                variant={isAutoMode ? "filled" : "outlined"}
                sx={{ fontSize: '0.65rem', fontWeight: 600 }}
              />
              <IconButton size="small" onClick={onClose}>
                <Close fontSize="small" />
              </IconButton>
            </Stack>
          </Box>

          <Box sx={{ px: 3, pb: 4, pt: 2, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <Box sx={{ position: 'relative', width: 200, height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {/* Outer Waves */}
              {(status === 'listening' || status === 'speaking' || status === 'processing') && (
                <>
                  <Box sx={{ 
                    position: 'absolute', inset: 0, borderRadius: '50%',
                    bgcolor: status === 'listening' ? 'success.main' : status === 'speaking' ? 'primary.main' : 'warning.main',
                    opacity: 0.15,
                    animation: 'pulse-slow 2s infinite ease-out',
                    '@keyframes pulse-slow': {
                      '0%': { transform: 'scale(1)', opacity: 0.2 },
                      '100%': { transform: 'scale(1.8)', opacity: 0 },
                    }
                  }} />
                  <Box sx={{ 
                    position: 'absolute', inset: 20, borderRadius: '50%',
                    bgcolor: status === 'listening' ? 'success.main' : status === 'speaking' ? 'primary.main' : 'warning.main',
                    opacity: 0.2,
                    animation: 'pulse-fast 1.5s infinite ease-out',
                    '@keyframes pulse-fast': {
                      '0%': { transform: 'scale(1)', opacity: 0.3 },
                      '100%': { transform: 'scale(1.5)', opacity: 0 },
                    }
                  }} />
                </>
              )}
              
              <Button
                variant="contained"
                onClick={isRecording ? stopRecording : startRecording}
                disabled={status === 'processing'}
                sx={{ 
                  width: 120, height: 120, borderRadius: '50%',
                  bgcolor: status === 'speaking' ? 'primary.main' : isRecording ? 'success.main' : 'action.hover',
                  color: (isRecording || status === 'speaking') ? 'white' : 'text.secondary',
                  '&:hover': { bgcolor: isRecording ? 'success.dark' : 'action.selected' },
                  boxShadow: (isRecording || status === 'speaking') ? '0 0 30px rgba(0,0,0,0.2)' : 'none', 
                  zIndex: 1,
                  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                  transform: status === 'speaking' ? 'scale(1.1)' : 'scale(1)'
                }}
              >
                {status === 'processing' ? <CircularProgress size={40} color="inherit" /> : 
                 (status === 'speaking' || isRecording) ? <GraphicEq sx={{ fontSize: 48 }} /> : <Mic sx={{ fontSize: 48 }} />}
              </Button>
            </Box>

            <Box sx={{ textAlign: 'center', minHeight: 24 }}>
              {error && (
                <Typography variant="caption" color="error" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5 }}>
                  <ErrorOutline sx={{ fontSize: 14 }} /> {error}
                </Typography>
              )}
            </Box>

            <Box sx={{ 
              width: '100%', height: 240, overflowY: 'auto', 
              bgcolor: 'background.default', border: '1px solid', borderColor: 'divider',
              borderRadius: 3, p: 2, display: 'flex', flexDirection: 'column', gap: 2
            }}>
              {messages.length === 0 ? (
                <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', opacity: 0.2, gap: 1 }}>
                  <GraphicEq sx={{ fontSize: 48 }} />
                  <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>Диалог пуст</Typography>
                </Box>
              ) : (
                messages.map((m, i) => (
                  <Box key={i} sx={{ display: 'flex', flexDirection: 'column', alignItems: m.role === 'user' ? 'flex-end' : 'flex-start', gap: 0.5 }}>
                    <Paper sx={{ 
                      px: 2, py: 1.5, borderRadius: 3, 
                      bgcolor: m.role === 'user' ? 'primary.main' : 'background.paper',
                      color: m.role === 'user' ? 'primary.contrastText' : 'text.primary',
                      maxWidth: '90%', border: m.role === 'bot' ? '1px solid' : 'none',
                      borderColor: 'divider', borderTopRightRadius: m.role === 'user' ? 0 : 3,
                      borderTopLeftRadius: m.role === 'bot' ? 0 : 3,
                    }}>
                      <Typography variant="body2">{m.text}</Typography>
                    </Paper>
                  </Box>
                ))
              )}
              <div ref={messagesEndRef} />
            </Box>
          </Box>

          <Divider />
          
          <Box sx={{ p: 2, textAlign: 'center' }}>
            <Button variant="text" color="inherit" size="small" onClick={handleFinishTest} sx={{ opacity: 0.6, fontSize: '0.75rem', '&:hover': { opacity: 1, color: 'error.main' } }}>
              Завершить тест и проверить логи
            </Button>
          </Box>
        </>
      )}
    </Dialog>
  );
}
