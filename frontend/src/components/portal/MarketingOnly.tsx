import React from 'react';
import { useLocation } from 'react-router-dom';

const PORTAL_PREFIXES = ['/admin', '/dashboard', '/technician', '/driver'];

/** True for the logged-in portals, which use PortalShell instead of the marketing navbar/footer. */
export const isPortalPath = (pathname: string) =>
  PORTAL_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));

/** Renders its children only outside the portals (marketing navbar, footer, floating buttons). */
export const MarketingOnly: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { pathname } = useLocation();
  return isPortalPath(pathname) ? null : <>{children}</>;
};

/** Main landmark; leaves room for the fixed marketing navbar except in the portals. */
export const MainContent: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { pathname } = useLocation();
  return (
    <main id="main-content" tabIndex={-1} className={`flex-1 focus:outline-none ${isPortalPath(pathname) ? '' : 'pt-14'}`}>
      {children}
    </main>
  );
};
