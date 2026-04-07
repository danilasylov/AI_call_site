"use client";

import { useState, useEffect } from "react";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { 
  Sheet, 
  SheetContent, 
  SheetDescription, 
  SheetTitle, 
  SheetTrigger 
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Play, Phone, CalendarDays, Clock, RussianRuble, Loader2, Info } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/lib/supabase";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

export default function CallLogsPage() {
  const [calls, setCalls] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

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
    return <div className="h-full flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">История звонков</h1>
        <Button variant="outline" size="sm" className="hidden sm:flex">Экспорт в CSV</Button>
      </div>

      <div className="rounded-xl border border-border/60 bg-card overflow-hidden shadow-sm">
        <Table>
          <TableHeader className="bg-muted/30">
            <TableRow>
              <TableHead className="font-semibold px-6">Тип / Номер</TableHead>
              <TableHead className="font-semibold">Дата и время</TableHead>
              <TableHead className="font-semibold">Ассистент</TableHead>
              <TableHead className="font-semibold">Длительность</TableHead>
              <TableHead className="font-semibold">Стоимость</TableHead>
              <TableHead className="font-semibold">Статус</TableHead>
              <TableHead className="text-right px-6 font-semibold">Действие</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {calls.length === 0 ? (
               <TableRow>
                 <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">Звонков пока нет</TableCell>
               </TableRow>
            ) : (
              calls.map((call) => (
                <TableRow key={call.id} className="hover:bg-muted/10 transition-colors">
                  <TableCell className="px-6">
                    <div className="flex flex-col">
                      <span className="font-medium text-foreground">
                        {call.call_type === 'test' ? 'Браузерный тест' : (call.phone || 'Входящий')}
                      </span>
                      <span className="text-[10px] text-muted-foreground uppercase">{call.call_type}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground whitespace-nowrap">
                    {format(new Date(call.created_at), "d MMM, HH:mm", { locale: ru })}
                  </TableCell>
                  <TableCell className="font-medium">{call.assistants?.name || 'Удален'}</TableCell>
                  <TableCell className="font-mono text-xs">{formatDuration(call.duration_seconds || 0)}</TableCell>
                  <TableCell className="font-mono text-emerald-600 font-bold whitespace-nowrap">
                    {Number(call.cost || 0).toFixed(2)} ₽
                  </TableCell>
                  <TableCell>
                    <Badge 
                      variant="outline"
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wide uppercase",
                        call.status === "completed" || call.status === "success" 
                          ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" 
                          : "bg-amber-500/10 text-amber-600 border-amber-500/20"
                      )}
                    >
                      {call.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right px-6">
                    <Sheet>
                      <SheetTrigger className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-[11px] font-bold uppercase tracking-wider text-primary hover:bg-primary/5 h-8 px-3 transition-colors cursor-pointer">
                        Протокол
                      </SheetTrigger>
                      <SheetContent className="w-full sm:max-w-[500px] p-0 flex flex-col h-full bg-background/95 backdrop-blur-md">
                        <div className="p-6 border-b shrink-0 bg-muted/10">
                          <SheetTitle className="text-xl">Детали сессии</SheetTitle>
                          <SheetDescription className="text-xs text-muted-foreground mt-1">
                            {format(new Date(call.created_at), "PPPP, HH:mm", { locale: ru })}
                          </SheetDescription>
                          <div className="grid grid-cols-2 gap-4 mt-6">
                             <div className="space-y-1 bg-background/50 p-3 rounded-xl border border-border/40">
                               <div className="flex items-center text-[10px] uppercase font-bold text-muted-foreground/70 tracking-widest"><Clock className="mr-2 h-3.5 w-3.5 text-primary"/> Время</div>
                               <div className="font-mono text-sm">{formatDuration(call.duration_seconds || 0)}</div>
                             </div>
                             <div className="space-y-1 bg-background/50 p-3 rounded-xl border border-border/40">
                               <div className="flex items-center text-[10px] uppercase font-bold text-muted-foreground/70 tracking-widest"><RussianRuble className="mr-2 h-3.5 w-3.5 text-emerald-500"/> Расход</div>
                               <div className="font-mono text-sm text-emerald-600 font-bold">{Number(call.cost || 0).toFixed(2)} ₽</div>
                             </div>
                             <div className="col-span-2 space-y-1 bg-background/50 p-3 rounded-xl border border-border/40">
                               <div className="flex items-center text-[10px] uppercase font-bold text-muted-foreground/70 tracking-widest"><Info className="mr-2 h-3.5 w-3.5 text-blue-500"/> Анализ ИИ</div>
                               <div className="text-xs leading-relaxed italic text-foreground/80 mt-1">{call.analysis || "Анализ не проводился"}</div>
                             </div>
                          </div>
                        </div>

                        <ScrollArea className="flex-1 p-6">
                          <div className="space-y-4">
                            <h4 className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest mb-4">Транскрипт разговора</h4>
                            <div className="whitespace-pre-wrap font-mono text-xs leading-loose p-4 bg-muted/20 rounded-xl border border-border/30">
                              {call.transcript || "Нет данных транскрипции."}
                            </div>
                          </div>
                        </ScrollArea>
                      </SheetContent>
                    </Sheet>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function cn(...classes: any[]) {
  return classes.filter(Boolean).join(' ');
}
