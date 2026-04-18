"use client";

import { useState, useEffect, useCallback } from "react";
import { 
  Box, Typography, Grid2 as Grid, Card, CardContent, Button, 
  IconButton, CircularProgress, Divider, List, ListItem,
  Avatar, Paper, Stack, Chip
} from "@mui/material";
import { 
  CloudUpload, LibraryBooks, Delete, ErrorOutline, 
  CheckCircle, InsertDriveFile, History as HistoryIcon,
  Autorenew
} from "@mui/icons-material";
import { supabase } from "@/lib/supabase";

export default function KnowledgePage() {
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [documents, setDocuments] = useState<any[]>([]);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" as "success" | "error" });

  const showMessage = (msg: string, sev: "success" | "error" = "success") => {
    setSnackbar({ open: true, message: msg, severity: sev });
  };

  const loadDocs = useCallback(async () => {
    if (!workspaceId) {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      const { data: userRecord } = await supabase.from('users').select('workspace_id').eq('id', session.user.id).single();
      if (userRecord && userRecord.workspace_id) {
        setWorkspaceId(userRecord.workspace_id);
        fetchDocs(userRecord.workspace_id);
      }
    } else {
      fetchDocs(workspaceId);
    }
  }, [workspaceId]);

  const fetchDocs = async (wsId: string) => {
    const { data: docs } = await supabase
      .from('knowledge_documents')
      .select('*')
      .eq('workspace_id', wsId)
      .order('created_at', { ascending: false });
      
    if (docs) setDocuments(docs);
    setLoading(false);
  };

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  useEffect(() => {
    const needsPolling = documents.some(doc => !doc.vectorized_at);
    if (!needsPolling) return;

    const interval = setInterval(() => {
      loadDocs();
    }, 3000);

    return () => clearInterval(interval);
  }, [documents, loadDocs]);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !workspaceId) return;
    
    setUploading(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${Math.random().toString(36).substring(2)}-${Date.now()}.${fileExt}`;
      const storagePath = `${workspaceId}/${fileName}`;

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('knowledge')
        .upload(storagePath, file, { upsert: true });

      if (uploadError) {
        if (uploadError.message.includes("Bucket not found")) {
          throw new Error("Бакет 'knowledge' не найден в Supabase. Пожалуйста, создайте его.");
        }
        throw uploadError;
      }

      const { data: docData, error: dbError } = await supabase
        .from('knowledge_documents')
        .insert({
          workspace_id: workspaceId,
          filename: file.name,
          storage_path: storagePath
        })
        .select()
        .single();
        
      if (dbError) throw dbError;

      if (docData) {
        setDocuments([docData, ...documents]);
        showMessage("Файл загружен. Начинаем векторизацию...", "success");
        
        // Триггерим бэкенд на обработку
        fetch("http://127.0.0.1:8080/api/vectorize", { method: "POST" })
          .then(res => {
            if (!res.ok) throw new Error("Backend error");
          })
          .catch(err => {
            console.error("Vectorization trigger error:", err);
            showMessage("Файл загружен, но бэкенд векторизации недоступен (проверьте Go-сервер)", "error");
          });
      }
    } catch (error: any) {
      console.error("Upload error:", error);
      showMessage(error.message || "Ошибка при загрузке документа", "error");
    } finally {
      setUploading(false);
      if (event.target) event.target.value = '';
    }
  };

  const handleDelete = async (id: string, storagePath: string) => {
    if (!confirm("Вы уверены, что хотите удалить этот документ?")) return;
    if (storagePath) {
      await supabase.storage.from('knowledge').remove([storagePath]);
    }
    await supabase.from('knowledge_documents').delete().eq('id', id);
    setDocuments(documents.filter(doc => doc.id !== id));
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', pt: 12 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ flex: 1, overflowY: 'auto', p: 4, pb: 12 }}>
      <Box sx={{ maxWidth: 800, mx: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
      <Box sx={{ borderBottom: '1px solid', borderColor: 'divider', pb: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>База Знаний (Глобальная)</Typography>
        <Typography variant="body2" color="text.secondary">Обучающие материалы компании для ИИ-ассистентов</Typography>
      </Box>

      {/* Upload Area */}
      <Paper
        variant="outlined"
        sx={{
          p: 8, textAlign: 'center', position: 'relative',
          borderStyle: 'dashed', borderRadius: 4,
          bgcolor: 'background.paper',
          '&:hover': { bgcolor: 'action.hover', borderColor: 'primary.main' },
          transition: 'all 0.2s'
        }}
      >
        <input 
          type="file" 
          onChange={handleFileUpload} 
          disabled={uploading}
          accept=".pdf,.txt,.docx,.rtf"
          style={{ 
            position: 'absolute', 
            inset: 0, 
            width: '100%', 
            height: '100%', 
            opacity: 0, 
            cursor: uploading ? 'default' : 'pointer',
            zIndex: 10
          }}
        />
        {uploading ? (
          <CircularProgress size={48} sx={{ mb: 2 }} />
        ) : (
          <CloudUpload sx={{ fontSize: 48, color: 'text.secondary', opacity: 0.4, mb: 2 }} />
        )}
        <Typography variant="h6" sx={{ fontWeight: 700 }} gutterBottom>
          {uploading ? "Загружаем и обрабатываем..." : "Перетащите или нажмите, чтобы загрузить"}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 400, mx: 'auto', mb: 3 }}>
          Файлы будут автоматически векторизованы для RAG и доступны всем вашим ассистентам.
        </Typography>
        <Button variant="contained" disabled={uploading}>
          {uploading ? "Пожалуйста, подождите" : "Выбрать файлы с компьютера"}
        </Button>
        <Typography variant="caption" sx={{ display: 'block', mt: 2 }} color="text.secondary">
          Поддерживаются форматы: PDF, DOCX, TXT, RTF
        </Typography>
      </Paper>

      <Box sx={{ maxWidth: 800, mx: 'auto', width: '100%' }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
          <LibraryBooks color="primary" /> Реестр файлов ({documents.length}):
        </Typography>

        {documents.length === 0 ? (
          <Box sx={{ p: 8, textAlign: 'center', borderRadius: 4, border: '1px solid', borderColor: 'divider', bgcolor: 'transparent' }}>
             <InsertDriveFile sx={{ fontSize: 48, opacity: 0.2, mb: 2 }} />
             <Typography variant="body2" color="text.secondary">Пока нет загруженных документов.</Typography>
          </Box>
        ) : (
          <Stack spacing={1.5}>
            {documents.map(doc => (
              <Card 
                key={doc.id} 
                variant="outlined"
                sx={{ 
                  transition: 'all 0.2s', 
                  borderRadius: 3, 
                  bgcolor: 'transparent',
                  borderColor: 'divider',
                  '&:hover': { borderColor: 'primary.main', bgcolor: 'rgba(255,255,255,0.02)' } 
                }}
              >
                <CardContent sx={{ p: '16px !important', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                   <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, overflow: 'hidden' }}>
                      <Avatar sx={{ bgcolor: 'primary.main', borderRadius: 2 }}>
                        <InsertDriveFile />
                      </Avatar>
                      <Box sx={{ overflow: 'hidden' }}>
                        <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap title={doc.filename}>{doc.filename}</Typography>
                        <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.5 }}>
                          {!doc.vectorized_at ? (
                            <Chip 
                              icon={<Autorenew sx={{ animation: 'spin 2s linear infinite', fontSize: '12px !important', '@keyframes spin': { from: { transform: 'rotate(0deg)' }, to: { transform: 'rotate(360deg)' } } }} />}
                              label="Обработка..." size="small" variant="outlined" color="warning"
                              sx={{ height: 20, fontSize: '0.65rem' }}
                            />
                          ) : (
                            <Chip 
                              icon={<CheckCircle sx={{ fontSize: '12px !important' }} />}
                              label="Готов к работе" size="small" variant="outlined" color="success"
                              sx={{ height: 20, fontSize: '0.65rem' }}
                            />
                          )}
                          <Typography variant="caption" color="text.secondary">• {new Date(doc.created_at).toLocaleDateString()}</Typography>
                        </Stack>
                      </Box>
                   </Box>
                   <IconButton color="error" size="small" onClick={() => handleDelete(doc.id, doc.storage_path)}>
                      <Delete fontSize="small" />
                   </IconButton>
                </CardContent>
              </Card>
            ))}
          </Stack>
        )}
      <Box sx={{ p: 3, display: 'flex', justifyContent: 'center' }}>
        <Typography variant="caption" color="text.disabled">
           Система использует RAG (Retrieval-Augmented Generation) для поиска ответов в ваших документах.
        </Typography>
      </Box>
      </Box>

      <Box component="div">
        {snackbar.open && (
           <Paper sx={{ position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)', bgcolor: snackbar.severity === 'success' ? 'success.dark' : 'error.dark', color: 'white', px: 3, py: 1.5, borderRadius: 2, display: 'flex', alignItems: 'center', gap: 2, zIndex: 9999 }}>
             {snackbar.severity === 'success' ? <CheckCircle fontSize="small" /> : <ErrorOutline fontSize="small" />}
             <Typography variant="body2" sx={{ fontWeight: 600 }}>{snackbar.message}</Typography>
             <IconButton size="small" color="inherit" onClick={() => setSnackbar({ ...snackbar, open: false })}>
                <Delete sx={{ fontSize: 16 }} />
             </IconButton>
           </Paper>
        )}
      </Box>
    </Box>
  </Box>
  );
}
