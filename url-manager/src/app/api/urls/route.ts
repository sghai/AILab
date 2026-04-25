import { NextResponse } from 'next/server';
import db from '@/lib/db';
import { CATS } from '@/lib/types';

export function GET() {
  const urls = db.prepare('SELECT * FROM urls ORDER BY created_at DESC').all();
  return NextResponse.json(urls);
}

export async function POST(req: Request) {
  const body = await req.json();
  const { name, url, category, tag, description, pinned } = body;

  if (!name?.trim()) return NextResponse.json({ error: 'Name is required' }, { status: 400 });
  if (!url?.trim())  return NextResponse.json({ error: 'URL is required' }, { status: 400 });

  try { new URL(url); } catch {
    return NextResponse.json({ error: 'Invalid URL' }, { status: 400 });
  }

  const duplicate = db.prepare('SELECT id FROM urls WHERE url = ?').get(url.trim());
  if (duplicate) return NextResponse.json({ error: 'URL already exists' }, { status: 409 });

  const id  = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const now = Date.now();
  const cat = CATS.includes(category) ? category : 'general';

  db.prepare(
    'INSERT INTO urls (id, name, url, category, tag, description, pinned, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(id, name.trim(), url.trim(), cat, tag?.trim() ?? '', description?.trim() ?? '', pinned ? 1 : 0, now, now);

  const created = db.prepare('SELECT * FROM urls WHERE id = ?').get(id);
  return NextResponse.json(created, { status: 201 });
}
