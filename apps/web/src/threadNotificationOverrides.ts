import type { ClientSettings } from "@t3tools/contracts/settings";
import * as Schema from "effect/Schema";
import {
  readLocalStorageValue,
  subscribeLocalStorageKey,
  useLocalStorage,
  writeLocalStorageValue,
} from "./hooks/useLocalStorage";
import { hasDesktopNotifications, hasNotificationSound } from "./threadNotifications";

const STORAGE_KEY = "t3code:thread-notification-overrides:v1";
const Overrides = Schema.Record(
  Schema.String,
  Schema.Struct({
    inApp: Schema.optionalKey(Schema.Boolean),
    system: Schema.optionalKey(Schema.Boolean),
    sound: Schema.optionalKey(Schema.Boolean),
  }),
);
const EMPTY_OVERRIDES: typeof Overrides.Type = {};
type Override = (typeof Overrides.Type)[string];
export type NotificationChannel = keyof Override;

export function readThreadNotificationOverrides() {
  return readLocalStorageValue(STORAGE_KEY, EMPTY_OVERRIDES, Overrides);
}

export function useHasThreadSoundOrSystemOverride() {
  const [overrides] = useLocalStorage(STORAGE_KEY, EMPTY_OVERRIDES, Overrides);
  return Object.values(overrides).some((value) => value.sound || value.system);
}

export function subscribeThreadNotificationOverrides(onChange: () => void) {
  return subscribeLocalStorageKey(STORAGE_KEY, onChange);
}

export function notificationChannels(settings: ClientSettings, override?: Override) {
  return {
    inApp: override?.inApp ?? settings.inAppNotificationsEnabled,
    system: override?.system ?? hasDesktopNotifications(settings.notificationMode),
    sound: override?.sound ?? hasNotificationSound(settings.notificationMode),
  };
}

export function updateThreadNotificationOverrides(keys: readonly string[], patch: Override | null) {
  writeLocalStorageValue(
    STORAGE_KEY,
    (previous) => {
      const next = { ...previous };
      for (const key of keys) {
        if (patch === null) delete next[key];
        else next[key] = { ...next[key], ...patch };
      }
      return next;
    },
    EMPTY_OVERRIDES,
    Overrides,
  );
}
