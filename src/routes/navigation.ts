import {
  Boxes,
  ChartNoAxesCombined,
  ClipboardList,
  FolderOpen,
  GalleryVerticalEnd,
  LayoutDashboard,
  Package,
  ShieldCheck,
  Tags,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export type NavigationItem = {
  label: string;
  path: string;
  icon: LucideIcon;
  milestone: string;
};
export type NavigationGroup = { label: string; items: NavigationItem[] };

export const navigation: NavigationGroup[] = [
  {
    label: 'Workspace',
    items: [
      { label: 'Overview', path: '/', icon: LayoutDashboard, milestone: 'C1' },
    ],
  },
  {
    label: 'Catalog',
    items: [
      { label: 'Products', path: '/products', icon: Package, milestone: 'C4' },
      {
        label: 'Categories',
        path: '/categories',
        icon: Boxes,
        milestone: 'C4',
      },
      { label: 'Brands', path: '/brands', icon: Tags, milestone: 'C4' },
      {
        label: 'Inventory',
        path: '/inventory',
        icon: ChartNoAxesCombined,
        milestone: 'C5',
      },
      {
        label: 'Media library',
        path: '/media',
        icon: FolderOpen,
        milestone: 'C5',
      },
    ],
  },
  {
    label: 'Operations',
    items: [
      {
        label: 'Orders',
        path: '/orders',
        icon: ClipboardList,
        milestone: 'C7',
      },
      {
        label: 'Promotions',
        path: '/promotions',
        icon: GalleryVerticalEnd,
        milestone: 'C6',
      },
      {
        label: 'Audit logs',
        path: '/audit',
        icon: ShieldCheck,
        milestone: 'C8',
      },
    ],
  },
];

export const previewRoutes: NavigationItem[] = navigation.flatMap(
  (group) => group.items,
);
