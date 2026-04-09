"use client";

import { 
  Box, Typography, Grid2 as Grid, Card, CardContent, CardHeader, 
  Button, TextField, Divider, Paper, Avatar 
} from "@mui/material";
import { Person, Security, Save, DeleteForever } from "@mui/icons-material";

export default function SettingsPage() {
  return (
    <Box sx={{ p: 4, display: 'flex', flexDirection: 'column', gap: 4, maxWidth: 900, mx: 'auto', width: '100%' }}>
      <Box sx={{ borderBottom: '1px solid', borderColor: 'divider', pb: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Настройки аккаунта</Typography>
      </Box>

      <Grid container spacing={4}>
        <Grid size={{ xs: 12 }}>
          <Card variant="outlined" sx={{ borderRadius: 4 }}>
            <CardHeader 
              sx={{ borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'action.hover' }}
              title={
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Person color="primary" />
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Профиль</Typography>
                </Box>
              }
              subheader="Основная информация о вашем аккаунте"
            />
            <CardContent sx={{ p: 4 }}>
              <Grid container spacing={3}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <Box>
                    <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase', mb: 1, display: 'block' }}>Имя</Typography>
                    <TextField fullWidth size="small" defaultValue="Иван Иванов" />
                  </Box>
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <Box>
                    <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase', mb: 1, display: 'block' }}>Email</Typography>
                    <TextField fullWidth size="small" defaultValue="admin@company.com" disabled />
                  </Box>
                </Grid>
              </Grid>
              <Box sx={{ mt: 4 }}>
                <Button variant="contained" startIcon={<Save />}>Сохранить изменения</Button>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12 }}>
          <Card variant="outlined" sx={{ borderRadius: 4, borderColor: 'error.light' }}>
            <CardHeader 
              title={
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Security color="error" />
                  <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'error.main' }}>Опасная зона</Typography>
                </Box>
              }
            />
            <Divider />
            <CardContent sx={{ p: 4 }}>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                Удаление аккаунта приведет к безвозвратной потере всех ИИ-ассистентов, истории звонков и базы знаний.
              </Typography>
              <Button variant="outlined" color="error" startIcon={<DeleteForever />}>Удалить аккаунт</Button>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
