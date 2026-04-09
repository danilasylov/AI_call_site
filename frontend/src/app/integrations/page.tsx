"use client";

import { useState, useEffect } from "react";
import { 
  Box, Typography, Grid2 as Grid, Card, CardContent, CardHeader, 
  Button, TextField, CircularProgress, 
  Divider, Stack, Paper, Avatar, Chip, Link
} from "@mui/material";
import { 
  CheckCircle, Warning, Save, Info, HelpOutlined, 
  Lock, Mail 
} from "@mui/icons-material";
import { supabase } from "@/lib/supabase";

export default function IntegrationsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [workspace, setWorkspace] = useState<any>(null);
  
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    async function loadWorkspace() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      
      const { data: userRecord } = await supabase.from('users').select('workspace_id').eq('id', session.user.id).single();
      if (userRecord && userRecord.workspace_id) {
        const { data: ws } = await supabase.from('workspaces').select('*').eq('id', userRecord.workspace_id).single();
        if (ws) {
          setWorkspace(ws);
          setEmail(ws.yandex_calendar_email || "");
          setPassword(ws.yandex_calendar_password || "");
        }
      }
      setLoading(false);
    }
    loadWorkspace();
  }, []);

  const handleSave = async () => {
    if (!workspace) return;
    setSaving(true);
    
    const { error } = await supabase
      .from('workspaces')
      .update({
        yandex_calendar_email: email,
        yandex_calendar_password: password
      })
      .eq('id', workspace.id);
      
    if (error) {
      alert("Ошибка при сохранении!");
    }
    
    setTimeout(() => setSaving(false), 500);
  };

  if (loading) {
     return (
       <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
         <CircularProgress />
       </Box>
     );
  }

  const isConfigured = email && password;

  return (
    <Box sx={{ p: 4, display: 'flex', flexDirection: 'column', gap: 4, maxWidth: 900, mx: 'auto', w: '100%' }}>
      <Box sx={{ borderBottom: '1px solid', borderColor: 'divider', pb: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Интеграции</Typography>
        <Typography variant="body2" color="text.secondary">Управление внешними сервисами и ключами доступа.</Typography>
      </Box>

      <Card variant="outlined" sx={{ borderRadius: 4, overflow: 'hidden' }}>
        <CardHeader 
          sx={{ bgcolor: 'action.hover', borderBottom: '1px solid', borderColor: 'divider', p: 3 }}
          title={
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Avatar sx={{ bgcolor: '#ff0000', fontWeight: 900, fontSize: 24, boxShadow: 2 }}>Я</Avatar>
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Яндекс Календарь</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>Запись встреч и бронирование через ассистента.</Typography>
              </Box>
            </Box>
          }
          action={
            <Chip 
              icon={isConfigured ? <CheckCircle /> : <Warning />}
              label={isConfigured ? "Активна" : "Не настроена"}
              color={isConfigured ? "success" : "warning"}
              variant="outlined"
              sx={{ fontWeight: 700, p: 1 }}
            />
          }
        />
        <CardContent sx={{ p: 4 }}>
          <Grid container spacing={4}>
            <Grid size={{ xs: 12, md: 7 }}>
              <Stack spacing={3}>
                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase', mb: 1, display: 'block' }}>Yandex Email</Typography>
                  <TextField 
                    fullWidth size="small" 
                    value={email} 
                    onChange={(e) => setEmail(e.target.value)} 
                    placeholder="user@yandex.ru"
                    slotProps={{
                      input: {
                        startAdornment: <Mail fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />
                      }
                    }}
                  />
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase', mb: 1, display: 'block' }}>Пароль приложения</Typography>
                  <TextField 
                    fullWidth size="small" type="password"
                    value={password} 
                    onChange={(e) => setPassword(e.target.value)} 
                    placeholder="**** **** **** ****"
                    slotProps={{
                      input: {
                        startAdornment: <Lock fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />
                      }
                    }}
                  />
                </Box>
                <Box>
                  <Button 
                    variant="contained" 
                    onClick={handleSave} 
                    disabled={saving}
                    startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <Save />}
                  >
                    Сохранить настройки
                  </Button>
                </Box>
              </Stack>
            </Grid>

            <Grid size={{ xs: 12, md: 5 }}>
              <Paper variant="outlined" sx={{ p: 3, borderRadius: 3, bgcolor: 'action.hover' }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                  <Info fontSize="small" color="primary" /> Как настроить?
                </Typography>
                <Stack spacing={2}>
                  <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.6 }}>
                    1. Перейдите в <Link href="https://id.yandex.ru/security/app-passwords" target="_blank" underline="hover" sx={{ fontWeight: 700 }}>Яндекс ID → Пароли приложений</Link>.
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.6 }}>
                    2. Нажмите <b>"Создать пароль"</b> и выберите тип <b>"Календарь"</b>.
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.6 }}>
                    3. Введите название и скопируйте полученный 16-значный код сюда.
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.6 }}>
                    4. Включите календарь в настройках ассистента.
                  </Typography>
                </Stack>
              </Paper>
            </Grid>
          </Grid>
        </CardContent>
      </Card>
    </Box>
  );
}
