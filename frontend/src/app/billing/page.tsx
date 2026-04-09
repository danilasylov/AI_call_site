"use client";

import { useState, useEffect } from "react";
import { 
  Box, Typography, Grid2 as Grid, Card, CardContent, CardHeader, 
  Button, CircularProgress, LinearProgress, Stack, Paper,
  Avatar, Chip
} from "@mui/material";
import { 
  AccountBalanceWallet, TrendingUp, Mic, Headphones, 
  Psychology, Description, ReceiptLong, LocalAtm
} from "@mui/icons-material";
import { supabase } from "@/lib/supabase";

export default function BillingPage() {
  const [stats, setStats] = useState({
    totalCost: 0,
    totalMinutes: 0,
    totalChars: 0,
    totalTokens: 0,
    count: 0
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadBilling() {
       const { data: { session } } = await supabase.auth.getSession();
       if (!session) return;
       
       const { data: userRecord } = await supabase.from('users').select('workspace_id').eq('id', session.user.id).single();
       if (userRecord?.workspace_id) {
          const { data: calls } = await supabase
            .from('calls')
            .select('cost, duration_seconds, characters_used, tokens_used')
            .eq('workspace_id', userRecord.workspace_id);
            
          if (calls) {
            const totals = calls.reduce((acc, call) => ({
              totalCost: acc.totalCost + Number(call.cost || 0),
              totalMinutes: acc.totalMinutes + (call.duration_seconds || 0),
              totalChars: acc.totalChars + (call.characters_used || 0),
              totalTokens: acc.totalTokens + (call.tokens_used || 0),
              count: acc.count + 1
            }), { totalCost: 0, totalMinutes: 0, totalChars: 0, totalTokens: 0, count: 0 });
            
            setStats(totals);
          }
       }
       setLoading(false);
    }
    loadBilling();
  }, []);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ p: 4, display: 'flex', flexDirection: 'column', gap: 4, maxWidth: 1000, mx: 'auto', width: '100%' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid', borderColor: 'divider', pb: 4 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 900, tracking: -0.5 }}>Финансы и Расходы</Typography>
          <Typography variant="body2" color="text.secondary">Статистика затрат на основе тарифов Yandex Cloud в реальном времени.</Typography>
        </Box>
        <Button variant="contained" size="large" startIcon={<AccountBalanceWallet />} sx={{ boxShadow: (theme) => `0 4px 14px 0 ${theme.palette.primary.main}40` }}>
          Пополнить баланс
        </Button>
      </Box>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 4 }}>
          <Card variant="outlined" sx={{ borderRadius: 4, bgcolor: 'action.hover', position: 'relative', overflow: 'hidden' }}>
            <Box sx={{ position: 'absolute', top: -10, right: -10, opacity: 0.1 }}><TrendingUp sx={{ fontSize: 100 }} /></Box>
            <CardContent>
              <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 1.5 }}>Итого потрачено</Typography>
              <Typography variant="h3" sx={{ fontWeight: 900, fontFamily: 'monospace', my: 1 }}>{stats.totalCost.toFixed(2)} ₽</Typography>
              <Chip label={`За все время (${stats.count} сессий)`} size="small" color="success" variant="outlined" icon={<TrendingUp />} sx={{ fontWeight: 600 }} />
            </CardContent>
          </Card>
        </Grid>
        
        <Grid size={{ xs: 12, md: 4 }}>
          <Card variant="outlined" sx={{ borderRadius: 4 }}>
            <CardContent>
              <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 1.5 }}>Минуты общения</Typography>
              <Typography variant="h3" sx={{ fontWeight: 900, fontFamily: 'monospace', my: 1 }}>
                {(stats.totalMinutes / 60).toFixed(1)} <Typography component="span" variant="h6" color="text.secondary" sx={{ fontWeight: 400 }}>мин</Typography>
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Средняя длительность: {stats.count > 0 ? (stats.totalMinutes / stats.count).toFixed(0) : 0} сек.
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <Card variant="outlined" sx={{ borderRadius: 4 }}>
            <CardContent>
              <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 1.5 }}>Баланс воркспейса</Typography>
              <Typography variant="h3" sx={{ fontWeight: 900, fontFamily: 'monospace', my: 1 }}>0.00 ₽</Typography>
              <Chip label="Нужно пополнить счёт" size="small" color="warning" variant="filled" sx={{ fontWeight: 700 }} />
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={4}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Card variant="outlined" sx={{ borderRadius: 4 }}>
            <CardHeader title="Детализация ресурсов" titleTypographyProps={{ variant: 'h6', sx: { fontWeight: 700 } }} subheader="Распределение затрат по технологиям" />
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Mic color="primary" fontSize="small" /> <Typography variant="body2" sx={{ fontWeight: 600 }}>STT (Распознавание)</Typography></Box>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>{(stats.totalMinutes / 60 * 1.1).toFixed(2)} ₽</Typography>
                </Box>
                <LinearProgress variant="determinate" value={25} sx={{ height: 8, borderRadius: 4 }} />
                <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>1.10 ₽ / мин (Яндекс SpeechKit v3)</Typography>
              </Box>

              <Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Headphones color="secondary" fontSize="small" /> <Typography variant="body2" sx={{ fontWeight: 600 }}>TTS (Синтез речи)</Typography></Box>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>{(stats.totalChars * 0.0003).toFixed(2)} ₽</Typography>
                </Box>
                <LinearProgress variant="determinate" color="secondary" value={40} sx={{ height: 8, borderRadius: 4 }} />
                <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>300 ₽ / 1 млн символов (SynthesizeREST)</Typography>
              </Box>

              <Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Psychology color="success" fontSize="small" /> <Typography variant="body2" sx={{ fontWeight: 600 }}>LLM (YandexGPT)</Typography></Box>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>{(stats.totalTokens * 0.0001).toFixed(2)} ₽</Typography>
                </Box>
                <LinearProgress variant="determinate" color="success" value={35} sx={{ height: 8, borderRadius: 4 }} />
                <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>100-1200 ₽ / 1 млн токенов (Lite/Pro)</Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Card variant="outlined" sx={{ borderRadius: 4, height: '100%', display: 'flex', flexDirection: 'column' }}>
            <CardHeader title="История пополнений" titleTypographyProps={{ variant: 'h6', sx: { fontWeight: 700 } }} subheader="Платежи и счета-фактуры" />
            <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', opacity: 0.3, textAlign: 'center', p: 4 }}>
               <Avatar sx={{ width: 64, height: 64, bgcolor: 'action.hover', mb: 2 }}>
                  <ReceiptLong fontSize="large" color="action" />
               </Avatar>
               <Typography variant="body2" sx={{ fontWeight: 600 }}>История транзакций пока пуста</Typography>
               <Typography variant="caption" color="text.secondary" sx={{ mb: 3 }}>Пополните баланс для активации SIP-линий.</Typography>
               <Button variant="outlined" size="small" startIcon={<Description />}>Скачать отчет (.pdf)</Button>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
