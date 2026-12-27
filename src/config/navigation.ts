import {
  Boxes,
  ChartNoAxesCombined,
  ClipboardList,
  Star,
  FolderOpen,
  GalleryVerticalEnd,
  LayoutDashboard,
  Package,
  ShieldCheck,
  Tags,
  TicketPercent,
  Rows3,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Permission } from '@/types/permission';

export type NavigationItem = {
  label: string;
  path: string;
  icon: LucideIcon;
  milestone: string;
  permission?: Permission;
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
      {
        label: 'Products',
        path: '/products',
        icon: Package,
        milestone: 'C4',
        permission: 'catalog',
      },
      {
        label: 'Categories',
        path: '/categories',
        icon: Boxes,
        milestone: 'C4',
        permission: 'catalog',
      },
      {
        label: 'Brands',
        path: '/brands',
        icon: Tags,
        milestone: 'C4',
        permission: 'catalog',
      },
      {
        label: 'Inventory',
        path: '/inventory',
        icon: ChartNoAxesCombined,
        milestone: 'C5',
        permission: 'inventory',
      },
      {
        label: 'Media library',
        path: '/media',
        icon: FolderOpen,
        milestone: 'C5',
        permission: 'media',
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
        permission: 'orders',
      },
      {
        label: 'Reviews',
        path: '/reviews',
        icon: Star,
        milestone: 'C7',
        permission: 'reviews',
      },
      {
        label: 'Promotions',
        path: '/promotions',
        icon: GalleryVerticalEnd,
        milestone: 'C6',
        permission: 'promotions',
      },
      {
        label: 'Audit logs',
        path: '/audit',
        icon: ShieldCheck,
        milestone: 'C8',
        permission: 'audit',
      },
    ],
  },
  {
    label: 'Marketing',
    items: [
      {
        label: 'Banners',
        path: '/banners',
        icon: GalleryVerticalEnd,
        milestone: 'C6',
        permission: 'promotions',
      },
      {
        label: 'Coupons',
        path: '/coupons',
        icon: TicketPercent,
        milestone: 'C6',
        permission: 'promotions',
      },
      {
        label: 'Home sections',
        path: '/home-sections',
        icon: Rows3,
        milestone: 'C6',
        permission: 'promotions',
      },
    ],
  },
];

export const previewRoutes: NavigationItem[] = navigation.flatMap(
  (group) => group.items,
);

export function navigationItemForPath(
  groups: readonly NavigationGroup[],
  pathname: string,
): NavigationItem | undefined {
  return groups
    .flatMap((group) => group.items)
    .filter(
      (item) =>
        item.path === pathname ||
        (item.path !== '/' && pathname.startsWith(`${item.path}/`)),
    )
    .sort((left, right) => right.path.length - left.path.length)[0];
}

export function permittedNavigation(
  scopes: readonly Permission[],
): NavigationGroup[] {
  return navigation
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => !item.permission || scopes.includes(item.permission),
      ),
    }))
    .filter((group) => group.items.length > 0);
}
