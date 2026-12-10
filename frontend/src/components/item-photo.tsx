"use client";

import Image from "next/image";
import { useState } from "react";
import { ItemArtwork } from "@/components/item-artwork";

type Photo = {
  src: string;
  alt: string;
  photographer: string;
  source: string;
};

const photos: Array<{ match: string[]; photo: Photo }> = [
  {
    match: ["umbrella"],
    photo: {
      src: "https://images.unsplash.com/photo-1747907378400-7d77a8928f8b?auto=format&fit=crop&w=900&q=80",
      alt: "Rain drops seen against the canopy of an umbrella",
      photographer: "qi",
      source:
        "https://unsplash.com/photos/raindrops-on-an-umbrella-looking-up-bKI95GaavZE",
    },
  },
  {
    match: ["sunglasses", "glasses"],
    photo: {
      src: "https://images.unsplash.com/photo-1645106280663-6550e591131a?auto=format&fit=crop&w=900&q=80",
      alt: "Black sunglasses on a clean light background",
      photographer: "Foto Bakirkoy",
      source:
        "https://unsplash.com/photos/une-paire-de-lunettes-de-soleil-sur-fond-blanc-GVphCM2cvBc",
    },
  },
  {
    match: ["sleeve", "laptop"],
    photo: {
      src: "https://images.unsplash.com/photo-1496142958257-bb62cac8603f?auto=format&fit=crop&w=900&q=80",
      alt: "Leather laptop sleeve and accessories on a table",
      photographer: "Kevin Delvecchio",
      source:
        "https://unsplash.com/photos/leather-laptop-cover-wallet-and-phone-holder-with-a-label-that-reads-scout-on-a-wooden-circular-table--2hMFjvBu-Q",
    },
  },
  {
    match: ["key", "lanyard"],
    photo: {
      src: "https://images.unsplash.com/photo-1664908402315-3f9ecc25688f?auto=format&fit=crop&w=900&q=80",
      alt: "Everyday keys grouped on a keychain",
      photographer: "Welton Gite",
      source: "https://unsplash.com/photos/a-key-chain-with-a-key-9jzQcXkAvYM",
    },
  },
  {
    match: ["power bank", "charger"],
    photo: {
      src: "https://images.unsplash.com/photo-1586253634019-c77872f966f0?auto=format&fit=crop&w=900&q=80",
      alt: "Silver portable power bank on green fabric",
      photographer: "Markus Winkler",
      source:
        "https://unsplash.com/photos/white-electronic-device-on-green-textile-JHEIAnOXbkc",
    },
  },
  {
    match: ["wallet"],
    photo: {
      src: "https://images.unsplash.com/photo-1620109176813-e91290f6c795?auto=format&fit=crop&w=900&q=80",
      alt: "Brown leather bifold wallet on a dark textured surface",
      photographer: "Kisetsu Co",
      source:
        "https://unsplash.com/photos/brown-leather-bifold-wallet-on-black-leather-textile-Xbjf9nnEQ4s",
    },
  },
  {
    match: ["bottle", "drinkware"],
    photo: {
      src: "https://images.unsplash.com/photo-1750327085962-c9705d9d05c4?auto=format&fit=crop&w=900&q=80",
      alt: "Blue reusable water bottle",
      photographer: "Marija Zaric",
      source:
        "https://unsplash.com/photos/a-blue-water-bottle-is-the-main-focus-YCQJYCglgug",
    },
  },
  {
    match: ["student id", "id card", "card holder"],
    photo: {
      src: "https://images.unsplash.com/photo-1671376354112-6de3d08b97af?auto=format&fit=crop&w=900&q=80",
      alt: "Campus-style lanyard and identification card",
      photographer: "jim",
      source:
        "https://unsplash.com/photos/a-lanyard-id-card-attached-to-a-lanyard-WNRNIZOP29s",
    },
  },
  {
    match: ["earbud", "headphone"],
    photo: {
      src: "https://images.unsplash.com/photo-1512221472476-7e439affc029?auto=format&fit=crop&w=900&q=80",
      alt: "Wireless earbuds and charging case",
      photographer: "Suganth",
      source:
        "https://unsplash.com/photos/person-holding-wireless-earbuds-with-charging-case-l2mIRNeGWoA",
    },
  },
];

function photoFor(title: string): Photo | null {
  const normalized = title.toLowerCase();
  return (
    photos.find(({ match }) => match.some((term) => normalized.includes(term)))
      ?.photo ?? null
  );
}

export function ItemPhoto({
  title,
  compact = false,
}: {
  title: string;
  compact?: boolean;
}) {
  const photo = photoFor(title);
  const [failed, setFailed] = useState(false);

  if (!photo || failed) return <ItemArtwork title={title} />;

  return (
    <span className={`item-photo-frame${compact ? " is-compact" : ""}`}>
      <Image
        className="item-photo-image"
        src={photo.src}
        alt={compact ? "" : photo.alt}
        fill
        sizes={compact ? "48px" : "(max-width: 700px) 182px, 220px"}
        unoptimized
        onError={() => setFailed(true)}
      />
      {!compact && (
        <a
          className="item-photo-credit"
          href={photo.source}
          target="_blank"
          rel="noreferrer"
          aria-label={`Photo by ${photo.photographer} on Unsplash`}
          onClick={(event) => event.stopPropagation()}
        >
          PHOTO · UNSPLASH
        </a>
      )}
    </span>
  );
}
