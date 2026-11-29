import { KeyRound, Pencil, Plus, ShieldCheck, UserCheck, UserX, Users } from '../components/icons';
import { useState } from 'react';

import { Button, Card, Field, ListRow, Modal, Notice, PageHead, Tag, type TagTone } from '../components/ui';
import { fieldStyles } from '../components/ui-styles';
import { formatDateTime } from '../constants/incident-status';
import { asSentences } from '../constants/text';
import { useApi } from '../hooks/use-api';
import { useSession } from '../hooks/use-session';
import type { StaffAvailability, StaffMember, StaffRole, Team, TeamAvailability } from '../types/models';
import styles from './pages.module.css';

const TEAM_LABEL: Record<TeamAvailability, string> = {
  en_linea: 'En línea',
  ocupado: 'Ocupado',
  inactivo: 'Inactivo',
  gestion: 'Gestión',
};

const TEAM_TONE: Record<TeamAvailability, TagTone> = {
  en_linea: 'success',
  ocupado: 'danger',
  inactivo: 'info',
  gestion: 'info',
};

const STAFF_AVAILABILITY: Record<StaffAvailability, string> = {
  en_turno: 'En turno',
  ocupado: 'Ocupado',
  fuera_de_turno: 'Fuera de turno',
};

/**
 * A04 · Rescue teams and staff accounts. Accounts are real (stored in the database
 * with a hashed password). Deactivating an account closes its sessions at once and
 * keeps its history in the incidents it handled.
 */
export function RescuersPage() {
  const { request, notify, profile } = useSession();
  const teams = useApi<{ items: Team[] }>('/admin/teams', 15_000);
  const staff = useApi<{ items: StaffMember[] }>('/admin/staff', 15_000);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [resetting, setResetting] = useState<StaffMember | null>(null);
  const [toggling, setToggling] = useState<StaffMember | null>(null);
  const [creatingTeam, setCreatingTeam] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const members = staff.data?.items ?? [];
  const available = members.filter((member) => member.role === 'rescatista' && member.isActive && member.availability === 'en_turno').length;

  const reloadAll = async () => {
    await Promise.all([teams.reload(), staff.reload()]);
  };

  const setTeamAvailability = async (team: Team, availability: TeamAvailability) => {
    setError(null);
    try {
      await request(`/admin/teams/${team.id}`, { method: 'PATCH', body: { availability } });
      notify(`Disponibilidad de ${team.name} guardada.`);
      await teams.reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo guardar la disponibilidad.');
    }
  };

  const toggleActive = async (member: StaffMember) => {
    setError(null);
    try {
      await request(`/admin/staff/${member.id}/${member.isActive ? 'deactivate' : 'activate'}`, { method: 'POST' });
      notify(member.isActive ? `${member.displayName} ya no puede iniciar sesión.` : `${member.displayName} puede volver a iniciar sesión.`);
      setToggling(null);
      await staff.reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo cambiar el estado de la cuenta.');
      setToggling(null);
    }
  };

  return (
    <div className={styles.stack}>
      <PageHead title="Rescatistas" subtitle="Personal y accesos autorizados" />

      <div className={styles.toolbar}>
        <Button icon={<Plus size={18} aria-hidden />} onClick={() => setCreating(true)}>
          Agregar rescatista
        </Button>
        <Button kind="secondary" icon={<Users size={18} aria-hidden />} onClick={() => setCreatingTeam(true)}>
          Agregar equipo
        </Button>
        <Tag tone="success">{`Disponibles ${available}`}</Tag>
      </div>

      {error ? <Notice tone="danger">{error}</Notice> : null}
      {teams.error || staff.error ? <Notice tone="warning">{(teams.error ?? staff.error)?.message ?? ''}</Notice> : null}

      <Card>
        <h2 className={styles.sectionTitle}>Equipo de respuesta</h2>
        {(teams.data?.items ?? []).map((team) => (
          <ListRow
            key={team.id}
            icon={<Users size={19} />}
            title={team.name}
            detail={`${team.note ? asSentences(team.note) : 'Sin nota'}. ${team.members} ${team.members === 1 ? 'integrante' : 'integrantes'}, ${team.openIncidents} ${team.openIncidents === 1 ? 'incidente abierto' : 'incidentes abiertos'}.`}
            right={
              <div className={styles.inlineActions}>
                <Tag tone={TEAM_TONE[team.availability]}>{TEAM_LABEL[team.availability]}</Tag>
                <select
                  className={fieldStyles.select}
                  style={{ width: 150, minHeight: 38 }}
                  value={team.availability}
                  onChange={(event) => void setTeamAvailability(team, event.target.value as TeamAvailability)}
                  aria-label={`Disponibilidad de ${team.name}`}
                >
                  {(Object.keys(TEAM_LABEL) as TeamAvailability[]).map((option) => (
                    <option key={option} value={option}>
                      {TEAM_LABEL[option]}
                    </option>
                  ))}
                </select>
              </div>
            }
          />
        ))}
      </Card>

      <Card>
        <h2 className={styles.sectionTitle}>Cuentas del personal</h2>
        {members.map((member) => (
          <ListRow
            key={member.id}
            icon={member.isActive ? <UserCheck size={19} /> : <UserX size={19} />}
            title={`${member.displayName}${member.id === profile?.id ? ' (tú)' : ''}`}
            detail={`${member.email}. ${member.role === 'administrador' ? 'Administración' : 'Rescatista'}, ${
              member.teamName ?? 'sin equipo'
            }, ${STAFF_AVAILABILITY[member.availability].toLocaleLowerCase('es-MX')}. ${member.openAssignments} abiertos. Último acceso: ${
              member.lastLoginAt ? formatDateTime(member.lastLoginAt) : 'nunca'
            }.`}
            right={
              <div className={styles.inlineActions}>
                <Tag tone={member.isActive ? 'success' : 'neutral'}>{member.isActive ? 'Activa' : 'Desactivada'}</Tag>
                <Button kind="ghost" icon={<Pencil size={15} aria-hidden />} onClick={() => setEditing(member)}>
                  Editar
                </Button>
                <Button kind="ghost" icon={<KeyRound size={15} aria-hidden />} onClick={() => setResetting(member)}>
                  Contraseña
                </Button>
                {member.id !== profile?.id ? (
                  <Button kind="ghost" onClick={() => setToggling(member)}>
                    {member.isActive ? 'Desactivar' : 'Reactivar'}
                  </Button>
                ) : null}
              </div>
            }
          />
        ))}
      </Card>

      <div className={styles.highlight}>
        <h2 className={styles.highlightTitle}>Acceso basado en roles</h2>
        <p className={styles.highlightBody}>
          Solo las cuentas de administración entran a este panel; las de rescatista solo a su app.
          El servidor revisa el rol y el estado de la cuenta en cada solicitud.
        </p>
      </div>

      {creating ? (
        <StaffModal
          teams={teams.data?.items ?? []}
          onClose={() => setCreating(false)}
          onSaved={async (message) => {
            setCreating(false);
            notify(message);
            await reloadAll();
          }}
        />
      ) : null}
      {editing ? (
        <StaffModal
          member={editing}
          teams={teams.data?.items ?? []}
          onClose={() => setEditing(null)}
          onSaved={async (message) => {
            setEditing(null);
            notify(message);
            await reloadAll();
          }}
        />
      ) : null}
      {resetting ? (
        <PasswordModal
          member={resetting}
          onClose={() => setResetting(null)}
          onSaved={(message) => {
            setResetting(null);
            notify(message);
          }}
        />
      ) : null}
      {creatingTeam ? (
        <TeamModal
          onClose={() => setCreatingTeam(false)}
          onSaved={async (message) => {
            setCreatingTeam(false);
            notify(message);
            await teams.reload();
          }}
        />
      ) : null}

      <Modal
        open={toggling !== null}
        title={toggling?.isActive ? '¿Desactivar la cuenta?' : '¿Reactivar la cuenta?'}
        description={
          toggling
            ? toggling.isActive
              ? `${toggling.displayName} perderá el acceso de inmediato. Sus ${toggling.openAssignments} incidentes abiertos seguirán asignados hasta que los reasignes.`
              : `${toggling.displayName} podrá volver a iniciar sesión con su contraseña actual.`
            : undefined
        }
        onClose={() => setToggling(null)}
        actions={
          <>
            <Button kind="secondary" onClick={() => setToggling(null)}>
              Cancelar
            </Button>
            <Button kind={toggling?.isActive ? 'danger' : 'primary'} onClick={() => toggling && void toggleActive(toggling)}>
              {toggling?.isActive ? 'Desactivar' : 'Reactivar'}
            </Button>
          </>
        }
      />
    </div>
  );
}

function StaffModal({
  member,
  teams,
  onClose,
  onSaved,
}: {
  member?: StaffMember;
  teams: Team[];
  onClose: () => void;
  onSaved: (message: string) => void | Promise<void>;
}) {
  const { request } = useSession();
  const [displayName, setDisplayName] = useState(member?.displayName ?? '');
  const [email, setEmail] = useState(member?.email ?? '');
  const [role, setRole] = useState<StaffRole>(member?.role ?? 'rescatista');
  const [teamId, setTeamId] = useState(member?.teamId ?? teams.find((team) => team.availability !== 'gestion')?.id ?? '');
  const [availability, setAvailability] = useState<StaffAvailability>(member?.availability ?? 'en_turno');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nameError = touched && displayName.trim().length < 3;
  const emailError = touched && !member && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const passwordError = touched && !member && password.length < 8;

  const submit = async () => {
    setTouched(true);
    if (displayName.trim().length < 3) return;
    if (!member && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || password.length < 8)) return;
    setSaving(true);
    setError(null);
    try {
      if (member) {
        await request(`/admin/staff/${member.id}`, {
          method: 'PATCH',
          body: { displayName: displayName.trim(), role, teamId: teamId || null, availability },
        });
        await onSaved(`Cuenta de ${displayName.trim()} actualizada.`);
      } else {
        await request('/admin/staff', {
          body: { displayName: displayName.trim(), email: email.trim(), role, teamId: teamId || null, password },
        });
        await onSaved(`Cuenta de ${displayName.trim()} creada. Comparte la contraseña temporal en persona.`);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo guardar la cuenta.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title={member ? `Editar «${member.displayName}»` : 'Agregar rescatista'}
      description={
        member
          ? 'Si cambias el rol, la persona tendrá que iniciar sesión de nuevo.'
          : 'Se crea una cuenta real. La contraseña se guarda cifrada y no se vuelve a mostrar.'
      }
      onClose={onClose}
      actions={
        <>
          <Button kind="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={() => void submit()} icon={<ShieldCheck size={17} aria-hidden />} disabled={saving}>
            {saving ? 'Guardando…' : member ? 'Guardar cambios' : 'Crear cuenta'}
          </Button>
        </>
      }
    >
      <div className={styles.formGrid}>
        <Field label="Nombre visible" htmlFor="staff-name">
          <input
            id="staff-name"
            className={fieldStyles.input}
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            aria-invalid={nameError}
            placeholder="Ej. Operador Delta"
          />
          {nameError ? <p className={styles.fieldError}>Escribe al menos tres caracteres.</p> : null}
        </Field>
        {member ? null : (
          <Field label="Correo" htmlFor="staff-email">
            <input
              id="staff-email"
              className={fieldStyles.input}
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={emailError}
              placeholder="nombre@bosque.test"
            />
            {emailError ? <p className={styles.fieldError}>Escribe un correo válido.</p> : null}
          </Field>
        )}
        <div className={styles.fieldRow}>
          <Field label="Rol" htmlFor="staff-role">
            <select id="staff-role" className={fieldStyles.select} value={role} onChange={(event) => setRole(event.target.value as StaffRole)}>
              <option value="rescatista">Rescatista</option>
              <option value="administrador">Administración</option>
            </select>
          </Field>
          <Field label="Equipo" htmlFor="staff-team">
            <select id="staff-team" className={fieldStyles.select} value={teamId} onChange={(event) => setTeamId(event.target.value)}>
              <option value="">Sin equipo</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {member ? (
          <Field label="Disponibilidad" htmlFor="staff-availability">
            <select
              id="staff-availability"
              className={fieldStyles.select}
              value={availability}
              onChange={(event) => setAvailability(event.target.value as StaffAvailability)}
            >
              {(Object.keys(STAFF_AVAILABILITY) as StaffAvailability[]).map((option) => (
                <option key={option} value={option}>
                  {STAFF_AVAILABILITY[option]}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <Field label="Contraseña temporal" htmlFor="staff-password">
            <input
              id="staff-password"
              className={fieldStyles.input}
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={passwordError}
              autoComplete="new-password"
            />
            {passwordError ? <p className={styles.fieldError}>Usa al menos 8 caracteres.</p> : null}
          </Field>
        )}
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </div>
    </Modal>
  );
}

function PasswordModal({ member, onClose, onSaved }: { member: StaffMember; onClose: () => void; onSaved: (message: string) => void }) {
  const { request } = useSession();
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (password.length < 8) {
      setError('Usa al menos 8 caracteres.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await request(`/admin/staff/${member.id}/password`, { body: { password } });
      onSaved(`Contraseña de ${member.displayName} actualizada. Sus sesiones abiertas se cerraron.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo cambiar la contraseña.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title={`Nueva contraseña para «${member.displayName}»`}
      description="Las sesiones abiertas de esta cuenta se cerrarán."
      onClose={onClose}
      actions={
        <>
          <Button kind="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={() => void submit()} disabled={saving}>
            {saving ? 'Guardando…' : 'Cambiar contraseña'}
          </Button>
        </>
      }
    >
      <div className={styles.formGrid}>
        <Field label="Contraseña nueva" htmlFor="reset-password">
          <input
            id="reset-password"
            className={fieldStyles.input}
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
          />
        </Field>
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </div>
    </Modal>
  );
}

function TeamModal({ onClose, onSaved }: { onClose: () => void; onSaved: (message: string) => void | Promise<void> }) {
  const { request } = useSession();
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [availability, setAvailability] = useState<TeamAvailability>('en_linea');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (name.trim().length < 3) {
      setError('Escribe al menos tres caracteres.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await request('/admin/teams', { body: { name: name.trim(), note: note.trim() || null, availability } });
      await onSaved(`Equipo «${name.trim()}» creado.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo crear el equipo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title="Agregar equipo"
      onClose={onClose}
      actions={
        <>
          <Button kind="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={() => void submit()} disabled={saving}>
            {saving ? 'Guardando…' : 'Crear equipo'}
          </Button>
        </>
      }
    >
      <div className={styles.formGrid}>
        <Field label="Nombre del equipo" htmlFor="team-name">
          <input
            id="team-name"
            className={fieldStyles.input}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ej. Equipo Delta"
          />
        </Field>
        <Field label="Nota" htmlFor="team-note">
          <input id="team-note" className={fieldStyles.input} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Ej. Turno vespertino" />
        </Field>
        <Field label="Disponibilidad" htmlFor="team-availability">
          <select
            id="team-availability"
            className={fieldStyles.select}
            value={availability}
            onChange={(event) => setAvailability(event.target.value as TeamAvailability)}
          >
            {(Object.keys(TEAM_LABEL) as TeamAvailability[]).map((option) => (
              <option key={option} value={option}>
                {TEAM_LABEL[option]}
              </option>
            ))}
          </select>
        </Field>
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </div>
    </Modal>
  );
}
