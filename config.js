// Tuning, palette, teams and pitch geometry for Ember Cup, a 2D arcade
// soccer match: Ember Foxes (home, attacking right) vs Tide Rovers (away).
// Everything here is original: invented teams, colours and stadium.

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const STEP = 1 / 60;

// The pitch sits under the scoreboard, with stands around it.
export const PITCH = { x: 70, y: 112, w: 1140, h: 618 };
export const GOAL_HALF = 72; // goal-mouth half height
export const GOAL_DEPTH = 26; // how far the net sticks out past the line

export const MATCH_SECONDS = 180; // one 3:00 match, clock counts down
export const CELEBRATE_SECONDS = 3.5; // goal celebration before kickoff

export const PLAYER_R = 13;
export const BALL_R = 8;
export const WALK_SPEED = 178;
export const SPRINT_SPEED = 258;
export const DRIBBLE_FACTOR = 0.86; // carrying the ball slows a player
export const PASS_SPEED = 430;
export const SHOT_SPEED = 660;
export const BALL_FRICTION = 0.55; // per-second velocity decay while rolling
export const BALL_GRAVITY = 900; // px/s^2 pulling a lifted ball back down

export const STAMINA_MAX = 100;
export const SPRINT_DRAIN = 30; // stamina per second while sprinting
export const STAMINA_REGEN = 14; // stamina per second while not sprinting

export const TEAMS = {
  home: {
    name: 'Ember Foxes',
    short: 'FOX',
    kit: '#f97316', // ember orange
    trim: '#7c2d12',
    sock: '#fff7ed',
    attack: 1, // attacks the right-hand goal
  },
  away: {
    name: 'Tide Rovers',
    short: 'TIDE',
    kit: '#0d9488', // tide teal
    trim: '#134e4a',
    sock: '#ecfeff',
    attack: -1, // attacks the left-hand goal
  },
};

export const STADIUM = 'Lantern Field';
export const GAME_TITLE = 'Ember Cup';
export const GAME_SUBTITLE = 'Ember Foxes vs Tide Rovers';

// Formation slots as fractions of the pitch (home attacks right; away is
// mirrored). Order: goalkeeper, defender, defender, midfielder, forward.
export const FORMATION = [
  { x: 0.05, y: 0.5, role: 'GK' },
  { x: 0.26, y: 0.24, role: 'DF' },
  { x: 0.26, y: 0.76, role: 'DF' },
  { x: 0.46, y: 0.5, role: 'MF' },
  { x: 0.66, y: 0.5, role: 'FW' },
];

export const PALETTE = {
  grassA: '#3d9e4d',
  grassB: '#359144',
  line: 'rgba(255,255,255,0.92)',
  stand: '#1f2937',
  standEdge: '#374151',
  net: 'rgba(255,255,255,0.85)',
  hudBg: 'rgba(10,14,20,0.88)',
  hudText: '#f8fafc',
  accent: '#fbbf24',
};
