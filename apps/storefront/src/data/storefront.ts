export type TileTone = 'cream' | 'dark' | 'acid' | 'empty';

export type TileMotif =
  | 'orbit'
  | 'lines'
  | 'quarter'
  | 'checker'
  | 'stairs'
  | 'target'
  | 'wave'
  | 'diagonal'
  | 'diamond'
  | 'plus';

export interface ArtTile {
  tone: TileTone;
  motif?: TileMotif;
}

export interface DemoPiece {
  tone: Exclude<TileTone, 'empty'>;
  motif: TileMotif;
  lx: number;
  ly: number;
  gx: number;
  gy: number;
  rx: number;
  ry: number;
}

export type DemoLayout = 'loose' | 'grid' | 'reflow';

export interface LayoutChoice {
  id: DemoLayout;
  label: string;
  message: string;
}

export interface ToolCardItem {
  kind: string;
  title: string;
  description: string;
  artVariant: 'product' | 'demo' | 'status';
  tiles?: ArtTile[];
  actionLabel: string;
  href?: string;
  dialogId?: string;
}

export interface DialogItem {
  id: string;
  titleId: string;
  title: string;
  closeLabel: string;
  paragraphs: string[];
}

export const SITE_META = {
  title: 'LazyFX — Make room for motion',
  description:
    'LazyFX builds tools for motion design. Explore the LazyGrid storefront concept.',
} as const;

export const TICKER_SR_TEXT =
  'LazyGrid is in development for Adobe After Effects.';

export const TICKER_SEGMENTS = [
  'LazyGrid in development',
  'Built for motion designers',
  'Made for After Effects',
] as const;

export const NAV_LINKS = [
  { label: 'Tools', href: '#tools' },
  { label: 'Workflow', href: '#workflow' },
  { label: 'Support', href: '#support' },
] as const;

export const NAV_ACTION = {
  label: 'Product updates',
  href: '#updates',
} as const;

export const HERO_CONTENT = {
  sticker: 'Tools for motion designers',
  titleLines: ['Make', 'room for', 'motion.'] as const,
  body: 'Spend less time nudging layers. LazyGrid is a dockable After Effects panel that arranges 2D layers into grids and reflows layouts while preserving animation.',
  primaryAction: { label: 'Explore LazyGrid', href: '#tools' },
  secondaryAction: { label: 'Try the demo', href: '#workflow' },
  artHeaderLeft: 'Layer study',
  artHeaderRight: '4 columns × 3 rows',
  artColumns: ['01', '02', '03', '04'] as const,
  artFooter: 'Illustrative layer layout',
  productTag: {
    title: 'LazyGrid',
    subtitle: 'In development · After Effects',
    href: '#tools',
    actionLabel: 'Explore the LazyGrid product card',
  },
} as const;

export const HERO_TILES: readonly ArtTile[] = [
  { tone: 'cream', motif: 'orbit' },
  { tone: 'dark', motif: 'lines' },
  { tone: 'acid', motif: 'quarter' },
  { tone: 'empty' },
  { tone: 'acid', motif: 'checker' },
  { tone: 'cream', motif: 'stairs' },
  { tone: 'dark', motif: 'target' },
  { tone: 'cream', motif: 'wave' },
  { tone: 'empty' },
  { tone: 'dark', motif: 'diagonal' },
  { tone: 'cream', motif: 'diamond' },
  { tone: 'acid', motif: 'plus' },
];

export const WORKFLOW_CONTENT = {
  headingLines: ['From layers', 'to layouts.'] as const,
  intro:
    'Start with a loose selection. Put it in a grid. Change the grid when the composition changes.',
  demoTitle: 'Arrange a set of layers',
  demoBadge: 'Concept demo',
  initialStatus: 'Six layers in a loose arrangement.',
} as const;

export const DEMO_PIECES: readonly DemoPiece[] = [
  { tone: 'cream', motif: 'orbit', lx: 12, ly: 12, gx: 23, gy: 7, rx: 13, ry: 7 },
  { tone: 'acid', motif: 'checker', lx: 39, ly: 35, gx: 43, gy: 7, rx: 33, ry: 7 },
  { tone: 'cream', motif: 'stairs', lx: 73, ly: 9, gx: 63, gy: 7, rx: 53, ry: 7 },
  { tone: 'dark', motif: 'lines', lx: 30, ly: 55, gx: 23, gy: 54, rx: 73, ry: 7 },
  { tone: 'acid', motif: 'plus', lx: 58, ly: 59, gx: 43, gy: 54, rx: 13, ry: 54 },
  { tone: 'cream', motif: 'diamond', lx: 84, ly: 48, gx: 63, gy: 54, rx: 33, ry: 54 },
];

export const LAYOUT_CHOICES: readonly LayoutChoice[] = [
  {
    id: 'loose',
    label: 'Scattered',
    message: 'Six layers in a loose arrangement.',
  },
  {
    id: 'grid',
    label: 'Arrange',
    message: 'Six layers arranged in three columns and two rows.',
  },
  {
    id: 'reflow',
    label: 'Reflow',
    message: 'The same six layers reflowed into four columns.',
  },
];

export const TOOLBOX_CONTENT = {
  heading: 'The toolbox.',
  intro: 'Explore LazyGrid, the first tool from LazyFX.',
  regionLabel: 'LazyGrid product, demo and release information',
} as const;

export const TOOL_CARDS: readonly ToolCardItem[] = [
  {
    kind: 'After Effects panel · In development',
    title: 'LazyGrid',
    description:
      'Arrange 2D layers and reflow their layout while preserving animation.',
    artVariant: 'product',
    tiles: [
      { tone: 'acid', motif: 'quarter' },
      { tone: 'cream', motif: 'orbit' },
      { tone: 'cream', motif: 'diamond' },
      { tone: 'acid', motif: 'checker' },
    ],
    actionLabel: 'Product details',
    dialogId: 'release-dialog',
  },
  {
    kind: 'LazyGrid · Interactive concept',
    title: 'Arrange & reflow',
    description: 'Try three layouts using the same set of six layers.',
    artVariant: 'demo',
    tiles: [
      { tone: 'dark', motif: 'lines' },
      { tone: 'acid', motif: 'plus' },
      { tone: 'cream', motif: 'stairs' },
      { tone: 'dark', motif: 'target' },
    ],
    actionLabel: 'Try the demo',
    href: '#workflow',
  },
  {
    kind: 'LazyGrid · Release information',
    title: 'Release status',
    description:
      'Host and system compatibility will be confirmed after testing.',
    artVariant: 'status',
    actionLabel: 'Compatibility & help',
    href: '#support',
  },
];

export const FOOTER_CONTENT = {
  updatesTitle: 'Get product updates.',
  updatesCopy: 'Leave space in your inbox for LazyGrid release news.',
  signupDefaultNote: 'Concept preview only. Email stays on this page.',
  signupCompleteNote:
    'Signup preview complete. No email was stored or sent.',
  tagline: 'Independent tools for motion design.',
} as const;

export const DIALOGS: readonly DialogItem[] = [
  {
    id: 'release-dialog',
    titleId: 'release-title',
    title: 'LazyGrid',
    closeLabel: 'Close product details',
    paragraphs: [
      'LazyGrid is a dockable Adobe After Effects panel in development. Licensed-host testing and signed installation still require verification.',
      'Supported host versions, operating systems and installation steps will be listed after verification.',
    ],
  },
  {
    id: 'docs-dialog',
    titleId: 'docs-title',
    title: 'Documentation',
    closeLabel: 'Close documentation',
    paragraphs: [
      'Installation and update guides will accompany the verified LazyGrid release.',
    ],
  },
  {
    id: 'support-dialog',
    titleId: 'support-title',
    title: 'Support',
    closeLabel: 'Close support',
    paragraphs: [
      'Support will cover installation, downloads and purchases when LazyGrid is available. For installation issues, have your plugin version, After Effects version, and operating system ready.',
    ],
  },
];

export function tileClasses(tile: ArtTile): string {
  const base = `tile tile-${tile.tone}`;
  return tile.motif ? `${base} motif-${tile.motif}` : base;
}
