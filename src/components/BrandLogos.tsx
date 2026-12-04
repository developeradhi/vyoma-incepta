import React from 'react';

interface BrandLogoProps {
  className?: string;
}

export const BietEmblem: React.FC<BrandLogoProps> = ({ className = 'h-9 w-auto' }) => (
  <picture>
    <source srcSet="/brand/biet-emblem.webp" type="image/webp" />
    <img
      src="/brand/biet-emblem.jpg"
      alt="Bapuji Institute of Engineering and Technology, Davangere"
      width={44}
      height={44}
      className={`vyoma-logo-blend select-none object-contain ${className}`}
      decoding="async"
      fetchPriority="high"
    />
  </picture>
);

export const VyomaLogo: React.FC<BrandLogoProps> = ({ className = 'h-11 w-auto' }) => (
  <picture>
    <source srcSet="/brand/vyoma-logo.webp" type="image/webp" />
    <img
      src="/brand/vyoma-logo.jpg"
      alt="Vyoma"
      width={88}
      height={48}
      className={`vyoma-logo-blend vyoma-feather-mask select-none object-contain ${className}`}
      decoding="async"
      fetchPriority="high"
    />
  </picture>
);

export const UnicsLogo: React.FC<BrandLogoProps> = ({ className = 'h-9 w-auto' }) => (
  <picture>
    <source srcSet="/brand/unics-logo.webp" type="image/webp" />
    <img
      src="/brand/unics-logo.jpg"
      alt="UniCS — Beyond Academics"
      width={44}
      height={44}
      className={`vyoma-logo-blend select-none object-contain ${className}`}
      decoding="async"
      fetchPriority="high"
    />
  </picture>
);

export const BinaryBloomsLogo: React.FC<BrandLogoProps> = ({ className = 'h-9 w-auto' }) => (
  <img
    src="/brand/binary-blooms-logo.jpg"
    alt="Binary Blooms"
    width={44}
    height={44}
    className={`vyoma-logo-blend select-none object-contain rounded-full ${className}`}
    decoding="async"
    fetchPriority="high"
  />
);
