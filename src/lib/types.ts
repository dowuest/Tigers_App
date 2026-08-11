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
