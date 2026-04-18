"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { formatDistanceToNow } from "date-fns";
import { ru } from "date-fns/locale";
import { 
  Box, Typography, Grid2 as Grid, Card, CardContent, Chip, List, ListItem, CircularProgress 
} from '@mui/material';
import { 
  AttachMoney, AccessTime, PhoneInTalk, Autorenew, BarChart, History 
} from '@mui/icons-material';

export default function DashboardOverview() {
  const [stats, setStats] = useState({
    totalCost: 0,
    totalMinutes: 0,
    totalCalls: 0,
    activeAssistants: 0
  });
  const [recentCalls, setRecentCalls] = useState<any[]>([]);
  const [chartData, setChartData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDashboardData() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const { data: userRecord } = await supabase.from('users').select('workspace_id').eq('id', session.user.id).single();
      if (userRecord?.workspace_id) {
        const { data: logs } = await supabase
          .from('calls')
          .select('*')
          .eq('workspace_id', userRecord.workspace_id)
          .order('created_at', { ascending: false });

        const { data: assistantsData, count } = await supabase
          .from('assistants')
          .select('id', { count: 'exact' })
          .eq('workspace_id', userRecord.workspace_id);

        if (logs) {
          const cost = logs.reduce((acc, curr) => acc + (curr.cost || 0), 0);
          const seconds = logs.reduce((acc, curr) => acc + (curr.duration_seconds || 0), 0);
          
          setStats({
            totalCost: cost,
            totalMinutes: Math.floor(seconds / 60),
            totalCalls: logs.length,
            activeAssistants: count || 0
          });
          
          setRecentCalls(logs.slice(0, 6));

          // Готовим данные для графика (последние 7 дней)
          const last7Days = [...Array(7)].map((_, i) => {
            const d = new Date();
            d.setHours(0,0,0,0);
            d.setDate(d.getDate() - i);
            return {
              date: d,
              displayDate: d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }),
              minutes: 0
            };
          }).reverse();

          logs.forEach(call => {
            const callDate = new Date(call.created_at);
            callDate.setHours(0,0,0,0);
            const foundDay = last7Days.find(d => d.date.getTime() === callDate.getTime());
            if (foundDay) {
              foundDay.minutes += (call.duration_seconds || 0) / 60;
            }
          });
          
          setChartData(last7Days);
        }
      }
      setLoading(false);
    }
    loadDashboardData();
  }, []);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', minHeight: 500 }}>
        <CircularProgress />
      </Box>
    );
  }

  const formatDuration = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}м ${s}с`;
  };

  const hasHistory = recentCalls.length > 0;

  return (
    <Box sx={{ flex: 1, p: 4, overflowY: 'auto' }}>
      <Typography variant="h5" sx={{ mb: 4, fontWeight: 700 }}>Обзор аналитики</Typography>
      
      <Grid container spacing={3} sx={{ mb: 4 }}>
        {[
          { label: 'Всего потрачено', value: `${stats.totalCost.toFixed(2)} ₽`, icon: <AttachMoney color="success" /> },
          { label: 'Всего минут', value: stats.totalMinutes, icon: <AccessTime color="primary" /> },
          { label: 'Всего звонков', value: stats.totalCalls, icon: <PhoneInTalk color="info" /> },
          { label: 'Активные ассистенты', value: stats.activeAssistants, icon: <Autorenew color="warning" /> },
        ].map((stat, i) => (
          <Grid size={{ xs: 12, sm: 6, md: 3 }} key={i}>
            <Card sx={{ borderRadius: 3, boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}>
              <CardContent sx={{ p: 3, '&:last-child': { pb: 3 } }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                  <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600, letterSpacing: 0.5, textTransform: 'uppercase' }}>
                    {stat.label}
                  </Typography>
                  {stat.icon}
                </Box>
                <Typography variant="h4" sx={{ fontWeight: 700 }}>{stat.value}</Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 8 }}>
          <Card sx={{ height: '100%', minHeight: 400, borderRadius: 4, boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', height: '100%', p: 3 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
                <Typography variant="h6" sx={{ fontSize: '1.1rem', fontWeight: 700 }}>Использование по времени (мин)</Typography>
                <Chip label="7 дней" size="small" variant="outlined" sx={{ fontWeight: 600 }} />
              </Box>
              
              <Box sx={{ flex: 1, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', gap: 2, pb: 2, position: 'relative' }}>
                {chartData.map((day, i) => {
                  const maxMinutes = Math.max(...chartData.map(d => d.minutes), 5);
                  const barHeight = (day.minutes / maxMinutes) * 100;
                  
                  return (
                    <Box key={i} sx={{ 
                      flex: 1, 
                      height: '100%', 
                      display: 'flex', 
                      flexDirection: 'column', 
                      alignItems: 'center',
                      position: 'relative'
                    }}>
                      {/* Контейнер для бара и числа (фиксированный рост от низа) */}
                      <Box sx={{ 
                        width: '100%', 
                        flex: 1, 
                        position: 'relative',
                        mb: 4 // Отступ для даты
                      }}>
                        {/* Число над баром */}
                        <Typography variant="caption" sx={{ 
                          position: 'absolute',
                          bottom: `calc(${barHeight}% + 8px)`,
                          left: '50%',
                          transform: 'translateX(-50%)',
                          fontWeight: 800, 
                          color: 'primary.main', 
                          opacity: day.minutes > 0 ? 1 : 0,
                          fontSize: '0.75rem',
                          transition: 'bottom 1s cubic-bezier(0.4, 0, 0.2, 1)'
                        }}>
                          {Math.round(day.minutes)}
                        </Typography>

                        {/* Сам бар */}
                        <Box sx={{ 
                          position: 'absolute',
                          bottom: 0,
                          left: '50%',
                          transform: 'translateX(-50%)',
                          width: '100%', 
                          maxWidth: 32,
                          height: `${Math.max(barHeight, 2)}%`,
                          bgcolor: day.minutes > 0 ? 'primary.main' : 'rgba(99, 102, 241, 0.1)', 
                          borderRadius: '8px 8px 0 0',
                          transition: 'height 1s cubic-bezier(0.4, 0, 0.2, 1)',
                          '&:hover': {
                            bgcolor: 'primary.dark',
                          }
                        }} />
                      </Box>
                      
                      {/* Дата под баром (фиксирована внизу) */}
                      <Typography variant="caption" sx={{ 
                        position: 'absolute',
                        bottom: 0,
                        fontSize: '0.7rem', 
                        fontWeight: 700, 
                        color: 'text.secondary',
                        whiteSpace: 'nowrap'
                      }}>
                        {day.displayDate}
                      </Typography>
                    </Box>
                  );
                })}
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <Card sx={{ height: '100%', borderRadius: 4, boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" sx={{ mb: 3, fontSize: '1.1rem', fontWeight: 700 }}>Последние действия</Typography>
              {!hasHistory ? (
                <Box sx={{ textAlign: 'center', py: 8, color: 'text.secondary' }}>
                  <History sx={{ fontSize: 48, opacity: 0.3, mb: 2 }} />
                  <Typography variant="body2">Нет истории звонков</Typography>
                </Box>
              ) : (
                <List dense disablePadding>
                  {recentCalls.map((call, i) => (
                    <ListItem key={call.id || i} disableGutters sx={{ mb: 2, borderBottom: '1px solid', borderColor: 'divider', pb: 2, '&:last-child': { borderBottom: 0, pb: 0 } }}>
                      <Box sx={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                          <Avatar sx={{ bgcolor: 'action.hover', width: 40, height: 40 }}>
                             <PhoneInTalk color="primary" fontSize="small" />
                          </Avatar>
                          <Box>
                            <Typography variant="body2" sx={{ fontWeight: 700 }}>
                              {call.call_type === 'test' ? 'Браузерный тест' : (call.phone || 'Входящий')}
                            </Typography>
                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                              {formatDistanceToNow(new Date(call.created_at), { addSuffix: true, locale: ru })}
                            </Typography>
                          </Box>
                        </Box>
                        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 0.5 }}>
                          <Typography variant="caption" sx={{ fontWeight: 700 }}>{formatDuration(call.duration_seconds || 0)}</Typography>
                          <Typography variant="caption" color="success.main" sx={{ fontWeight: 800 }}>{(call.cost || 0).toFixed(2)} ₽</Typography>
                        </Box>
                      </Box>
                    </ListItem>
                  ))}
                </List>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}

// Добавляем Avatar для красоты, импортируем из MUI
import { Avatar } from '@mui/material';
