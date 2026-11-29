import { liveQuery } from "dexie";
import { page } from "$app/state";
import { db, UNVIEWED_DATE } from "./db";
import { ensurePostBuffer } from "./generator";
import type { Post, SkinId } from "./types";
import { getSettings } from "$lib";
import { browser } from "$app/environment";
import { base } from "$app/paths";

const VALID_PLATFORMS = new Set<string>(["tumblr", "twitter", "reddit"]);

function isSkinId(value: string): value is SkinId {
  return VALID_PLATFORMS.has(value);
}

let platform = $state('');

class Posts {
  #unviewedPosts = $state<Post[]>([]);
  #excludedLists = $state(new Set([] as string[]));

  readonly platformPosts = $derived(this.#unviewedPosts);

  syncSettings() {
    this.#excludedLists = new Set(getSettings()?.excludedLists ?? []);
  }

  constructor() {
    if (browser) {
      const observable = liveQuery(() =>
        db.items
          .where("[platform+viewed]")
          .equals([platform, UNVIEWED_DATE])
          .filter(post => !this.#excludedLists.has(post.list))
          .toArray(),
      );

      observable.subscribe({
        next: (posts) => {
          this.#unviewedPosts = posts as Post[];
        },
        error: (err) => {
          console.error("Dexie liveQuery error:", err);
        },
      });
    }
  }

  async ensureBuffer(minUnviewed = 11) {
    platform = location.pathname.replace(base, "").substring(1);
    this.syncSettings();
    if (isSkinId(platform)) {
      await ensurePostBuffer(platform, minUnviewed);
    } else {
      throw "Invalid skin " + platform;
    }
  }

  async markRead(id: string) {
    await db.updatePost(id, { viewed: new Date() });
    void this.ensureBuffer();
  }

  async interact(id: string, value: number) {
    await db.updatePost(id, { interaction: value });
  }
}

export const postsManager = new Posts();