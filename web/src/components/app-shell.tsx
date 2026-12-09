"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ScanLine } from "lucide-react";

const links = [
  { href: "/", label: "Analisis" },
  { href: "/eksperimen", label: "Eksperimen" },
  { href: "/panduan", label: "Panduan" },
];

export function WorkspaceHeader() {
  const pathname = usePathname();

  return (
    <header className="workspace-header">
      <div className="workspace-header-inner">
        <Link className="brand" href="/" aria-label="Lajur, beranda">
          <span className="brand-symbol"><ScanLine aria-hidden="true" /></span>
          Lajur
        </Link>
        <nav className="nav-links" aria-label="Navigasi utama">
          {links.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className="nav-link"
              aria-current={pathname === href ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
