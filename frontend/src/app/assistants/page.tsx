"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { 
  Box, Typography, Grid2 as Grid, Card, CardContent, Chip, TextField,
  IconButton, Avatar, List, ListItem, ListItemButton, ListItemIcon, ListItemText,
  Button, Select, MenuItem, Slider, Switch, FormControl, InputLabel,
  Accordion, AccordionSummary, AccordionDetails, InputAdornment, Tooltip,
  CircularProgress, Divider, Dialog, DialogTitle, DialogContent, InputBase,
  Snackbar, Alert, Drawer, Stack
} from '@mui/material';
import { 
  SmartToy, Save, LibraryBooks, Mic, Search, InfoOutlined, 
  ExpandMore, Add, Public
} from '@mui/icons-material';
import { supabase } from "@/lib/supabase";
import { VoiceTestModal } from "@/components/VoiceTestModal";

const DRAWER_WIDTH_LIST = 320;

const ASSISTANT_TEMPLATES = [
  {
    id: "sales",
    name: "Менеджер по продажам",
    description: "Проактивный ассистент для продажи товаров и услуг.",
    system_prompt: "Ты профессиональный менеджер по продажам. Твоя цель — вежливо и уверенно презентовать продукт, отработать возражения клиента и закрыть сделку.",
    first_message_text: "Здравствуйте! Меня зовут ИИ-менеджер. Подскажите, вы искали информацию о наших услугах?",
    voice_emotion: "good",
    voice_speed: 1.1,
    calendar_enabled: false
  },
  {
    id: "support",
    name: "Служба поддержки",
    description: "Спокойный и эмпатичный бот для решения проблем клиентов.",
    system_prompt: "Ты эмпатичный и вежливый сотрудник службы поддержки. Твоя задача — внимательно выслушать проблему клиента.",
    first_message_text: "Добрый день! Это служба поддержки. Чем я могу вам помочь сегодня?",
    voice_emotion: "neutral",
    voice_speed: 0.9,
    calendar_enabled: false
  },
  {
    id: "secretary",
    name: "Администратор записи",
    description: "Умный помощник для бронирования времени и записи на услуги.",
    system_prompt: "Ты вежливый администратор. Твоя задача — проконсультировать клиента по услугам и записать его на удобное время.",
    first_message_text: "Здравствуйте! Вы позвонили в нашу компанию. Подсказать вам по свободным окнам для записи?",
    voice_emotion: "good",
    voice_speed: 1.0,
    calendar_enabled: true
  },
  {
    id: "hr",
    name: "HR Интервьюер",
    description: "Строгий, но компетентный ИИ для первичного собеседования.",
    system_prompt: "Ты HR-специалист. Проводишь первичное интервью с кандидатом на работу.",
    first_message_text: "Приветствую! Мы рассматриваем вашу анкету. Готовы ли вы ответить на несколько вопросов?",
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
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<any | null>(null);
  const [assistants, setAssistants] = useState<any[]>([]);
  const [activeAssistant, setActiveAssistant] = useState<any | null>(null);
  const [knowledgeDocs, setKnowledgeDocs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isTestModalOpen, setIsTestModalOpen] = useState(false);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [snackbarOpen, setSnackbarOpen] = useState(false);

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
          if (asts.length > 0) setActiveAssistant(asts[0]);
        }
        
        const { data: docs } = await supabase
          .from('knowledge_documents')
          .select('id, filename')
          .eq('workspace_id', userRecord.workspace_id)
          .order('created_at', { ascending: false });
          
        if (docs) setKnowledgeDocs(docs);

        const { data: ws } = await supabase.from('workspaces').select('*').eq('id', userRecord.workspace_id).single();
        if (ws) setWorkspace(ws);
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
    
    const { data } = await supabase.from('assistants').insert(newAst).select().single();
    if (data) {
      setAssistants([...assistants, data]);
      setActiveAssistant(data);
      setIsTemplateModalOpen(false);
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
      calendar_enabled: activeAssistant.calendar_enabled
    }).eq('id', activeAssistant.id).select().single();
    
    if (data) {
      setAssistants(assistants.map(a => a.id === data.id ? data : a));
      setActiveAssistant(data);
      setSnackbarOpen(true);
    }
    setSaving(false);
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
          <Button variant="contained" size="large" fullWidth startIcon={<Add />} onClick={() => setIsTemplateModalOpen(true)}>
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
                <InputBase
                  value={activeAssistant.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  sx={{ fontSize: '1.25rem', fontWeight: 700, width: 300 }}
                />
                <Chip label="Активен" color="success" size="small" variant="outlined" />
              </Box>
              <Stack direction="row" spacing={2}>
                <Button variant="outlined" startIcon={<Mic />} sx={{ color: 'warning.main', borderColor: 'warning.light' }} onClick={() => setIsTestModalOpen(true)}>
                  Тест в браузере
                </Button>
                <Button variant="contained" startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <Save />} onClick={handleSave} disabled={saving}>
                  {saving ? 'Сохранение...' : 'Сохранить'}
                </Button>
              </Stack>
            </Box>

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
                        multiline rows={8} fullWidth 
                        value={activeAssistant.system_prompt || ""}
                        onChange={(e) => updateField('system_prompt', e.target.value)}
                        sx={{ '& .MuiInputBase-root': { fontSize: '0.875rem', fontFamily: 'monospace' } }}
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

                <Accordion>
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
                            <MenuItem value="openai">OpenAI TTS</MenuItem>
                          </Select>
                        </FormControl>
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <FormControl fullWidth size="small">
                          <InputLabel>Голос</InputLabel>
                          <Select 
                            value={activeAssistant.voice_id || 'alena'} 
                            label="Голос"
                            onChange={(e) => updateField('voice_id', e.target.value)}
                          >
                            {activeAssistant.tts_provider === 'openai' ? (
                              <>
                                <MenuItem value="alloy">Alloy (Унисекс)</MenuItem>
                                <MenuItem value="echo">Echo (Мужской)</MenuItem>
                                <MenuItem value="nova">Nova (Женский)</MenuItem>
                              </>
                            ) : (
                              <>
                                <MenuItem value="alena">Алена</MenuItem>
                                <MenuItem value="filipp">Филипп</MenuItem>
                                <MenuItem value="jane">Джейн</MenuItem>
                              </>
                            )}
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

                <Accordion>
                  <AccordionSummary expandIcon={<ExpandMore />}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1 }}>База знаний (RAG)</Typography>
                  </AccordionSummary>
                  <AccordionDetails>
                    <List dense sx={{ bgcolor: 'background.default', borderRadius: 2 }}>
                      {knowledgeDocs.length === 0 ? (
                        <ListItem><ListItemText secondary="Нет документов в базе знаний" /></ListItem>
                      ) : (
                        knowledgeDocs.map((doc) => {
                          const isChecked = (activeAssistant.knowledge_docs || []).includes(doc.id);
                          return (
                            <ListItem key={doc.id} secondaryAction={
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
                              <ListItemText primary={doc.filename} slotProps={{ primary: { sx: { fontSize: '0.875rem' } } }} />
                            </ListItem>
                          )
                        })
                      )}
                    </List>
                  </AccordionDetails>
                </Accordion>

                <Accordion>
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

                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
                      <Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Public color="error" fontSize="small" />
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>Яндекс Календарь</Typography>
                        </Box>
                        <Typography variant="caption" color="text.secondary">Запись клиентов на встречи автоматически.</Typography>
                      </Box>
                      <Switch 
                        checked={activeAssistant.calendar_enabled ?? false}
                        onChange={(e) => updateField('calendar_enabled', e.target.checked)}
                      />
                    </Box>
                  </AccordionDetails>
                </Accordion>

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

      <Dialog open={isTemplateModalOpen} onClose={() => setIsTemplateModalOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Создать нового ассистента</DialogTitle>
        <DialogContent sx={{ p: 3 }}>
          <Grid container spacing={2}>
            {ASSISTANT_TEMPLATES.map((tpl) => (
              <Grid size={{ xs: 12, sm: 6 }} key={tpl.id}>
                <Card 
                  variant="outlined" 
                  sx={{ 
                    cursor: 'pointer', height: '100%', 
                    '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' } 
                  }}
                  onClick={() => handleCreate(tpl.id)}
                >
                  <CardContent sx={{ p: 2 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                      <SmartToy color="primary" fontSize="small" />
                      <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{tpl.name}</Typography>
                    </Box>
                    <Typography variant="caption" color="text.secondary">{tpl.description}</Typography>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        </DialogContent>
      </Dialog>

      <Snackbar open={snackbarOpen} autoHideDuration={3000} onClose={() => setSnackbarOpen(false)}>
        <Alert severity="success" variant="filled" sx={{ width: '100%' }}>Настройки сохранены</Alert>
      </Snackbar>
    </Box>
  );
}
