import React from 'react';
import { getAvatarTone, getInitials } from '../../config/brand';
import { cn } from '../../utils/cn';

const SIZES = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-12 h-12 text-base',
};

export const Avatar = ({ name = 'User', size = 'sm', className }) => (
  <div
    aria-hidden="true"
    className={cn(
      'rounded-xl font-bold inline-flex items-center justify-center shrink-0 select-none',
      SIZES[size] || SIZES.sm,
      getAvatarTone(name),
      className
    )}
  >
    {getInitials(name)}
  </div>
);
