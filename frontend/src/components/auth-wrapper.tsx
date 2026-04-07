"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Bot, Loader2 } from "lucide-react";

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

    // Юзерский хак: если вбиваем просто "admin" и "admin", то подменяем на зарегистрированного в базе юзера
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
      <div className="h-screen w-full flex items-center justify-center bg-muted/20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-muted/20 p-4 relative overflow-hidden">
        {/* Красивый декоративный блик на заднем фоне */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary/20 blur-[100px] rounded-full point-events-none" />
        
        <Card className="w-full max-w-sm relative z-10 shadow-xl border-primary/20">
          <CardHeader className="space-y-1 text-center pb-8">
            <div className="mx-auto bg-primary w-12 h-12 flex items-center justify-center rounded-xl mb-4 shadow-sm">
              <Bot className="h-6 w-6 text-primary-foreground" />
            </div>
            <CardTitle className="text-2xl tracking-tight">Вход в панель</CardTitle>
            <CardDescription>
              Введите данные для доступа к настройкам ИИ-ассистентов
            </CardDescription>
          </CardHeader>
          <form onSubmit={handleLogin}>
            <CardContent className="space-y-4">
              {error && (
                <div className="bg-destructive/15 text-destructive text-sm p-3 rounded-md text-center font-medium">
                  {error}
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="email">Логин</Label>
                <Input 
                  id="email" 
                  autoFocus
                  className="h-11 font-mono text-center"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Пароль</Label>
                <Input 
                  id="password" 
                  type="password"
                  className="h-11 font-mono text-center"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </CardContent>
            <CardFooter>
              <Button type="submit" className="w-full h-11 text-base font-medium shadow-sm transition-all hover:shadow" disabled={isSubmitting}>
                {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Войти"}
              </Button>
            </CardFooter>
          </form>
        </Card>
      </div>
    );
  }

  // Если сессия есть, рендерим весь дашборд (Sidebar, Header и тд)
  return <>{children}</>;
}
