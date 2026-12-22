import Link from 'next/link';

/**
 * Aviso de privacidad (Ley 8968, art. 5).
 *
 * Si cambia el texto hay que subir PRIVACY_VERSION aquí y en el backend: la versión se guarda con
 * cada autorización y vuelve a pedirse cuando cambia.
 */
const SECTIONS: Array<{ title: string; body: React.ReactNode }> = [
  {
    title: 'Qué datos guardamos',
    body: (
      <ul>
        <li><strong>Del padrón:</strong> nombre, identificación, carné, correo, sede y carrera.</li>
        <li>
          <strong>Si te postulas:</strong> lo que escribes en el formulario, los documentos que
          adjuntas y la dirección IP desde la que la envías.
        </li>
        <li>
          <strong>Cuando votas:</strong> que participaste. En las votaciones por papeleta no
          guardamos tu nombre junto a la opción que elegiste.
        </li>
        <li><strong>Si escribes a soporte:</strong> tu mensaje, nombre, carné y correo.</li>
      </ul>
    ),
  },
  {
    title: 'Para qué los usamos',
    body: (
      <p>
        Para saber quién puede votar, evitar votos dobles, tramitar las postulaciones y responder
        tus consultas. No los vendemos ni los usamos para publicidad.
      </p>
    ),
  },
  {
    title: 'Quién puede verlos',
    body: (
      <p>
        Los administradores del Tribunal y el equipo que da soporte al sistema. Los cambios quedan
        en un registro de auditoría.
      </p>
    ),
  },
  {
    title: 'Dónde y por cuánto tiempo',
    body: (
      <p>
        Están en servidores de Estados Unidos, con los proveedores Supabase y Vercel. Los mensajes a
        soporte se guardan con Atlassian. Los datos y documentos de las postulaciones se borran 6
        meses después del cierre; solo queda constancia de que te postulaste y de lo que resolvió el
        Tribunal.
      </p>
    ),
  },
  {
    title: 'Si prefieres no darlos',
    body: (
      <p>
        Puedes votar igual. Sin la identificación y los documentos no podemos tramitar una
        postulación.
      </p>
    ),
  },
  {
    title: 'Tus derechos',
    body: (
      <>
        <p>
          Puedes ver, corregir o borrar tus datos y retirar tu autorización, sin costo. Respondemos
          en un máximo de 5 días hábiles.
        </p>
        <Link href="/mis-datos" className="enlace">Ir a Mis datos</Link>
      </>
    ),
  },
  {
    title: 'Responsable',
    // La Ley 8968 (art. 5) pide también la dirección: agregarla aquí cuando el Tribunal la confirme.
    body: (
      <p>
        Tribunal Electoral Estudiantil del Tecnológico de Costa Rica. Para cualquier consulta,
        escríbenos con el botón Soporte de esta página.
      </p>
    ),
  },
];

export default function PrivacidadPage() {
  return (
    <article className="voter-content">
      <header className="voter-hero">
        <div className="swiss-bar" />
        <h2 className="voter-hero-title">Aviso de privacidad</h2>
        <p className="voter-hero-sub">
          Qué datos tuyos usa el sistema de votaciones, para qué y cómo pedir que se corrijan o se
          borren.
        </p>
      </header>

      <div className="card hoja aviso">
        {SECTIONS.map((section) => (
          <section key={section.title}>
            <h3 className="hoja-titulo">{section.title}</h3>
            <div className="hoja-texto">{section.body}</div>
          </section>
        ))}
      </div>
    </article>
  );
}
