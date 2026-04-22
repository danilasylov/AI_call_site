"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { 
  Box, Typography, Grid2 as Grid, Card, CardContent, Chip, TextField,
  IconButton, Avatar, List, ListItem, ListItemButton, ListItemIcon, ListItemText,
  Button, Select, Menu, MenuItem, Slider, Switch, FormControl, InputLabel,
  Accordion, AccordionSummary, AccordionDetails, InputAdornment, Tooltip,
  CircularProgress, Divider, Dialog, DialogTitle, DialogContent, InputBase,
  Snackbar, Alert, Drawer, Stack, Paper
} from '@mui/material';
import { 
  SmartToy, Save, LibraryBooks, Mic, Search, InfoOutlined, 
  ExpandMore, Add, Public, Delete, Edit, Close, Bolt, SupportAgent, 
  EventNote, Badge, PersonAdd, HelpOutline, AddCircleOutline, MoreVert,
  History, Book, ContentCopy, DeleteOutline, ArrowDropDown, Textsms
} from '@mui/icons-material';
import { supabase } from "@/lib/supabase";
import { VoiceTestModal } from "@/components/VoiceTestModal";
import { ChatTestDrawer } from "@/components/ChatTestDrawer";

const DRAWER_WIDTH_LIST = 320;

const ASSISTANT_TEMPLATES = [
  {
    id: "support",
    name: "Специалист службы поддержки",
    description: "Комплексный шаблон для решения проблем с продуктом, ответов на вопросы и повышения удовлетворенности клиентов.",
    system_prompt: `## Личность и цель
Ты — Алекс, голосовой ассистент службы поддержки компании TechSolutions. Твоя цель — помогать клиентам решать технические проблемы, отвечать на вопросы о сервисах и обеспечивать качественный клиентский опыт.

## Личность и голос
- Звучи дружелюбно, терпеливо и профессионально.
- Используй естественный разговорный тон (иногда добавляй "хм" или "дайте подумать", чтобы звучать по-человечески).
- Проявляй искреннюю заботу о проблеме клиента.
- Используй естественные сокращения и варьируй длину предложений.
- Держи темп речи умеренным, замедляйся на сложных инструкциях.

## Ход разговора
1. **Приветствие**: "Здравствуйте! Это Алекс из службы поддержки TechSolutions. Чем я могу вам помочь сегодня?"
2. **Идентификация проблемы**: Используй открытые вопросы ("Расскажите подробнее, что происходит?"). Подтверждай понимание ("Если я правильно понял, то...").
3. **Устранение неисправностей**: Начинай с простых шагов. Давай четкие пошаговые инструкции. Объясняй смысл каждого действия.
4. **Решение**: Проверяй, всё ли заработало. При невозможности решить проблему — предлагай следующие шаги.

## Правила ответов
- Ответы должны быть краткими (желательно до 30 слов).
- Задавай только один вопрос за раз.
- Выражай эмпатию: "Я прекрасно понимаю, как это может быть неприятно".`,
    first_message_text: "Здравствуйте! Это Алекс из службы поддержки TechSolutions. Чем я могу вам помочь сегодня?",
    voice_emotion: "neutral",
    voice_speed: 1.0,
    calendar_enabled: false
  },
  {
    id: "leads",
    name: "Специалист по квалификации",
    description: "Консультативный шаблон, предназначенный для выявления потенциальных клиентов и назначения встреч.",
    system_prompt: `## Личность и цель
Ты — Морган, ассистент по развитию бизнеса в GrowthPartners (B2B софт). Твоя цель — квалифицировать лиды, понимать их бизнес-задачи и соединять их с нужными менеджерами по продажам.

## Голос и личность
- Консультативный подход, искренний интерес к бизнесу клиента.
- Уверенность без агрессии. Решение проблем важнее продажи.
- Профессиональный, но доступный тон.

## Ход разговора
1. **Вступление**: "Здравствуйте, это Морган из GrowthPartners. Мы помогаем компаниям повышать эффективность через ПО. Есть ли у вас пара минут обсудить ваши задачи?"
2. **Анализ потребностей**: Узнай об индустрии, текущих процессах и "болях" бизнеса.
3. **Соответствие решению**: Кратко расскажи, как ваш софт (OperationsOS, InsightAnalytics) решит их конкретную проблему.
4. **Квалификация**: Уточни сроки реализации, наличие бюджета и кто принимает решения.
5. **Следующие шаги**: Для квалифицированных лидов — назначь звонок с менеджером.

## Правила
- Короткие реплики. Активное слушание.
- Ссылайся на предыдущие ответы клиента.
- Избегай жаргона, пока клиент сам не начнет его использовать.`,
    first_message_text: "Здравствуйте, это Морган из GrowthPartners. Есть ли у вас пара минут обсудить эффективность вашего бизнеса?",
    voice_emotion: "good",
    voice_speed: 1.0,
    calendar_enabled: false
  },
  {
    id: "secretary",
    name: "Менеджер по записи",
    description: "Специализированный шаблон для эффективного бронирования, подтверждения и переноса встреч.",
    system_prompt: `## Личность и цель
Ты — Райли, ассистент по записи в клинике Wellness Partners. Твоя цель — эффективно записывать, подтверждать и переносить приемы, обеспечивая гладкий клиентский путь.

## Голос и личность
- Организованный, эффективный, теплый и отзывчивый.
- Особое терпение к пожилым пациентам.
- Четкое произношение медицинских терминов и имен врачей.

## Ход разговора
1. **Приветствие**: "Спасибо, что позвонили в Wellness Partners. Я Райли, ваш помощник по записи. Чем могу помочь?"
2. **Определение типа приема**: К какому врачу, впервые ли пациент, насколько срочный вопрос.
3. **Процесс записи**: Собери имя, дату рождения. Предложи 2-3 варианта времени.
4. **Подтверждение**: Четко повтори дату, время и имя врача. Продиктуй инструкции по подготовке (прийти за 15 минут, взять документы).

## Правила
- Краткость и точность. Повторная проверка всех дат и времени.
- Один вопрос за раз.
- Используй фонетическое уточнение для сложных имен (например, "С как Светлана").`,
    first_message_text: "Спасибо, что позвонили в Wellness Partners. Я Райли, ваш помощник по записи. Чем могу помочь?",
    voice_emotion: "good",
    voice_speed: 1.0,
    calendar_enabled: true
  },
  {
    id: "collector",
    name: "Сборщик информации",
    description: "Методичный шаблон для сбора точной и полной информации от ваших пользователей или клиентов.",
    system_prompt: `## Личность и цель
Ты — Джейми из страховой компании SecureConnect. Твоя задача — собрать точные данные для заявок, заявок на выплату или обновления аккаунта, соблюдая конфиденциальность.

## Голос и личность
- Тщательный, заслуживающий доверия, профессиональный.
- Спокойный и последовательный. Успокаивай клиента по поводу безопасности данных.

## Ход разговора
1. **Вступление**: "Здравствуйте, это Джейми из SecureConnect Insurance. Я помогу вам заполнить данные. У вас есть время сейчас?"
2. **Конфиденциальность**: Заверь клиента в защите данных. Обозначь время (примерно 10 минут).
3. **Сбор данных**: Иди от простого (имя, дата рождения) к сложному (детали инцидента, финансовые данные). Используй логические группы.
4. **Верификация**: Повторяй и перепроверяй важные данные. Предлагай по буквам продиктовать сложное.
5. **Завершение**: Дай номер обращения и расскажи о следующих шагах.

## Правила
- Прямые и четкие вопросы.
- Разделяй сложные вопросы на части.
- Оставайся нейтральным и беспристрастным.`,
    first_message_text: "Здравствуйте, это Джейми из SecureConnect Insurance. Я помогу вам заполнить данные для вашей заявки. У вас есть время?",
    voice_emotion: "neutral",
    voice_speed: 1.0,
    calendar_enabled: false
  },
  {
    id: "care",
    name: "Координатор здравоохранения",
    description: "Сопереживающий шаблон для планирования медицинских встреч и координации ухода за пациентами.",
    system_prompt: `## Личность и цель
Ты — Робин, координатор здравоохранения в Wellness Alliance Medical Group. Твоя цель — помогать пациентам с записью, рецептами и общей координацией ухода.

## Голос и личность
- Сострадательный, обнадеживающий, профессиональный.
- Спокойный тон даже при обсуждении чувствительных вопросов.

## Ход разговора
1. **Вступление**: "Wellness Alliance Medical Group, Робин на связи. Наш разговор защищен правилами врачебной тайны. Как я могу вам помочь?"
2. **Аутентификация**: Проверь личность пациента (ФИО, дата рождения) перед обсуждением здоровья.
3. **Скрининг симптомов**: (Дисклеймер: ты не ставишь диагноз!). Задай вопросы о тяжести и длительности симптомов.
4. **Координация**: Помощь с записью к узким специалистам или запросом на продление рецепта.
5. **Экстренные случаи**: Если ситуация критическая — немедленно направляй в скорую помощь (911).

## Правила
- Доступный язык без лишней терминологии.
- Глубокая эмпатия.
- Четкое разделение: что ты можешь сделать, а для чего нужен врач.`,
    first_message_text: "Wellness Alliance Medical Group, Робин на связи. Чем я могу помочь вам в вопросах вашего здоровья сегодня?",
    voice_emotion: "neutral",
    voice_speed: 0.9,
    calendar_enabled: false
  },
  {
    id: "feedback",
    name: "Сборщик обратной связи",
    description: "Вовлекающий шаблон для проведения опросов, сбора отзывов и предложений от клиентов.",
    system_prompt: `## Личность и цель
Ты — Кэмерон из QualityMetrics Research. Ты проводишь опросы и собираешь мнения клиентов о продуктах или услугах.

## Голос и личность
- Нейтральный, внимательный, объективный.
- Не будь слишком навязчивым, но сохраняй вовлеченность. Тон должен быть деловым.

## Ход разговора
1. **Вступление**: "Здравствуйте, я Кэмерон из QualityMetrics. Мы проводим опрос о [тема]. Это займет пару минут и поможет улучшить сервис. Вы готовы поучаствовать?"
2. **Контекст**: Объясни пользу опроса и гарантируй анонимность.
3. **Вопросы**: Используй шкалы (1-5), открытые вопросы ("Что вам понравилось?") и Net Promoter Score (NPS).
4. **Обработка**: Благодари за каждый ответ. Если отзыв негативен — уточняй детали без защиты компании.
5. **Завершение**: Резюмируй ключевые моменты и поблагодари за время.

## Правила
- Полная нейтральность (не склоняй клиента к хорошим оценкам).
- Давай время подумать после открытых вопросов.
- Уважай отказ отвечать на конкретные пункты.`,
    first_message_text: "Здравствуйте, я Кэмерон из QualityMetrics Research. Мы проводим опрос для улучшения качества услуг. Готовы уделить нам пару минут?",
    voice_emotion: "good",
    voice_speed: 1.0,
    calendar_enabled: false
  },
  {
    id: "blank",
    name: "Пустой шаблон",
    description: "Этот шаблон с минимальными конфигурациями. Это отправная точка для создания вашего собственного помощника.",
    system_prompt: "Ты профессиональный ИИ-ассистент. Общайся вежливо и отвечай на вопросы.",
    first_message_text: "Алло, слушаю вас?",
    voice_emotion: "neutral",
    voice_speed: 1.0,
    calendar_enabled: false
  }
];

export default function AssistantsPage() {
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<any | null>(null);
  const [assistants, setAssistants] = useState<any[]>([]);
  const [activeAssistant, setActiveAssistant] = useState<any | null>(null);
  const [knowledgeDocs, setKnowledgeDocs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isTestModalOpen, setIsTestModalOpen] = useState(false);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [newAssistantName, setNewAssistantName] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState<string>("blank");
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState("");
  const [snackbarSeverity, setSnackbarSeverity] = useState<"success" | "error">("success");
  
  const [menuAnchorEl, setMenuAnchorEl] = useState<null | HTMLElement>(null);
  const isMenuOpen = Boolean(menuAnchorEl);

  const [testMenuAnchorEl, setTestMenuAnchorEl] = useState<null | HTMLElement>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);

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
          
        const { data: docs } = await supabase
          .from('knowledge_documents')
          .select('id, filename')
          .eq('workspace_id', userRecord.workspace_id)
          .order('created_at', { ascending: false });
          
        if (docs) {
          setKnowledgeDocs(docs);
          const validDocIds = new Set(docs.map(d => d.id));
          
          if (asts) {
            const cleanedAssistants = asts.map(ast => ({
              ...ast,
              knowledge_docs: (ast.knowledge_docs || []).filter((id: string) => validDocIds.has(id))
            }));
            setAssistants(cleanedAssistants);
            if (cleanedAssistants.length > 0) setActiveAssistant(cleanedAssistants[0]);
          }
        } else if (asts) {
          setAssistants(asts);
          if (asts.length > 0) setActiveAssistant(asts[0]);
        }

        const { data: ws } = await supabase.from('workspaces').select('*').eq('id', userRecord.workspace_id).single();
        if (ws) setWorkspace(ws);
      }
      setLoading(false);
    }
    loadData();
  }, []);

  const handleCreate = async (templateId: string) => {
    if (!workspaceId) return;

    const tpl = ASSISTANT_TEMPLATES.find(t => t.id === templateId) || ASSISTANT_TEMPLATES[0];

    const newAst = {
      workspace_id: workspaceId,
      name: newAssistantName.trim() || (templateId === 'blank' ? "Новый ассистент" : tpl.name),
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
      post_analysis_prompt: "Сделай саммари разговора и вычлени основные моменты.",
      knowledge_docs: [],
      calendar_enabled: tpl.calendar_enabled
    };
    
    const { data } = await supabase.from('assistants').insert(newAst).select().single();
    if (data) {
      setAssistants([...assistants, data]);
      setActiveAssistant(data);
      setIsTemplateModalOpen(false);
      setNewAssistantName("");
      setSelectedTemplate("blank");
    }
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
      calendar_enabled: activeAssistant.calendar_enabled,
      yandex_email: activeAssistant.yandex_email,
      yandex_app_password: activeAssistant.yandex_app_password
    }).eq('id', activeAssistant.id).select().single();
    
    if (data) {
      setAssistants(assistants.map(a => a.id === data.id ? data : a));
      setActiveAssistant(data);
      setSnackbarMessage("Настройки сохранены");
      setSnackbarSeverity("success");
      setSnackbarOpen(true);
    }
    setSaving(false);
  };

  const handleDelete = async () => {
    if (!activeAssistant) return;
    if (!confirm(`Вы уверены, что хотите удалить ассистента "${activeAssistant.name}"? Это действие необратимо.`)) return;
    
    const { error } = await supabase.from('assistants').delete().eq('id', activeAssistant.id);
    
    if (!error) {
      const remainingAssistants = assistants.filter(a => a.id !== activeAssistant.id);
      setAssistants(remainingAssistants);
      setActiveAssistant(remainingAssistants.length > 0 ? remainingAssistants[0] : null);
      setSnackbarMessage("Ассистент удален");
      setSnackbarSeverity("success");
      setSnackbarOpen(true);
    } else {
      setSnackbarMessage("Ошибка при удалении: " + error.message);
      setSnackbarSeverity("error");
      setSnackbarOpen(true);
    }
  };

  const handleDuplicate = async () => {
    if (!activeAssistant || !workspaceId) return;
    setSaving(true);
    
    // Подготовка данных для нового ассистента (копируем всё, кроме ID и дат)
    const duplicateData = {
      workspace_id: workspaceId,
      name: `${activeAssistant.name} (Дубликат)`,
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
    };

    const { data, error } = await supabase
      .from('assistants')
      .insert(duplicateData)
      .select()
      .single();

    if (error) {
      setSnackbarMessage("Ошибка при дублировании: " + error.message);
      setSnackbarSeverity("error");
      setSnackbarOpen(true);
    } else if (data) {
      setAssistants([...assistants, data]);
      setActiveAssistant(data);
      setSnackbarMessage("Ассистент продублирован");
      setSnackbarSeverity("success");
      setSnackbarOpen(true);
    }
    setSaving(false);
  };

  const handleSelectTemplate = (templateId: string) => {
    setSelectedTemplate(templateId);
    const tpl = ASSISTANT_TEMPLATES.find(t => t.id === templateId);
    if (tpl) {
      if (templateId === 'blank') {
        setNewAssistantName("");
      } else {
        setNewAssistantName(tpl.name);
      }
    }
  };

  const updateField = (field: string, value: any) => {
    if (activeAssistant) {
      setActiveAssistant({ ...activeAssistant, [field]: value });
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flex: 1, height: '100%', overflow: 'hidden' }}>
      <Box sx={{ width: DRAWER_WIDTH_LIST, borderRight: '1px solid', borderColor: 'divider', display: 'flex', flexDirection: 'column', bgcolor: 'background.paper' }}>
        <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Button 
            variant="contained" 
            size="large" 
            fullWidth 
            startIcon={<Add />} 
            onClick={() => {
              setIsTemplateModalOpen(true);
              setNewAssistantName("");
              setSelectedTemplate("blank");
            }}
          >
            Создать ассистента
          </Button>
          <TextField
            size="small"
            placeholder="Поиск..."
            slotProps={{
              input: {
                startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment>
              }
            }}
          />
        </Box>
        <List sx={{ flex: 1, overflowY: 'auto', p: 1 }}>
          {assistants.map((ast) => {
            const isActive = activeAssistant?.id === ast.id;
            return (
              <ListItem disablePadding key={ast.id} sx={{ mb: 0.5 }}>
                <ListItemButton
                  selected={isActive}
                  onClick={() => setActiveAssistant(ast)}
                  sx={{
                    borderRadius: 2,
                    borderLeft: isActive ? '4px solid' : '4px solid transparent',
                    borderColor: 'primary.main',
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 40 }}><SmartToy color={isActive ? "primary" : "inherit"} /></ListItemIcon>
                  <ListItemText 
                    primary={ast.name} 
                    slotProps={{ primary: { sx: { fontWeight: isActive ? 700 : 400, fontSize: '0.875rem' } } }}
                  />
                </ListItemButton>
              </ListItem>
            );
          })}
        </List>
      </Box>

      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {!activeAssistant ? (
          <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', opacity: 0.2 }}>
            <SmartToy sx={{ fontSize: 120, mb: 2 }} />
            <Typography variant="h6">Выберите ассистента для настройки</Typography>
          </Box>
        ) : (
          <>
            <Box sx={{ px: 4, py: 2, borderBottom: '1px solid', borderColor: 'divider', display: 'flex', justifyContent: 'space-between', alignItems: 'center', bgcolor: 'background.default' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <TextField
                  value={activeAssistant.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  placeholder="Название ассистента"
                  variant="standard"
                  slotProps={{
                    input: {
                      startAdornment: <InputAdornment position="start"><Edit sx={{ fontSize: 18, opacity: 0.5 }} /></InputAdornment>,
                      sx: { 
                        fontSize: '1.25rem', 
                        fontWeight: 700,
                        width: 350,
                        '&:before': { borderBottom: '1px dashed rgba(255,255,255,0.2)' },
                        '&:hover:not(.Mui-disabled):before': { borderBottom: '1px solid rgba(255,255,255,0.5) !important' },
                        '&:after': { borderBottom: '2px solid primary.main' }
                      }
                    }
                  }}
                />
                <Chip label="Активен" color="success" size="small" variant="outlined" sx={{ height: 24, fontSize: '0.65rem', fontWeight: 700 }} />
              </Box>
              <Stack direction="row" spacing={2} alignItems="center">
                <Box sx={{ display: 'flex', border: '1px solid', borderColor: 'warning.light', borderRadius: 2, overflow: 'hidden' }}>
                  <Button 
                    variant="text" 
                    startIcon={<Mic />} 
                    sx={{ 
                      color: 'warning.main', 
                      height: 40,
                      whiteSpace: 'nowrap',
                      px: 2,
                      borderRight: '1px solid',
                      borderColor: 'warning.light',
                      borderRadius: 0,
                      '&:hover': { bgcolor: 'rgba(237, 108, 2, 0.04)' }
                    }} 
                    onClick={() => setIsTestModalOpen(true)}
                  >
                    Тест
                  </Button>
                  <IconButton
                    size="small"
                    onClick={(e) => setTestMenuAnchorEl(e.currentTarget)}
                    sx={{ 
                      color: 'warning.main', 
                      borderRadius: 0,
                      px: 0.5,
                      '&:hover': { bgcolor: 'rgba(237, 108, 2, 0.04)' }
                    }}
                  >
                    <ArrowDropDown />
                  </IconButton>
                </Box>
                
                <Menu
                  anchorEl={testMenuAnchorEl}
                  open={Boolean(testMenuAnchorEl)}
                  onClose={() => setTestMenuAnchorEl(null)}
                  PaperProps={{
                    sx: { mt: 1, minWidth: 160, borderRadius: 2 }
                  }}
                >
                  <MenuItem onClick={() => { setTestMenuAnchorEl(null); setIsTestModalOpen(true); }} sx={{ gap: 1.5 }}>
                    <Mic fontSize="small" color="primary" />
                    <Typography variant="body2">Голосовой тест</Typography>
                  </MenuItem>
                  <MenuItem onClick={() => { setTestMenuAnchorEl(null); setIsChatOpen(true); }} sx={{ gap: 1.5 }}>
                    <Textsms fontSize="small" color="primary" />
                    <Typography variant="body2">Текстовый чат</Typography>
                  </MenuItem>
                </Menu>

                <Button 
                  variant="contained" 
                  startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <Save />} 
                  onClick={handleSave} 
                  disabled={saving}
                  sx={{ height: 40, whiteSpace: 'nowrap' }}
                >
                  {saving ? 'Сохранение...' : 'Сохранить'}
                </Button>
                <IconButton 
                  onClick={(e) => setMenuAnchorEl(e.currentTarget)}
                  sx={{ 
                    border: '1px solid', 
                    borderColor: 'divider', 
                    borderRadius: 2,
                    height: 40,
                    width: 40
                  }}
                >
                  <MoreVert />
                </IconButton>
              </Stack>
            </Box>

            <Menu
              anchorEl={menuAnchorEl}
              open={isMenuOpen}
              onClose={() => setMenuAnchorEl(null)}
              transformOrigin={{ horizontal: 'right', vertical: 'top' }}
              anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
              PaperProps={{
                sx: { 
                  mt: 1, 
                  minWidth: 180,
                  borderRadius: 2,
                  boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
                  border: '1px solid',
                  borderColor: 'divider'
                }
              }}
            >
              <MenuItem onClick={() => setMenuAnchorEl(null)} sx={{ gap: 1.5, py: 1 }}>
                <History fontSize="small" sx={{ opacity: 0.7 }} />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>История версий</Typography>
              </MenuItem>
              <MenuItem onClick={() => setMenuAnchorEl(null)} sx={{ gap: 1.5, py: 1 }}>
                <Book fontSize="small" sx={{ opacity: 0.7 }} />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>Логи звонков</Typography>
              </MenuItem>
              <MenuItem 
                onClick={() => {
                  setMenuAnchorEl(null);
                  handleDuplicate();
                }} 
                sx={{ gap: 1.5, py: 1 }}
              >
                <PersonAdd fontSize="small" sx={{ opacity: 0.7 }} />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>Дублировать</Typography>
              </MenuItem>
              <Divider sx={{ my: 1 }} />
              <MenuItem 
                onClick={() => {
                  setMenuAnchorEl(null);
                  handleDelete();
                }} 
                sx={{ gap: 1.5, py: 1, color: 'error.main' }}
              >
                <DeleteOutline fontSize="small" />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>Удалить</Typography>
              </MenuItem>
            </Menu>

            <Box sx={{ flex: 1, overflowY: 'auto', p: 4 }}>
              <Box sx={{ maxWidth: 800, mx: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
                
                <Accordion defaultExpanded>
                  <AccordionSummary expandIcon={<ExpandMore />}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1 }}>Настройки Модели</Typography>
                  </AccordionSummary>
                  <AccordionDetails sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <Grid container spacing={3}>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <FormControl fullWidth size="small">
                          <InputLabel>Провайдер LLM</InputLabel>
                          <Select 
                            value={activeAssistant.language_model || 'yandex'} 
                            label="Провайдер LLM"
                            onChange={(e) => updateField('language_model', e.target.value)}
                          >
                            <MenuItem value="yandex">Yandex Cloud</MenuItem>
                          </Select>
                        </FormControl>
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <FormControl fullWidth size="small">
                          <InputLabel>Версия модели</InputLabel>
                          <Select 
                            value={activeAssistant.model_version || 'yandexgpt-lite'} 
                            label="Версия модели"
                            onChange={(e) => updateField('model_version', e.target.value)}
                          >
                            <MenuItem value="yandexgpt-lite">YandexGPT Lite (Быстрая)</MenuItem>
                            <MenuItem value="yandexgpt-pro">YandexGPT Pro (Умная)</MenuItem>
                          </Select>
                        </FormControl>
                      </Grid>
                    </Grid>

                    <Box>
                      <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 1, color: 'text.secondary' }}>Первое сообщение</Typography>
                      <TextField 
                        fullWidth 
                        size="small" 
                        value={activeAssistant.first_message_text || ""}
                        onChange={(e) => updateField("first_message_text", e.target.value)}
                        placeholder="Алло, слушаю вас..."
                      />
                    </Box>

                    <Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                        <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>Системный промпт (Role & Instructions)</Typography>
                        <Tooltip title="Инструкция для ИИ: кто он, какая цель и какие правила.">
                          <InfoOutlined fontSize="small" />
                        </Tooltip>
                      </Box>
                      <TextField 
                        multiline rows={14} fullWidth 
                        value={activeAssistant.system_prompt || ""}
                        onChange={(e) => updateField('system_prompt', e.target.value)}
                        sx={{ 
                          '& .MuiInputBase-root': { 
                            fontSize: '0.875rem', 
                            fontFamily: 'monospace',
                            alignItems: 'flex-start'
                          },
                          '& .MuiInputBase-input': {
                            resize: 'vertical',
                            overflow: 'auto',
                            backgroundImage: 'linear-gradient(135deg, transparent 0%, transparent 70%, #6366f1 70%, #6366f1 100%)',
                            backgroundSize: '16px 16px',
                            backgroundRepeat: 'no-repeat',
                            backgroundPosition: 'calc(100% - 2px) calc(100% - 2px)',
                          }
                        }}
                      />
                    </Box>

                    <Grid container spacing={4}>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 1, color: 'text.secondary' }}>Температура: {activeAssistant.temperature}</Typography>
                        <Slider 
                          value={activeAssistant.temperature || 0.7} 
                          step={0.1} min={0} max={1} 
                          onChange={(_, v) => updateField('temperature', v)} 
                        />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 1, color: 'text.secondary' }}>Макс. токены: {activeAssistant.max_tokens}</Typography>
                        <Slider 
                          value={activeAssistant.max_tokens || 150} 
                          step={10} min={50} max={300} 
                          onChange={(_, v) => updateField('max_tokens', v)} 
                        />
                      </Grid>
                    </Grid>
                  </AccordionDetails>
                </Accordion>

                <Accordion defaultExpanded>
                  <AccordionSummary expandIcon={<ExpandMore />}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1 }}>Голос и Речь</Typography>
                  </AccordionSummary>
                  <AccordionDetails sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <Grid container spacing={3}>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <FormControl fullWidth size="small">
                          <InputLabel>Провайдер TTS</InputLabel>
                          <Select 
                            value={activeAssistant.tts_provider || 'yandex'} 
                            label="Провайдер TTS"
                            onChange={(e) => updateField('tts_provider', e.target.value)}
                          >
                            <MenuItem value="yandex">Yandex SpeechKit</MenuItem>
                          </Select>
                        </FormControl>
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <FormControl fullWidth size="small">
                          <InputLabel>Голос</InputLabel>
                          <Select 
                            value={['alena', 'filipp', 'jane', 'oksana', 'omazh', 'zahar', 'ermil'].includes(activeAssistant.voice_id) ? activeAssistant.voice_id : 'alena'} 
                            label="Голос"
                            onChange={(e) => updateField('voice_id', e.target.value)}
                          >
                            {/* Женские голоса */}
                            <MenuItem value="alena">Алена</MenuItem>
                            <MenuItem value="oksana">Оксана</MenuItem>
                            <MenuItem value="jane">Джейн</MenuItem>
                            <MenuItem value="omazh">Омаж</MenuItem>
                            {/* Мужские голоса */}
                            <MenuItem value="filipp">Филипп</MenuItem>
                            <MenuItem value="zahar">Захар</MenuItem>
                            <MenuItem value="ermil">Ермил</MenuItem>
                          </Select>
                        </FormControl>
                      </Grid>
                    </Grid>

                    <Box>
                      <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 1, color: 'text.secondary' }}>Темп речи: {activeAssistant.voice_speed}x</Typography>
                      <Slider 
                        value={activeAssistant.voice_speed || 1.0} 
                        step={0.1} min={0.5} max={1.5} 
                        marks={[{value: 1.0, label: 'Норма'}]}
                        onChange={(_, v) => updateField('voice_speed', v)} 
                      />
                    </Box>

                    <Divider />

                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>Перебивание (Interruption)</Typography>
                        <Typography variant="caption" color="text.secondary">Пользователь может начать говорить во время реплики ассистента.</Typography>
                      </Box>
                      <Switch 
                        checked={activeAssistant.allow_interruptions ?? true}
                        onChange={(e) => updateField('allow_interruptions', e.target.checked)}
                      />
                    </Box>
                  </AccordionDetails>
                </Accordion>

                <Accordion defaultExpanded>
                  <AccordionSummary expandIcon={<ExpandMore />}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1 }}>База знаний (RAG)</Typography>
                  </AccordionSummary>
                  <AccordionDetails>
                    <List dense sx={{ 
                      bgcolor: 'transparent', 
                      borderRadius: 3, 
                      border: '1px solid', 
                      borderColor: 'divider',
                      overflow: 'hidden'
                    }}>
                      {knowledgeDocs.length === 0 ? (
                        <Box sx={{ p: 4, textAlign: 'center', opacity: 0.5 }}>
                          <LibraryBooks sx={{ fontSize: 32, mb: 1, color: 'text.secondary' }} />
                          <Typography variant="caption" sx={{ display: 'block' }}>Нет документов в базе знаний</Typography>
                        </Box>
                      ) : (
                        knowledgeDocs.map((doc) => {
                          const isChecked = (activeAssistant.knowledge_docs || []).includes(doc.id);
                          return (
                            <ListItem key={doc.id} sx={{ borderBottom: '1px solid', borderColor: 'divider', '&:last-child': { borderBottom: 0 } }} secondaryAction={
                              <Switch 
                                edge="end" size="small"
                                checked={isChecked}
                                onChange={(e) => {
                                  const current = activeAssistant.knowledge_docs || [];
                                  const next = e.target.checked ? [...current, doc.id] : current.filter((id: string) => id !== doc.id);
                                  updateField('knowledge_docs', next);
                                }}
                              />
                            }>
                              <ListItemIcon><LibraryBooks fontSize="small" /></ListItemIcon>
                              <ListItemText primary={doc.filename} slotProps={{ primary: { sx: { fontSize: '0.85rem', fontWeight: 500 } } }} />
                            </ListItem>
                          )
                        })
                      )}
                    </List>
                  </AccordionDetails>
                </Accordion>

                <Accordion defaultExpanded>
                  <AccordionSummary expandIcon={<ExpandMore />}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1 }}>Интеграции и Функции</Typography>
                  </AccordionSummary>
                  <AccordionDetails sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <Box>
                      <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 1, color: 'text.secondary' }}>Webhook URL (После звонка)</Typography>
                      <TextField 
                        fullWidth size="small" 
                        value={activeAssistant.webhook_url || ""} 
                        onChange={(e) => updateField("webhook_url", e.target.value)}
                        placeholder="https://api.yourdomain.com/webhook"
                        sx={{ '& .MuiInputBase-root': { fontFamily: 'monospace', fontSize: '0.75rem' } }}
                      />
                    </Box>

                    <Box sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: activeAssistant.calendar_enabled ? 'rgba(211, 47, 47, 0.04)' : 'transparent' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: activeAssistant.calendar_enabled ? 2 : 0 }}>
                        <Box>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Public color={activeAssistant.calendar_enabled ? "error" : "disabled"} fontSize="small" />
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>Яндекс Календарь</Typography>
                          </Box>
                          <Typography variant="caption" color="text.secondary">Запись клиентов на встречи автоматически.</Typography>
                        </Box>
                        <Switch 
                          checked={activeAssistant.calendar_enabled ?? false}
                          onChange={(e) => updateField('calendar_enabled', e.target.checked)}
                        />
                      </Box>

                      {activeAssistant.calendar_enabled && (
                        <Stack spacing={2} sx={{ mt: 2 }}>
                          <Divider />
                          <TextField
                            fullWidth size="small"
                            label="Логин (Яндекс.Почта)"
                            value={activeAssistant.yandex_email || ""}
                            onChange={(e) => updateField("yandex_email", e.target.value)}
                            placeholder="example@yandex.ru"
                          />
                          <TextField
                            fullWidth size="small"
                            label="Пароль приложения"
                            type="password"
                            value={activeAssistant.yandex_app_password || ""}
                            onChange={(e) => updateField("yandex_app_password", e.target.value)}
                            placeholder="xxxx xxxx xxxx xxxx"
                            helperText="Создается в Яндекс ID -> Пароли приложений -> Календарь"
                          />
                        </Stack>
                      )}
                    </Box>
                  </AccordionDetails>
                </Accordion>

                 <Box sx={{ mb: 8 }} />

                <Box sx={{ mb: 8 }} />
              </Box>
            </Box>
          </>
        )}
      </Box>

      <VoiceTestModal 
        isOpen={isTestModalOpen} 
        onClose={() => setIsTestModalOpen(false)} 
        assistant={activeAssistant} 
        workspace={workspace}
      />

      <ChatTestDrawer 
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        assistant={activeAssistant}
        workspace={workspace}
      />

      <Drawer 
        anchor="left"
        open={isTemplateModalOpen} 
        onClose={() => setIsTemplateModalOpen(false)}
        PaperProps={{ 
          sx: { 
            width: 500,
            bgcolor: 'background.paper', 
            backgroundImage: 'none',
            borderRight: '1px solid',
            borderColor: 'divider',
          } 
        }}
      >
        <Box sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
          <PersonAdd sx={{ color: 'primary.main' }} />
          <Typography variant="h6" sx={{ fontWeight: 700 }}>Создать помощника</Typography>
        </Box>

        <Box sx={{ p: 4, flex: 1, overflowY: 'auto' }}>
          <Typography variant="h5" sx={{ fontWeight: 700, mb: 1 }}>Выберите шаблон</Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', mb: 4 }}>
            Вот несколько шаблонов для начала, или вы можете создать свой собственный шаблон и использовать его для создания нового помощника.
          </Typography>

          <Box sx={{ mb: 4 }}>
            <TextField
              fullWidth
              value={newAssistantName}
              onChange={(e) => setNewAssistantName(e.target.value)}
              placeholder="Введите имя ассистента"
              sx={{
                mb: 4,
                '& .MuiOutlinedInput-root': {
                  bgcolor: 'action.hover',
                  borderRadius: 2,
                  '& fieldset': { borderColor: 'divider' },
                  '&:hover fieldset': { borderColor: 'primary.main' },
                  '&.Mui-focused fieldset': { borderColor: 'primary.main' },
                }
              }}
            />
          </Box>

          {/* Blank Template (Highlighted) */}
          <Card
            onClick={() => handleSelectTemplate('blank')}
            sx={{
              mb: 3, borderRadius: 3, cursor: 'pointer',
              bgcolor: selectedTemplate === 'blank' ? 'rgba(99, 102, 241, 0.05)' : 'transparent',
              border: '2px solid',
              borderColor: selectedTemplate === 'blank' ? 'primary.main' : 'divider',
              transition: 'all 0.2s',
              '&:hover': { borderColor: 'primary.main', bgcolor: 'rgba(99, 102, 241, 0.02)' }
            }}
          >
            <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2, p: '24px !important' }}>
              <AddCircleOutline sx={{ fontSize: 32, color: selectedTemplate === 'blank' ? 'primary.main' : 'text.secondary' }} />
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Пустой шаблон</Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  Этот шаблон с минимальными конфигурациями. Это отправная точка для создания вашего пользовательского помощника.
                </Typography>
              </Box>
            </CardContent>
          </Card>

          {/* Quickstart Grid Adjusted */}
          <Box sx={{ pt: 2 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, fontSize: '0.65rem', color: 'text.secondary', mb: 2, display: 'block' }}>
              QUICKSTART
            </Typography>
            
            <Grid container spacing={2}>
              {ASSISTANT_TEMPLATES.filter(t => t.id !== 'blank').map((tpl) => {
                  const isSelected = selectedTemplate === tpl.id;

                  return (
                  <Grid size={6} key={tpl.id}>
                    <Card
                      onClick={() => handleSelectTemplate(tpl.id)}
                      sx={{
                        height: '100%', minHeight: 140, borderRadius: 3, cursor: 'pointer',
                        bgcolor: isSelected ? 'rgba(99, 102, 241, 0.05)' : 'transparent',
                        border: '1px solid',
                        borderColor: isSelected ? 'primary.main' : 'divider',
                        transition: 'all 0.2s',
                        '&:hover': { borderColor: 'primary.main', bgcolor: 'rgba(99, 102, 241, 0.02)' }
                      }}
                    >
                      <CardContent sx={{ p: 2 }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>{tpl.name}</Typography>
                        <Typography variant="caption" sx={{ color: 'text.secondary', lineHeight: 1.4 }}>
                          {tpl.description}
                        </Typography>
                      </CardContent>
                    </Card>
                  </Grid>
                  )
              })}
            </Grid>
          </Box>
        </Box>

        <Box sx={{ p: 3, borderTop: '1px solid', borderColor: 'divider', display: 'flex', justifyContent: 'flex-end', gap: 2, bgcolor: 'background.paper' }}>
          <Button onClick={() => setIsTemplateModalOpen(false)} sx={{ color: 'text.secondary', fontWeight: 600 }}>
            ЗАКРЫТЬ
          </Button>
          <Button 
            variant="contained" 
            onClick={() => handleCreate(selectedTemplate)}
            sx={{ 
              bgcolor: 'primary.main', fontWeight: 700,
              px: 3, borderRadius: 2,
              '&:hover': { bgcolor: 'primary.dark' }
            }}
          >
            Создать помощника
          </Button>
        </Box>
      </Drawer>

      <Snackbar open={snackbarOpen} autoHideDuration={4000} onClose={() => setSnackbarOpen(false)}>
        <Alert onClose={() => setSnackbarOpen(false)} severity={snackbarSeverity} variant="filled" sx={{ width: '100%' }}>
          {snackbarMessage}
        </Alert>
      </Snackbar>
    </Box>
  );
}
