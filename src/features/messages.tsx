import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/campus/empty";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/features/account";
import { useRecordUpdates } from "@/hooks/use-record-updates";
export function Messages() {
  const { user } = useAccount();
  const [cid, setCid] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const conversations = useQuery({
    queryKey: ["conversations", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("my_conversations");
      if (error) throw error;
      return data;
    },
  });
  const messages = useQuery({
    queryKey: ["messages", cid],
    enabled: !!cid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", cid)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data.reverse();
    },
  });
  useRecordUpdates("messages", `conversation_id=eq.${cid}`, ["messages", cid], !!cid);
  useRecordUpdates(
    "notifications",
    `user_id=eq.${user?.id ?? ""}`,
    ["conversations", user?.id],
    !!user,
  );
  useEffect(() => {
    if (!cid) return;
    if (user)
      supabase
        .from("conversation_participants")
        .update({ last_read_at: new Date().toISOString() })
        .eq("conversation_id", cid)
        .eq("user_id", user.id)
        .then(({ error }) => {
          if (error) toast.error("Could not mark conversation as read.");
          else void qc.invalidateQueries({ queryKey: ["sidebar-counts"] });
        });
  }, [cid, user, messages.dataUpdatedAt, qc]);
  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !text.trim() || !cid) return;
    setBusy(true);
    const { error } = await supabase
      .from("messages")
      .insert({ conversation_id: cid, sender_id: user.id, content: text.trim() });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setText("");
    await messages.refetch();
    await qc.invalidateQueries({ queryKey: ["conversations"] });
    await qc.invalidateQueries({ queryKey: ["sidebar-counts"] });
  }
  return (
    <>
      <div className="section-header">
        <div>
          <span className="eyebrow">MESSAGES</span>
          <h2>Your conversations</h2>
          <p>Keep it friendly and clear. Meet in a public place before finalizing anything.</p>
        </div>
      </div>
      {conversations.isPending ? (
        <div className="loading">Loading conversations...</div>
      ) : conversations.isError ? (
        <div className="error-state flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <span>Couldn't load conversations.</span>
          <Button variant="outline" onClick={() => conversations.refetch()}>
            Try again
          </Button>
        </div>
      ) : !conversations.data?.length ? (
        <Empty
          title="No conversations yet"
          description="When a roommate request is accepted, a private chat appears here."
          action="Find roommates"
          to="/roommates"
        />
      ) : (
        <div className="chat-layout">
          <div className="conversation-list">
            <p className="text-xs font-mono uppercase tracking-[0.08em] text-muted-foreground px-2 mb-3">
              Inbox
            </p>
            {conversations.data.map((c) => (
              <Button
                variant={cid === c.conversation_id ? "default" : "ghost"}
                key={c.conversation_id}
                onClick={() => setCid(c.conversation_id)}
                className="justify-start"
              >
                {c.name}
              </Button>
            ))}
          </div>
          <div className="chat-panel">
            {!cid ? (
              <div className="h-full min-h-[240px] grid place-items-center text-center px-6">
                <div>
                  <p className="font-semibold text-foreground mb-1">Pick a conversation</p>
                  <p className="text-sm text-muted-foreground m-0">
                    Choose someone from the inbox to read and reply.
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="chat-messages">
                  {messages.isPending ? (
                    <p className="text-sm text-muted-foreground">Loading messages...</p>
                  ) : messages.isError ? (
                    <div className="error-state">
                      Couldn't load messages.{" "}
                      <Button variant="link" className="px-1" onClick={() => messages.refetch()}>
                        Try again
                      </Button>
                    </div>
                  ) : messages.data?.length ? (
                    messages.data.map((m) => (
                      <div
                        key={m.id}
                        className={m.sender_id === user?.id ? "message mine" : "message"}
                      >
                        {m.content}
                        <small>
                          {new Date(m.created_at).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </small>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No messages yet. Say hi and introduce yourself.
                    </p>
                  )}
                </div>
                <form className="message-form" onSubmit={send}>
                  <input
                    className="field"
                    aria-label="Message"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Write a message..."
                    maxLength={4000}
                  />
                  <Button
                    type="submit"
                    size="icon"
                    aria-label="Send message"
                    disabled={busy || !text.trim()}
                  >
                    <Send />
                  </Button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
