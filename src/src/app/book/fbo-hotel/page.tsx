import type { Metadata } from "next";
import { FboHotelBook } from "@/components/archer/v2/forms/fbo-hotel-book";

export const metadata: Metadata = { title: "Book a Guest Ride — Private FBO & Hotel Concierge" };

export default function Page() {
  return <FboHotelBook />;
}
