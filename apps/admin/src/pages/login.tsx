import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import logoInk from '../assets/brand/logo-mbm.png';
import { AlertTriangle } from '../components/icons';
import { Button, Notice } from '../components/ui';
import { useSession } from '../hooks/use-session';
import { apiBaseUrl } from '../services/api';
import styles from './login.module.css';

/**
 * A01 · Admin sign in. The API checks the credentials and only administrator
 * accounts get a session. Goes to A02.
 */
export function LoginPage() {
  const navigate = useNavigate();
  const { signIn, message } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const enter = async () => {
    if (!email.trim() || !password) {
      setError('Escribe tu correo y tu contraseña.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await signIn(email, password);
      setPassword('');
      navigate('/panel');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo iniciar sesión.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.page}>
      <section className={styles.intro}>
        <img src={logoInk} alt="Logotipo de Más Bosque Manu" className={styles.logo} width={220} height={220} />
        <h1 className={styles.title}>Más Bosque Manu</h1>
        <p className={styles.subtitle}>Administración del parque</p>
        <p className={styles.lead}>Incidentes, equipos y la información que los visitantes llevan sin conexión.</p>

        <div className={styles.testPlate}>
          <span className={styles.testTitle}>
            <AlertTriangle size={16} />
            Prueba local
          </span>
          <span className={styles.testDetail}>Acceso solo para la coordinación. Sin conexión con el 911.</span>
        </div>
      </section>

      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          void enter();
        }}
      >
        <h2 className={styles.formTitle}>Iniciar sesión</h2>
        <p className={styles.formLead}>Usa la cuenta de administración que te asignaron.</p>

        <div className={styles.fields}>
          <label className={styles.field} htmlFor="admin-email">
            <span className={styles.fieldLabel}>Correo electrónico</span>
            <input
              id="admin-email"
              className={styles.fieldInput}
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="username"
              placeholder="admin@bosque.test"
            />
          </label>

          <label className={styles.field} htmlFor="admin-password">
            <span className={styles.fieldLabel}>Contraseña</span>
            <input
              id="admin-password"
              className={styles.fieldInput}
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
            />
          </label>
        </div>

        {error || message ? (
          <div className={styles.error}>
            <Notice tone="danger">{error ?? message ?? ''}</Notice>
          </div>
        ) : null}

        <div className={styles.submit}>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Verificando…' : 'Entrar al panel'}
          </Button>
        </div>

        <p className={styles.help}>¿Problemas de acceso? Pide ayuda a la coordinación del parque.</p>
        <p className={styles.server}>{`Servidor: ${apiBaseUrl()}`}</p>
      </form>
    </div>
  );
}
