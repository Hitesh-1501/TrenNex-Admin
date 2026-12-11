import type { ProductDetail } from '@/lib/catalog/catalog';

export function publicationReadiness(product: ProductDetail) {
  const known = [
    { label: 'Product name', ready: Boolean(product.name) },
    {
      label: 'Short and full descriptions',
      ready: Boolean(product.shortDescription && product.description),
    },
    {
      label: 'Shipping and return information',
      ready: Boolean(product.shippingInformation && product.returnPolicy),
    },
    {
      label: 'Category and brand selected',
      ready: Boolean(product.categoryId && product.brandId),
    },
    { label: 'Approved product image', ready: Boolean(product.thumbnail) },
  ];
  const server = [
    'Category is active and a root; brand is active',
    product.productType === 'SIMPLE'
      ? 'One default active variant with valid pricing and matching inventory'
      : 'At least one valid active variant and matching inventory records',
    'Current revisions, prices and catalog dependencies',
  ];
  return { known, server, locallyReady: known.every((item) => item.ready) };
}
