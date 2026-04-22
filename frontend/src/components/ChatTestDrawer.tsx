"use client";

import { useState, useRef, useEffect } from "react";
import { 
  Drawer, Box, Typography, TextField, IconButton, Stack, 
  Avatar, Paper, CircularProgress, Divider, Badge
} from '@mui/material';
import { 
  Send, Close, SmartToy, Person, SupportAgent, 
  HeadsetMic, Textsms
} from '@mui/icons-material';

interface Message {
  role: 'user' | 'assistant';
  text: string;
  timestamp: Date;
}

interface ChatTestDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  assistant: any;
  workspace: any;
}

export const ChatTestDrawer = ({ isOpen, onClose, assistant, workspace }: ChatTestDrawerProps) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [isConnected, setIsConnected] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WebSocket | null>(null);

  // Скролл вниз при новых сообщениях
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  // Подключение по WebSocket
  useEffect(() => {
    if (isOpen && assistant) {
      setMessages([]); // Очищаем историю при новом запуске
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const host = window.location.hostname;
      const wsUrl = `${protocol}//${host}:8080/ws/test-assistant?assistant_id=${assistant.id}&workspace_id=${workspace?.id}`;
      console.log("Connecting to WebSocket:", wsUrl);
      
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setIsConnected(true);
        // Отправляем конфигурацию ассистента первым сообщением
        if (assistant) {
          ws.send(JSON.stringify({
            ...assistant,
            folder_id: assistant.folder_id || process.env.NEXT_PUBLIC_YANDEX_FOLDER_ID,
            api_key: assistant.api_key || process.env.NEXT_PUBLIC_YANDEX_API_KEY
          }));
        }
      };
      ws.onclose = () => {
        setIsConnected(false);
        setIsTyping(false);
      };
      
      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        
        if (msg.type === "bot_text_chunk") {
          setIsTyping(true);
          if (!msg.text) return;
          setMessages(prev => {
            const lastMsg = prev[prev.length - 1];
            if (lastMsg && lastMsg.role === 'assistant') {
              const newMessages = [...prev];
              newMessages[newMessages.length - 1] = {
                ...lastMsg,
                text: lastMsg.text + msg.text
              };
              return newMessages;
            } else {
              return [...prev, {
                role: 'assistant',
                text: msg.text,
                timestamp: new Date()
              }];
            }
          });
        } else if (msg.type === "bot_text_finished") {
          setIsTyping(false);
        } else if (msg.type === "gpt_start") {
          setIsTyping(true);
        } else if (msg.type === "gpt_stop") {
          setIsTyping(false);
        } else if (msg.type === "interrupt") {
          // Если бот был прерван, можно пометить сообщение (опционально)
        }
      };

      return () => {
        ws.close();
      };
    }
  }, [isOpen, assistant, workspace]);

  const handleSend = () => {
    if (!inputText.trim() || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;

    const userMsg: Message = {
      role: 'user',
      text: inputText.trim(),
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMsg]);
    console.log("Sending text to WebSocket:", userMsg.text);
    
    wsRef.current.send(JSON.stringify({
      type: "user_text",
      text: userMsg.text
    }));

    setInputText("");
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <Drawer
      anchor="right"
      open={isOpen}
      onClose={onClose}
      PaperProps={{
        sx: { 
          width: { xs: '100%', sm: 450 },
          bgcolor: 'background.default',
          borderLeft: '1px solid',
          borderColor: 'divider',
          boxShadow: '-10px 0 30px rgba(0,0,0,0.3)',
          display: 'flex',
          flexDirection: 'column'
        }
      }}
    >
      {/* Header */}
      <Box sx={{ p: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
        <Stack direction="row" spacing={2} alignItems="center">
          <Badge 
            overlap="circular" 
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            variant="dot"
            color={isConnected ? "success" : "error"}
          >
            <Avatar sx={{ bgcolor: 'primary.main', width: 40, height: 40 }}>
              <SupportAgent />
            </Avatar>
          </Badge>
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
              {assistant?.name || "Ассистент"}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {isConnected ? "В сети (Чат-тест)" : "Подключение..."}
            </Typography>
          </Box>
        </Stack>
        <IconButton onClick={onClose} size="small">
          <Close />
        </IconButton>
      </Box>

      {/* Messages */}
      <Box 
        ref={scrollRef}
        sx={{ 
          flex: 1, 
          overflowY: 'auto', 
          p: 2, 
          display: 'flex', 
          flexDirection: 'column', 
          gap: 2,
          scrollBehavior: 'smooth',
          backgroundImage: 'radial-gradient(circle at 50% 50%, rgba(30, 41, 59, 0.5) 0%, transparent 100%)'
        }}
      >
        {messages.length === 0 && (
          <Box sx={{ mt: 'auto', mb: 'auto', textAlign: 'center', px: 4 }}>
            <Textsms sx={{ fontSize: 48, color: 'action.disabled', mb: 2, opacity: 0.2 }} />
            <Typography variant="body2" color="text.secondary">
              Напишите что-нибудь, чтобы проверить логику ассистента в текстовом режиме.
            </Typography>
          </Box>
        )}
        
        {messages.map((msg, i) => (
          <Box 
            key={i} 
            sx={{ 
              display: 'flex', 
              justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
              width: '100%'
            }}
          >
            <Stack direction="row" spacing={1} alignItems="flex-end" sx={{ maxWidth: '85%' }}>
              {msg.role === 'assistant' && (
                <Avatar sx={{ width: 28, height: 28, bgcolor: 'primary.dark', fontSize: '0.8rem' }}>
                  <SmartToy sx={{ fontSize: 16 }} />
                </Avatar>
              )}
              <Paper 
                elevation={0}
                sx={{ 
                  p: 1.5, 
                  borderRadius: 3, 
                  borderTopRightRadius: msg.role === 'user' ? 2 : 12,
                  borderTopLeftRadius: msg.role === 'assistant' ? 2 : 12,
                  bgcolor: msg.role === 'user' ? 'primary.main' : 'action.hover',
                  color: msg.role === 'user' ? 'primary.contrastText' : 'text.primary',
                  position: 'relative'
                }}
              >
                <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>
                  {msg.text}
                </Typography>
                <Typography 
                  variant="caption" 
                  sx={{ 
                    display: 'block', 
                    mt: 0.5, 
                    opacity: 0.5, 
                    fontSize: '0.65rem',
                    textAlign: 'right'
                  }}
                >
                  {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Typography>
              </Paper>
            </Stack>
          </Box>
        ))}
        
        {isTyping && (
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', ml: 4.5 }}>
            <Box sx={{ display: 'flex', gap: 0.5 }}>
              <CircularProgress size={4} color="inherit" />
              <CircularProgress size={4} color="inherit" />
              <CircularProgress size={4} color="inherit" />
            </Box>
            <Typography variant="caption" color="text.secondary">Ассистент печатает...</Typography>
          </Box>
        )}
      </Box>

      {/* Input */}
      <Box sx={{ p: 2, borderTop: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
        <Stack direction="row" spacing={1}>
          <TextField
            fullWidth
            multiline
            maxRows={4}
            placeholder="Введите сообщение..."
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyPress={handleKeyPress}
            size="small"
            autoFocus
            sx={{
              '& .MuiOutlinedInput-root': {
                borderRadius: 3,
                bgcolor: 'action.hover'
              }
            }}
          />
          <IconButton 
            color="primary" 
            disabled={!inputText.trim() || !isConnected}
            onClick={handleSend}
            sx={{ 
              alignSelf: 'flex-end',
              bgcolor: 'primary.main',
              color: 'white',
              '&:hover': { bgcolor: 'primary.dark' },
              '&.Mui-disabled': { bgcolor: 'action.disabledBackground' }
            }}
          >
            <Send fontSize="small" />
          </IconButton>
        </Stack>
      </Box>
    </Drawer>
  );
};
