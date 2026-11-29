import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/campus/empty";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/features/account";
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
      const { data, error } = await supabase
        .from("conversation_participants")
        .select("conversation_id,last_read_at")
        .eq("user_id", user?.id ?? "");
      if (error) throw error;
      return Promise.all(
        data.map(async (c) => {
          const { name } = {
            name: (await supabase.rpc("connection_name", { cid: c.conversation_id })).data,
          };
          return { ...c, name: name || "Conversation" };
        }),
      );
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
        .order("created_at", { ascending: true })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });
  useEffect(() => {
    if (!cid) return;
    const channel = supabase
      .channel(`chat-${cid}-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${cid}`,
        },
        () => {
          qc.invalidateQueries({ queryKey: ["messages", cid] });
        },
      )
      .subscribe();
    if (user)
      supabase
        .from("conversation_participants")
        .update({ last_read_at: new Date().toISOString() })
        .eq("conversation_id", cid)
        .eq("user_id", user.id)
        .then(() => {});
    return () => {
      supabase.removeChannel(channel);
    };
  }, [cid, qc, user]);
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
  }
  return (
    <>
      <h2 className="section-title">Your conversations.</h2>
      {conversations.isPending ? (
        <div className="loading">Loading conversations…</div>
      ) : conversations.isError ? (
        <div className="error-state">Unable to load conversations.</div>
      ) : !conversations.data?.length ? (
        <Empty
          title="Every connection starts with hello"
          description="When a roommate request is accepted, your private conversation appears here."
          action="Find your people"
          to="/roommates"
        />
      ) : (
        <div className="chat-layout">
          <div className="conversation-list">
            {conversations.data.map((c) => (
              <Button
                variant={cid === c.conversation_id ? "default" : "ghost"}
                key={c.conversation_id}
                onClick={() => setCid(c.conversation_id)}
              >
                {c.name}
              </Button>
            ))}
          </div>
          <div className="chat-panel">
            {!cid ? (
              <p>Select a conversation.</p>
            ) : (
              <>
                <div className="chat-messages">
                  {messages.data?.map((m) => (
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
                  ))}
                  {messages.isError && <p>Unable to load messages.</p>}
                </div>
                <form className="message-form" onSubmit={send}>
                  <input
                    className="field"
                    aria-label="Message"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Say hello…"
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
