import { sessionToken } from "@/lib/sessionToken";
import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AdminSidebar } from "./AdminSidebar";
import { toast } from "@/hooks/use-toast";
import { Bell } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { getContactMessages, type ApiContactMessage } from "@/services/api";

const playDing = () => {
  try {
    const AudioContext = window.AudioContext || (window as Window & {webkitAudioContext?:typeof window.AudioContext}).webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1760, ctx.currentTime + 0.1);
    
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.5);
  } catch (e) {
    console.error("Audio error", e);
  }
};

export default function AdminLayout() {
  const [messages, setMessages] = useState<ApiContactMessage[]>([]);

  useEffect(() => {
    // Load historical messages immediately on mount
    getContactMessages()
      .then(setMessages)
      .catch(err => console.error("Failed to load messages", err));

    const token = sessionToken();
    if (!token) return;

    const API_BASE = import.meta.env.VITE_BASE_URL || "http://localhost:3001";
    const controller = new AbortController();
    let retry: ReturnType<typeof setTimeout>;
    async function subscribe() {
      try {
        const stream = await fetch(API_BASE + "/admin/notifications", {
          headers: { Authorization: "Bearer " + token }, signal: controller.signal,
        });
        if (stream.status === 401 || stream.status === 403) return;
        if (!stream.ok || !stream.body) throw new Error("Stream unavailable");
        const reader = stream.body.pipeThrough(new TextDecoderStream()).getReader();
        let pending = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          pending += value;
          let end;
          while ((end = pending.indexOf("\n\n")) !== -1) {
            const event = pending.slice(0, end);
            pending = pending.slice(end + 2);
            if (!event.startsWith("data: ")) continue;
            const data = JSON.parse(event.slice(6)) as ApiContactMessage;
            setMessages(prev => [data, ...prev]);
            playDing();
            toast({ title: "New Message from " + data.firstName, description: data.message });
          }
        }
      } catch {
        // A disconnected stream reconnects while the layout is mounted.
      }
      if (!controller.signal.aborted) retry = setTimeout(subscribe, 3000);
    }
    void subscribe();
    return () => { controller.abort(); clearTimeout(retry); };
  }, []);

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AdminSidebar />
        <div className="flex-1 flex flex-col">
          <header className="h-14 flex items-center justify-between border-b border-border px-6">
            <div className="flex items-center gap-4">
              <SidebarTrigger />
              <h1 className="text-lg font-heading font-semibold">Admin Dashboard</h1>
            </div>

            {/* Notification Bell */}
            <Popover>
              <PopoverTrigger asChild>
                <button className="relative p-2 rounded-full hover:bg-muted transition-colors">
                  <Bell className="w-5 h-5 text-foreground" />
                  {messages.length > 0 && (
                    <span className="absolute top-1 right-1 w-2 h-2 bg-destructive rounded-full" />
                  )}
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 p-0 overflow-hidden shadow-lg border-border/50">
                <div className="p-3 border-b bg-muted/30">
                  <h3 className="font-semibold text-sm">Contact Messages</h3>
                </div>
                <div className="max-h-[60vh] overflow-y-auto">
                  {messages.length === 0 ? (
                    <div className="p-6 text-center text-sm text-muted-foreground">
                      No new messages
                    </div>
                  ) : (
                    <ul className="divide-y divide-border/50">
                      {messages.map((m, i) => (
                        <li key={m._id || i} className="p-4 hover:bg-muted/50 transition-colors">
                          <div className="flex justify-between items-start mb-1">
                            <span className="font-semibold text-sm text-foreground">
                              {m.firstName} {m.lastName}
                            </span>
                            <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                              {new Date(m.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <div className="text-xs text-primary mb-2">{m.email}</div>
                          <p className="text-sm text-muted-foreground line-clamp-3">
                            {m.message}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </PopoverContent>
            </Popover>
          </header>
          <main className="flex-1 p-6 overflow-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
