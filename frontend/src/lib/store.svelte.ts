import type { PostsData } from "./types";
import { page } from "$app/state";
import { base } from "$app/paths";

const platform = $derived(page.url.pathname.substring(1));

class Posts {
  // TODO: init from Dexie
  allPosts: PostsData;

  readonly platformPosts = $derived(
    Object.values(this.allPosts).filter(
      (post) => post.platform === platform && !post.viewed,
    ),
  );

  constructor() {
  }

  markRead(id: string) {
    this.allPosts[id].viewed = new Date();
    // TODO: save to Dexie
  }
}

export const postsManager = new Posts();
