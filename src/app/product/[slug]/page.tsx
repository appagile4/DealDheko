import { notFound } from "next/navigation";
import { getProductBySlug, getRelatedProducts } from "@/lib/mock-api";
import { getAdBySlug, getRelatedAds } from "@/lib/advertisementApi";
import { ProductDetailView } from "@/components/products/ProductDetailView";
import { Product } from "@/types/product";

export const dynamic = "force-dynamic";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;

  let product: Product | null = null;

  try {
    const { product: backendProduct } = await getAdBySlug(slug);
    if (backendProduct) {
      product = backendProduct;
    }
  } catch {
    // ignore
  }

  if (!product) {
    product = getProductBySlug(slug) || null;
  }

  if (!product) {
    notFound();
  }

  let related = await getRelatedAds(product.id);
  if (related.length === 0 && !/^[a-f0-9]{24}$/i.test(product.id)) {
    related = getRelatedProducts(product.id, product.category, 4);
  }

  return <ProductDetailView product={product} relatedProducts={related} />;
}
