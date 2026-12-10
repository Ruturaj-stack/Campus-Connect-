import { Fragment, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { MapPin } from "lucide-react";
import { listingIdsIn, type ChatListing, type ChatMessageData } from "./chat-types";

const INLINE = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)|\/properties\/[0-9a-fA-F-]{36})/g;

function safeHref(href: string): string | null {
  if (href.startsWith("/")) return href.startsWith("//") ? null : href;
  try {
    const url = new URL(href);
    return url.protocol === "https:" || url.protocol === "http:" ? href : null;
  } catch {
    return null;
  }
}

function renderInline(text: string, prefix: string): ReactNode[] {
  return text
    .split(INLINE)
    .filter(Boolean)
    .map((part, index) => {
      const key = `${prefix}${index}`;
      if (part.startsWith("**") && part.endsWith("**")) {
        return <strong key={key}>{part.slice(2, -2)}</strong>;
      }
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
      if (link) {
        const label = link[1] ?? "";
        const href = safeHref(link[2] ?? "");
        if (!href) return <Fragment key={key}>{label}</Fragment>;
        const external = /^https?:\/\//i.test(href);
        return (
          <a
            key={key}
            href={href}
            className="font-semibold text-[var(--primary-strong)] underline underline-offset-2 hover:opacity-80"
            {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          >
            {label}
          </a>
        );
      }
      if (part.startsWith("/properties/")) {
        return (
          <a
            key={key}
            href={part}
            className="font-semibold text-[var(--primary-strong)] underline underline-offset-2 hover:opacity-80"
          >
            View listing
          </a>
        );
      }
      return <Fragment key={key}>{part}</Fragment>;
    });
}

function Markdown({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let list: { type: "ul" | "ol"; items: string[] } | null = null;

  function flushList() {
    if (!list) return;
    const current = list;
    list = null;
    const items = current.items.map((item, index) => (
      <li key={`item-${index}`}>{renderInline(item, `item-${index}-`)}</li>
    ));
    blocks.push(
      current.type === "ul" ? (
        <ul key={`list-${blocks.length}`} className="my-1 list-disc space-y-0.5 pl-4">
          {items}
        </ul>
      ) : (
        <ol key={`list-${blocks.length}`} className="my-1 list-decimal space-y-0.5 pl-4">
          {items}
        </ol>
      ),
    );
  }

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) {
      flushList();
      continue;
    }
    const bullet = /^[-*•]\s+(.*)$/.exec(line);
    const numbered = /^\d+[.)]\s+(.*)$/.exec(line);
    if (bullet || numbered) {
      const type = bullet ? "ul" : "ol";
      if (!list || list.type !== type) {
        flushList();
        list = { type, items: [] };
      }
      list.items.push((bullet ?? numbered)?.[1] ?? "");
      continue;
    }
    flushList();
    const heading = /^#{1,3}\s+(.*)$/.exec(line);
    if (heading) {
      blocks.push(
        <p key={`heading-${blocks.length}`} className="font-bold">
          {renderInline(heading[1] ?? "", `heading-${blocks.length}-`)}
        </p>,
      );
      continue;
    }
    blocks.push(
      <p key={`line-${blocks.length}`} className="text-sm leading-relaxed">
        {renderInline(line, `line-${blocks.length}-`)}
      </p>,
    );
  }
  flushList();

  return <div className="space-y-1.5 [&>p]:m-0">{blocks}</div>;
}

function ListingCards({ ids, listings }: { ids: string[]; listings: Record<string, ChatListing> }) {
  const cards = ids.map((id) => {
    const listing = listings[id] ?? listings[id.toLowerCase()];
    if (!listing) return null;
    return (
      <Link
        key={id}
        to="/properties/$id"
        params={{ id }}
        className="flex items-center justify-between gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--card)] px-3 py-2 transition-colors hover:border-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
      >
        <span className="min-w-0">
          <span className="block truncate text-[12px] font-bold text-[var(--foreground)]">
            {listing.title}
          </span>
          <span className="mt-0.5 flex items-center gap-1 text-[11px] text-[var(--muted-foreground)]">
            <MapPin size={10} aria-hidden="true" />
            <span className="truncate">{listing.area}</span>
          </span>
        </span>
        <span className="shrink-0 text-[12px] font-bold text-[var(--primary-strong)]">
          ₹{listing.price.toLocaleString("en-IN")}
        </span>
      </Link>
    );
  });

  if (!cards.some(Boolean)) return null;
  return <div className="mt-2 space-y-1.5">{cards}</div>;
}

export function ChatMessage({
  message,
  listings,
}: {
  message: ChatMessageData;
  listings: Record<string, ChatListing>;
}) {
  const isUser = message.role === "user";
  const ids = isUser ? [] : listingIdsIn(message.content);

  return (
    <div className={isUser ? "ml-auto max-w-[85%]" : "max-w-[88%]"}>
      {/* Colour comes from unlayered global classes: the app's `p { color: ... }`
          rule is unlayered, so Tailwind `text-*` utilities (in @layer utilities)
          can never win against it. See the CampusBot block in src/styles.css. */}
      <div className={isUser ? "chat-bubble-user" : "chat-bubble-bot"}>
        {isUser ? (
          <p className="m-0 whitespace-pre-wrap break-words">{message.content}</p>
        ) : (
          <Markdown text={message.content} />
        )}
      </div>
      {isUser ? null : <ListingCards ids={ids} listings={listings} />}
    </div>
  );
}

export function TypingIndicator() {
  return (
    <div className="chat-bubble-bot flex w-fit items-center gap-1" role="status" aria-live="polite">
      <span className="sr-only">CampusBot is typing</span>
      {[0, 1, 2].map((index) => (
        <span
          key={index}
          aria-hidden="true"
          className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--muted-foreground)]"
          style={{ animationDelay: `${index * 120}ms` }}
        />
      ))}
    </div>
  );
}
