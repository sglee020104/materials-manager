import { NextResponse } from 'next/server';
import { readUsers } from '@/lib/users';
import { getSession } from '@/lib/session';

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const users = readUsers().filter(u => u.role !== 'admin');
  return NextResponse.json({ users });
}
