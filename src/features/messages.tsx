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
        });
  }, [cid, user, messages.dataUpdatedAt]);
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
  }
  return (
    <>
      <div className="mb-5">
        <span className="eyebrow">Private & secure</span>
        <h2 className="section-title">Your conversations.</h2>
        <p className="text-sm text-muted-foreground">
          Chat with accepted roommates and owners. Your contact details stay yours until you share
          them.
        </p>
      </div>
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
              <p className="text-sm text-muted-foreground">
                Select a conversation to see messages.
              </p>
            ) : (
              <>
                <div className="chat-messages">
                  {messages.isPending ? (
                    <p className="text-sm text-muted-foreground">Loading messages…</p>
                  ) : null}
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
