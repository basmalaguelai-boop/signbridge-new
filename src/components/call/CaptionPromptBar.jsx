import { useEffect, useRef, useState } from "react";
import { ArrowUp, Plus, X } from "lucide-react";

const TYPE_MS = 55;
const ERASE_MS = 28;

export default function CaptionPromptBar({
  onSend,
  placeholder = "Ask what a caption means…",
  allowFiles = true,
  label = "Message the caption assistant",
}) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState([]);
  const [typed, setTyped] = useState(placeholder);
  const [focused, setFocused] = useState(false);
  const areaRef = useRef(null);
  const fileRef = useRef(null);
  const timer = useRef(null);

  // Typewriter placeholder: types, pauses, erases, loops — paused as soon as the box is in use.
  useEffect(() => {
    if (focused || text) return undefined;
    let pos = 0;
    let erasing = false;
    const tick = () => {
      pos += erasing ? -1 : 1;
      setTyped(placeholder.slice(0, pos));
      if (!erasing && pos >= placeholder.length) {
        erasing = true;
        timer.current = setTimeout(tick, 2000);
        return;
      }
      if (erasing && pos <= 0) {
        erasing = false;
        timer.current = setTimeout(tick, 600);
        return;
      }
      timer.current = setTimeout(tick, erasing ? ERASE_MS : TYPE_MS);
    };
    timer.current = setTimeout(tick, 900);
    return () => clearTimeout(timer.current);
  }, [focused, text, placeholder]);

  useEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    area.style.height = "auto";
    area.style.height = `${Math.min(area.scrollHeight, 132)}px`;
  }, [text]);

  const submit = () => {
    if (!text.trim() && files.length === 0) return;
    const payload = { text: text.trim(), files };
    setText("");
    setFiles([]);
    onSend(payload);
  };

  const addFiles = (event) => {
    const picked = Array.from(event.target.files || []);
    if (picked.length > 0) setFiles((previous) => [...previous, ...picked].slice(0, 4));
    event.target.value = "";
  };

  return (
    <div className="relative">
      {files.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2">
          {files.map((file, index) => (
            <span
              key={`${file.name}-${index}`}
              className="flex items-center gap-1.5 rounded-full bg-secondary py-1 pl-3 pr-1 text-xs text-foreground"
            >
              <span className="max-w-[160px] truncate">{file.name}</span>
              <button
                type="button"
                aria-label={`Remove ${file.name}`}
                onClick={() => setFiles((previous) => previous.filter((_, i) => i !== index))}
                className="grid h-5 w-5 place-items-center rounded-full bg-white/10 text-muted-foreground transition-colors hover:text-foreground"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="rounded-[26px] bg-gradient-to-br from-primary/70 via-border to-sign/50 p-px">
        <div className="rounded-[25px] bg-secondary/60 px-4 pb-3 pt-3.5 backdrop-blur-sm">
          <textarea
            ref={areaRef}
            rows={1}
            value={text}
            aria-label={label}
            onChange={(event) => setText(event.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                submit();
              }
            }}
            placeholder={focused ? "" : typed}
            className="w-full resize-none border-0 bg-transparent p-0 text-sm leading-relaxed text-foreground outline-none placeholder:text-muted-foreground/60"
          />

          <div className="mt-3 flex items-end justify-between">
            {allowFiles && (
              <>
                <input
                  ref={fileRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={addFiles}
                  aria-hidden="true"
                  tabIndex={-1}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  aria-label="Add attachment"
                  className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:text-foreground active:scale-90"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={submit}
              aria-label="Send"
              className="ml-auto grid h-9 w-9 place-items-center rounded-full border border-primary/40 bg-primary text-primary-foreground shadow-[0_6px_18px_-8px_rgba(168,107,240,.9)] transition-transform hover:scale-95 active:scale-90"
            >
              <ArrowUp className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}