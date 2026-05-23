import { NextResponse } from 'next/server';
import { deleteUser } from '@/lib/users';
import { getSession, deleteSession } from '@/lib/session';

export async function DELETE() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  
  if (session.role === 'admin') {
    return NextResponse.json({ error: '관리자 계정은 탈퇴할 수 없습니다.' }, { status: 403 });
  }

  const success = deleteUser(session.id);
  if (!success) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  await deleteSession();
  return NextResponse.json({ success: true });
}
