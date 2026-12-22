'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import Loader from '@/components/Loader';
import SupportButton from '@/components/support/SupportButton';

/**
 * Selector entre las secciones del votante.
 *
 * El cliente lo pidió explícitamente: "Mostrar la opción en la pantalla del
 * usuario para elegir si desea ver las votaciones o las postulaciones
 * disponibles."
 */
const VOTER_SECTIONS = [
  { href: '/votaciones', label: 'Votaciones' },
  // La ruta del votante es /mis-postulaciones porque /postulaciones ya la
  // ocupa la gestión del admin: los route groups no cambian la URL, así que
  // dos páginas con el mismo path chocarían. Mismo criterio que la API.
  { href: '/mis-postulaciones', label: 'Postulaciones' },
  { href: '/mis-datos', label: 'Mis datos' },
];

export default function VoterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace('/');
    }
  }, [isLoading, isAuthenticated, router]);

  if (isLoading) {
    return <Loader fullscreen />;
  }

  if (!isAuthenticated) return null;

  return (
    <div className="voter-shell" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header className="voter-header">
        <div className="voter-columna voter-header-fila">
          <a className="voter-brand" href="/votaciones">
            <Image
              src="/logo-color.png"
              alt="Tribunal Electoral Estudiantil"
              width={96}
              height={96}
              priority
              className="voter-brand-logo"
            />
          </a>
          <div className="voter-user">
            {user?.role === 'admin' && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => router.push('/padron')}
              >
                Panel Admin
              </button>
            )}
            <span className="voter-user-nombre">{user?.fullName}</span>
            <div
              className="sidebar-avatar"
              style={{ width: 28, height: 28, background: 'var(--accent)', fontSize: '0.6875rem' }}
            >
              {user?.fullName
                ?.split(' ')
                .slice(0, 2)
                .map((n) => n[0])
                .join('')
                .toUpperCase() || '??'}
            </div>
          </div>
        </div>
        <nav className="voter-columna voter-nav" aria-label="Secciones disponibles">
          {VOTER_SECTIONS.map((section) => (
            <Link
              key={section.href}
              href={section.href}
              aria-current={pathname.startsWith(section.href) ? 'page' : undefined}
            >
              {section.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="voter-main">
        {children}
      </main>
      <SupportButton />
    </div>
  );
}
