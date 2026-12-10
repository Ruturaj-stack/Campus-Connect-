import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Mic, MicOff, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { CHAT_MAX_CHARS } from "./chat-types";

const LANGUAGES = [
  { code: "en-IN", label: "English" },
  { code: "hi-IN", label: "हिंदी" },
  { code: "mr-IN", label: "मराठी" },
] as const;

const joinText = (a: string, b: string) => [a.trim(), b.trim()].filter(Boolean).join(" ");

function speechConstructor(): CcSpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
}

export function ChatInput({
  value,
  onChange,
  onSend,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  onSend: (value: string) => void;
  disabled: boolean;
}) {
  const [supported] = useState(() => Boolean(speechConstructor()));
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [language, setLanguage] = useState("en-IN");
  const [voiceError, setVoiceError] = useState("");
  const recognitionRef = useRef<CcSpeechRecognition | null>(null);
  const finalTextRef = useRef("");
  const formRef = useRef<HTMLFormElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // BUG 2: this used to be joinText(value, interim), which trims both sides on
  // every keystroke. Since `display` is the textarea's controlled value, a space
  // typed at the end of the draft was removed before the next character arrived
  // ("How are you" -> "Howareyou"). Keep the raw draft intact and only trim in
  // submit(), never while typing.
  const display = interim ? `${value}${value && !/\s$/.test(value) ? " " : ""}${interim}` : value;
  const languageLabel = LANGUAGES.find((item) => item.code === language)?.label ?? "English";

  useEffect(() => {
    return () => {
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      if (!recognition) return;
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      recognition.abort();
    };
  }, []);

  function stopListening() {
    recognitionRef.current?.stop();
  }

  function toggleListening() {
    if (!supported) return;
    if (listening) {
      stopListening();
      return;
    }
    const Recognition = speechConstructor();
    if (!Recognition) return;

    const recognition = new Recognition();
    recognition.lang = language;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    finalTextRef.current = value.trim();
    setVoiceError("");
    setInterim("");

    recognition.onresult = (event) => {
      let finalText = finalTextRef.current;
      let liveText = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const alternative = result?.[0];
        if (!result || !alternative) continue;
        if (result.isFinal) finalText = joinText(finalText, alternative.transcript);
        else liveText = joinText(liveText, alternative.transcript);
      }
      finalTextRef.current = finalText;
      setInterim(liveText);
      if (finalText !== value) onChange(finalText);
    };

    recognition.onerror = (event) => {
      if (event.error === "aborted") return;
      setVoiceError(
        event.error === "not-allowed" || event.error === "service-not-allowed"
          ? "Microphone permission was denied. Allow mic access in your browser and try again."
          : "Voice input stopped. You can type your message instead.",
      );
      setListening(false);
    };

    recognition.onend = () => {
      setListening(false);
      setInterim("");
    };

    try {
      recognition.start();
      recognitionRef.current = recognition;
      setListening(true);
    } catch {
      setVoiceError("Voice input couldn't start. Please try again.");
    }
  }

  function changeLanguage(next: string) {
    setLanguage(next);
    if (listening) stopListening();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    const text = joinText(value, interim).slice(0, CHAT_MAX_CHARS);
    if (!text) return;
    if (listening) stopListening();
    setInterim("");
    onSend(text);
    textareaRef.current?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      formRef.current?.requestSubmit();
    }
  }

  const micLabel = supported
    ? listening
      ? "Stop voice input"
      : `Start voice input in ${languageLabel}`
    : "Voice input is not supported in this browser";

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      className="border-t border-[var(--border)] bg-[var(--card)] px-3 pb-3 pt-2.5"
    >
      <div className="flex items-end gap-2">
        <label className="sr-only" htmlFor="campusbot-input">
          Message CampusBot
        </label>
        <textarea
          id="campusbot-input"
          ref={textareaRef}
          rows={1}
          value={display}
          maxLength={CHAT_MAX_CHARS}
          onChange={(event) => {
            onChange(event.target.value);
            setInterim("");
          }}
          onKeyDown={onKeyDown}
          placeholder="Ask about rooms, rent or roommates..."
          autoComplete="off"
          className="field max-h-28 min-h-[44px] flex-1 resize-none py-2.5"
        />
        <Button
          type="submit"
          size="icon"
          aria-label="Send message"
          disabled={disabled || !display.trim()}
          className="h-11 w-11 shrink-0 rounded-[12px]"
        >
          <Send aria-hidden="true" />
        </Button>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <TooltipProvider delayDuration={200}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={toggleListening}
                  aria-disabled={!supported}
                  aria-label={micLabel}
                  aria-pressed={listening}
                  title={micLabel}
                  className="relative grid h-8 w-8 place-items-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)] transition-colors hover:border-[var(--primary)] hover:text-[var(--primary-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
                >
                  {supported ? (
                    <Mic size={15} aria-hidden="true" />
                  ) : (
                    <MicOff size={15} aria-hidden="true" />
                  )}
                  {listening ? (
                    <span
                      aria-hidden="true"
                      className="absolute -right-0.5 -top-0.5 h-2 w-2 animate-pulse rounded-full bg-[var(--accent)]"
                    />
                  ) : null}
                </button>
              </TooltipTrigger>
              <TooltipContent side="top">{micLabel}</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <label className="sr-only" htmlFor="campusbot-language">
            Voice input language
          </label>
          <select
            id="campusbot-language"
            value={language}
            onChange={(event) => changeLanguage(event.target.value)}
            aria-label="Voice input language"
            className="h-8 max-w-24 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-1.5 text-[11px] font-semibold text-[var(--muted-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          >
            {LANGUAGES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.label}
              </option>
            ))}
          </select>
          {listening ? (
            <span className="truncate text-[11px] font-semibold text-[var(--primary-strong)]">
              Listening...
            </span>
          ) : null}
        </div>
        <span
          className={
            display.length > CHAT_MAX_CHARS
              ? "text-[11px] text-[var(--destructive)]"
              : "text-[11px] text-[var(--muted-foreground)]"
          }
        >
          {display.length}/{CHAT_MAX_CHARS}
        </span>
      </div>

      {voiceError ? (
        <p role="status" className="mt-1.5 text-[11px] leading-snug text-[var(--destructive)]">
          {voiceError}
        </p>
      ) : null}
    </form>
  );
}
