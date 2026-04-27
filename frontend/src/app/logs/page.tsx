"use client";

import { useState, useEffect } from "react";
import { 
  Box, Typography, Button, Paper, Table, TableBody, TableCell, 
  TableContainer, TableHead, TableRow, Chip, Drawer, IconButton,
  Stack, CircularProgress, Divider, Grid2 as Grid
} from "@mui/material";
import { 
  FileDownload, Close, History, AccessTime, AttachMoney, 
  InfoOutlined, AssignmentOutlined 
} from "@mui/icons-material";
import { supabase } from "@/lib/supabase";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

export default function CallLogsPage() {
  const [calls, setCalls] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCall, setSelectedCall] = useState<any | null>(null);

  useEffect(() => {
    async function loadCalls() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const { data: userRecord } = await supabase.from('users').select('workspace_id').eq('id', session.user.id).single();
      if (userRecord?.workspace_id) {
        const { data: logs, error } = await supabase
          .from('calls')
          .select('*, assistants(name)')
          .eq('workspace_id', userRecord.workspace_id)
          .order('created_at', { ascending: false });

        if (!error && logs) {
          setCalls(logs);
        }
      }
      setLoading(false);
    }
    loadCalls();
  }, []);

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}м ${secs}с`;
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ p: 4, display: 'flex', flexDirection: 'column', gap: 4 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>История звонков</Typography>
        <Button variant="outlined" startIcon={<FileDownload />} size="small">CSV Экспорт</Button>
      </Box>

      <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
        <Table sx={{ minWidth: 650 }}>
          <TableHead sx={{ bgcolor: 'action.hover' }}>
            <TableRow>
              <TableCell sx={{ fontWeight: 700 }}>Тип / Номер</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Дата и время</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Ассистент</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Длительность</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Стоимость</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Статус</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>Действие</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {calls.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} align="center" sx={{ py: 8 }}>
                  <Typography variant="body2" color="text.secondary">Звонков пока нет</Typography>
                </TableCell>
              </TableRow>
            ) : (
              calls.map((call) => (
                <TableRow key={call.id} sx={{ '&:hover': { bgcolor: 'action.selected' }, transition: 'background-color 0.2s' }}>
                  <TableCell>
                    <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {call.call_type?.includes('test') ? 'Браузерный тест' : (call.phone || 'Входящий')}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', fontSize: 9, letterSpacing: 0.5 }}>
                        {call.call_type === 'voice_test' ? 'Голосовой тест' : 
                         call.call_type === 'chat_test' ? 'Текстовый тест' : 
                         call.call_type}
                      </Typography>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>
                      {format(new Date(call.created_at), "d MMM, HH:mm", { locale: ru })}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 500 }}>{call.assistants?.name || 'Удален'}</Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>{formatDuration(call.duration_seconds || 0)}</Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 700 }} color="success.main">
                      {Number(call.cost || 0).toFixed(2)} ₽
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip 
                      label={call.status} 
                      size="small" 
                      variant="outlined"
                      sx={{ 
                        fontSize: 10, fontWeight: 700, textTransform: 'uppercase',
                        color: (call.status === 'completed' || call.status === 'success') ? 'success.main' : 'warning.main',
                        borderColor: (call.status === 'completed' || call.status === 'success') ? 'success.light' : 'warning.light'
                      }}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <Button 
                      size="small" 
                      onClick={() => setSelectedCall(call)}
                      sx={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase' }}
                    >
                      Протокол
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Drawer
        anchor="right"
        open={!!selectedCall}
        onClose={() => setSelectedCall(null)}
        PaperProps={{ sx: { width: { xs: '100%', sm: 500 }, bgcolor: 'background.paper', backgroundImage: 'none' } }}
      >
        {selectedCall && (
          <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <Box sx={{ p: 4, bgcolor: 'action.hover', borderBottom: '1px solid', borderColor: 'divider' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="h6" sx={{ fontWeight: 700 }}>Детали сессии</Typography>
                <IconButton onClick={() => setSelectedCall(null)} size="small"><Close /></IconButton>
              </Box>
              <Typography variant="caption" color="text.secondary">
                {format(new Date(selectedCall.created_at), "PPPP, HH:mm", { locale: ru })}
              </Typography>

              <Grid container spacing={2} sx={{ mt: 2 }}>
                <Grid size={{ xs: 6 }}>
                  <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                    <Typography variant="caption" sx={{ display: 'flex', alignItems: 'center', gap: 1, textTransform: 'uppercase', fontWeight: 700, color: 'text.secondary', mb: 1 }}>
                      <AccessTime fontSize="inherit" color="primary" /> Время
                    </Typography>
                    <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>{formatDuration(selectedCall.duration_seconds || 0)}</Typography>
                  </Paper>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                    <Typography variant="caption" sx={{ display: 'flex', alignItems: 'center', gap: 1, textTransform: 'uppercase', fontWeight: 700, color: 'text.secondary', mb: 1 }}>
                      <AttachMoney fontSize="inherit" color="success" /> Расход
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700 }} color="success.main">{Number(selectedCall.cost || 0).toFixed(2)} ₽</Typography>
                  </Paper>
                </Grid>
                <Grid size={{ xs: 12 }}>
                  <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                    <Typography variant="caption" sx={{ display: 'flex', alignItems: 'center', gap: 1, textTransform: 'uppercase', fontWeight: 700, color: 'text.secondary', mb: 1 }}>
                      <InfoOutlined fontSize="inherit" color="info" /> Анализ ИИ
                    </Typography>
                    <Typography variant="body2" sx={{ fontStyle: 'italic', color: 'text.secondary' }}>
                      {selectedCall.analysis || "Анализ не проводился"}
                    </Typography>
                  </Paper>
                </Grid>
              </Grid>
            </Box>

            <Box sx={{ flex: 1, p: 4, overflowY: 'auto' }}>
              <Typography variant="caption" sx={{ display: 'flex', alignItems: 'center', gap: 1, textTransform: 'uppercase', fontWeight: 700, color: 'text.secondary', mb: 2 }}>
                <AssignmentOutlined fontSize="inherit" /> Транскрипт разговора
              </Typography>
              <Paper variant="outlined" sx={{ p: 3, borderRadius: 3, bgcolor: 'background.default', fontFamily: 'monospace', fontSize: 12, lineHeight: 1.8, whiteSpace: 'pre-wrap' }}>
                {selectedCall.transcript || "Нет данных транскрипции."}
              </Paper>
            </Box>
          </Box>
        )}
      </Drawer>
    </Box>
  );
}
