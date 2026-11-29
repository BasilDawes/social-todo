import type { Post } from "./types";
import { postsManager } from "./store.svelte";

export function makeIntersectionObserver(postElement: HTMLElement, post: Post) {
  let hasBeenVisible = false;
  let marked = false;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        hasBeenVisible = true;
      } else if (hasBeenVisible && !marked) {
        marked = true;
        void postsManager.markRead(post.id);
        observer.disconnect();
      }
    });
  });

  if (postElement) {
    observer.observe(postElement);
  }

  return () => {
    observer.disconnect();
  };
}
