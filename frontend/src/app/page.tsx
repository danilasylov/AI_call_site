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
            <Card>
              <CardContent sx={{ p: 3, '&:last-child': { pb: 3 } }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                  <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600, letterSpacing: 0.5, textTransform: 'uppercase' }}>
                    {stat.label}
                  </Typography>
                  {stat.icon}
                </Box>
                <Typography variant="h4">{stat.value}</Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 8 }}>
          <Card sx={{ height: '100%', minHeight: 400 }}>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
              <Typography variant="h6" sx={{ mb: 2, fontSize: '1rem', fontWeight: 600 }}>Использование по времени</Typography>
              <Box sx={{ flex: 1, border: '1px dashed', borderColor: 'divider', borderRadius: 2, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Box sx={{ textAlign: 'center', color: 'text.secondary' }}>
                  <BarChart sx={{ fontSize: 48, opacity: 0.5, mb: 1 }} />
                  <Typography variant="body2">График загружается...</Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" sx={{ mb: 2, fontSize: '1rem', fontWeight: 600 }}>Последние действия</Typography>
              {!hasHistory ? (
                <Box sx={{ textAlign: 'center', py: 8, color: 'text.secondary' }}>
                  <History sx={{ fontSize: 48, opacity: 0.3, mb: 2 }} />
                  <Typography variant="body2">Нет истории звонков</Typography>
                </Box>
              ) : (
                <List dense disablePadding>
                  {recentCalls.map((call, i) => (
                    <ListItem key={call.id || i} disableGutters sx={{ mb: 1, borderBottom: '1px solid', borderColor: 'divider', pb: 1 }}>
                      <Box sx={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <PhoneInTalk fontSize="small" color="action" />
                          <Box>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>
                              {call.call_type === 'test' ? 'Браузерный тест' : (call.phone || 'Входящий')}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {formatDistanceToNow(new Date(call.created_at), { addSuffix: true, locale: ru })}
                            </Typography>
                          </Box>
                        </Box>
                        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                          <Chip label={formatDuration(call.duration_seconds || 0)} size="small" variant="outlined" />
                          <Chip label={`${(call.cost || 0).toFixed(2)} ₽`} size="small" color="success" variant="outlined" />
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
