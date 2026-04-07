"use client";

import { useState, useEffect } from "react";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { Activity, Clock, Phone, RussianRuble, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { formatDistanceToNow } from "date-fns";
import { ru } from "date-fns/locale";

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
        
        // Получаем все звонки
        const { data: logs } = await supabase
          .from('calls')
          .select('*')
          .eq('workspace_id', userRecord.workspace_id)
          .order('created_at', { ascending: false });

        // Активные ассистенты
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
          
          setRecentCalls(logs.slice(0, 3));
        }
      }
      setLoading(false);
    }
    loadDashboardData();
  }, []);

  if (loading) {
    return <div className="h-full w-full flex items-center justify-center min-h-[500px]"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  const formatDuration = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}м ${s}с`;
  };

  return (
    <div className="flex flex-col gap-4 bg-[#FAFAFA] p-4 md:p-6 lg:p-8 flex-1">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Обзор</h1>
      </div>
      
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Всего потрачено
            </CardTitle>
            <RussianRuble className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalCost.toFixed(2)} ₽</div>
            <p className="text-xs text-muted-foreground">
              На основе звонков и тестов
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Всего минут разговора
            </CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalMinutes}</div>
            <p className="text-xs text-muted-foreground">
              Чистое время (актуальные подключения)
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Всего звонков</CardTitle>
            <Phone className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalCalls}</div>
            <p className="text-xs text-muted-foreground">
              Успешно завершенных
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Активные ассистенты</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.activeAssistants}</div>
            <p className="text-xs text-muted-foreground">
              Созданы в проекте
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7 mt-4">
        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>Использование по времени</CardTitle>
            <CardDescription>
              График использования токенов и минут (демонстрация).
            </CardDescription>
          </CardHeader>
          <CardContent className="pl-2">
            <div className="h-[300px] w-full flex items-center justify-center border-2 border-dashed rounded-lg bg-muted/20 text-muted-foreground">
              Здесь будет график
            </div>
          </CardContent>
        </Card>
        <Card className="col-span-3">
          <CardHeader>
            <CardTitle>Последние действия</CardTitle>
            <CardDescription>
              Последние успешные звонки и тесты ассистентов.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-8">
              {recentCalls.length === 0 ? (
                <div className="text-sm text-center text-muted-foreground py-8">Пусто</div>
              ) : recentCalls.map((call, i) => (
                <div key={call.id || i} className="flex items-center">
                  <div className="mb-1 bg-amber-100 p-2 rounded-full hidden sm:block shadow-sm">
                     <Phone className="h-4 w-4 text-amber-600"/>
                  </div>
                  <div className="ml-4 space-y-1">
                    <p className="text-sm font-semibold leading-none">{call.call_type === 'test' ? 'Браузерный тест' : (call.phone || 'Входящий')}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(call.created_at), { addSuffix: true, locale: ru })}
                    </p>
                  </div>
                  <div className="ml-auto flex items-center gap-4 text-right">
                    <div className="text-sm font-medium text-muted-foreground">{formatDuration(call.duration_seconds || 0)}</div>
                    <div className="font-semibold text-emerald-600 font-mono">{(call.cost || 0).toFixed(2)} ₽</div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
