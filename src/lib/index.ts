import type { LaunchConfig } from "./types";

export const SETTINGS_KEY = 'social-todo:settings';
// Important! This should always be non-null return! Make sure it is called after SSR
export function getSettings(): LaunchConfig {
  return JSON.parse(localStorage.getItem(SETTINGS_KEY)!) as LaunchConfig;
}
