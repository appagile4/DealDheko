import React from "react";
import { HeroBanner } from "@/components/home/HeroBanner";
import { PopularCategories } from "@/components/home/PopularCategories";
import { FreshRecommendations } from "@/components/home/FreshRecommendations";
import { FeaturedListings } from "@/components/home/FeaturedListings";
import { LocationExplorer } from "@/components/home/LocationExplorer";
import { SellCTA } from "@/components/home/SellCTA";
import { getFeaturedAds } from "@/lib/advertisementApi";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const featured = await getFeaturedAds(4);

  return (
    <div className="space-y-6">
      {/* Section 3: Hero Promotional Banner */}
      <HeroBanner />

      {/* Section 4: Popular Categories Grid */}
      <PopularCategories />

      {/* Section 6: Featured Advertisements */}
      <FeaturedListings products={featured} />

      {/* Section 5: Fresh Recommendations */}
      <FreshRecommendations initialProducts={[]} />

      {/* Section 7: Browse by Location */}
      <LocationExplorer />

      {/* Section 8: Promotional CTA for Sellers */}
      <SellCTA />
    </div>
  );
}
