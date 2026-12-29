import React from 'react';
import { Link } from 'react-router-dom';
import { House } from './House';

export function AuthPanel({ title }) {
  return <div className="hidden lg:flex w-[46%] bg-[#e4efff] text-[#122041] dark:bg-[#19294d] dark:text-white flex-col items-center justify-center p-10">
    <div className="max-w-[530px] w-full">
      <Link to="/" className="inline-flex items-center gap-3 font-display text-2xl font-extrabold tracking-tight">
        <img src="/favicon.svg" alt="" width="42" height="42"/>StayDesk
      </Link>
      <p className="my-8 font-display font-extrabold tracking-[-0.036em] text-[clamp(2.25rem,3.4vw,3.6rem)] leading-[1.08]">{title}</p>
      <House/>
    </div>
  </div>;
}
