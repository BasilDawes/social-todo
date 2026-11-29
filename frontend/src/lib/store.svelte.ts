import { liveQuery } from "dexie";
import { page } from "$app/state";
import { db, isPost, UNVIEWED_DATE } from "./db";
import { ensurePostBuffer } from "./generator";
import type { Post, SkinId } from "./types";

const VALID_PLATFORMS = new Set<string>(["tumblr", "twitter", "reddit"]);

function isSkinId(value: string): value is SkinId {
  return VALID_PLATFORMS.has(value);
}

const platform = $derived(page.url.pathname.substring(1));

class Posts {
  #unviewedPosts = $state<Post[]>([]);

  readonly platformPosts = $derived(
    this.#unviewedPosts.filter((post) => post.platform === platform),
  );

  constructor() {
    if (typeof window !== "undefined") {
      const observable = liveQuery(() =>
        db.items
          .where("viewed")
          .equals(UNVIEWED_DATE)
          .filter(isPost)
          .toArray(),
      );

      observable.subscribe({
        next: (posts) => {
          this.#unviewedPosts = posts;
        },
        error: (err) => {
          console.error("Dexie liveQuery error:", err);
        },
      });
    }
  }

  async ensureBuffer(minUnviewed = 11) {
    if (isSkinId(platform)) {
      await ensurePostBuffer(platform, minUnviewed);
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
