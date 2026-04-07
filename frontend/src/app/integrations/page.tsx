"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { CheckCircle2, AlertTriangle, Save, Loader2, Info } from "lucide-react";
import { supabase } from "@/lib/supabase";

export default function IntegrationsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [workspace, setWorkspace] = useState<any>(null);
  
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    async function loadWorkspace() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      
      const { data: userRecord } = await supabase.from('users').select('workspace_id').eq('id', session.user.id).single();
      if (userRecord && userRecord.workspace_id) {
        const { data: ws } = await supabase.from('workspaces').select('*').eq('id', userRecord.workspace_id).single();
        if (ws) {
          setWorkspace(ws);
          setEmail(ws.yandex_calendar_email || "");
          setPassword(ws.yandex_calendar_password || "");
        }
      }
      setLoading(false);
    }
    loadWorkspace();
  }, []);

  const handleSave = async () => {
    if (!workspace) return;
    setSaving(true);
    
    const { error } = await supabase
      .from('workspaces')
      .update({
        yandex_calendar_email: email,
        yandex_calendar_password: password
      })
      .eq('id', workspace.id);
      
    if (error) {
      alert("Ошибка при сохранении!");
    }
    
    setTimeout(() => setSaving(false), 500);
  };

  if (loading) {
     return <div className="h-full flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  const isConfigured = email && password;

  return (
    <div className="flex flex-col gap-6 w-full max-w-4xl mx-auto pb-12">
      <div className="flex items-center justify-between border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Интеграции</h1>
          <p className="text-sm text-muted-foreground mt-1">Управление внешними сервисами и ключами доступа.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 mt-6">
        <Card className="border-border/60 shadow-sm overflow-hidden">
          <CardHeader className="bg-muted/5 border-b flex flex-row items-center justify-between space-y-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-red-500 rounded-xl flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-red-500/20">Я</div>
              <div>
                <CardTitle className="text-lg">Яндекс Календарь</CardTitle>
                <CardDescription>Запись встреч и бронирование через ассистента.</CardDescription>
              </div>
            </div>
            {isConfigured ? (
               <div className="flex items-center gap-2 bg-emerald-500/10 text-emerald-600 px-3 py-1.5 rounded-full text-xs font-semibold border border-emerald-500/20">
                <CheckCircle2 className="w-4 h-4" />
                Активна
              </div>
            ) : (
              <div className="flex items-center gap-2 bg-amber-500/10 text-amber-600 px-3 py-1.5 rounded-full text-xs font-semibold border border-amber-500/20">
                <AlertTriangle className="w-4 h-4" />
                Не настроена
              </div>
            )}
          </CardHeader>
          <CardContent className="p-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Yandex Email</Label>
                  <Input 
                    id="email" 
                    value={email} 
                    onChange={(e) => setEmail(e.target.value)} 
                    placeholder="user@yandex.ru"
                    className="h-11 bg-muted/20 border-border/50 focus:border-primary transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pass" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Пароль приложения</Label>
                  <Input 
                    id="pass" 
                    type="password" 
                    value={password} 
                    onChange={(e) => setPassword(e.target.value)} 
                    placeholder="**** **** **** ****"
                    className="h-11 bg-muted/20 border-border/50 focus:border-primary transition-all letter-spacing-wide"
                  />
                </div>
                <div className="pt-4">
                  <Button onClick={handleSave} disabled={saving} className="w-full sm:w-auto min-w-[200px] shadow-lg shadow-primary/20 transition-all">
                    {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                    Сохранить настройки
                  </Button>
                </div>
              </div>

              <div className="bg-muted/30 p-6 rounded-2xl space-y-4 border border-border/40">
                <h4 className="font-bold flex items-center gap-2 text-sm">
                  <Info className="w-4 h-4 text-primary" />
                  Как настроить?
                </h4>
                <div className="space-y-3 text-xs text-muted-foreground leading-relaxed">
                  <p>1. Перейдите в <a href="https://id.yandex.ru/security/app-passwords" target="_blank" className="text-primary font-semibold hover:underline">Яндекс ID → Пароли приложений</a>.</p>
                  <p>2. Нажмите <strong>"Создать пароль"</strong> и выберите тип <strong>"Календарь"</strong>.</p>
                  <p>3. Введите название (например, <em>AI Assistant</em>) и скопируйте полученный 16-значный код сюда.</p>
                  <p>4. Включите календарь в настройках ассистента.</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
