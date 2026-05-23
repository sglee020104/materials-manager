import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export type User = {
  id: string;
  username: string;
  passwordHash: string;
  name: string;
  role: 'admin' | 'employee';
  rank: string | null;
  region: string | null;
};

const USERS_FILE = path.join(process.cwd(), 'data', 'users.json');

export function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(password).digest('hex');
}

export function readUsers(): User[] {
  try {
    const raw = fs.readFileSync(USERS_FILE, 'utf-8');
    const data = JSON.parse(raw);
    return data.users as User[];
  } catch {
    return [];
  }
}

export function writeUsers(users: User[]): void {
  const dir = path.dirname(USERS_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(USERS_FILE, JSON.stringify({ users }, null, 2), 'utf-8');
}

export function findUserByUsername(username: string): User | undefined {
  return readUsers().find(u => u.username === username);
}

export function findUserById(id: string): User | undefined {
  return readUsers().find(u => u.id === id);
}

export function createUser(username: string, password: string, name: string): User | null {
  const users = readUsers();
  if (users.find(u => u.username === username)) return null; // 중복 ID
  const newUser: User = {
    id: `user-${Date.now()}`,
    username,
    passwordHash: hashPassword(password),
    name,
    role: 'employee',
    rank: '미지정',
    region: '미지정',
  };
  writeUsers([...users, newUser]);
  return newUser;
}

export function deleteUser(id: string): boolean {
  const users = readUsers();
  const filtered = users.filter(u => u.id !== id);
  if (filtered.length === users.length) return false;
  writeUsers(filtered);
  return true;
}

export function updateUser(id: string, updates: Partial<Pick<User, 'rank' | 'region' | 'name'>>): User | null {
  const users = readUsers();
  const idx = users.findIndex(u => u.id === id);
  if (idx === -1) return null;
  users[idx] = { ...users[idx], ...updates };
  writeUsers(users);
  return users[idx];
}

export function validateUser(username: string, password: string): User | null {
  const user = findUserByUsername(username);
  if (!user) return null;
  if (user.passwordHash !== hashPassword(password)) return null;
  return user;
}
