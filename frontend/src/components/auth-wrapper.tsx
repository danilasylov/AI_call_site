"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { 
  Box, Card, CardContent, CardHeader, Typography, 
  Button, TextField, CircularProgress, Alert, Avatar, Stack
} from "@mui/material";
import { SmartToy } from "@mui/icons-material";

export function AuthWrapper({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  const [email, setEmail] = useState("admin");
  const [password, setPassword] = useState("admin");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError("");

    const finalEmail = email.trim() === "admin" ? "admin@admin.com" : email;
    const finalPassword = password === "admin" ? "admin123" : password;

    const { error } = await supabase.auth.signInWithPassword({
      email: finalEmail,
      password: finalPassword,
    });

    if (error) {
      console.error("Auth error:", error);
      setError(`Ошибка: ${error.message}`);
    }
    setIsSubmitting(false);
  };

  if (loading) {
    return (
      <Box sx={{ h: '100vh', w: '100vw', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'background.default' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!session) {
    return (
      <Box sx={{ 
        height: '100vh', width: '100vw', display: 'flex', alignItems: 'center', justifyContent: 'center', 
        bgcolor: 'background.default', p: 2, position: 'relative', overflow: 'hidden' 
      }}>
        {/* Decorative Glow */}
        <Box sx={{ 
          position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
          width: 600, height: 600, bgcolor: 'primary.main', opacity: 0.05, filter: 'blur(100px)', borderRadius: '50%', pointerEvents: 'none'
        }} />
        
        <Card variant="outlined" sx={{ width: '100%', maxWidth: 400, position: 'relative', zIndex: 1, borderRadius: 4, boxShadow: 10 }}>
          <Box sx={{ pt: 4, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
            <Avatar sx={{ width: 64, height: 64, bgcolor: 'primary.main', mb: 2, boxShadow: 4 }}>
              <SmartToy sx={{ fontSize: 32 }} />
            </Avatar>
            <Typography variant="h5" sx={{ fontWeight: 900 }}>Вход в панель</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              Введите данные для доступа к настройкам
            </Typography>
          </Box>
          
          <Box component="form" onSubmit={handleLogin} sx={{ p: 4 }}>
            {error && (
              <Alert severity="error" sx={{ mb: 3 }}>{error}</Alert>
            )}
            <Stack spacing={3}>
              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase', mb: 1, display: 'block' }}>Логин</Typography>
                <TextField 
                  fullWidth size="small"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoFocus
                  sx={{ '& .MuiInputBase-input': { textAlign: 'center', fontFamily: 'monospace', fontWeight: 700 } }}
                />
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase', mb: 1, display: 'block' }}>Пароль</Typography>
                <TextField 
                  fullWidth size="small" type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  sx={{ '& .MuiInputBase-input': { textAlign: 'center', fontFamily: 'monospace', fontWeight: 700 } }}
                />
              </Box>
              <Button 
                fullWidth variant="contained" type="submit" size="large" 
                disabled={isSubmitting} sx={{ py: 1.5, fontWeight: 700, mt: 2 }}
              >
                {isSubmitting ? <CircularProgress size={24} color="inherit" /> : "Войти"}
              </Button>
            </Stack>
          </Box>
        </Card>
      </Box>
    );
  }

  return <>{children}</>;
}

