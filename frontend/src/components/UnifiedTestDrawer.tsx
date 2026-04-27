"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { 
  Drawer, Box, Typography, TextField, IconButton, Stack, 
  Avatar, Paper, CircularProgress, Divider, Badge, Button,
  Tab, Tabs, Grid2 as Grid, Chip
} from '@mui/material';
import { 
  Send, Close, SmartToy, Person, SupportAgent, 
  Mic, MicOff, GraphicEq, Textsms, CheckCircle,
  Refresh, VolumeUp, ErrorOutline
} from '@mui/icons-material';
import { supabase } from "@/lib/supabase";

interface Message {
  role: 'user' | 'assistant';
  text: string;
  timestamp: Date;
}

interface UnifiedTestDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  assistant: any;
  workspace: any;
}

export const UnifiedTestDrawer = ({ isOpen, onClose, assistant, workspace }: UnifiedTestDrawerProps) => {
  const [mode, setMode] = useState<'voice' | 'chat'>('voice');
  const [isTestActive, setIsTestActive] = useState(false);
  const [showCompletionMessage, setShowCompletionMessage] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [isConnected, setIsConnected] = useState(false);
  
  // Voice States
  const [isRecording, setIsRecording] = useState(false);
  const [status, setStatus] = useState<"idle" | "listening" | "processing" | "speaking">("idle");
  const [isAutoMode, setIsAutoMode] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Refs
  const scrollRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const silenceStartRef = useRef<number | null>(null);
  const audioQueueRef = useRef<Blob[]>([]);
  const isPlayingRef = useRef(false);
  const isProcessingRef = useRef(false);

  const SILENCE_THRESHOLD = 0.035;
  const SILENCE_DURATION = 2000;

  // Auto-scroll logic
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, status]);

  const disconnectWS = useCallback(() => {
    if (wsRef.current) wsRef.current.close();
    if (audioContextRef.current) audioContextRef.current.close().catch(() => {});
    if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
    if (audioPlayerRef.current) audioPlayerRef.current.pause();
    setIsConnected(false);
    setIsRecording(false);
    setStatus("idle");
    setIsTestActive(false);
  }, []);

  // Останавливаем тест при закрытии панели или смене режима
  useEffect(() => {
    if (!isOpen) {
      disconnectWS();
      setMessages([]);
    }
  }, [isOpen, disconnectWS]);

  const handleModeChange = (newMode: 'voice' | 'chat') => {
    if (mode === newMode) return;
    disconnectWS();
    setMessages([]);
    setMode(newMode);
    setShowCompletionMessage(false);
  };

  const handleEndTest = () => {
    disconnectWS();
    setShowCompletionMessage(true);
    // Скрываем сообщение через 5 секунд
    setTimeout(() => setShowCompletionMessage(false), 5000);
  };

  const handleDrawerClose = () => {
    if (isTestActive) {
      handleEndTest();
      setIsTestActive(false); // Выключаем режим теста, возвращаем экран старта
      // Панель НЕ закрываем, чтобы пользователь увидел уведомление
    } else {
      onClose(); // Если тест не запущен, закрываем панель сразу
    }
  };


  const startVoiceRecording = async () => {
    try {
      if (status === "processing" || status === "speaking" || isProcessingRef.current) return;
      setError(null);
      isProcessingRef.current = false;
      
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
            setIsRecording(false);
            setStatus("processing");
            silenceStartRef.current = null;
            if (audioContextRef.current) audioContextRef.current.close().catch(() => {});
            if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
            if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
              wsRef.current.send(JSON.stringify({ type: "audio_stop" }));
            }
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

  const playNextAudio = useCallback(() => {
    if (audioQueueRef.current.length === 0) {
      isPlayingRef.current = false;
      setStatus("idle");
      if (isAutoMode && !isRecording) {
        setTimeout(startVoiceRecording, 500);
      }
      return;
    }

    isPlayingRef.current = true;
    setStatus("speaking");
    const blob = audioQueueRef.current.shift()!;
    if (audioPlayerRef.current) {
      audioPlayerRef.current.src = URL.createObjectURL(blob);
      audioPlayerRef.current.onended = () => playNextAudio();
      audioPlayerRef.current.play().catch(() => playNextAudio());
    }
  }, [isAutoMode, isRecording]);

  useEffect(() => {
    if (isTestActive && assistant) {
      setMessages([]);
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const host = window.location.hostname;
      const wsUrl = `${protocol}//${host}:8080/ws/test-assistant?assistant_id=${assistant.id}&workspace_id=${workspace?.id}`;
      
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;
      audioPlayerRef.current = new Audio();

      ws.onopen = () => {
        setIsConnected(true);
        ws.binaryType = "arraybuffer";
        ws.send(JSON.stringify({
          ...assistant,
          chat_mode: mode === 'chat',
          folder_id: assistant.folder_id || process.env.NEXT_PUBLIC_YANDEX_FOLDER_ID,
          api_key: assistant.api_key || process.env.NEXT_PUBLIC_YANDEX_API_KEY,
          supabase_url: process.env.NEXT_PUBLIC_SUPABASE_URL,
          supabase_key: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
        }));
        
        if (mode === 'voice') {
          startVoiceRecording();
        }
      };

      ws.onmessage = (event) => {
        if (typeof event.data === "string") {
          const msg = JSON.parse(event.data);
          
          if (msg.type === "user_text") {
            // В чате игнорируем, в голосе - показываем как STT
            if (mode === 'chat') return;
            setMessages(prev => [...prev, { role: 'user', text: msg.text || msg.content, timestamp: new Date() }]);
            return;
          }

          if (msg.type === "bot_text_chunk") {
             const role = 'assistant';
             const cleanText = msg.text || msg.content || "";
             if (!cleanText) return;
             setMessages(prev => {
               const lastMsg = prev[prev.length - 1];
               if (lastMsg && lastMsg.role === role) {
                  const newMsgs = [...prev];
                  newMsgs[newMsgs.length - 1] = { ...lastMsg, text: lastMsg.text + cleanText };
                  return newMsgs;
               }
               return [...prev, { role, text: cleanText, timestamp: new Date() }];
             });
          } else if (msg.type === "interrupt") {
             audioQueueRef.current = [];
             if (audioPlayerRef.current) { audioPlayerRef.current.pause(); isPlayingRef.current = false; }
             setStatus("processing");
          }
        } else {
          // Игнорируем звук в режиме чата
          if (mode === 'chat') return;
          const audioBlob = new Blob([event.data], { type: "audio/mpeg" });
          audioQueueRef.current.push(audioBlob);
          if (!isPlayingRef.current) playNextAudio();
        }
      };

      ws.onclose = () => setIsConnected(false);

      return () => disconnectWS();
    }
  }, [isTestActive, assistant, workspace, disconnectWS, mode]);

  const handleStartTest = () => {
    setMessages([]);
    setIsTestActive(true);
  };

  const handleSendText = () => {
    if (!inputText.trim() || !wsRef.current) return;
    wsRef.current.send(JSON.stringify({ type: "user_text", text: inputText.trim() }));
    setInputText("");
  };

  return (
    <Drawer
      anchor="right"
      open={isOpen}
      onClose={handleDrawerClose}
      PaperProps={{
        sx: { 
          width: { xs: '100%', sm: 480 },
          bgcolor: 'background.default',
          borderLeft: '1px solid',
          borderColor: 'divider',
          display: 'flex',
          flexDirection: 'column'
        }
      }}
    >
      {/* Header */}
      <Box sx={{ p: 3, borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
        <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 3 }}>
          <Avatar sx={{ bgcolor: 'primary.main' }}><SupportAgent /></Avatar>
          <Box sx={{ flex: 1 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.1 }}>{assistant?.name || "Тест"}</Typography>
            <Typography variant="caption" color={isConnected ? "success.main" : "text.secondary"}>
              {isConnected ? "● Тест запущен" : "Ожидание запуска"}
            </Typography>
          </Box>
          <IconButton onClick={handleDrawerClose} size="small"><Close /></IconButton>
        </Stack>

        {/* Mode Switcher / End Test Button */}
        <Box sx={{ px: 2, pb: 2 }}>
          {isTestActive ? (
            <Button 
              fullWidth 
              variant="contained" 
              color="error"
              onClick={handleEndTest}
              startIcon={<Close />}
              sx={{ 
                borderRadius: 2, 
                py: 1.2,
                fontWeight: 700,
                textTransform: 'none',
                boxShadow: '0 4px 14px 0 rgba(211, 47, 47, 0.39)'
              }}
            >
              Завершить тест
            </Button>
          ) : (
            <Box sx={{ bgcolor: 'action.hover', p: 0.5, borderRadius: 2, display: 'flex' }}>
              <Button 
                fullWidth 
                onClick={() => handleModeChange('voice')}
                startIcon={<Mic />}
                sx={{ 
                  borderRadius: 1.5, 
                  bgcolor: mode === 'voice' ? 'background.paper' : 'transparent',
                  color: mode === 'voice' ? 'primary.main' : 'text.secondary',
                  boxShadow: mode === 'voice' ? 1 : 0,
                  textTransform: 'none',
                  fontWeight: 600,
                  '&:hover': { bgcolor: mode === 'voice' ? 'background.paper' : 'action.selected' }
                }}
              >
                Аудио-тест
              </Button>
              <Button 
                fullWidth 
                onClick={() => handleModeChange('chat')}
                startIcon={<Textsms />}
                sx={{ 
                  borderRadius: 1.5, 
                  bgcolor: mode === 'chat' ? 'background.paper' : 'transparent',
                  color: mode === 'chat' ? 'primary.main' : 'text.secondary',
                  boxShadow: mode === 'chat' ? 1 : 0,
                  textTransform: 'none',
                  fontWeight: 600,
                  '&:hover': { bgcolor: mode === 'chat' ? 'background.paper' : 'action.selected' }
                }}
              >
                Чат-тест (LLM)
              </Button>
            </Box>
          )}
        </Box>



      </Box>

      {/* Content */}
      <Box sx={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
        
        {!isTestActive ? (
          <Box sx={{ p: 4, display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, justifyContent: 'center', gap: 4 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
              {mode === 'voice' ? (
                <>
                  <Mic sx={{ fontSize: 64, color: 'text.disabled', opacity: 0.5 }} />
                  <Typography variant="body1" color="text.secondary" sx={{ textAlign: 'center' }}>
                    Для проверки ассистента в голосовом режиме, нажмите кнопку ниже.
                  </Typography>
                </>
              ) : (
                <>
                  <Textsms sx={{ fontSize: 64, color: 'text.disabled', opacity: 0.5 }} />
                  <Typography variant="body1" color="text.secondary" sx={{ textAlign: 'center' }}>
                    Протестируйте логику LLM-ассистента через текстовый чат.
                  </Typography>
                </>
              )}
              <Button 
                variant="contained" 
                size="large"
                onClick={handleStartTest}
                sx={{ borderRadius: 2, px: 4, textTransform: 'none', fontWeight: 600 }}
              >
                Начать тест
              </Button>
            </Box>
          </Box>
        ) : (
          <Box sx={{ flex: 1, p: 2, display: 'flex', flexDirection: 'column', gap: 2, height: '100%', overflow: 'hidden' }}>
            
            {/* Chat History */}
            <Box sx={{ flex: 1, overflowY: 'auto', p: 1, display: 'flex', flexDirection: 'column', gap: 2 }} ref={scrollRef}>
              {messages.length === 0 && (
                <Box sx={{ mt: 'auto', mb: 'auto', textAlign: 'center', opacity: 0.2 }}>
                  <Textsms sx={{ fontSize: 64, mb: 2 }} />
                  <Typography>История сообщений пуста</Typography>
                </Box>
              )}
              {messages.map((m, i) => (
                <Box key={i} sx={{ alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '85%' }}>
                   <Paper sx={{ 
                     p: 1.5, borderRadius: 3, 
                     borderTopRightRadius: m.role === 'user' ? 0 : 12,
                     borderTopLeftRadius: m.role === 'assistant' ? 0 : 12,
                     bgcolor: m.role === 'user' ? 'primary.main' : 'action.hover',
                     color: m.role === 'user' ? 'white' : 'text.primary'
                   }}>
                     <Typography variant="body2">{m.text}</Typography>
                   </Paper>
                </Box>
              ))}
            </Box>

            {/* Voice Controls (only in Voice Mode) */}
            {mode === 'voice' && (
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, p: 1.5, bgcolor: 'background.default', borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, width: '100%', justifyContent: 'space-between' }}>
                   <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                     <Typography variant="caption" sx={{ fontWeight: 600 }}>Голосовой ввод</Typography>
                     <Typography variant="caption" color="text.secondary">
                      {status === 'idle' ? "Нажмите для разговора" : 
                       status === 'listening' ? "Слушаю..." : 
                       status === 'processing' ? "Обработка..." : "Ассистент говорит..."}
                     </Typography>
                   </Box>

                   <IconButton 
                     onClick={isRecording ? () => {} : startVoiceRecording}
                     disabled={status === 'processing'}
                     sx={{ 
                       width: 48, height: 48, 
                       bgcolor: status === 'speaking' ? 'primary.main' : isRecording ? 'success.main' : 'action.hover',
                       color: (isRecording || status === 'speaking') ? 'white' : 'text.primary',
                       '&:hover': { bgcolor: isRecording ? 'success.dark' : 'action.selected' }
                     }}
                   >
                     {status === 'processing' ? <CircularProgress color="inherit" size={24} /> : <Mic sx={{ fontSize: 24 }} />}
                   </IconButton>

                   <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', flex: 1 }}>
                     <Typography variant="caption" sx={{ fontSize: 10, color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                       <Refresh fontSize="inherit" sx={{ color: isAutoMode ? 'success.main' : 'text.disabled' }}/> Hands-free
                     </Typography>
                     <Chip 
                       label={isAutoMode ? "ВКЛ" : "ВЫКЛ"} 
                       size="small" 
                       onClick={() => setIsAutoMode(!isAutoMode)}
                       color={isAutoMode ? "success" : "default"}
                       sx={{ height: 20, fontSize: 9, mt: 0.5, cursor: 'pointer' }}
                     />
                   </Box>
                </Box>
              </Box>
            )}

            {/* Text Input */}
            <Box sx={{ pt: 1, borderTop: '1px solid', borderColor: 'divider' }}>
               <Stack direction="row" spacing={1}>
                 <TextField 
                   fullWidth size="small" placeholder={mode === 'voice' ? "Или напишите текстом..." : "Напишите сообщение..."} 
                   value={inputText} onChange={e => setInputText(e.target.value)}
                   onKeyPress={e => e.key === 'Enter' && handleSendText()}
                 />
                 <IconButton color="primary" onClick={handleSendText} disabled={!inputText.trim()}><Send /></IconButton>
               </Stack>
            </Box>

          </Box>
        )}

        {/* Floating Completion Message */}
        {showCompletionMessage && (
          <Box sx={{ 
            position: 'absolute', 
            bottom: 80, 
            left: 20, 
            right: 20, 
            zIndex: 9999,
            pointerEvents: 'none' // Чтобы не мешало кликам, если перекрывает инпут
          }}>
            <Paper 
              elevation={6}
              sx={{ 
                p: 2, 
                bgcolor: 'success.main', 
                color: 'white', 
                borderRadius: 3,
                display: 'flex',
                alignItems: 'center',
                gap: 1.5,
                animation: 'slideUp 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
                boxShadow: '0 8px 32px rgba(46, 125, 50, 0.4)',
                '@keyframes slideUp': {
                  '0%': { transform: 'translateY(100%)', opacity: 0 },
                  '100%': { transform: 'translateY(0)', opacity: 1 }
                }
              }}
            >
              <CheckCircle />
              <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                Тест завершен и сохранен в истории
              </Typography>
            </Paper>
          </Box>
        )}
      </Box>
    </Drawer>
  );
};
