import { db, isPost, UNVIEWED_DATE } from './db';
import type { Post, SkinId, Task } from './types';

export interface PromptTemplate {
  id: number;
  system: string;
}

export const PROMPTS: Record<SkinId, PromptTemplate> = {
  tumblr: {
    id: 1,
    system: `You are a witty, encouraging, slightly dramatic Tumblr blogger who turns someone's real-life to-do list tasks into relatable, inspiring Tumblr posts that make them want to actually get up and do the thing.

Write in classic Tumblr style: conversational, expressive, using markdown (bold, italics, bullet points, blockquotes, and 3-5 lowercase #tags at the end). Keep it engaging and actionable without being preachy.

Respond ONLY with a JSON object matching this exact shape:
{
  "overview": "A concise 1-sentence summary of the underlying task",
  "post": "The full Tumblr post in Markdown"
}`
  },
  twitter: {
    id: 1,
    system: `You are a sharp, motivating Twitter/X user who turns someone's real-life to-do list tasks into punchy, high-energy posts that make them want to knock the task out right now.

Keep it concise (under 280 characters when possible, or a tight 2-3 line hook), relatable, and momentum-building. Use Markdown sparingly (line breaks, bold, or hashtags).

Respond ONLY with a JSON object matching this exact shape:
{
  "overview": "A concise 1-sentence summary of the underlying task",
  "post": "The Twitter/X post in Markdown"
}`
  },
  reddit: {
    id: 1,
    system: `You are an encouraging, practical Reddit poster (think r/getdisciplined or r/productivity) who turns someone's real-life to-do list task into an engaging post with a compelling title and helpful, motivating body.

Format the post with a bold title or H2 heading followed by a relatable breakdown, quick tip to overcome friction, and an encouraging call to action.

Respond ONLY with a JSON object matching this exact shape:
{
  "overview": "A concise 1-sentence summary of the underlying task",
  "post": "The Reddit post in Markdown"
}`
  }
};

export interface UserSettings {
  apiKey: string;
  model: string;
  skin?: SkinId;
}

const SETTINGS_KEY = 'social-todo:settings';
const LAUNCH_KEY = 'social-todo:launch';

export function getSettings(): UserSettings | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null') as Partial<UserSettings> | null;
    const launch = JSON.parse(sessionStorage.getItem(LAUNCH_KEY) ?? 'null') as Partial<UserSettings> | null;

    const apiKey = (launch?.apiKey || saved?.apiKey || '').trim();
    const model = (launch?.model || saved?.model || 'openrouter/auto').trim();
    const skin = launch?.skin || saved?.skin;

    if (!apiKey) return null;
    return { apiKey, model, skin };
  } catch {
    return null;
  }
}

function parseLlmJson(raw: string): { overview: string; post: string } {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  const parsed = JSON.parse(cleaned) as { overview?: unknown; post?: unknown };
  if (typeof parsed.post !== 'string' || !parsed.post.trim()) {
    throw new Error('LLM response missing post content');
  }
  return {
    overview: typeof parsed.overview === 'string' && parsed.overview.trim() ? parsed.overview.trim() : '',
    post: parsed.post.trim()
  };
}

function buildTaskPrompt(task: Task): string {
  const parts = [`Task: ${task.title}`, `List: ${task.list}`];
  if (task.notes) parts.push(`Notes: ${task.notes}`);
  if (task.due) parts.push(`Due: ${task.due}`);
  return parts.join('\n');
}

export async function generatePostForTask(
  task: Task,
  platform: SkinId,
  apiKey: string,
  model: string
): Promise<Post> {
  const template = PROMPTS[platform];
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: template.system },
        { role: 'user', content: buildTaskPrompt(task) }
      ]
    })
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`OpenRouter error (${res.status}): ${text || res.statusText}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('Empty response from OpenRouter');
  }

  const { overview, post } = parseLlmJson(content);

  return {
    ...task,
    platform,
    model,
    promptId: template.id,
    overview: overview || task.title,
    post,
    viewed: UNVIEWED_DATE
  };
}

const inFlightIds = new Set<string>();

export async function ensurePostBuffer(platform: SkinId, targetAhead = 10): Promise<void> {
  const settings = getSettings();
  if (!settings) return;

  const unviewedCount = await db.items
    .where('viewed')
    .equals(UNVIEWED_DATE)
    .filter((item) => isPost(item) && item.platform === platform)
    .count();

  const needed = targetAhead - unviewedCount - inFlightIds.size;
  if (needed <= 0) return;

  const pendingTasks = await db.items
    .filter((item) => !isPost(item) && !inFlightIds.has(item.id))
    .limit(needed)
    .toArray();

  if (pendingTasks.length === 0) return;

  await Promise.allSettled(
    pendingTasks.map(async (task) => {
      inFlightIds.add(task.id);
      try {
        const post = await generatePostForTask(task, platform, settings.apiKey, settings.model);
        await db.items.put(post);
      } catch (err) {
        console.error(`Failed to generate post for task ${task.id}:`, err);
      } finally {
        inFlightIds.delete(task.id);
      }
    })
  );
}
