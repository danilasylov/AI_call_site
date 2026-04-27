"use client";

import { 
  Box, Typography, Button, Card, CardContent, CardHeader, 
  List, ListItem, ListItemIcon, ListItemText, Chip, ListItemButton,
  Divider, Paper, Avatar, CircularProgress, Snackbar, Alert,
  Dialog, DialogContent, RadioGroup, FormControlLabel, Radio,
  Select, MenuItem, Menu, FormControl, InputLabel, Grid, IconButton,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tabs, Tab, TextField, InputAdornment
} from "@mui/material";
import { Phone, Add, Settings, VerifiedUser, InfoOutlined, ShoppingCart, Close, DeleteOutline, SupportAgentOutlined, Search, SwapHoriz } from "@mui/icons-material";
import { useEffect, useState } from "react";

interface PhoneNumber {
  id: string;
  phone: string;
  region: string;
  purpose: string;
  is_active: boolean;
  assistant_id?: string;
}

export default function NumbersPage() {
  const [numbers, setNumbers] = useState<PhoneNumber[]>([]);
  const [selectedNumber, setSelectedNumber] = useState<PhoneNumber | null>(null);
  const [availableNumbers, setAvailableNumbers] = useState<PhoneNumber[]>([]);
  
  const [loading, setLoading] = useState(false);
  const [openConnectDialog, setOpenConnectDialog] = useState(false);
  
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => { fetchNumbers(); }, []);

  const fetchNumbers = async () => {
    // Временная заглушка, пока не подключим сторонний API или Supabase для своих SIP-номеров
    setNumbers([]);
    setLoading(false);
  };

  return (
    <Box sx={{ display: 'flex', flex: 1, height: 'calc(100vh - 64px)', overflow: 'hidden' }}>
      
      {/* Левая панель - Список номеров (в стиле Ассистентов) */}
      <Box sx={{ 
        width: 320, 
        display: 'flex', 
        flexDirection: 'column', 
        borderRight: '1px solid', 
        borderColor: 'divider',
        bgcolor: 'background.paper' 
      }}>
        
        <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Button 
            variant="contained" 
            fullWidth
            onClick={() => setOpenConnectDialog(true)} 
            startIcon={<Add />}
            sx={{ 
              fontWeight: 600,
              borderRadius: 2,
              py: 1.2
            }}
          >
            Подключить номер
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
        
        <Divider />
        
        {loading ? (
          <Box sx={{ p: 4, display: 'flex', justifyContent: 'center' }}><CircularProgress size={24} /></Box>
        ) : (
          <List disablePadding sx={{ flex: 1, overflow: 'auto', mt: 1 }}>
            {numbers.map((n) => (
              <ListItemButton 
                key={n.id} 
                selected={selectedNumber?.id === n.id}
                onClick={() => setSelectedNumber(n)}
                sx={{ 
                  mx: 1,
                  mb: 0.5,
                  borderRadius: 2,
                  px: 2, 
                  py: 1.5,
                  transition: '0.2s',
                  '&.Mui-selected': { 
                    bgcolor: 'rgba(108, 92, 231, 0.15)', // Полупрозрачный фиолетовый
                    borderLeft: '4px solid #6C5CE7',
                    '&:hover': { bgcolor: 'rgba(108, 92, 231, 0.25)' }
                  },
                  '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.05)' }
                }}
              >
                <ListItemIcon sx={{ minWidth: 40 }}>
                  <Box sx={{ 
                    width: 32, 
                    height: 32, 
                    borderRadius: 1, 
                    bgcolor: selectedNumber?.id === n.id ? '#6C5CE7' : 'rgba(255,255,255,0.05)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: selectedNumber?.id === n.id ? 'white' : '#636D7A'
                  }}>
                    <Phone fontSize="small" />
                  </Box>
                </ListItemIcon>
                <ListItemText 
                  primary={<Typography variant="body2" sx={{ fontWeight: 600, color: selectedNumber?.id === n.id ? 'white' : 'text.primary' }}>{n.phone}</Typography>}
                  secondary={<Typography variant="caption" sx={{ color: '#636D7A' }}>{n.region}</Typography>}
                />
              </ListItemButton>
            ))}
            {numbers.length === 0 && (
              <Box sx={{ p: 4, textAlign: 'center' }}>
                <Typography variant="body2" color="text.secondary">У вас нет номеров.</Typography>
              </Box>
            )}
          </List>
        )}
      </Box>

        {/* Правая панель - Настройки выбранного номера (в стиле Ассистентов) */}
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', bgcolor: 'background.default' }}> 
          {selectedNumber ? (
            <Box sx={{ p: 6, flex: 1, overflow: 'auto' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 4 }}>
                <Box>
                  <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>{selectedNumber.phone}</Typography>
                  <Typography variant="body2" color="text.secondary">ID: {selectedNumber.id} • Провайдер: SIP Trunk</Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Button variant="outlined" startIcon={<Phone />}>Сделать тестовый звонок</Button>
                  <IconButton color="error" sx={{ border: '1px solid', borderColor: 'divider' }}><DeleteOutline /></IconButton>
                </Box>
              </Box>

              <Grid container spacing={4}>
                <Grid item xs={12}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5 }}>Входящий звонок (ИИ Агент)</Typography>
                  <FormControl fullWidth size="medium">
                    <Select value="none" displayEmpty sx={{ bgcolor: 'action.hover' }}>
                      <MenuItem value="none">
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <SupportAgentOutlined fontSize="small" /> Нет (входящие отключены)
                        </Box>
                      </MenuItem>
                      <MenuItem value="agent_1">Менеджер по продажам - Олег</MenuItem>
                      <MenuItem value="agent_2">Техподдержка - Анна</MenuItem>
                    </Select>
                  </FormControl>
                  <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                    Выберите ассистента, который ответит при входящем звонке на номер {selectedNumber.phone}.
                  </Typography>
                </Grid>

                <Grid item xs={12}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5 }}>Исходящий звонок</Typography>
                  <FormControl fullWidth size="medium">
                    <Select value="default" sx={{ bgcolor: 'action.hover' }}>
                      <MenuItem value="default">Используется динамически через API кампаний</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>

                <Grid item xs={12}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 2, mt: 2 }}>Расширенные настройки (Add-Ons)</Typography>
                  
                  <Card variant="outlined" sx={{ mb: 2, borderRadius: 2 }}>
                    <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>Верифицированный Caller ID</Typography>
                        <Typography variant="caption" color="text.secondary">Передавайте официальное название вашей компании при исходящих вызовах.</Typography>
                      </Box>
                      <Button size="small">Настроить</Button>
                    </Box>
                  </Card>

                  <Card variant="outlined" sx={{ borderRadius: 2 }}>
                    <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>Защита от спам-блокировок</Typography>
                        <Typography variant="caption" color="text.secondary">Настройка протокола STIR/SHAKEN для повышения доверия операторов.</Typography>
                      </Box>
                      <Button size="small">Узнать подробнее</Button>
                    </Box>
                  </Card>
                </Grid>
              </Grid>

            </Box>
          ) : (
            <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', color: 'text.secondary' }}>
              <Phone sx={{ fontSize: 64, opacity: 0.2, mb: 2 }} />
              <Typography variant="h6">Номер не выбран</Typography>
              <Typography variant="body2">Выберите номер из списка слева или приобретите новый.</Typography>
            </Box>
          )}
        </Box>


      {/* Диалог подключения своего номера через SIP Trunk */}
      <Dialog 
        open={openConnectDialog} 
        onClose={() => setOpenConnectDialog(false)} 
        maxWidth="sm" 
        fullWidth 
        PaperProps={{ sx: { borderRadius: 3, p: 1, bgcolor: 'background.paper' } }}
      >
        <DialogContent sx={{ p: 4 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>Подключите ваш номер через SIP-транк</Typography>
            <IconButton onClick={() => setOpenConnectDialog(false)} size="small"><Close /></IconButton>
          </Box>

          <Grid container spacing={3}>
            <Grid item xs={12}>
              <Typography variant="caption" sx={{ fontWeight: 700, mb: 1, display: 'block' }}>Номер телефона</Typography>
              <TextField fullWidth placeholder="Введите номер телефона" size="small" variant="outlined" />
            </Grid>

            <Grid item xs={12}>
              <Typography variant="caption" sx={{ fontWeight: 700, mb: 1, display: 'block' }}>URI терминации (Termination URI)</Typography>
              <TextField fullWidth placeholder="Введите URI терминации (не SIP-сервер платформы)" size="small" variant="outlined" />
            </Grid>

            <Grid item xs={12}>
              <Typography variant="caption" sx={{ fontWeight: 700, mb: 1, display: 'block' }}>Имя пользователя SIP (опционально)</Typography>
              <TextField fullWidth placeholder="Введите логин SIP-транка" size="small" variant="outlined" />
            </Grid>

            <Grid item xs={12}>
              <Typography variant="caption" sx={{ fontWeight: 700, mb: 1, display: 'block' }}>Пароль SIP (опционально)</Typography>
              <TextField fullWidth type="password" placeholder="Введите пароль SIP-транка" size="small" variant="outlined" />
            </Grid>

            <Grid item xs={12}>
              <Typography variant="caption" sx={{ fontWeight: 700, mb: 1, display: 'block' }}>Название (Nickname, опционально)</Typography>
              <TextField fullWidth placeholder="Например: Основной офис" size="small" variant="outlined" />
            </Grid>
          </Grid>

          <Box sx={{ display: 'flex', gap: 2, mt: 5, justifyContent: 'flex-end' }}>
            <Button 
              variant="outlined" 
              onClick={() => setOpenConnectDialog(false)}
              sx={{ textTransform: 'none', px: 3, borderRadius: 2, borderColor: 'divider', color: 'text.primary' }}
            >
              Отмена
            </Button>
            <Button 
              variant="contained" 
              sx={{ textTransform: 'none', px: 4, borderRadius: 2, bgcolor: 'black', color: 'white', '&:hover': { bgcolor: '#333' } }}
              onClick={() => {
                setSuccessMsg("Номер успешно поставлен в очередь на подключение");
                setOpenConnectDialog(false);
              }}
            >
              Сохранить
            </Button>
          </Box>
        </DialogContent>
      </Dialog>

      <Snackbar open={!!successMsg} autoHideDuration={4000} onClose={() => setSuccessMsg("")}>
        <Alert severity="success" variant="filled">{successMsg}</Alert>
      </Snackbar>
      <Snackbar open={!!errorMsg} autoHideDuration={4000} onClose={() => setErrorMsg("")}>
        <Alert severity="error" variant="filled">{errorMsg}</Alert>
      </Snackbar>
    </Box>
  );
}
