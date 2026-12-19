import type { Metadata } from "next";
import { FboHotelProfile } from "@/components/archer/v2/forms/fbo-hotel-profile";

export const metadata: Metadata = { title: "Archer Partner Profile — FBO & Hotel Concierge" };

export default function Page() {
  return <FboHotelProfile />;
}
