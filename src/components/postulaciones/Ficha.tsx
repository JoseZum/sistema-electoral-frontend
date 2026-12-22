/** Pares dato–valor en dos columnas: todos los valores arrancan en el mismo eje. */
export default function Ficha({ items }: { items: Array<[string, string | null | undefined]> }) {
  return (
    <dl className="ficha">
      {items.map(([label, value]) => {
        // Un correo largo se parte después de la arroba, no a media palabra.
        const [first, ...rest] = (value || '—').split('@');
        return (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{first}{rest.length > 0 && <>@<wbr />{rest.join('@')}</>}</dd>
          </div>
        );
      })}
    </dl>
  );
}
