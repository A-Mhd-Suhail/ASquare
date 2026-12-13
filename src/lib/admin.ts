/** What the admin page shows. */
export interface AdminReport { kind: 'post' | 'comment' | 'chat'; username: string; id: string; text: string; reports: number; hidden: boolean }
export interface AdminOverview { members: { username: string; score: number; posts: number; suspended: boolean }[]; reports: AdminReport[]; chats: number }
