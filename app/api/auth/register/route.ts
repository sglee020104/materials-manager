import { NextResponse } from 'next/server';
import { createUser } from '@/lib/users';
import { createSession } from '@/lib/session';

export async function POST(request: Request) {
  try {
    const { username, password, name } = await request.json();
    if (!username || !password || !name) {
      return NextResponse.json({ error: '모든 항목을 입력해주세요.' }, { status: 400 });
    }
    if (username.length < 4) {
      return NextResponse.json({ error: 'ID는 4자 이상이어야 합니다.' }, { status: 400 });
    }
    if (password.length < 4) {
      return NextResponse.json({ error: '비밀번호는 4자 이상이어야 합니다.' }, { status: 400 });
    }

    const user = createUser(username, password, name);
    if (!user) {
      return NextResponse.json({ error: '이미 사용 중인 아이디입니다.' }, { status: 409 });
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
