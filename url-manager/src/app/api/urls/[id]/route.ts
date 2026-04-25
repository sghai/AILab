import { NextResponse } from 'next/server';
import db from '@/lib/db';
import { CATS } from '@/lib/types';

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const body = await req.json();
  const { name, url, category, tag, description, pinned } = body;

  if (!name?.trim()) return NextResponse.json({ error: 'Name is required' }, { status: 400 });
  if (!url?.trim())  return NextResponse.json({ error: 'URL is required' }, { status: 400 });

  const cat = CATS.includes(category) ? category : 'general';
  const now = Date.now();

  db.prepare(
    'UPDATE urls SET name=?, url=?, category=?, tag=?, description=?, pinned=?, updated_at=? WHERE id=?'
  ).run(name.trim(), url.trim(), cat, tag?.trim() ?? '', description?.trim() ?? '', pinned ? 1 : 0, now, params.id);

  const updated = db.prepare('SELECT * FROM urls WHERE id = ?').get(params.id);
  return NextResponse.json(updated);
}

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  db.prepare('DELETE FROM urls WHERE id = ?').run(params.id);
  return NextResponse.json({ success: true });
}
