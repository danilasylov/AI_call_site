"use client";

import { useEffect, useState } from "react";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart,
  Bot,
  BookOpen,
  PhoneCall,
  Phone,
  CreditCard,
  Settings,
  Plug,
  CircleUser,
  LogOut
} from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";

const navigation = [
  { name: "Дашборд", href: "/", icon: BarChart },
  { name: "Ассистенты", href: "/assistants", icon: Bot },
  { name: "База Знаний", href: "/knowledge", icon: BookOpen },
  { name: "История звонков", href: "/logs", icon: PhoneCall },
  { name: "Номера телефонов", href: "/numbers", icon: Phone },
  { name: "Биллинг", href: "/billing", icon: CreditCard },
  { name: "Интеграции", href: "/integrations", icon: Plug },
  { name: "Настройки", href: "/settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        setEmail(user.email ?? "Пользователь");
      }
    });
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  return (
    <div className="flex h-full w-64 flex-col border-r border-border bg-[#FAFAFA] text-foreground shrink-0 z-10">
      <div className="flex h-14 items-center border-b border-border px-4 lg:h-[60px] lg:px-6">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <div className="flex bg-primary p-1 rounded-md">
            <Bot className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="text-lg tracking-tight">AI Ассистент</span>
        </Link>
      </div>
      <div className="flex-1 overflow-auto py-4">
        <nav className="grid items-start px-2 text-sm font-medium lg:px-4 gap-1">
          {navigation.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const isReallyActive = item.href === '/' ? pathname === '/' : isActive;

            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 transition-all text-sm font-medium",
                  isReallyActive ? "bg-muted text-primary" : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                )}
              >
                <item.icon className="h-4 w-4" />
                {item.name}
              </Link>
            )
          })}
        </nav>
      </div>
      <div className="border-t border-border p-4 mt-auto">
        <div className="flex items-center gap-3 px-2 py-2 mb-2 rounded-lg bg-muted/30 border border-border">
          <CircleUser className="h-8 w-8 text-muted-foreground" />
          <div className="flex flex-col flex-1 min-w-0">
            <span className="text-xs font-medium text-foreground truncate">{email || "Загрузка..."}</span>
            <span className="text-[10px] text-muted-foreground">Мой аккаунт</span>
          </div>
        </div>
        <button 
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:text-red-500 hover:bg-red-500/10 transition-colors"
        >
          <LogOut className="h-4 w-4" />
          Выйти
        </button>
      </div>
    </div>
  );
}
