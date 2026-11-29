import { Compass, Lock, RotateCw, TriangleAlert, Wifi } from '../components/icons';
import { useLocation, useNavigate } from 'react-router-dom';

import { Button, Card, ListRow, Notice, PageHead, Tag } from '../components/ui';
import { apiBaseUrl } from '../services/api';
import styles from './pages.module.css';

/**
 * A09 · System error. Pages that cannot reach the API show their own message in
 * place; this screen explains the two causes behind most failures and how to
 * recover. It can receive the original message in the navigation state.
 */
export function ErrorPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const message = (location.state as { message?: string } | null)?.message;

  return (
    <div className={styles.stack}>
      <PageHead title="Error del sistema" subtitle="No fue posible completar la acción" />

      <div className={styles.errorPanel}>
        <TriangleAlert size={40} color="var(--danger)" aria-hidden />
        <h2 className={styles.errorTitle}>No se guardaron los cambios</h2>
        <p className={styles.errorBody}>
          {message ?? 'La operación no pudo confirmarse. Si el servidor no respondió, no se actualizó nada.'}
        </p>
        <div className={styles.errorAction}>
          <Button icon={<RotateCw size={17} aria-hidden />} onClick={() => navigate(-1)}>
            Reintentar
          </Button>
        </div>
        <p className={styles.errorHelp}>Si continúa el error, comunícate con el equipo técnico.</p>
      </div>

      <Card>
        <ListRow
          icon={<Lock size={19} />}
          title="Permisos insuficientes"
          detail="Tu cuenta no puede realizar esta acción o tu sesión terminó. Vuelve a iniciar sesión."
          right={<Tag tone="warning">Revisar</Tag>}
        />
        <ListRow
          icon={<Wifi size={19} />}
          title="Servicio temporalmente inaccesible"
          detail={`Sin confirmación de guardado. Revisa que la API responda en ${apiBaseUrl()}/api/v1/health.`}
          right={<Tag tone="danger">Fallo</Tag>}
        />
      </Card>

      <div className={styles.formActions}>
        <Button kind="secondary" onClick={() => navigate(-1)}>
          Volver al módulo anterior
        </Button>
        <Button kind="secondary" onClick={() => navigate('/panel')}>
          Ir al panel general
        </Button>
      </div>

      <Notice tone="warning">
        Ningún cambio se da por guardado hasta que el servidor lo confirma.
      </Notice>
    </div>
  );
}

/** Unknown route inside the panel. */
export function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <div className={styles.stack}>
      <PageHead title="Página no encontrada" subtitle="Esta ruta no existe en el panel" />
      <Card>
        <ListRow icon={<Compass size={19} />} title="Ruta sin pantalla asociada" detail="Revisa el menú lateral para continuar." />
      </Card>
      <div className={styles.formActions}>
        <Button onClick={() => navigate('/panel')}>Ir al panel general</Button>
      </div>
    </div>
  );
}
