export type SiteInfo = {
  name: string;
  version: string;
  api: number;
  site_name: string;
  site_url: string;
  connect_url: string;
};

/** The connected site. `base` + `pretty` say how to reach its REST API. */
export type Site = {
  base: string;
  pretty: boolean;
  name: string;
  url: string;
};

export type SiteUser = {
  id: number;
  name: string;
  can_create: boolean;
};

export type TokenResponse = {
  token: string;
  user: SiteUser;
};

export type RoundStatus = 'new' | 'live' | 'finished';

/** Times are unix milliseconds. */
export type RoundInfo = {
  id: number;
  event_id: number;
  name: string;
  status: RoundStatus;
  starts_at: number | null;
  games: number;
};

export type TournamentInfo = {
  id: number;
  name: string;
  description: string;
  url: string;
  published: boolean;
  organiser: string;
  /** minutes */
  delay: number;
  created_at: number;
};

export type Tournament = TournamentInfo & { rounds: RoundInfo[] };

export type RoundWithTournament = RoundInfo & { event: TournamentInfo };

export type TournamentPage = {
  events: TournamentInfo[];
  page: number;
  pages: number;
  total: number;
  can_create: boolean;
};

export type PgnTags = Record<string, string>;

export type PushResponse = {
  games: { tags: PgnTags; moves: number; error: string | null }[];
};

export type DeepLink = {
  scheme: string;
  path: string;
};

export type AvailableUpdate = {
  currentVersion: string;
  version: string;
};
