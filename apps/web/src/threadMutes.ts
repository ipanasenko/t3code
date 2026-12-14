import * as Schema from "effect/Schema";
import {
  readLocalStorageValue,
  subscribeLocalStorageKey,
  useLocalStorage,
  writeLocalStorageValue,
} from "./hooks/useLocalStorage";

const STORAGE_KEY = "t3code:thread-mutes:v1";
const ThreadMutes = Schema.Record(
  Schema.String,
  Schema.Union([Schema.Finite, Schema.Literal("forever")]),
);
export type ThreadMute = (typeof ThreadMutes.Type)[string];

export function readThreadMutes() {
  return readLocalStorageValue(STORAGE_KEY, {}, ThreadMutes);
}

export function useThreadMutes() {
  return useLocalStorage(STORAGE_KEY, {}, ThreadMutes)[0];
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
    {},
    ThreadMutes,
  );
}
