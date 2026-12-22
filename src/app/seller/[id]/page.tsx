import { notFound } from "next/navigation";
import { getSellerById, getSellerProducts } from "@/lib/mock-api";
import { getApprovedAds } from "@/lib/advertisementApi";
import { SellerProfile } from "@/components/seller/SellerProfile";
import { Breadcrumb } from "@/components/common/Breadcrumb";

export const dynamic = "force-dynamic";

interface SellerPageProps {
  params: Promise<{ id: string }>;
}

export default async function SellerPage({ params }: SellerPageProps) {
  const { id } = await params;

  let seller = null;
  let products = [] as ReturnType<typeof getSellerProducts>;

  try {
    const { products: liveProducts } = await getApprovedAds({ limit: 100 });
    const sellerLiveProducts = liveProducts.filter((p) => p.seller.id === id);
    if (sellerLiveProducts.length > 0) {
      seller = {
        ...sellerLiveProducts[0].seller,
        totalAds: sellerLiveProducts.length,
      };
      products = sellerLiveProducts;
    }
  } catch {
    // Fallback to mock seller lookup below
  }

  if (!seller) {
    seller = getSellerById(id) || null;
    if (seller) {
      products = getSellerProducts(id);
    }
  }

  if (!seller) {
    notFound();
  }

  const breadcrumbItems = [
    { label: "Home", href: "/" },
    { label: "Sellers", href: "/" },
    { label: seller.name },
  ];

  return (
    <div className="space-y-6">
      <Breadcrumb items={breadcrumbItems} />
      <SellerProfile seller={seller} products={products} />
    </div>
  );
}
