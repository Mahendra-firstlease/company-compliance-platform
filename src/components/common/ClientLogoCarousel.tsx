"use client";

import Image from "next/image";

type Props = {
  clientLogos: string[];
};

export default function ClientLogoCarousel({ clientLogos }: Props) {
  if (!clientLogos || clientLogos.length === 0) return null;

  return (
    <div className="relative w-full overflow-hidden">
      <div className="flex w-max animate-[logo-marquee_28s_linear_infinite] hover:[animation-play-state:paused] motion-reduce:animate-none">
        {[0, 1].map((track) => (
          <div
            key={track}
            aria-hidden={track === 1}
            className="flex shrink-0 items-center gap-5 sm:gap-7 md:gap-10 pr-5 sm:pr-7 md:pr-10"
          >
            {clientLogos.map((logo, index) => (
              <div
                key={`${track}-${index}`}
                className="flex h-18 w-36 sm:w-44 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white p-4"
              >
                <Image
                  src={logo}
                  alt={track === 0 ? `Client ${index + 1}` : ""}
                  width={150}
                  height={50}
                  className="h-12 w-auto object-contain grayscale transition duration-300 hover:grayscale-0"
                />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
