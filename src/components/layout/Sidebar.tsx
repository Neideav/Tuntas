'use client';

import React from 'react';
import { PrimarySidebar } from './PrimarySidebar';
import { SecondarySidebar } from './SecondarySidebar';

export function Sidebar() {
  return (
    <div className="hidden lg:contents">
      <PrimarySidebar />
      <SecondarySidebar />
    </div>
  );
}

export { PrimarySidebar } from './PrimarySidebar';
export { SecondarySidebar } from './SecondarySidebar';
export default Sidebar;
