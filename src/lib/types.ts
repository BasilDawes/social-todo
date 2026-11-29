export interface Task {
  id: string;
  title: string;
  notes: string;
  due: string | null;
  list: string;
  parent: string | null;
  updated: string | null;
}

export type SkinId = 'reddit' | 'twitter' | 'tumblr';

export interface LaunchConfig {
  skin: SkinId;
  model: string;
  apiKey: string;
  excludedLists?: string[];
}

export interface Post extends Task {
  platform: SkinId;
  model: string;
  // Prompt version used to generate
  promptId: number;
  // Contents of post
  post: string;
  // Date(0) when unviewed
  viewed: Date;
  // Positive for good interaction (like, repost), negative for bad interaction (dislike), empty for no interaction. The magnitude depends on the platform
  interaction?: number;
}

// Map id to Post
export type PostsData = Record<string, Post>;

export interface PostProps {
  post: Post;
}
