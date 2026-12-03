import React from 'react';
import { BietEmblem } from './BrandLogos';

interface BietLogoProps {
  className?: string;
  size?: number;
}

export const BietLogo: React.FC<BietLogoProps> = ({ className = 'w-9 h-9' }) => {
  return <BietEmblem className={className} />;
};
