import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Shield, User } from "lucide-react";

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-6 w-full max-w-4xl mx-auto">
      <div className="flex items-center justify-between border-b pb-4">
        <h1 className="text-2xl font-bold tracking-tight">Настройки аккаунта</h1>
      </div>

      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center"><User className="mr-2 h-5 w-5"/> Профиль</CardTitle>
            <CardDescription>Основная информация о вашем аккаунте</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Имя</Label>
                <Input defaultValue="Иван Иванов" />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input defaultValue="admin@company.com" disabled />
              </div>
            </div>
            <Button>Сохранить изменения</Button>
          </CardContent>
        </Card>

        <Card className="border-red-200">
          <CardHeader>
            <CardTitle className="flex items-center text-red-600"><Shield className="mr-2 h-5 w-5"/> Опасная зона</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Удаление аккаунта приведет к безвозвратной потере всех ИИ-ассистентов, истории звонков и базы знаний.
            </p>
            <Button variant="destructive">Удалить аккаунт</Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
