"use client";

import { useState, useRef, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Mic, MicOff, Volume2, X, Loader2, RefreshCcw, Check, Receipt } from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";

interface VoiceTestModalProps {
  isOpen: boolean;
  onClose: () => void;
  assistant: any;
  workspace?: any;
}

export function VoiceTestModal({ isOpen, onClose, assistant, workspace }: VoiceTestModalProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isAutoMode, setIsAutoMode] = useState(true); // Режим беспрерывного диалога
  const [status, setStatus] = useState<"idle" | "listening" | "processing" | "speaking">("idle");
  const [isFinished, setIsFinished] = useState(false);
  const [messages, setMessages] = useState<{ role: "user" | "bot"; text: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [knowledgeContext, setKnowledgeContext] = useState("");
  
  const wsRef = useRef<WebSocket | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Float32Array[]>([]);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  
  // VAD refs (Voice Activity Detection - Noise Gate)
  const silenceStartRef = useRef<number | null>(null);
  const SILENCE_THRESHOLD = 0.035; // Изменено с 0.015: более высокий порог отсекает фоновые шумы и дыхание
  const SILENCE_DURATION = 2000; // 2.0 сек тишины для авто-стопа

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
            setKnowledgeContext(context);
          }
        }
        connectWebSocket(context);
        audioPlayerRef.current = new Audio();
      };
      
      loadAndConnect();
    } else {
      disconnectWebSocket();
      setKnowledgeContext("");
      setMessages([]); // Очищаем историю сообщений при закрытии
      setStatus("idle");
      setIsFinished(false);
    }
    return () => disconnectWebSocket();
  }, [isOpen]);
  
  const handleFinishTest = () => {
    disconnectWebSocket();
    setIsFinished(true);
  };

  const connectWebSocket = (ctxParam?: string) => {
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
      
      // Автоматически запрашиваем микрофон и начинаем диалог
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
          setMessages(prev => {
            const last = prev[prev.length - 1];
            if (last && last.role === "bot" && last.text !== assistant.first_message_text) {
              const newMsgs = [...prev];
              newMsgs[newMsgs.length - 1] = { role: "bot", text: last.text + data.content };
              return newMsgs;
            }
            return [...prev, { role: "bot", text: data.content }];
          });
        } else if (data.type === "bot_text_finished") {
           // Оставляем финальный текст
        } else if (data.type === "interrupt") {
           // Прерывание от пользователя
           audioQueueRef.current = [];
           if (audioPlayerRef.current) {
             audioPlayerRef.current.pause();
             audioPlayerRef.current.src = "";
             isPlayingRef.current = false;
           }
           setStatus("processing"); // STT еще думает или юзер говорит
        } else if (data.type === "error") {
          setError(data.content);
          setStatus("idle");
          isProcessingRef.current = false;
        }
      } else {
        // Получено аудио (бинарное сообщение)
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
      isProcessingRef.current = false; // Начинаем запись — сбрасываем замок
      
      // Разблокировка звука для Сафари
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
      audioChunksRef.current = [];

      processor.onaudioprocess = (e) => {
        const input = e.inputBuffer.getChannelData(0);
        
        // Конвертация в Int16 и отправка чанка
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

        // VAD: Детектор тишины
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

  const audioQueueRef = useRef<Blob[]>([]);
  const isPlayingRef = useRef(false);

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

  const isProcessingRef = useRef(false); // Замок для защиты от дублей

  // ... (предыдущий код) ...

  const stopRecording = () => {
    setIsRecording((prev) => {
      if (!prev) return false;
      
      setStatus("processing");
      silenceStartRef.current = null;

      if (audioContextRef.current) {
        audioContextRef.current.close().catch(() => {});
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
      }

      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: "audio_stop" }));
      }

      return false;
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[480px] p-0 overflow-hidden bg-background border-none shadow-2xl">
        {isFinished ? (
          <div className="px-8 py-16 flex flex-col items-center text-center gap-6 animate-in fade-in zoom-in-95 duration-500">
            <div className="w-20 h-20 rounded-full bg-emerald-500/10 flex items-center justify-center mb-2 shadow-inner">
              <Check className="w-10 h-10 text-emerald-500" />
            </div>
            <div className="space-y-2">
              <h3 className="text-2xl font-bold tracking-tight">Тест завершен</h3>
              <p className="text-sm text-muted-foreground leading-relaxed max-w-[320px]">
                Разговор сохранен в базу данных. Полную детализацию, итоговую стоимость API Яндекса и анализ диалога можно посмотреть в разделе <span className="font-semibold text-foreground">История звонков</span>.
              </p>
            </div>
            
            <div className="w-full p-4 mt-2 bg-muted/30 rounded-2xl flex items-center gap-3 text-left border">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <Receipt className="w-5 h-5 text-primary" />
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-medium">Биллинг сформирован</span>
                <span className="text-[10px] text-muted-foreground">Дождитесь обновления таблицы логов</span>
              </div>
            </div>

            <Button className="w-full mt-4 h-11" onClick={onClose}>
              Вернуться к настройкам
            </Button>
          </div>
        ) : (
          <>
            <DialogHeader className="p-6 pb-2">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className={cn("w-2 h-2 rounded-full", isRecording ? "bg-red-500 animate-pulse" : "bg-emerald-500")} />
                  <DialogTitle>Тест: {assistant?.name}</DialogTitle>
                </div>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setIsAutoMode(!isAutoMode)}
              className={cn("text-[10px] h-7 gap-1.5", isAutoMode ? "bg-emerald-50 text-emerald-600 border-emerald-200" : "opacity-60")}
            >
              <RefreshCcw className={cn("w-3 h-3", isAutoMode && "animate-spin-slow")} />
              {isAutoMode ? "Hands-free: ON" : "Hands-free: OFF"}
            </Button>
          </div>
          <DialogDescription className="text-xs">
            {isAutoMode ? "Бот будет слушать вас автоматически." : "Нажмите на микрофон, чтобы говорить."}
          </DialogDescription>
        </DialogHeader>

        <div className="px-6 py-8 flex flex-col items-center gap-10">
          <div className="relative flex items-center justify-center w-36 h-36">
            <div className={cn(
              "absolute inset-0 rounded-full bg-primary/5 transition-all duration-700",
              status === "listening" && "animate-[ping_2s_infinite] scale-125 bg-emerald-500/10",
              status === "speaking" && "animate-pulse scale-110 bg-blue-500/10"
            )} />
            
            <Button
              onClick={isRecording ? stopRecording : startRecording}
              size="icon"
              className={cn(
                "w-24 h-24 rounded-full shadow-xl transition-all z-10",
                isRecording ? "bg-red-500 hover:bg-red-600 scale-105" : 
                (status === "processing" || status === "speaking") ? "bg-muted cursor-not-allowed" : "bg-primary hover:scale-105"
              )}
              disabled={status === "processing" || status === "speaking"}
            >
              {status === "processing" ? <Loader2 className="w-10 h-10 animate-spin" /> : 
               isRecording ? <MicOff className="w-10 h-10" /> : <Mic className="w-10 h-10" />}
            </Button>
          </div>

          <div className="text-center w-full">
            <h3 className="text-sm font-bold tracking-tight mb-1">
              {status === "listening" && "Слушаю вас..."}
              {status === "processing" && "Думаю..."}
              {status === "speaking" && "Ассистент говорит..."}
              {status === "idle" && "Начните диалог"}
            </h3>
            {error ? <p className="text-xs text-red-500">{error}</p> : 
                     <p className="text-[10px] text-muted-foreground uppercase tracking-widest">
                       {status === "speaking" ? assistant.voice_id : "Yandex Cloud API"}
                     </p>}
          </div>

          <div className="w-full h-[220px] overflow-y-auto rounded-2xl bg-muted/30 border p-4 space-y-4 shadow-inner">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center opacity-30 text-center gap-2">
                <Volume2 className="w-8 h-8" />
                <span className="text-[10px] font-medium uppercase tracking-tighter italic">Диалог пуст</span>
              </div>
            ) : (
              messages.map((m, i) => (
                <div key={i} className={cn("flex flex-col gap-1.5", m.role === "user" ? "items-end" : "items-start")}>
                  <div className={cn(
                    "px-4 py-2.5 rounded-2xl text-[13px] leading-relaxed max-w-[90%] shadow-sm",
                    m.role === "user" ? "bg-primary text-primary-foreground rounded-tr-none" : "bg-card border rounded-tl-none"
                  )}>
                    {m.text}
                  </div>
                </div>
              ))
            )}
            <div id="dialog-end" />
          </div>
        </div>

        <div className="p-4 bg-muted/20 border-t flex justify-center">
          <Button variant="ghost" onClick={handleFinishTest} size="sm" className="text-xs hover:bg-destructive/10 hover:text-destructive transition-colors">
            Завершить тест и проверить логи
          </Button>
        </div>
        </>
        )}
      </DialogContent>
    </Dialog>
  );
}
