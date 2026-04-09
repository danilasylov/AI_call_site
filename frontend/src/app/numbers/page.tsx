"use client";

import { 
  Box, Typography, Button, Card, CardContent, CardHeader, 
  List, ListItem, ListItemIcon, ListItemText, Chip, 
  Divider, Paper, Avatar 
} from "@mui/material";
import { Phone, Add, Settings } from "@mui/icons-material";

export default function NumbersPage() {
  return (
    <Box sx={{ p: 4, display: 'flex', flexDirection: 'column', gap: 4, maxWidth: 900, mx: 'auto', width: '100%' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid', borderColor: 'divider', pb: 3 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>Номера телефонов</Typography>
          <Typography variant="body2" color="text.secondary">Управление исходящими и входящими номерами SIP</Typography>
        </Box>
        <Button variant="contained" startIcon={<Add />}>Купить номер</Button>
      </Box>

      <Card variant="outlined" sx={{ borderRadius: 3 }}>
        <CardHeader 
          title="Мои номера (Voximplant)" 
          titleTypographyProps={{ variant: 'h6', sx: { fontWeight: 700 } }}
          subheader="Номера, привязанные к вашим ИИ-ассистентам"
          sx={{ bgcolor: 'action.hover', borderBottom: '1px solid', borderColor: 'divider' }}
        />
        <CardContent sx={{ p: 0 }}>
          <List disablePadding>
            <ListItem
              sx={{ p: 3 }}
              secondaryAction={
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Chip label="Активен" size="small" color="success" variant="outlined" sx={{ fontWeight: 700, fontSize: 10 }} />
                  <Button variant="text" size="small" startIcon={<Settings />}>Настроить</Button>
                </Box>
              }
            >
              <ListItemIcon>
                <Avatar sx={{ bgcolor: 'primary.main', borderRadius: 2 }}>
                  <Phone />
                </Avatar>
              </ListItemIcon>
              <ListItemText 
                primary={<Typography variant="body1" sx={{ fontWeight: 700, fontFamily: 'monospace' }}>+7 (495) 123-45-67</Typography>}
                secondary="Москва (Для входящих звонков)"
                slotProps={{ secondary: { sx: { variant: 'caption', color: 'text.secondary' } } }}
              />
            </ListItem>
            
            <Divider />

            <ListItem
              sx={{ p: 3 }}
              secondaryAction={
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Chip label="Активен" size="small" color="success" variant="outlined" sx={{ fontWeight: 700, fontSize: 10 }} />
                  <Button variant="text" size="small" startIcon={<Settings />}>Настроить</Button>
                </Box>
              }
            >
              <ListItemIcon>
                <Avatar sx={{ bgcolor: 'primary.main', borderRadius: 2 }}>
                  <Phone />
                </Avatar>
              </ListItemIcon>
              <ListItemText 
                primary={<Typography variant="body1" sx={{ fontWeight: 700, fontFamily: 'monospace' }}>+7 (999) 000-11-22</Typography>}
                secondary="Мобильный (Для холодных исходящих)"
                slotProps={{ secondary: { sx: { variant: 'caption', color: 'text.secondary' } } }}
              />
            </ListItem>
          </List>
        </CardContent>
      </Card>

      <Paper variant="outlined" sx={{ p: 4, textAlign: 'center', borderRadius: 4, bgcolor: 'action.hover', borderStyle: 'dashed' }}>
         <Typography variant="body2" color="text.secondary">Хотите подключить собственный SIP-транк? Свяжитесь с поддержкой.</Typography>
      </Paper>
    </Box>
  );
}
