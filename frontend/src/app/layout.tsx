import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Sidebar } from "@/components/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthWrapper } from "@/components/auth-wrapper";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Платформа ИИ-ассистентов",
  description: "Дашборд для настройки голосовых ИИ-ассистентов",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ru"
      className={`${geistSans.variable} ${geistMono.variable} antialiased`}
    >
      <body>
        <TooltipProvider>
          <AuthWrapper>
            <div className="grid min-h-screen w-full md:grid-cols-[250px_1fr]">
              <div className="hidden md:block">
                <Sidebar />
              </div>
              <div className="flex flex-col h-screen overflow-hidden">
                <main className="flex-1 overflow-auto bg-background flex flex-col">
                  {children}
                </main>
              </div>
            </div>
          </AuthWrapper>
        </TooltipProvider>
      </body>
    </html>
  );
}
