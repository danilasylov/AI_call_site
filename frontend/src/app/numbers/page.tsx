import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Phone, Plus } from "lucide-react";

export default function NumbersPage() {
  return (
    <div className="flex flex-col gap-6 w-full">
      <div className="flex items-center justify-between border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Номера телефонов</h1>
          <p className="text-sm text-muted-foreground mt-1">Управление исходящими и входящими номерами SIP</p>
        </div>
        <Button><Plus className="mr-2 h-4 w-4"/> Купить номер</Button>
      </div>

      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Мои номера (Voximplant)</CardTitle>
            <CardDescription>Номера, привязанные к вашим ИИ-ассистентам</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="border rounded-lg">
              <div className="flex items-center justify-between p-4 border-b bg-muted/20">
                <div className="flex items-center gap-4">
                  <div className="bg-primary/10 p-2 rounded text-primary">
                    <Phone className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="font-medium font-mono">+7 (495) 123-45-67</p>
                    <p className="text-xs text-muted-foreground">Москва (Для входящих звонков)</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-xs bg-emerald-100 text-emerald-700 px-2 py-1 rounded font-medium">Активен</div>
                  <Button variant="ghost" size="sm">Настроить</Button>
                </div>
              </div>
              
              <div className="flex items-center justify-between p-4">
                <div className="flex items-center gap-4">
                   <div className="bg-primary/10 p-2 rounded text-primary">
                    <Phone className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="font-medium font-mono">+7 (999) 000-11-22</p>
                    <p className="text-xs text-muted-foreground">Мобильный (Для холодных исходящих)</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-xs bg-emerald-100 text-emerald-700 px-2 py-1 rounded font-medium">Активен</div>
                  <Button variant="ghost" size="sm">Настроить</Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
