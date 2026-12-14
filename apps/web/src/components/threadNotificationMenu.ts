import type { ContextMenuItem } from "@t3tools/contracts";
import { msg } from "gt-react";
import { getClientSettings } from "../hooks/useSettings";
import { m, type MessageResolver } from "../i18n/messages";
import { isThreadMuted, readThreadMutes, setThreadMute } from "../threadMutes";
import {
  type NotificationChannel,
  notificationChannels,
  readThreadNotificationOverrides,
  updateThreadNotificationOverrides,
} from "../threadNotificationOverrides";
import { requestSystemNotifications, unlockNotificationAudio } from "../threadNotifications";
import { formatShortTimestamp } from "../timestampFormat";
import { toastManager } from "./ui/toast";

const CHANNELS = [
  { key: "inApp", label: msg("In-app notifications") },
  { key: "system", label: msg("System notifications") },
  { key: "sound", label: msg({ context: "notification sound setting" })`Sound` },
] as const;

export type NotificationMenuId =
  | "notifications"
  | "notifications:unmute"
  | "notifications:forever"
  | "notifications:hour"
  | "notifications:tomorrow"
  | "notifications:reset"
  | `notifications:${NotificationChannel}`;

function tomorrowMorning() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(9, 0, 0, 0);
  return date;
}

export function readThreadNotificationMenu(keys: readonly string[], resolve: MessageResolver = m) {
  const settings = getClientSettings();
  const overrides = readThreadNotificationOverrides();
  const mutes = readThreadMutes();
  const now = Date.now();
  const muted = keys.filter((key) => isThreadMuted(mutes[key], now));
  const targets =
    muted.length === keys.length ? keys : keys.filter((key) => !isThreadMuted(mutes[key], now));
  const channels = keys.map((key) => notificationChannels(settings, overrides[key]));
  const children: ContextMenuItem<NotificationMenuId>[] = [];
  if (muted.length > 0) {
    children.push({
      id: "notifications:unmute",
      label:
        keys.length === 1
          ? resolve(msg("Unmute notifications"))
          : resolve(msg`Unmute notifications (${{ count: muted.length }})`),
    });
  }
  children.push(
    { id: "notifications:forever", label: resolve(msg("Mute indefinitely")) },
    { id: "notifications:hour", label: resolve(msg("Mute for 1 hour")) },
    {
      id: "notifications:tomorrow",
      label: resolve(msg("Mute until tomorrow")),
      detail: formatShortTimestamp(tomorrowMorning().toISOString(), settings.timestampFormat),
    },
  );
  for (const { key, label } of CHANNELS) {
    const checked = channels.every((value) => value[key]);
    const first = overrides[keys[0]!]?.[key];
    const mixed = keys.some((id) => overrides[id]?.[key] !== first);
    children.push({
      id: `notifications:${key}`,
      label: resolve(label),
      checked,
      separatorBefore: key === "inApp",
      detail: mixed
        ? resolve(msg("Mixed"))
        : first === undefined
          ? resolve(msg("Global"))
          : resolve(msg("Custom")),
    });
  }
  children.push({
    id: "notifications:reset",
    label: resolve(msg("Use global settings")),
    disabled: keys.every((key) => !overrides[key]),
    separatorBefore: true,
  });
  const item: ContextMenuItem<NotificationMenuId> = {
    id: "notifications",
    label:
      keys.length === 1
        ? resolve(msg("Notifications"))
        : resolve(msg`Notifications (${{ count: keys.length }})`),
    children,
  };
  return {
    item,
    async run(action: string) {
      switch (action) {
        case "notifications:unmute":
          setThreadMute(muted, null);
          return;
        case "notifications:forever":
          setThreadMute(targets, "forever");
          return;
        case "notifications:hour":
          setThreadMute(targets, Date.now() + 3_600_000);
          return;
        case "notifications:tomorrow":
          setThreadMute(targets, tomorrowMorning().getTime());
          return;
        case "notifications:reset":
          updateThreadNotificationOverrides(keys, null);
          return;
      }
      const channel = CHANNELS.find(({ key }) => action === `notifications:${key}`);
      if (!channel) return;
      const enabled = !channels.every((value) => value[channel.key]);
      if (enabled && channel.key === "sound") unlockNotificationAudio();
      if (enabled && channel.key === "system") {
        const error = await requestSystemNotifications();
        if (error) {
          toastManager.add({ type: "error", title: error });
          return;
        }
      }
      updateThreadNotificationOverrides(keys, { [channel.key]: enabled });
    },
  };
}
