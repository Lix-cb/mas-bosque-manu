import { Lock, Plus, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  Button,
  Notice,
} from '../components/ui';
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
        <div className={styles.mark} aria-hidden>
          <ShieldCheck size={30} color="#fff" />
        </div>
        <h1 className={styles.title}>Más Bosque Manu</h1>
        <p className={styles.subtitle}>Central de administración</p>
        <p className={styles.lead}>Seguridad, coordinación y seguimiento para el bosque.</p>

        <div className={styles.restricted}>
          <Lock size={18} aria-hidden />
          <span className={styles.restrictedLabel}>ACCESO RESTRINGIDO · PRUEBA LOCAL</span>
        </div>
      </section>

      <form
        className={styles.formCard}
        onSubmit={(event) => {
          event.preventDefault();
          void enter();
        }}
      >
        <h2 className={styles.formTitle}>Iniciar sesión</h2>
        <p className={styles.formLead}>Ingresa tus credenciales autorizadas</p>

        <div className={styles.fields}>
          <div className={styles.fieldShell}>
            <label className={styles.fieldLabel} htmlFor="admin-email">
              Correo electrónico
            </label>
            <input
              id="admin-email"
              className={styles.fieldInput}
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="username"
              placeholder="admin@bosque.test"
            />
          </div>

          <div className={styles.fieldShell}>
            <label className={styles.fieldLabel} htmlFor="admin-password">
              Contraseña
            </label>
            <input
              id="admin-password"
              className={styles.fieldInput}
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
            />
          </div>
        </div>

        <div className={styles.submit}>
          <Button type="submit" icon={<Plus size={18} aria-hidden />} disabled={submitting}>
            {submitting ? 'Verificando…' : 'Entrar al panel'}
          </Button>
        </div>

        <p className={styles.help}>¿Problemas de acceso? Contacta al administrador.</p>

        {error || message ? (
          <div className={styles.demoNote}>
            <Notice tone="danger">{error ?? message ?? ''}</Notice>
          </div>
        ) : null}

        <p className={styles.help}>Servidor: {apiBaseUrl()}</p>
      </form>
    </div>
  );
}
