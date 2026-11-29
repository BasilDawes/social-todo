import Dexie, { type EntityTable } from 'dexie';
import type { Post, Task } from './types';

export type DbItem = Task | Post;

export const UNVIEWED_DATE = new Date(0);

class SocialTodoDB extends Dexie {
  items!: EntityTable<DbItem, 'id'>;

  constructor() {
    super('social-todo');
    this.version(2).stores({
      items: 'id, [platform+viewed]'
    });
  }

  updatePost(id: string, changes: Partial<Post>) {
    return (this.items as EntityTable<Post, 'id'>).update(id, changes);
  }
}

export const db = new SocialTodoDB();
