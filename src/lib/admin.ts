/** What the admin page shows. */
import type { Application } from './institution';
import type { ScoutAccount } from './talent';
export interface AdminReport { kind: 'post' | 'comment' | 'chat'; username: string; id: string; text: string; reports: number; hidden: boolean }
export interface AdminOverview { members: { username: string; score: number; posts: number; suspended: boolean }[]; reports: AdminReport[]; chats: number; scouts: ScoutAccount[]; institutions?: Application[]; canApprove?: boolean }
