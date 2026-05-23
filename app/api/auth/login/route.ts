import { NextResponse } from 'next/server';
import { validateUser } from '@/lib/users';
import { createSession } from '@/lib/session';

export async function POST(request: Request) {
  try {
    const { username, password } = await request.json();
    if (!username || !password) {
      return NextResponse.json({ error: 'ID와 비밀번호를 입력해주세요.' }, { status: 400 });
    }

    const user = validateUser(username, password);
    if (!user) {
      return NextResponse.json({ error: 'ID 또는 비밀번호가 올바르지 않습니다.' }, { status: 401 });
    }

    await createSession({
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      rank: user.rank,
      region: user.region,
    });

    return NextResponse.json({
      success: true,
      user: { id: user.id, username: user.username, name: user.name, role: user.role, rank: user.rank, region: user.region },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
