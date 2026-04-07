"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CreditCard, Wallet, FileText, TrendingUp, Mic, Headphones, Brain, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";

export default function BillingPage() {
  const [stats, setStats] = useState({
    totalCost: 0,
    totalMinutes: 0,
    totalChars: 0,
    totalTokens: 0,
    count: 0
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadBilling() {
       const { data: { session } } = await supabase.auth.getSession();
       if (!session) return;
       
       const { data: userRecord } = await supabase.from('users').select('workspace_id').eq('id', session.user.id).single();
       if (userRecord?.workspace_id) {
          const { data: calls } = await supabase
            .from('calls')
            .select('cost, duration_seconds, characters_used, tokens_used')
            .eq('workspace_id', userRecord.workspace_id);
            
          if (calls) {
            const totals = calls.reduce((acc, call) => ({
              totalCost: acc.totalCost + Number(call.cost || 0),
              totalMinutes: acc.totalMinutes + (call.duration_seconds || 0),
              totalChars: acc.totalChars + (call.characters_used || 0),
              totalTokens: acc.totalTokens + (call.tokens_used || 0),
              count: acc.count + 1
            }), { totalCost: 0, totalMinutes: 0, totalChars: 0, totalTokens: 0, count: 0 });
            
            setStats(totals);
          }
       }
       setLoading(false);
    }
    loadBilling();
  }, []);

  if (loading) {
     return <div className="h-full flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="flex flex-col gap-6 max-w-5xl w-full mx-auto pb-20">
      <div className="flex items-center justify-between border-b pb-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground">Финансы и Расходы</h1>
          <p className="text-sm text-muted-foreground mt-1 text-balance">Статистика затрат на основе тарифов Yandex Cloud в реальном времени.</p>
        </div>
        <Button className="shadow-lg shadow-primary/20"><Wallet className="mr-2 h-4 w-4"/> Пополнить баланс</Button>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="border-border/60 shadow-sm bg-gradient-to-br from-primary/5 to-transparent">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Итого потрачено</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold font-mono text-foreground">{stats.totalCost.toFixed(2)} ₽</div>
            <div className="flex items-center gap-1.5 mt-2 text-xs font-medium text-emerald-600">
              <TrendingUp className="w-3 h-3" />
              За все время ({stats.count} сессий)
            </div>
          </CardContent>
        </Card>
        
        <Card className="border-border/60 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Минуты общения</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-mono text-foreground">{(stats.totalMinutes / 60).toFixed(1)} <span className="text-lg font-normal text-muted-foreground">мин</span></div>
            <p className="text-xs text-muted-foreground mt-2 leading-relaxed">Средняя длительность звонка: {stats.count > 0 ? (stats.totalMinutes / stats.count).toFixed(0) : 0} сек.</p>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Баланс воркспейса</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-mono text-foreground">0.00 ₽</div>
            <p className="text-xs text-amber-600 font-medium mt-2 bg-amber-500/10 px-2 py-0.5 rounded-full inline-block border border-amber-500/20">Нужно пополнить счёт</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="border-border/60 shadow-sm col-span-1">
          <CardHeader>
            <CardTitle className="text-lg">Детализация ресурсов</CardTitle>
            <CardDescription>Распределение затрат по технологиям</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2"><Mic className="w-4 h-4 text-blue-500" /> <span>STT (Распознавание)</span></div>
                <span className="font-mono">{(stats.totalMinutes / 60 * 1.1).toFixed(2)} ₽</span>
              </div>
              <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                <div className="h-full bg-blue-500 w-[25%]" />
              </div>
              <p className="text-[10px] text-muted-foreground">1.10 ₽ / мин (Яндекс SpeechKit v3)</p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2"><Headphones className="w-4 h-4 text-purple-500" /> <span>TTS (Синтез речи)</span></div>
                <span className="font-mono">{(stats.totalChars * 0.0003).toFixed(2)} ₽</span>
              </div>
              <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                <div className="h-full bg-purple-500 w-[40%]" />
              </div>
              <p className="text-[10px] text-muted-foreground">300 ₽ / 1 млн символов (SynthesizeREST)</p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2"><Brain className="w-4 h-4 text-emerald-500" /> <span>LLM (YandexGPT)</span></div>
                <span className="font-mono">{(stats.totalTokens * 0.0001).toFixed(2)} ₽</span>
              </div>
              <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500 w-[35%]" />
              </div>
              <p className="text-[10px] text-muted-foreground">100-1200 ₽ / 1 млн токенов (Lite/Pro)</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-sm col-span-1">
          <CardHeader>
            <CardTitle className="text-lg">История пополнений</CardTitle>
            <CardDescription>Платежи и счета-фактуры</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center py-10 opacity-50 space-y-4">
             <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center">
                <FileText className="w-8 h-8 text-muted-foreground" />
             </div>
             <p className="text-xs text-muted-foreground text-center">История транзакций пока пуста.<br/>Пополните баланс для активации SIP-линий.</p>
             <Button variant="outline" size="sm" className="h-8 text-[10px]">Скачать отчет (.pdf)</Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
