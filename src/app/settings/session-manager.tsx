import { useSessions } from "@/lib/hooks/use-sessions";
import { useToastContext } from "@/components/shared/toast";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Loader2,
  Laptop,
  Smartphone,
  Globe,
  Trash2,
  ShieldCheck,
} from "lucide-react";

export function SessionManager({ hidden = false }: { hidden?: boolean }) {
  const {
    sessions,
    loading: loadingSessions,
    revokingId,
    revoke,
  } = useSessions();
  const { addToast } = useToastContext();

  const handleRevokeSession = async (sessionId: string) => {
    try {
      await revoke(sessionId);
      addToast("Session revoked successfully", "success");
    } catch {
      addToast("Failed to revoke session", "error");
    }
  };

  if (hidden) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-primary-500" />
          Active Sessions
        </CardTitle>
        <CardDescription>
          View and manage devices where your account is currently signed in.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loadingSessions ? (
          <div className="py-6 text-center">
            <Loader2 className="mx-auto h-5 w-5 animate-spin text-gray-400" />
          </div>
        ) : sessions.length === 0 ? (
          <p className="text-sm text-gray-500 py-4 text-center">
            No active sessions found.
          </p>
        ) : (
          <div className="space-y-3">
            {sessions.map((session) => (
              <div
                key={session.id}
                className={`flex items-center justify-between p-3.5 rounded-lg border transition-colors ${
                  session.isCurrent
                    ? "border-primary-500/50 bg-primary-50/30 dark:bg-primary-950/20"
                    : "border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-900/50"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300">
                    {session.device?.toLowerCase().includes("mobile") ||
                    session.device?.toLowerCase().includes("phone") ? (
                      <Smartphone className="h-4 w-4" />
                    ) : session.device?.toLowerCase().includes("web") ||
                      session.device?.toLowerCase().includes("browser") ? (
                      <Globe className="h-4 w-4" />
                    ) : (
                      <Laptop className="h-4 w-4" />
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
                        {session.device || "Unknown Device"}
                      </p>
                      {session.isCurrent && (
                        <Badge variant="default" className="text-xs py-0">
                          Current Session
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                      {[session.browser, session.os, session.ipAddress]
                        .filter(Boolean)
                        .join(" • ") || "Active session"}
                      {session.lastActive && ` • ${session.lastActive}`}
                    </p>
                  </div>
                </div>

                {!session.isCurrent && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleRevokeSession(session.id)}
                    disabled={revokingId === session.id}
                    className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    {revokingId === session.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5 mr-1" />
                    )}
                    Revoke
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
