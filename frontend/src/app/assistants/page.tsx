"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Plus, Bot, Save, BookOpen, Mic, Loader2, ChevronUp, Info, AlertTriangle, Search } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { VoiceTestModal } from "@/components/VoiceTestModal";

const ASSISTANT_TEMPLATES = [
  {
    id: "sales",
    name: "Менеджер по продажам",
    description: "Проактивный ассистент для продажи товаров и услуг.",
    system_prompt: "Ты профессиональный менеджер по продажам. Твоя цель — вежливо и уверенно презентовать продукт, отработать возражения клиента и закрыть сделку. Будь дружелюбен, задавай встречные вопросы для выявления потребностей.",
    first_message_text: "Здравствуйте! Меня зовут ИИ-менеджер. Подскажите, вы искали информацию о наших услугах?",
    voice_emotion: "good",
    voice_speed: 1.1,
    calendar_enabled: false
  },
  {
    id: "support",
    name: "Служба поддержки",
    description: "Спокойный и эмпатичный бот для решения проблем клиентов.",
    system_prompt: "Ты эмпатичный и вежливый сотрудник службы поддержки. Твоя задача — внимательно выслушать проблему клиента, успокоить его и предложить подходящее решение. Используй мягкий и заботливый тон.",
    first_message_text: "Добрый день! Это служба поддержки. Чем я могу вам помочь сегодня?",
    voice_emotion: "neutral",
    voice_speed: 0.9,
    calendar_enabled: false
  },
  {
    id: "secretary",
    name: "Администратор записи (Календарь)",
    description: "Умный помощник для бронирования времени и записи на услуги.",
    system_prompt: "Ты вежливый администратор. Твоя задача — проконсультировать клиента по услугам и записать его на удобное время. Уточняй детали: подходящее время, номер телефона. В конце подтверждай запись.",
    first_message_text: "Здравствуйте! Вы позвонили в нашу компанию. Подсказать вам по свободным окнам для записи?",
    voice_emotion: "good",
    voice_speed: 1.0,
    calendar_enabled: true
  },
  {
    id: "hr",
    name: "HR Интервьюер",
    description: "Строгий, но компетентный ИИ для первичного собеседования.",
    system_prompt: "Ты HR-специалист. Проводишь первичное интервью с кандидатом на работу. Задавай вопросы по одному. Уточни опыт работы, навыки и ожидания по зарплате. В конце поблагодари за уделенное время.",
    first_message_text: "Приветствую! Мы рассматриваем вашу анкету. Готовы ли вы ответить на несколько вопросов по вашему опыту?",
    voice_emotion: "neutral",
    voice_speed: 1.0,
    calendar_enabled: false
  },
  {
    id: "blank",
    name: "С чистого листа (Пустой)",
    description: "Базовые настройки. Настройте все с нуля под свою специфическую задачу.",
    system_prompt: "Ты профессиональный ИИ-ассистент. Общайся вежливо и отвечай на вопросы.",
    first_message_text: "Алло, слушаю вас?",
    voice_emotion: "neutral",
    voice_speed: 1.0,
    calendar_enabled: false
  }
];

export default function AssistantsPage() {
  const [activeSection, setActiveSection] = useState("model");
  const scrollRef = useRef<HTMLDivElement>(null);

  // SUPABASE STATE
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<any | null>(null);
  const [assistants, setAssistants] = useState<any[]>([]);
  const [activeAssistant, setActiveAssistant] = useState<any | null>(null);
  const [knowledgeDocs, setKnowledgeDocs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isTestModalOpen, setIsTestModalOpen] = useState(false);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);

  useEffect(() => {
    async function loadData() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      
      const { data: userRecord } = await supabase.from('users').select('workspace_id').eq('id', session.user.id).single();
      if (userRecord && userRecord.workspace_id) {
        setWorkspaceId(userRecord.workspace_id);
        
        const { data: asts } = await supabase
          .from('assistants')
          .select('*')
          .eq('workspace_id', userRecord.workspace_id)
          .order('created_at', { ascending: true });
          
        if (asts) {
          setAssistants(asts);
          if (asts.length > 0) {
            setActiveAssistant(asts[0]);
          }
        }
        
        const { data: docs } = await supabase
          .from('knowledge_documents')
          .select('id, filename')
          .eq('workspace_id', userRecord.workspace_id)
          .order('created_at', { ascending: false });
          
        if (docs) {
          setKnowledgeDocs(docs);
        }
        const { data: ws } = await supabase.from('workspaces').select('*').eq('id', userRecord.workspace_id).single();
        if (ws) {
          setWorkspace(ws);
        }
      }
      setLoading(false);
    }
    loadData();
  }, []);

  const handleCreate = async (templateId: string) => {
    if (!workspaceId) return;
    const tpl = ASSISTANT_TEMPLATES.find(t => t.id === templateId) || ASSISTANT_TEMPLATES[4];

    const newAst = {
      workspace_id: workspaceId,
      name: tpl.id === "blank" ? `Ассистент ${assistants.length + 1}` : `${tpl.name} ${assistants.length + 1}`,
      system_prompt: tpl.system_prompt,
      voice_id: "alena",
      voice_speed: tpl.voice_speed,
      voice_emotion: tpl.voice_emotion,
      tts_provider: "yandex",
      webhook_url: "",
      language_model: "yandex",
      model_version: "yandexgpt-lite",
      first_message_mode: "bot_speaks_first",
      first_message_text: tpl.first_message_text,
      allow_interruptions: true,
      temperature: 0.7,
      max_tokens: 150,
      google_calendar_enabled: false,
      transfer_to_human_enabled: false,
      auto_status_enabled: true,
      post_analysis_prompt: "Сделай саммари разговора и вычлени имена...",
      knowledge_docs: [],
      calendar_enabled: tpl.calendar_enabled
    };
    
    const { data, error } = await supabase.from('assistants').insert(newAst).select().single();
    if (error) {
      console.error("Error creating assistant:", error);
      alert("Error creating assistant: " + error.message);
    }
    if (data) {
      setAssistants([...assistants, data]);
      setActiveAssistant(data);
    }
    setIsTemplateModalOpen(false);
  };

  const handleSave = async () => {
    if (!activeAssistant) return;
    setSaving(true);
    const { data } = await supabase.from('assistants').update({
      name: activeAssistant.name,
      system_prompt: activeAssistant.system_prompt,
      voice_id: activeAssistant.voice_id,
      voice_speed: activeAssistant.voice_speed,
      voice_emotion: activeAssistant.voice_emotion,
      tts_provider: activeAssistant.tts_provider,
      webhook_url: activeAssistant.webhook_url,
      language_model: activeAssistant.language_model,
      model_version: activeAssistant.model_version,
      first_message_mode: activeAssistant.first_message_mode,
      first_message_text: activeAssistant.first_message_text,
      allow_interruptions: activeAssistant.allow_interruptions,
      temperature: activeAssistant.temperature,
      max_tokens: activeAssistant.max_tokens,
      google_calendar_enabled: activeAssistant.google_calendar_enabled,
      transfer_to_human_enabled: activeAssistant.transfer_to_human_enabled,
      auto_status_enabled: activeAssistant.auto_status_enabled,
      post_analysis_prompt: activeAssistant.post_analysis_prompt,
      knowledge_docs: activeAssistant.knowledge_docs || [],
      calendar_enabled: activeAssistant.calendar_enabled
    }).eq('id', activeAssistant.id).select().single();
    
    if (data) {
      setAssistants(assistants.map(a => a.id === data.id ? data : a));
      setActiveAssistant(data);
    }
    setTimeout(() => setSaving(false), 500); // Visual feedback
  };

  const updateField = (field: string, value: any) => {
    if (activeAssistant) {
      setActiveAssistant({ ...activeAssistant, [field]: value });
    }
  };

  const navItems = [
    { id: "model", label: "Модель и Промпт" },
    { id: "voice", label: "Голос" },
    { id: "knowledge", label: "База Знаний" },
    { id: "functions", label: "Функции (API)" },
    { id: "analysis", label: "Пост-анализ" },
  ];

  const scrollToSection = (id: string) => {
    setActiveSection(id);
    const element = document.getElementById(id);
    if (element && scrollRef.current) {
      const containerTop = scrollRef.current.getBoundingClientRect().top;
      const elementTop = element.getBoundingClientRect().top;
      
      scrollRef.current.scrollBy({
        top: elementTop - containerTop - 36,
        behavior: "smooth"
      });
    }
  };

  const handleScroll = useCallback(() => {
    if (!scrollRef.current) return;
    const containerTop = scrollRef.current.getBoundingClientRect().top;
    let currentActive = activeSection;
    let minDistance = Infinity;

    navItems.forEach((item) => {
      const el = document.getElementById(item.id);
      if (el) {
        const distance = Math.abs(el.getBoundingClientRect().top - containerTop);
        if (distance < minDistance && (el.getBoundingClientRect().top - containerTop) < 250) {
          minDistance = distance;
          currentActive = item.id;
        }
      }
    });

    if (currentActive !== activeSection) {
      setActiveSection(currentActive);
    }
  }, [activeSection, navItems]);

  if (loading) {
    return <div className="h-full flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="flex flex-1 flex-col md:flex-row bg-[#FAFAFA] w-full">
      {/* Left panel - Sub Sidebar */}
      <div className="w-full md:w-[280px] lg:w-[320px] shrink-0 flex flex-col h-full overflow-hidden border-r border-border bg-[#FAFAFA]">
        <div className="p-4 border-b flex flex-col gap-4">
          <div className="flex flex-row items-center justify-between">
            <h2 className="text-xl font-bold tracking-tight">Ассистенты</h2>
          </div>
          <Button onClick={() => setIsTemplateModalOpen(true)} className="w-full justify-start shadow-none" variant="outline">
            <Plus className="h-4 w-4 mr-2" />
            Создать ассистента
          </Button>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Поиск ассистентов..." className="w-full pl-8 bg-background shadow-none h-9 text-sm" />
          </div>
        </div>
        <ScrollArea className="flex-1">
          <div className="p-2 space-y-1">
            {assistants.length === 0 ? (
              <p className="text-sm text-muted-foreground p-3 text-center">У вас пока нет ассистентов. Создайте первого!</p>
            ) : (
              assistants.map((ast) => {
                const isActive = activeAssistant?.id === ast.id;
                return (
                  <Button 
                    key={ast.id} 
                    onClick={() => setActiveAssistant(ast)}
                    variant={isActive ? "secondary" : "ghost"} 
                    className={cn(
                      "w-full justify-start text-sm h-10 font-normal transition-all rounded-lg",
                      isActive ? "bg-primary/10 text-primary font-medium hover:bg-primary/15" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                    )}
                  >
                    <Bot className={cn("mr-2 h-4 w-4", isActive ? "opacity-100" : "opacity-50")} />
                    <span className="truncate">{ast.name}</span>
                  </Button>
                )
              })
            )}
          </div>
        </ScrollArea>
      </div>

      {/* Right panel - Main Content */}
      <div className="flex-1 flex flex-col h-full overflow-hidden relative bg-[#FAFAFA]">
        {activeAssistant ? (
          <>
            <div className="p-4 border-b border-border flex items-center justify-between bg-[#FAFAFA] shrink-0">
              <div className="flex items-center gap-4 flex-1 mr-4">
                <Input 
                  value={activeAssistant.name} 
                  onChange={(e) => updateField("name", e.target.value)} 
                  className="font-semibold text-lg h-9 max-w-[250px] bg-transparent border-transparent hover:border-border focus:border-primary shadow-none"
                />
                <div className="flex items-center gap-2 text-xs bg-emerald-100 text-emerald-700 px-2 py-1 rounded-md font-medium border border-emerald-200">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                  Готов
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Button 
                  onClick={() => setIsTestModalOpen(true)}
                  variant="outline" size="sm" className="hidden sm:flex text-amber-700 border-amber-200 bg-amber-50 hover:bg-amber-100 hover:text-amber-800 transition-colors shadow-sm"
                >
                  <Mic className="mr-2 h-4 w-4" />
                  Тест в браузере
                </Button>
                <Button size="sm" className="shadow-none w-[120px]" onClick={handleSave} disabled={saving}>
                  {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <><Save className="mr-2 h-4 w-4" /> Сохранить</>}
                </Button>
              </div>
            </div>
            
            <div className="border-b bg-background/95 backdrop-blur-md z-10 p-2 overflow-x-auto shrink-0 shadow-sm relative">
              <div className="flex gap-1.5 min-w-max px-2">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => scrollToSection(item.id)}
                    className={cn(
                      "px-4 py-2 text-sm font-medium rounded-full transition-all whitespace-nowrap",
                      activeSection === item.id 
                        ? "bg-primary text-primary-foreground shadow-sm scale-100"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground scale-95 hover:scale-100"
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div 
              ref={scrollRef}
              onScroll={handleScroll}
              className="flex-1 overflow-y-auto p-4 md:p-8 scroll-smooth"
            >
              <div className="max-w-3xl mx-auto space-y-24 pb-64">
                
                                {/* --- МОДЕЛЬ --- */}
                <section id="model" className="scroll-mt-6">
                  <div className="border border-border/60 rounded-xl bg-card overflow-hidden shadow-sm">
                    <div className="p-4 flex items-center justify-between border-b border-border/50 bg-muted/10 cursor-pointer">
                      <div>
                        <h3 className="text-sm font-semibold">Модель</h3>
                        <p className="text-xs text-muted-foreground mt-0.5">Настройка ИИ-модели и поведения ассистента.</p>
                      </div>
                      <ChevronUp className="w-4 h-4 text-muted-foreground opacity-50" />
                    </div>
                    
                    <div className="p-6 space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <Label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">Провайдер <Info className="w-3 h-3 opacity-50"/></Label>
                          <Select value={activeAssistant.language_model || 'yandex'} onValueChange={(v) => updateField('language_model', v)}>
                            <SelectTrigger className="h-10 bg-transparent">
                              <SelectValue placeholder="Провайдер" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="yandex">Yandex Cloud</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">Версия модели <Info className="w-3 h-3 opacity-50"/></Label>
                          <Select value={activeAssistant.model_version || 'yandexgpt-lite'} onValueChange={(v) => updateField('model_version', v)}>
                            <SelectTrigger className="h-10 bg-transparent">
                              <SelectValue placeholder="Версия" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="yandexgpt-lite">YandexGPT Lite (Быстрая)</SelectItem>
                              <SelectItem value="yandexgpt-pro">YandexGPT Pro (Умная)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">Режим первого сообщения <Info className="w-3 h-3 opacity-50"/></Label>
                        <Select value={activeAssistant.first_message_mode || 'bot_speaks_first'} onValueChange={(v) => updateField('first_message_mode', v)}>
                          <SelectTrigger className="h-10 bg-transparent">
                            <SelectValue placeholder="Режим начала общения" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="bot_speaks_first">Ассистент говорит первым (исходящий звонок)</SelectItem>
                            <SelectItem value="wait_for_user">Ассистент ждет ответа пользователя (входящий звонок)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {(!activeAssistant.first_message_mode || activeAssistant.first_message_mode === 'bot_speaks_first') && (
                        <div className="space-y-2">
                          <Label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">Первое сообщение <Info className="w-3 h-3 opacity-50"/></Label>
                          <Input 
                            value={activeAssistant.first_message_text || ""}
                            onChange={(e) => updateField("first_message_text", e.target.value)}
                            placeholder="Например: Здравствуйте! Это ИИ-ассистент..." 
                            className="h-10 bg-transparent shadow-none" 
                          />
                        </div>
                      )}

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">Системный Промпт <Info className="w-3 h-3 opacity-50"/></Label>
                          <Button variant="ghost" size="sm" className="h-6 px-2 text-[10px] text-primary hover:bg-primary/10 transition-colors">
                            ✨ Generate
                          </Button>
                        </div>
                        <div className="flex flex-col h-[250px]">
                          <Textarea 
                            placeholder="Роль и инструкции..." 
                            className="flex-1 font-mono text-xs resize-none shadow-none leading-relaxed p-4 bg-transparent transition-colors rounded-xl"
                            value={activeAssistant.system_prompt || ""}
                            onChange={(e) => updateField('system_prompt', e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="space-y-4 pt-4 border-t border-border/50">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-4">
                              <div className="flex items-center justify-between">
                                <Label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">Температура <Info className="w-3 h-3 opacity-50"/></Label>
                                <span className="text-xs font-mono text-muted-foreground border px-2 py-0.5 rounded">
                                  {Number(activeAssistant.temperature ?? 0.7).toFixed(2)}
                                </span>
                              </div>
                              <Slider 
                                value={[Math.round(Number(activeAssistant.temperature ?? 0.7) * 100)]}
                                onValueChange={(v) => {
                                  const val = Array.isArray(v) ? v[0] : (typeof v == 'number' ? v : 70);
                                  updateField('temperature', val / 100);
                                }}
                                max={100} 
                                step={1} 
                              />
                            </div>
                            <div className="space-y-4">
                              <div className="flex items-center justify-between">
                                <Label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">Длина ответа (токены)<Info className="w-3 h-3 opacity-50"/></Label>
                                <span className="text-xs font-mono text-muted-foreground border px-2 py-0.5 rounded">
                                  {Number(activeAssistant.max_tokens ?? 150)}
                                </span>
                              </div>
                              <Slider 
                                value={[Number(activeAssistant.max_tokens ?? 150)]}
                                onValueChange={(v) => {
                                  const val = Array.isArray(v) ? v[0] : (typeof v == 'number' ? v : 150);
                                  updateField('max_tokens', val);
                                }}
                                min={50}
                                max={200} 
                                step={10} 
                              />
                            </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>

                {/* --- ГОЛОС --- */}
                <section id="voice" className="scroll-mt-6">
                  <div className="border border-border/60 rounded-xl bg-card overflow-hidden shadow-sm">
                    <div className="p-4 flex items-center justify-between border-b border-border/50 bg-muted/10 cursor-pointer">
                      <div>
                        <h3 className="text-sm font-semibold">Голос (Синтез речи)</h3>
                        <p className="text-xs text-muted-foreground mt-0.5">Выберите провайдера синтеза речи для ассистента.</p>
                      </div>
                      <ChevronUp className="w-4 h-4 text-muted-foreground opacity-50" />
                    </div>
                    
                    <div className="p-6 space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <Label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">Провайдер <Info className="w-3 h-3 opacity-50"/></Label>
                          <Select value={activeAssistant.tts_provider || 'yandex'} onValueChange={(v) => updateField('tts_provider', v)}>
                            <SelectTrigger className="h-10 bg-transparent">
                              <SelectValue placeholder="Провайдер" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="yandex">Yandex SpeechKit</SelectItem>
                              <SelectItem value="openai">OpenAI TTS</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        
                        <div className="space-y-2">
                          <Label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">Голос <Info className="w-3 h-3 opacity-50"/></Label>
                          <Select value={activeAssistant.voice_id || 'alena'} onValueChange={(v) => updateField('voice_id', v)}>
                            <SelectTrigger className="h-10 bg-transparent">
                              <SelectValue placeholder="Выберите голос" />
                            </SelectTrigger>
                            <SelectContent>
                              {activeAssistant.tts_provider === 'openai' ? (
                                <>
                                  <SelectItem value="alloy">Alloy (Унисекс)</SelectItem>
                                  <SelectItem value="echo">Echo (Мужской)</SelectItem>
                                  <SelectItem value="nova">Nova (Женский)</SelectItem>
                                  <SelectItem value="shimmer">Shimmer (Женский)</SelectItem>
                                </>
                              ) : (
                                <>
                                  <SelectItem value="alena">Алена (Женский)</SelectItem>
                                  <SelectItem value="filipp">Филипп (Мужской)</SelectItem>
                                  <SelectItem value="jane">Jane (Женский)</SelectItem>
                                  <SelectItem value="madirus">Madirus (Мужской)</SelectItem>
                                </>
                              )}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div className="space-y-4 pt-4 border-t border-border/50">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                           <div className="space-y-2">
                             <Label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">Эмоция (Амплуа) <Info className="w-3 h-3 opacity-50"/></Label>
                             <Select value={activeAssistant.voice_emotion || 'neutral'} onValueChange={(v) => updateField('voice_emotion', v)}>
                               <SelectTrigger className="h-10 bg-transparent">
                                 <SelectValue placeholder="Нейтральный" />
                               </SelectTrigger>
                               <SelectContent>
                                 <SelectItem value="neutral">Нейтральный</SelectItem>
                                 <SelectItem value="good">Радостный (добрый)</SelectItem>
                                 <SelectItem value="evil">Строгий (злой)</SelectItem>
                                 <SelectItem value="whisper">Шепотом</SelectItem>
                               </SelectContent>
                             </Select>
                           </div>
                           
                           <div className="space-y-4 pt-1">
                             <div className="flex items-center justify-between">
                               <Label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">Темп речи <Info className="w-3 h-3 opacity-50"/></Label>
                               <span className="text-[10px] font-mono text-muted-foreground border px-2 py-0.5 rounded bg-muted/30">
                                 {activeAssistant.voice_speed === 0.8 ? "Очень медленно" : 
                                  activeAssistant.voice_speed === 0.9 ? "Медленно" :
                                  activeAssistant.voice_speed === 1.1 ? "Быстро" :
                                  activeAssistant.voice_speed === 1.2 ? "Очень быстро" : "Нормально"}
                               </span>
                             </div>
                             <Slider 
                               value={[
                                 activeAssistant.voice_speed === 0.8 ? 1 :
                                 activeAssistant.voice_speed === 0.9 ? 2 :
                                 activeAssistant.voice_speed === 1.1 ? 4 :
                                 activeAssistant.voice_speed === 1.2 ? 5 : 3
                               ]}
                               onValueChange={(v) => {
                                 const map: Record<number, number> = { 1: 0.8, 2: 0.9, 3: 1.0, 4: 1.1, 5: 1.2 };
                                 updateField('voice_speed', map[Array.isArray(v) ? v[0] : (typeof v === 'number' ? v : 3)] || 1.0);
                               }}
                               min={1}
                               max={5} 
                               step={1} 
                             />
                             <div className="flex justify-between text-[10px] text-muted-foreground mt-1 px-1 opacity-70">
                               <span>Медленно</span>
                               <span>Норма</span>
                               <span>Быстро</span>
                             </div>
                           </div>
                        </div>
                      </div>

                      <div className="space-y-4 pt-4 border-t border-border/50">
                        <div className="flex items-center justify-between">
                          <div className="space-y-0.5">
                            <Label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">Разрешить перебивания <Info className="w-3 h-3 opacity-50"/></Label>
                            <p className="text-[10px] text-muted-foreground/70">Пользователь может перебить бота во время его речи.</p>
                          </div>
                          <Switch 
                            checked={activeAssistant.allow_interruptions ?? true}
                            onCheckedChange={(v) => updateField('allow_interruptions', v)}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </section>

                {/* --- БАЗА ЗНАНИЙ (RAG) --- */}
                <section id="knowledge" className="scroll-mt-6">
                  <div className="border border-border/60 rounded-xl bg-card overflow-hidden shadow-sm">
                    <div className="p-4 flex items-center justify-between border-b border-border/50 bg-muted/10 cursor-pointer">
                      <div>
                        <h3 className="text-sm font-semibold">База Знаний (RAG)</h3>
                        <p className="text-xs text-muted-foreground mt-0.5">Файлы, которые ассистент использует для контекста.</p>
                      </div>
                      <ChevronUp className="w-4 h-4 text-muted-foreground opacity-50" />
                    </div>
                    
                    <div className="p-6 space-y-4">
                      {knowledgeDocs.length === 0 && (
                        <div className="text-xs text-muted-foreground bg-muted/20 p-6 rounded-lg text-center border border-dashed text-muted-foreground/70">
                          У вас нет корпоративных файлов. Перейдите в раздел <span onClick={() => window.location.href='/knowledge'} className="text-primary hover:underline cursor-pointer">Базы Знаний</span>.
                        </div>
                      )}
                      
                      {knowledgeDocs.map((doc) => {
                        const isChecked = (activeAssistant.knowledge_docs || []).includes(doc.id);
                        return (
                          <div key={doc.id} className="flex items-center justify-between p-3 border border-border/60 rounded-lg bg-card/50">
                            <div className="flex items-center gap-3 truncate mr-4">
                              <BookOpen className="h-4 w-4 text-muted-foreground" />
                              <div className="truncate">
                                <p className="text-xs font-medium truncate" title={doc.filename}>{doc.filename}</p>
                              </div>
                            </div>
                            <Switch 
                              checked={isChecked} 
                              onCheckedChange={(checked) => {
                                const current = activeAssistant.knowledge_docs || [];
                                const next = checked ? [...current, doc.id] : current.filter((d: string) => d !== doc.id);
                                updateField('knowledge_docs', next);
                              }}
                              className="scale-90 shadow-none focus-visible:ring-0" 
                            />
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </section>

                {/* --- ФУНКЦИИ --- */}
                <section id="functions" className="scroll-mt-6">
                  <div className="border border-border/60 rounded-xl bg-card overflow-hidden shadow-sm">
                    <div className="p-4 flex items-center justify-between border-b border-border/50 bg-muted/10 cursor-pointer">
                      <div>
                        <h3 className="text-sm font-semibold">Интеграции и Функции</h3>
                        <p className="text-xs text-muted-foreground mt-0.5">Системные вызовы и вебхуки.</p>
                      </div>
                      <ChevronUp className="w-4 h-4 text-muted-foreground opacity-50" />
                    </div>
                    
                    <div className="p-6 space-y-6">
                      <div className="space-y-2">
                        <Label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">Webhook URL <Info className="w-3 h-3 opacity-50"/></Label>
                        <Input 
                          value={activeAssistant.webhook_url || ""} 
                          onChange={(e) => updateField("webhook_url", e.target.value)}
                          placeholder="https://..." 
                          className="h-10 font-mono text-xs bg-transparent" 
                        />
                      </div>

                      <div className="space-y-4 pt-4 border-t border-border/50">
                        <Label className="text-xs font-medium text-muted-foreground">Доступные инструменты</Label>
                        
                        {/* Яндекс Календарь */}
                        <div className="space-y-4 p-4 border border-border/60 rounded-xl bg-muted/5 transition-all">
                          <div className="flex items-center justify-between">
                            <div className="space-y-0.5">
                              <p className="text-sm font-semibold flex items-center gap-2">
                                <span className="w-5 h-5 bg-red-500 rounded-sm flex items-center justify-center text-[10px] text-white font-bold">Я</span> 
                                Яндекс Календарь
                              </p>
                              <p className="text-[10px] text-muted-foreground">Запись клиентов на встречи во время звонка.</p>
                            </div>
                            <Switch 
                              checked={activeAssistant.calendar_enabled ?? false}
                              onCheckedChange={(v) => updateField('calendar_enabled', v)}
                              className="scale-90"
                            />
                          </div>

                          {activeAssistant.calendar_enabled && (
                            <div className="mt-4 animate-in fade-in slide-in-from-top-2">
                              {!workspace?.yandex_calendar_email || !workspace?.yandex_calendar_password ? (
                                <div className="p-4 bg-amber-500/5 border border-amber-500/20 rounded-xl flex flex-col gap-3">
                                  <div className="flex items-start gap-3">
                                    <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5" />
                                    <div>
                                      <p className="text-xs font-semibold text-amber-800">Интеграция не настроена</p>
                                      <p className="text-[10px] text-amber-700/80 leading-relaxed mt-1">Ассистент не сможет делать записи в календарь, пока вы не укажете данные в общем разделе.</p>
                                    </div>
                                  </div>
                                  <Button 
                                    variant="outline" 
                                    size="sm" 
                                    className="h-8 text-[10px] border-amber-200 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 transition-all font-bold w-full sm:w-auto"
                                    onClick={() => window.location.href='/integrations'}
                                  >
                                    Перейти в Интеграции →
                                  </Button>
                                </div>
                              ) : (
                                <div className="p-3 bg-emerald-500/5 border border-emerald-500/20 rounded-xl flex items-center gap-3">
                                  <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                  <p className="text-[10px] font-medium text-emerald-800">Интеграция активна ({workspace.yandex_calendar_email})</p>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between p-3 border border-border/60 rounded-lg">
                          <div className="space-y-0.5">
                            <p className="text-xs font-semibold font-mono">transfer_to_human</p>
                            <p className="text-[10px] text-muted-foreground">Перевод SIP-звонка на оператора.</p>
                          </div>
                          <Switch 
                            checked={activeAssistant.transfer_to_human_enabled ?? false}
                            onCheckedChange={(v) => updateField('transfer_to_human_enabled', v)}
                            className="scale-90"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </section>

                {/* --- ПОСТ-АНАЛИЗ --- */}
                <section id="analysis" className="scroll-mt-6">
                  <div className="border border-border/60 rounded-xl bg-card overflow-hidden shadow-sm">
                    <div className="p-4 flex items-center justify-between border-b border-border/50 bg-muted/10 cursor-pointer">
                      <div>
                        <h3 className="text-sm font-semibold">Анализ</h3>
                        <p className="text-xs text-muted-foreground mt-0.5">Правила обработки транскрипции после звонка.</p>
                      </div>
                      <ChevronUp className="w-4 h-4 text-muted-foreground opacity-50" />
                    </div>
                    
                    <div className="p-6 space-y-6">
                      <div className="flex items-center justify-between">
                        <div className="space-y-0.5">
                          <Label className="text-xs font-medium text-muted-foreground">Автоматический статус</Label>
                          <p className="text-[10px] text-muted-foreground">ИИ присвоит звонку финальный статус.</p>
                        </div>
                        <Switch 
                          checked={activeAssistant.auto_status_enabled ?? true}
                          onCheckedChange={(v) => updateField('auto_status_enabled', v)}
                          className="scale-90"
                        />
                      </div>

                      <div className="space-y-2 pt-4 border-t border-border/50">
                        <Label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">Промпт экстракции <Info className="w-3 h-3 opacity-50"/></Label>
                        <Textarea 
                          value={activeAssistant.post_analysis_prompt || ""}
                          onChange={(e) => updateField("post_analysis_prompt", e.target.value)}
                          placeholder="Сделай саммари..." 
                          className="h-[100px] font-mono text-xs bg-transparent p-4 rounded-lg"
                        />
                      </div>
                    </div>
                  </div>
                </section>

              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground p-8 text-center">
            <Bot className="h-16 w-16 mb-4 opacity-20" />
            <h2 className="text-xl font-semibold text-foreground mb-2">Нет активного ассистента</h2>
            <p className="max-w-md mx-auto">Выберите ассистента из списка слева или создайте нового, чтобы настроить его параметры.</p>
          </div>
        )}
      </div>
      
      {activeAssistant && (
        <VoiceTestModal 
          isOpen={isTestModalOpen} 
          onClose={() => setIsTestModalOpen(false)} 
          assistant={activeAssistant} 
          workspace={workspace}
        />
      )}

      {/* Template Modal */}
      <Dialog open={isTemplateModalOpen} onOpenChange={setIsTemplateModalOpen}>
        <DialogContent className="sm:max-w-[600px] p-0 overflow-hidden bg-background">
          <DialogHeader className="p-6 border-b bg-muted/10">
            <DialogTitle className="text-xl">Создать нового ассистента</DialogTitle>
            <DialogDescription>
              Выберите готовый шаблон для быстрого старта или создайте ассистента с чистого листа.
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh] overflow-y-auto">
            <div className="p-6 grid gap-4">
              {ASSISTANT_TEMPLATES.map((tpl) => (
                <div 
                  key={tpl.id}
                  onClick={() => handleCreate(tpl.id)}
                  className="flex flex-col gap-1.5 p-4 rounded-xl border border-border/50 bg-card hover:bg-primary/5 hover:border-primary/30 transition-all cursor-pointer group shadow-sm"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
                      {tpl.id === "sales" ? <Bot className="w-5 h-5 text-emerald-500" /> : 
                       tpl.id === "support" ? <Bot className="w-5 h-5 text-blue-500" /> :
                       tpl.id === "secretary" ? <Bot className="w-5 h-5 text-purple-500" /> :
                       tpl.id === "hr" ? <Bot className="w-5 h-5 text-amber-500" /> :
                       <Plus className="w-5 h-5 text-primary" />}
                    </div>
                    <div className="flex flex-col flex-1">
                      <h4 className="text-sm font-bold text-foreground">{tpl.name}</h4>
                      <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">{tpl.description}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </div>
  );
}
