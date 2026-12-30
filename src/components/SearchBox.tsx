'use client';

import { type KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from 'react';
import { faDigits } from './fa';
import { suggest } from './suggest';

type SpeechRec = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

function getRecognition(): SpeechRec | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

export function SearchBox({
  initial,
  busy,
  onSearch,
}: {
  initial: string;
  busy: boolean;
  onSearch: (q: string) => void;
}) {
  const [value, setValue] = useState(initial);
  const [listening, setListening] = useState(false);
  const [canListen, setCanListen] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const recRef = useRef<SpeechRec | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const optId = (i: number) => `${listId}-opt-${i}`;

  const items = useMemo(() => (open ? suggest(value, 6) : []), [open, value]);
  const expanded = open && items.length > 0;

  useEffect(() => {
    setValue(initial);
    setOpen(false);
  }, [initial]);
  useEffect(() => setActive(-1), [value]);
  useEffect(() => setCanListen(getRecognition() !== null), []);

  function submit(q: string) {
    const t = q.trim();
    if (!t) {
      inputRef.current?.focus();
      return;
    }
    setOpen(false);
    setActive(-1);
    onSearch(t);
  }

  function pick(label: string) {
    setValue(label);
    submit(label);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) setOpen(true);
      if (items.length) setActive((a) => (a + 1) % items.length);
    } else if (e.key === 'ArrowUp') {
      if (!expanded) return;
      e.preventDefault();
      setActive((a) => (a <= 0 ? items.length - 1 : a - 1));
    } else if (e.key === 'Enter') {
      if (expanded && active >= 0) {
        e.preventDefault();
        pick(items[active]);
      }
    } else if (e.key === 'Escape') {
      if (expanded) {
        e.preventDefault();
        setOpen(false);
        setActive(-1);
      }
    }
  }

  function toggleVoice() {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const rec = getRecognition();
    if (!rec) return;
    rec.lang = 'fa-IR';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      const text = e.results[0]?.[0]?.transcript ?? '';
      if (text) {
        setValue(text);
        submit(text);
      }
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  }

  return (
    <form
      className="search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        submit(value);
      }}
    >
      <label htmlFor="q" className="search__label">
        اسم کالا را بنویسید
      </label>
      <div className="search__row">
        <div className="search__field">
          <input
            ref={inputRef}
            id="q"
            name="q"
            type="search"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            role="combobox"
            aria-expanded={expanded}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={expanded && active >= 0 ? optId(active) : undefined}
            dir="auto"
            className="search__input"
            placeholder="مثلاً گوشی سامسونگ A55"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setOpen(true);
            }}
            onKeyDown={onKeyDown}
            onBlur={() => setOpen(false)}
          />
          {canListen && (
            <button
              type="button"
              className={`search__mic${listening ? ' is-on' : ''}`}
              onClick={toggleVoice}
              aria-pressed={listening}
              aria-label={listening ? 'توقف گفتن' : 'با صدا بگویید'}
              title={listening ? 'در حال شنیدن…' : 'با صدا بگویید'}
            >
              <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
                <path fill="currentColor" d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-6a3.5 3.5 0 1 0-7 0v6A3.5 3.5 0 0 0 12 15Zm6-3.5a1 1 0 1 0-2 0 4 4 0 0 1-8 0 1 1 0 1 0-2 0 6 6 0 0 0 5 5.91V20H8.5a1 1 0 1 0 0 2h7a1 1 0 1 0 0-2H13v-2.59A6 6 0 0 0 18 11.5Z" />
              </svg>
            </button>
          )}
        </div>
        <button type="submit" className="search__btn" disabled={busy}>
          {busy ? 'در حال جستجو…' : 'پیدا کن'}
        </button>
      </div>
      <ul id={listId} role="listbox" aria-label="پیشنهادها" className="ac" hidden={!expanded}>
        {items.map((label, i) => (
          <li
            key={label}
            id={optId(i)}
            role="option"
            aria-selected={i === active}
            className={`ac__opt${i === active ? ' is-active' : ''}`}
            // mousedown, not click: keeps focus in the input so blur doesn't close the list first
            onMouseDown={(e) => {
              e.preventDefault();
              pick(label);
            }}
            onMouseMove={() => setActive(i)}
          >
            <svg className="ac__icon" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
              <path d="m15.5 15.5 5 5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
            <bdi className="ac__text">{label}</bdi>
          </li>
        ))}
      </ul>
      <p className="sr-only" aria-live="polite">
        {expanded ? `${faDigits(items.length)} پیشنهاد. با کلیدهای بالا و پایین انتخاب کنید.` : ''}
      </p>
      {listening && (
        <p className="search__hint" role="status">
          گوش می‌دهم… اسم کالا را بگویید.
        </p>
      )}
    </form>
  );
}
