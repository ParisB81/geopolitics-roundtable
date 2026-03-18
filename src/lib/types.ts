export interface Message {
  id: string;
  agentId: string;
  text: string;
  timestamp: string;
  type: 'message' | 'synthesis' | 'system' | 'poll' | 'dm';
  pollResults?: PollResult[];
}

export interface PollResult {
  agentId: string;
  answer: string;
}

export type ActionMode = 'ask' | 'dm' | 'poll' | 'pause' | 'export' | 'newtopic' | null;
