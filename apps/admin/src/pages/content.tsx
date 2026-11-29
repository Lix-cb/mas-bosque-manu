import { Battery, CloudSun, Droplet, FolderOpen, Map, Plus, ShieldCheck, Signpost, TriangleAlert } from '../components/icons';
import { useState } from 'react';

import { Button, Card, Field, ListRow, Modal, Notice, PageHead, Tag, type TagTone } from '../components/ui';
import { fieldStyles } from '../components/ui-styles';
import { formatDateTime } from '../constants/incident-status';
import { asSentences } from '../constants/text';
import { useApi } from '../hooks/use-api';
import { useSession } from '../hooks/use-session';
import type { ContentIcon, Publication, SafetyContent } from '../types/models';
import styles from './pages.module.css';

const ICONS: Record<ContentIcon, typeof ShieldCheck> = {
  shield: ShieldCheck,
  map: Map,
  alert: TriangleAlert,
  folder: FolderOpen,
  signpost: Signpost,
  water: Droplet,
  battery: Battery,
  weather: CloudSun,
};

const ICON_LABEL: Record<ContentIcon, string> = {
  signpost: 'Señalización',
  water: 'Agua',
  battery: 'Batería',
  weather: 'Clima',
  shield: 'Seguridad',
  map: 'Mapa',
  alert: 'Alerta',
  folder: 'General',
};

const STATUS_LABEL: Record<Publication, string> = { publicado: 'Publicado', borrador: 'Borrador', retirado: 'Retirado' };
const STATUS_TONE: Record<Publication, TagTone> = { publicado: 'success', borrador: 'warning', retirado: 'neutral' };

/**
 * A06 · Safety content (V13 in the visitor app). Published items reach the visitor's
 * offline download on its next update; drafts and retired items never leave the
 * server.
 */
export function ContentPage() {
  const { request, notify } = useSession();
  const { data, error, reload } = useApi<{ items: SafetyContent[] }>('/admin/contents');
  const [editing, setEditing] = useState<SafetyContent | 'nuevo' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const contents = data?.items ?? [];
  const drafts = contents.filter((item) => item.status === 'borrador').length;
  const published = contents.filter((item) => item.status === 'publicado').length;

  const setStatus = async (item: SafetyContent, status: Publication) => {
    setActionError(null);
    try {
      await request(`/admin/contents/${item.id}`, { method: 'PATCH', body: { status } });
      notify(
        status === 'publicado'
          ? `«${item.title}» publicado. Llegará a los visitantes en su próxima actualización.`
          : `«${item.title}» ya no está publicado.`,
      );
      await reload();
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : 'No se pudo guardar el cambio.');
    }
  };

  return (
    <div className={styles.stack}>
      <PageHead title="Contenido de seguridad" subtitle="Información disponible para visitantes" />

      <div className={styles.toolbar}>
        <Button icon={<Plus size={18} aria-hidden />} onClick={() => setEditing('nuevo')}>
          Nuevo contenido
        </Button>
        <Tag tone="warning">{`Borradores ${drafts}`}</Tag>
        <Tag tone="success">{`Publicados ${published}`}</Tag>
      </div>

      {error ? <Notice tone="warning">{error.message}</Notice> : null}
      {actionError ? <Notice tone="danger">{actionError}</Notice> : null}

      <Card>
        <h2 className={styles.sectionTitle}>Biblioteca de contenidos</h2>
        {contents.map((item) => {
          const Icon = ICONS[item.icon];
          return (
            <ListRow
              key={item.id}
              icon={<Icon size={19} />}
              title={`${item.title}${item.placement === 'destacado' ? ' (destacado)' : ''}`}
              detail={`${item.summary ? asSentences(item.summary) : 'Sin resumen'}. Versión ${item.revision}, editada el ${formatDateTime(item.updatedAt)}${
                item.updatedBy ? ` por ${item.updatedBy}` : ''
              }.`}
              right={
                <div className={styles.inlineActions}>
                  <Tag tone={STATUS_TONE[item.status]}>{STATUS_LABEL[item.status]}</Tag>
                  <Button kind="ghost" onClick={() => setEditing(item)}>
                    Editar
                  </Button>
                  {item.status === 'publicado' ? (
                    <Button kind="ghost" onClick={() => void setStatus(item, 'borrador')}>
                      Despublicar
                    </Button>
                  ) : (
                    <Button kind="ghost" onClick={() => void setStatus(item, 'publicado')}>
                      Publicar
                    </Button>
                  )}
                </div>
              }
            />
          );
        })}
      </Card>

      <div className={styles.highlight}>
        <p className={styles.highlightBody}>
          Los cambios deben revisarse antes de publicarse. Al publicar, la app del visitante
          descarga la nueva versión la próxima vez que alcance el servidor y la guarda para
          consultarla sin conexión.
        </p>
      </div>

      {editing ? (
        <ContentEditor
          content={editing === 'nuevo' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={async (message) => {
            setEditing(null);
            notify(message);
            await reload();
          }}
        />
      ) : null}
    </div>
  );
}

function ContentEditor({
  content,
  onClose,
  onSaved,
}: {
  content: SafetyContent | null;
  onClose: () => void;
  onSaved: (message: string) => void | Promise<void>;
}) {
  const { request } = useSession();
  const [title, setTitle] = useState(content?.title ?? '');
  const [summary, setSummary] = useState(content?.summary ?? '');
  const [body, setBody] = useState(content?.body ?? '');
  const [icon, setIcon] = useState<ContentIcon>(content?.icon ?? 'folder');
  const [placement, setPlacement] = useState<SafetyContent['placement']>(content?.placement ?? 'lista');
  const [status, setStatus] = useState<Publication>(content?.status ?? 'borrador');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const titleError = title.trim().length < 3;

  const submit = async () => {
    if (titleError) return;
    setSaving(true);
    setError(null);
    const payload = { title: title.trim(), summary: summary.trim() || null, body: body.trim() || null, icon, placement, status };
    try {
      if (content) {
        await request(`/admin/contents/${content.id}`, { method: 'PATCH', body: payload });
      } else {
        await request('/admin/contents', { body: payload });
      }
      await onSaved(
        status === 'publicado'
          ? `«${payload.title}» guardado y publicado.`
          : `«${payload.title}» guardado como ${STATUS_LABEL[status].toLocaleLowerCase('es-MX')}; no es visible para los visitantes.`,
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo guardar el contenido.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title={content ? `Editar «${content.title}»` : 'Nuevo contenido'}
      description="Solo lo publicado llega a la app del visitante."
      onClose={onClose}
      actions={
        <>
          <Button kind="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={() => void submit()} disabled={titleError || saving}>
            {saving ? 'Guardando…' : 'Guardar cambios'}
          </Button>
        </>
      }
    >
      <div className={styles.formGrid}>
        <Field label="Título" htmlFor="content-title">
          <input id="content-title" className={fieldStyles.input} value={title} onChange={(event) => setTitle(event.target.value)} aria-invalid={titleError} />
          {titleError ? <p className={styles.fieldError}>El título necesita al menos tres caracteres.</p> : null}
        </Field>
        <Field label="Resumen" htmlFor="content-summary">
          <input id="content-summary" className={fieldStyles.input} value={summary} onChange={(event) => setSummary(event.target.value)} />
        </Field>
        <Field label="Cuerpo" htmlFor="content-body">
          <textarea id="content-body" className={fieldStyles.textarea} value={body} onChange={(event) => setBody(event.target.value)} maxLength={4000} />
        </Field>
        <div className={styles.fieldRow}>
          <Field label="Ícono" htmlFor="content-icon">
            <select id="content-icon" className={fieldStyles.select} value={icon} onChange={(event) => setIcon(event.target.value as ContentIcon)}>
              {(Object.keys(ICON_LABEL) as ContentIcon[]).map((option) => (
                <option key={option} value={option}>
                  {ICON_LABEL[option]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Ubicación en la app" htmlFor="content-placement">
            <select
              id="content-placement"
              className={fieldStyles.select}
              value={placement}
              onChange={(event) => setPlacement(event.target.value as SafetyContent['placement'])}
            >
              <option value="lista">Lista de consejos</option>
              <option value="destacado">Tarjeta destacada</option>
            </select>
          </Field>
        </div>
        <Field label="Estado" htmlFor="content-status">
          <select id="content-status" className={fieldStyles.select} value={status} onChange={(event) => setStatus(event.target.value as Publication)}>
            <option value="borrador">Borrador (privado)</option>
            <option value="publicado">Publicado (llega a los visitantes)</option>
            <option value="retirado">Retirado</option>
          </select>
        </Field>
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </div>
    </Modal>
  );
}
