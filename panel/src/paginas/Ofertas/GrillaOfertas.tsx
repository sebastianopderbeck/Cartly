import type { Oferta } from "../../tipos";
import TarjetaOferta from "./TarjetaOferta";
import styles from "./Ofertas.module.css";

interface GrillaOfertasProps {
  ofertas: Oferta[];
  deshabilitado: boolean;
  vacio: string;
  onAgregar: (plu: string) => Promise<void>;
}

const GrillaOfertas = ({ ofertas, deshabilitado, vacio, onAgregar }: GrillaOfertasProps) => {
  if (ofertas.length === 0) return <p className={styles.mensaje}>{vacio}</p>;

  return (
    <ul className={styles.grilla}>
      {ofertas.map((oferta) => (
        <li key={oferta.plu} className={styles.celda}>
          <TarjetaOferta oferta={oferta} deshabilitado={deshabilitado} onAgregar={onAgregar} />
        </li>
      ))}
    </ul>
  );
};

export default GrillaOfertas;
