export interface HolderInfo {
  id: string;
  name: string;
  color: string;
  emoji: string;
}

export interface Game {
  id: string;
  game_no: number | null;
  starts_at: string;
  opponent: string;
  is_playoff: boolean;
  holder_user_id: string | null;
  holder_since: string | null;
  reminder_sent: boolean;
  holder: HolderInfo | null;
}

export interface Availability {
  id: string;
  game_id: string;
  user_id: string;
  status: 'unavailable' | 'available';
  source: 'manual' | 'absence';
  reason: string | null;
  absence_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Absence {
  id: string;
  user_id: string;
  from_date: string;
  to_date: string;
  reason: string | null;
  created_at: string;
}
