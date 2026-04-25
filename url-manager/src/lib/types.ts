export interface UrlEntry {
  id: string;
  name: string;
  url: string;
  category: string;
  tag: string;
  description: string;
  pinned: number;
  created_at: number;
  updated_at: number;
}

export interface UrlPayload {
  name: string;
  url: string;
  category: string;
  tag: string;
  description: string;
  pinned: boolean;
}

export const CATS = ['general', 'work', 'social', 'tools', 'reference', 'media', 'other'] as const;
export type Category = typeof CATS[number];

export const CAT_LABELS: Record<string, string> = {
  general: 'General',
  work: 'Work',
  social: 'Social',
  tools: 'Tools',
  reference: 'Reference',
  media: 'Media',
  other: 'Other',
};
