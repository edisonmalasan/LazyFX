export type PluginSfx = 'grid' | 'echo' | 'snap' | 'ease' | 'stagger' | 'mask';

export const PLUGIN_SFX: Record<string, PluginSfx> = {
  lazygrid: 'grid',
  lazyecho: 'echo',
  lazysnap: 'snap',
  lazyease: 'ease',
  lazystagger: 'stagger',
  lazymask: 'mask',
};

export function getPluginSfx(pluginId: string): PluginSfx | undefined {
  return PLUGIN_SFX[pluginId];
}

export interface PluginIdentity {
  id: string;
  name: string;
  category: string;
  status: string;
  tagline: string;
  ground: string;
  ink: string;
  emblem: string;
  demoTool?: 'grid' | 'echo';
}

export const LAZYFX_PLUGINS: readonly PluginIdentity[] = [
  {
    id: 'lazygrid',
    name: 'LazyGrid',
    category: 'Layout',
    status: 'Interactive demo',
    tagline: 'Turn stacked layers into responsive grids without breaking motion.',
    ground: '#00afff',
    ink: '#ffffff',
    emblem: '/studio/plugins/lazygrid.svg',
    demoTool: 'grid',
  },
  {
    id: 'lazyecho',
    name: 'LazyEcho',
    category: 'Motion Trails',
    status: 'Interactive concept',
    tagline: 'Cascade selected layers along a live, adjustable motion trail.',
    ground: '#783fed',
    ink: '#ffffff',
    emblem: '/studio/plugins/lazyecho.svg',
    demoTool: 'echo',
  },
  {
    id: 'lazysnap',
    name: 'LazySnap',
    category: 'Keyframes',
    status: 'Concept',
    tagline: 'Snap keyframes cleanly to beats, markers, and composition guides.',
    ground: '#f4ff70',
    ink: '#19171c',
    emblem: '/studio/plugins/lazysnap.svg',
  },
  {
    id: 'lazyease',
    name: 'LazyEase',
    category: 'Curves',
    status: 'Concept',
    tagline: 'Sculpt and reuse shared motion curves across entire compositions.',
    ground: '#dad0ff',
    ink: '#19171c',
    emblem: '/studio/plugins/lazyease.svg',
  },
  {
    id: 'lazystagger',
    name: 'LazyStagger',
    category: 'Sequencing',
    status: 'Concept',
    tagline: 'Offset layer entrances with crisp rhythmic cadence in one click.',
    ground: '#28252b',
    ink: '#ffffff',
    emblem: '/studio/plugins/lazystagger.svg',
  },
  {
    id: 'lazymask',
    name: 'LazyMask',
    category: 'Reveals',
    status: 'Concept',
    tagline: 'Build kinetic split-frame reveals and matte apertures effortlessly.',
    ground: '#f5f2eb',
    ink: '#19171c',
    emblem: '/studio/plugins/lazymask.svg',
  },
] as const;
