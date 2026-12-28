import React from 'react';
import { Link } from 'react-router-dom';
import { GoldOrb } from '../../three/GoldOrb';

export default function NotFound() {
  return (
    <div className="ps-shell grid place-items-center px-4 overflow-hidden">
      <div className="absolute inset-0 opacity-60"><GoldOrb className="w-full h-full" fill={0.04} distance={6} /></div>
      <div className="relative text-center">
        <div className="ps-eyebrow">404</div>
        <h1 className="ps-title text-[3rem] mt-2">This stage is empty</h1>
        <p className="ps-soft mt-2">The page you're looking for isn't on the programme.</p>
        <Link to="/" className="ps-btn ps-btn-gold mt-6">Back to EventSphere</Link>
      </div>
    </div>
  );
}
