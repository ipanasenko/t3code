import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import {
  readLocalStorageValue,
  subscribeLocalStorageKey,
  useLocalStorage,
  writeLocalStorageValue,
} from "./hooks/useLocalStorage";

const STORAGE_KEY = "t3code:thread-mutes:v1";
const MAX_DATE_MS = 8_640_000_000_000_000;
const ThreadMutes = Schema.Record(
  Schema.String,
  Schema.Union([
    Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: MAX_DATE_MS })),
    Schema.Literal("forever"),
  ]).pipe(Schema.catchDecoding(() => Effect.succeedNone)),
);
const EMPTY_MUTES: typeof ThreadMutes.Type = {};
export type ThreadMute = (typeof ThreadMutes.Type)[string];

export function readThreadMutes() {
  return readLocalStorageValue(STORAGE_KEY, EMPTY_MUTES, ThreadMutes);
}

export function useThreadMutes() {
  return useLocalStorage(STORAGE_KEY, EMPTY_MUTES, ThreadMutes)[0];
}

export function subscribeThreadMutes(onChange: () => void) {
  return subscribeLocalStorageKey(STORAGE_KEY, onChange);
}

export function isThreadMuted(mute: ThreadMute | undefined, now: number) {
  return mute === "forever" || (mute !== undefined && mute > now);
}

export function setThreadMute(keys: readonly string[], mute: ThreadMute | null) {
  const now = Date.now();
  writeLocalStorageValue(
    STORAGE_KEY,
    (previous) => {
      const next = Object.fromEntries(
        Object.entries(previous).filter(([, value]) => isThreadMuted(value, now)),
      );
      for (const key of keys) {
        if (mute === null) delete next[key];
        else next[key] = mute;
      }
      return next;
    },
    EMPTY_MUTES,
    ThreadMutes,
  );
}
