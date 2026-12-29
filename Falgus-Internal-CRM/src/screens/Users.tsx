import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { copyText, dayTime, formatPhone } from '../lib/format';
import type { Team, User } from '../lib/types';
import { BottomActionBar, OfflineBanner, Rail, TopBar } from '../components/shell';
import {
  Avatar,
  BottomSheet,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Field,
  FilterChips,
  Label,
  Skeleton
} from '../components/ui';
import { Toast, useToast } from '../components/sheet';

export default function Users() {
  const nav = useNavigate();
  const { ready, user, data, online, t, refresh, errText } = useSession();
  const { msg, show } = useToast();

  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [team, setTeam] = useState<Team>('sales');

  const [confirmUser, setConfirmUser] = useState<{ kind: 'reset' | 'toggle'; target: User } | null>(null);
  const [generatedPw, setGeneratedPw] = useState<{ name: string; password: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (ready && !user) return <Navigate to="/login" replace />;

  if (user && user.team !== 'admin') {
    return (
      <>
        <TopBar title={t('users')} onBack={() => nav('/')} />
        <main className="wrap">
          <div className="narrow">
            <Card>
              <EmptyState
                icon="shield"
                text={t('onlyAdmin')}
                action={<Button variant="secondary" label={t('goHome')} onClick={() => nav('/')} />}
              />
            </Card>
          </div>
        </main>
        <Rail active="home" />
      </>
    );
  }

  const users = data?.users ?? [];
  const digits = phone.replace(/\D/g, '').slice(0, 10);
  const canAdd = name.trim().length > 0 && digits.length === 10 && online && !busy;

  async function createUser(e?: React.FormEvent) {
    e?.preventDefault();
    if (!canAdd) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ user: User; password: string }>('POST', '/api/users', {
        name: name.trim(),
        phone: digits,
        team
      });
      await refresh();
      setAddOpen(false);
      setName('');
      setPhone('');
      setTeam('sales');
      setGeneratedPw({ name: r.user.name, password: r.password });
    } catch (ex) {
      setErr(errText(ex));
    } finally {
      setBusy(false);
    }
  }

  async function runConfirm() {
    if (!confirmUser || !online || busy) return;
    setBusy(true);
    setErr(null);
    try {
      if (confirmUser.kind === 'reset') {
        const r = await api<{ password: string }>('POST', `/api/users/${confirmUser.target.id}/reset-password`, {});
        setConfirmUser(null);
        setGeneratedPw({ name: confirmUser.target.name, password: r.password });
      } else {
        await api('POST', `/api/users/${confirmUser.target.id}/active`, { active: !confirmUser.target.active });
        setConfirmUser(null);
        show(t('saved'));
      }
      await refresh();
    } catch (ex) {
      setErr(errText(ex));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <TopBar title={t('users')} onBack={() => (window.history.length > 1 ? nav(-1) : nav('/'))} />
      <main className="wrap">
        <div className="narrow">
          <OfflineBanner />
          {!data ? (
            <Skeleton rows={4} avatar />
          ) : users.length === 0 ? (
            <Card>
              <EmptyState icon="users" text={t('noUsers')} />
            </Card>
          ) : (
            <div className="flex flex-col gap-3">
              {users.map(u => {
                const isSelf = u.id === user?.id;
                const roleLabel = u.team === 'admin' ? t('admin') : u.team === 'ops' ? t('ops') : t('sales');
                return (
                  <Card key={u.id}>
                    <div className="flex items-start gap-3">
                      <Avatar name={u.name} tone={u.active ? 'blue' : 'amber'} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="t-strong text-ink">{u.name}</span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 t-caption font-semibold ${
                              u.active ? 'bg-green-tint text-green-text' : 'bg-danger-tint text-danger'
                            }`}
                          >
                            {u.active ? t('active') : t('inactive')}
                          </span>
                        </div>
                        <div className="mt-0.5 t-caption text-ink-2">
                          {roleLabel} · <span className="num">{formatPhone(u.phone)}</span>
                          {u.email ? ` · ${u.email}` : ''}
                        </div>
                        <div className="mt-0.5 t-caption text-ink-2">
                          {t('lastLogin')}: {u.lastLoginAt ? dayTime(u.lastLoginAt) : t('neverLoggedIn')}
                        </div>
                      </div>
                    </div>
                    {!isSelf ? (
                      <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
                        <Button
                          variant="secondary"
                          small
                          label={t('resetPassword')}
                          disabled={!online}
                          onClick={() => {
                            setErr(null);
                            setConfirmUser({ kind: 'reset', target: u });
                          }}
                        />
                        <Button
                          variant={u.active ? 'destructive' : 'tonal'}
                          small
                          label={u.active ? t('deactivateUser') : t('activateUser')}
                          disabled={!online}
                          onClick={() => {
                            setErr(null);
                            setConfirmUser({ kind: 'toggle', target: u });
                          }}
                        />
                      </div>
                    ) : (
                      <div className="mt-2 border-t border-line pt-2 t-caption text-ink-2">{t('ownAccountNote')}</div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </main>

      <BottomActionBar solo>
        <Button
          label={t('addUser')}
          icon="plus"
          block
          disabled={!online}
          disabledReason={!online ? t('noInternet') : undefined}
          onClick={() => {
            setErr(null);
            setAddOpen(true);
          }}
        />
      </BottomActionBar>

      <Toast msg={msg} solo />
      <Rail active="users" />

      <BottomSheet
        open={addOpen}
        title={t('addUser')}
        onClose={() => setAddOpen(false)}
        actions={
          <>
            <Button
              label={t('addUser')}
              block
              loading={busy}
              disabled={!canAdd}
              disabledReason={
                !online
                  ? t('noInternet')
                  : !name.trim()
                    ? t('nameRequired')
                    : digits.length !== 10
                      ? t('mobileInvalid')
                      : undefined
              }
              onClick={() => { void createUser(); }}
            />
            <Button variant="text" label={t('goBack')} block onClick={() => setAddOpen(false)} />
          </>
        }
      >
        <form onSubmit={createUser}>
          {err ? (
            <div className="mb-3">
              <ErrorBanner tone="danger">{err}</ErrorBanner>
            </div>
          ) : null}
          <Field label={t('userName')} value={name} onChange={setName} autoFocus maxLength={60} />
          <Field
            label={t('mobile')}
            value={phone}
            onChange={v => setPhone(v.replace(/\D/g, '').slice(0, 10))}
            inputMode="tel"
            placeholder="98765 43210"
          />
          <div className="mt-4">
            <Label className="mb-2">{t('userRole')}</Label>
            <FilterChips<Team>
              value={team}
              onChange={setTeam}
              ariaLabel={t('userRole')}
              options={[
                { v: 'sales', label: t('sales') },
                { v: 'ops', label: t('ops') },
                { v: 'admin', label: t('admin') }
              ]}
            />
          </div>
        </form>
      </BottomSheet>

      <BottomSheet
        open={!!confirmUser}
        title={confirmUser?.kind === 'reset' ? t('resetPasswordTitle') : t('deactivateTitle')}
        onClose={() => setConfirmUser(null)}
        actions={
          <>
            <Button
              variant={confirmUser?.kind === 'toggle' && confirmUser.target.active ? 'destructive-fill' : 'primary'}
              label={
                confirmUser?.kind === 'reset'
                  ? t('resetPassword')
                  : confirmUser?.target.active
                    ? t('deactivateUser')
                    : t('activateUser')
              }
              block
              loading={busy}
              disabled={!online}
              onClick={() => { void runConfirm(); }}
            />
            <Button variant="text" label={t('goBack')} block onClick={() => setConfirmUser(null)} />
          </>
        }
      >
        {err ? (
          <div className="mb-3">
            <ErrorBanner tone="danger">{err}</ErrorBanner>
          </div>
        ) : null}
        <p className="m-0 t-body text-ink-2">
          {confirmUser?.kind === 'reset'
            ? t('resetPasswordDesc', { name: confirmUser.target.name })
            : confirmUser
              ? t('deactivateDesc', { name: confirmUser.target.name })
              : ''}
        </p>
      </BottomSheet>

      <BottomSheet
        open={!!generatedPw}
        title={t('generatedPasswordTitle')}
        onClose={() => setGeneratedPw(null)}
        actions={
          <>
            <Button
              icon="copy"
              label={t('copy')}
              block
              onClick={async () => {
                if (!generatedPw) return;
                const ok = await copyText(generatedPw.password);
                show(ok ? t('copied') : t('copyFailed'));
              }}
            />
            <Button variant="text" label={t('goBack')} block onClick={() => setGeneratedPw(null)} />
          </>
        }
      >
        <p className="m-0 t-label text-ink-2">{generatedPw?.name}</p>
        <div className="mt-3 select-all rounded-card border border-line bg-page p-5 text-center font-mono text-[24px] font-bold tracking-widest text-ink">
          {generatedPw?.password}
        </div>
        <p className="mb-0 mt-3 t-caption text-ink-2">{t('generatedPasswordNote')}</p>
      </BottomSheet>
    </>
  );
}
