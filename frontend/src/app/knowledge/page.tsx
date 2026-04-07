"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BookOpen, UploadCloud, Trash2, Loader2, FileText } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

export default function KnowledgePage() {
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [documents, setDocuments] = useState<any[]>([]);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);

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

  // Поллинг, если есть файлы в обработке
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
      // 1. Upload to Storage bucket
      const fileExt = file.name.split('.').pop();
      const fileName = `${Math.random().toString(36).substring(2)}-${Date.now()}.${fileExt}`;
      const storagePath = `${workspaceId}/${fileName}`;

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('knowledge')
        .upload(storagePath, file);

      if (uploadError) throw uploadError;

      // 2. Insert into DB
      const { data: docData, error: dbError } = await supabase
        .from('knowledge_documents')
        .insert({
          workspace_id: workspaceId,
          filename: file.name,
          storage_path: uploadData.path
        })
        .select()
        .single();
        
      if (dbError) throw dbError;

      if (docData) {
        setDocuments([docData, ...documents]);
        
        // Триггерим векторизацию на бэкенде
        fetch("http://localhost:8080/api/vectorize", { method: "POST" })
          .catch(err => console.error("Vectorization trigger error:", err));
      }
    } catch (error) {
      console.error("Upload error:", error);
      alert("Ошибка при загрузке документа.");
    } finally {
      setUploading(false);
      if (event.target) event.target.value = ''; // Reset input
    }
  };

  const handleDelete = async (id: string, storagePath: string) => {
    if (!confirm("Вы уверены, что хотите удалить этот документ?")) return;
    
    // 1. Delete from Storage
    if (storagePath) {
      await supabase.storage.from('knowledge').remove([storagePath]);
    }
    
    // 2. Delete from DB
    await supabase.from('knowledge_documents').delete().eq('id', id);
    setDocuments(documents.filter(doc => doc.id !== id));
  };

  if (loading) {
     return <div className="h-full flex items-center justify-center pt-24"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="flex flex-col gap-6 w-full max-w-4xl mx-auto pb-12">
      <div className="flex items-center justify-between border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">База Знаний (Глобальная)</h1>
          <p className="text-sm text-muted-foreground mt-1">Обучающие материалы компании для ИИ-ассистентов</p>
        </div>
      </div>

      <div className={cn(
        "border-2 border-dashed rounded-xl p-16 text-center transition-colors mx-auto w-full max-w-3xl mt-6 relative",
        uploading ? "bg-muted/30 border-primary/50" : "bg-card border-muted-foreground/30 hover:bg-muted/10 hover:border-primary/50"
      )}>
        <input 
          type="file" 
          onChange={handleFileUpload} 
          disabled={uploading}
          accept=".pdf,.txt,.docx"
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed" 
        />
        {uploading ? (
          <Loader2 className="mx-auto h-12 w-12 text-primary animate-spin mb-4" />
        ) : (
           <UploadCloud className="mx-auto h-12 w-12 text-muted-foreground/40 mb-4" />
        )}
        <h3 className="font-bold text-lg mb-2">
          {uploading ? "Загружаем и обрабатываем..." : "Перетащите или нажмите, чтобы загрузить"}
        </h3>
        <p className="text-sm text-muted-foreground mb-6 max-w-sm mx-auto">
          Файлы будут автоматически векторизованы для RAG и доступны всем вашим ассистентам.
        </p>
        <Button variant="default" className="pointer-events-none" disabled={uploading}>
           {uploading ? "Пожалуйста, подождите" : "Выбрать файлы с компьютера"}
        </Button>
        <p className="text-xs text-muted-foreground mt-4">Поддерживаются форматы: PDF, DOCX, TXT</p>
      </div>

      <div className="mt-8 mx-auto w-full max-w-3xl">
        <h3 className="text-lg font-medium mb-4 flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-primary" />
          Реестр файлов ({documents.length}):
        </h3>
        
        {documents.length === 0 ? (
          <Card>
            <CardContent className="p-0">
               <div className="text-center py-12 text-muted-foreground">
                <FileText className="mx-auto h-8 w-8 mb-3 opacity-20" />
                <p className="text-sm">Пока нет загруженных документов.</p>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {documents.map(doc => (
              <Card key={doc.id} className="shadow-sm hover:shadow transition-shadow group">
                <CardContent className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-4 truncate mr-4">
                    <div className="bg-primary/10 p-2.5 rounded-lg group-hover:bg-primary/20 transition-colors shrink-0">
                      <FileText className="h-5 w-5 text-primary" />
                    </div>
                    <div className="truncate">
                      <p className="text-sm font-semibold truncate" title={doc.filename}>{doc.filename}</p>
                      <div className="flex items-center gap-2 mt-1">
                        {!doc.vectorized_at ? (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-amber-500/10 text-[10px] font-medium text-amber-600 border border-amber-500/20 animate-pulse">
                            <Loader2 className="w-2.5 h-2.5 animate-spin" />
                            Обработка...
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 text-[10px] font-medium text-emerald-600 border border-emerald-500/20">
                            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Готов к работе
                          </span>
                        )}
                        <span className="text-[10px] text-muted-foreground">• {new Date(doc.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    onClick={() => handleDelete(doc.id, doc.storage_path)}
                    className="text-destructive/70 hover:text-destructive hover:bg-destructive/10 shrink-0"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
