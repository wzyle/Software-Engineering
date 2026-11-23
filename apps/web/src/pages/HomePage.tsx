import { FeaturedRooms } from "@/features/search/components/FeaturedRooms";
import { HomeHero } from "@/features/search/components/HomeHero";
import { HowItWorks } from "@/features/search/components/HowItWorks";

export function HomePage() {
  return (
    <>
      <HomeHero />
      <FeaturedRooms />
      <HowItWorks />
    </>
  );
}
