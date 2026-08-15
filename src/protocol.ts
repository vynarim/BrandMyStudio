/**
 * Types des messages échangés entre l'extension et le webview.
 * Fichier partagé par les deux bundles (src/ et webview/) — il ne doit donc
 * contenir que des types, jamais de code exécutable ni d'import de `vscode`.
 */

/** Union fermée : tout ce que le webview peut demander à l'extension. */
export type ActionId =
  | 'openProject'
  | 'openRecent'
  | 'openMoreRecents'
  | 'newFile'
  | 'openFile'
  | 'openFolder'
  | 'cloneRepository'
  | 'connectTo'
  | 'openTerminal'
  | 'openKeyboardShortcuts'
  | 'openSettings'
  | 'openTool'
  | 'manageExtensions'
  | 'editDailyNote'
  | 'refreshDashboard';

/** webview → extension */
export type WebviewMessage =
  | { type: 'ready' }
  | { type: 'action'; id: ActionId; payload?: unknown };

/** extension → webview */
export type ExtensionMessage =
  | { type: 'init'; state: FullState }
  | { type: 'patch'; slice: 'recents'; data: RecentEntry[] }
  | { type: 'patch'; slice: 'stats'; data: SystemStats | null }
  | { type: 'patch'; slice: 'weather'; data: WeatherView | null }
  | { type: 'patch'; slice: 'note'; data: DailyNote };

/**
 * Couleurs du webview, posées en variables CSS par le webview.
 * Toute valeur est validée côté extension avant d'être envoyée.
 */
export interface Palette {
  background: string;
  surface: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  secondary: string;
  tertiary: string;
  hover: string;
}

/** Opacités du voile posé sur l'image de fond, du haut vers le bas. */
export interface Veil {
  top: number;
  middle: number;
  bottom: number;
}

/** Tous les textes de la page. Surchargeable par preset puis par settings. */
export interface Labels {
  welcome: string;
  nameDecoration: string;
  taglineDecoration: string;
  cards: {
    quick: string;
    projects: string;
    tools: string;
    recents: string;
    stats: string;
    note: string;
    weather: string;
  };
  links: {
    customizeShortcuts: string;
    openProject: string;
    manageExtensions: string;
    moreRecents: string;
    editNote: string;
  };
  empty: {
    projects: string;
    tools: string;
    recents: string;
    unavailable: string;
  };
  stats: {
    cpu: string;
    ram: string;
    disk: string;
    network: string;
    online: string;
    offline: string;
  };
  missing: string;
}

export interface FullState {
  version: string;
  palette: Palette;
  /**
   * Dégradé du voile, déjà composé côté extension : elle seule connaît la
   * valeur concrète de `palette.background` et peut en dériver des `rgba`.
   * null quand il n'y a pas d'image à voiler.
   */
  veilGradient: string | null;
  labels: Labels;
  profile: Profile;
  quickActions: QuickAction[];
  projects: ProjectEntry[];
  tools: ToolEntry[];
  recents: RecentEntry[];
  stats: SystemStats | null;
  note: DailyNote;
  weather: WeatherView | null;
  /**
   * Cartes optionnelles coupées par réglage. À distinguer d'une donnée à
   * `null` : ici la carte n'existe pas, là elle existe et dit « Non
   * disponible ».
   */
  cards: { stats: boolean; weather: boolean };
  /** URI webview de l'image de fond, ou null : fichier absent ou fond désactivé. */
  backgroundUri: string | null;
}

export interface Profile {
  /** Affiché dans l'hexagone. Dérivé du nom, jamais saisi séparément. */
  initials: string;
  userName: string;
  tagline: string;
  badges: string[];
}

export interface QuickAction {
  id: ActionId;
  label: string;
  /** Nom de codicon, sans le préfixe `codicon-`. */
  icon: string;
  /**
   * Décoratif et assumé : aucune API ne donne le keybinding effectif d'une
   * commande, ces libellés viennent de la configuration (cf. PLAN §2).
   */
  keys?: string[][];
}

export interface ProjectEntry {
  name: string;
  path: string;
  /** false → chemin introuvable sur le disque, entrée grisée. */
  exists: boolean;
}

/**
 * Une icône vient soit de la police codicon embarquée, soit d'un SVG de
 * `media/icons`. Le webview n'a pas accès au disque : c'est l'extension qui
 * résout le fichier en URI, d'où l'union plutôt qu'un simple nom.
 */
export type IconRef =
  | { kind: 'codicon'; name: string }
  | { kind: 'svg'; uri: string };

export interface ToolEntry {
  id: string;
  title: string;
  description: string;
  icon: IconRef;
  /** false → bouton grisé ; `unavailableReason` dit pourquoi. */
  available: boolean;
  unavailableReason?: string;
}

export interface RecentEntry {
  name: string;
  path: string;
  /** Date relative déjà formatée côté extension (Intl.RelativeTimeFormat 'fr'). */
  relativeLabel: string;
  /** false → chemin disparu : grisé, pas supprimé d'office. */
  exists: boolean;
}

/**
 * Chaque métrique vaut `null` quand elle n'est pas mesurable : le webview
 * affiche « Non disponible ». Aucune valeur inventée (PLAN §2).
 */
export interface SystemStats {
  cpu: Metric | null;
  ram: Metric | null;
  disk: Metric | null;
  network: { online: boolean } | null;
}

export interface Metric {
  /** 0–100, pilote la barre de progression. */
  percent: number;
  /** Libellé déjà formaté : « 17.2 Go / 31.8 Go », « 18 % »… */
  label: string;
}

export interface DailyNote {
  text: string;
  author: string;
}

export interface Weather {
  city: string;
  temperature: string;
  condition: string;
  /** Nom de fichier de `media/icons` ; résolu en `IconRef` par l'extension. */
  icon: string;
  humidity: string | null;
  wind: string | null;
}

/** Même forme que `Weather`, mais l'icône est déjà résolue pour le webview. */
export interface WeatherView extends Omit<Weather, 'icon'> {
  icon: IconRef;
}
