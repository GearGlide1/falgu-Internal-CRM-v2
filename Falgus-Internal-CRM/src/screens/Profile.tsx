import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useSession } from '../lib/session';
import { formatPhone } from '../lib/format';
import { BottomActionBar, OfflineBanner, Rail, TopBar } from '../components/shell';
import { Avatar, BottomSheet, Button, Card, ListRow, Section } from '../components/ui';
import { Icon } from '../components/icons';

export default function Profile() {
  const nav = useNavigate();
  const { ready, user, lang, setLang, logout, t } = useSession();
  const [confirmOut, setConfirmOut] = useState(false);

  if (ready && !user) return <Navigate to="/login" replace />;
  if (!user) return null;

  const roleLabel = user.team === 'admin' ? t('admin') : user.team === 'ops' ? t('ops') : t('sales');

  return (
    <>
      <TopBar title={t('profile')} onBack={() => (window.history.length > 1 ? nav(-1) : nav('/'))} />
      <main className="wrap">
        <div className="narrow">
          <OfflineBanner />

          {/* Identity card */}
          <Card>
            <div className="flex items-center gap-4">
              <Avatar name={user.name} size="lg" tone="navy" />
              <div className="min-w-0">
                <h2 className="m-0 truncate t-title text-ink">{user.name}</h2>
                <div className="t-label text-ink-2">{roleLabel}</div>
                <div className="t-caption text-ink-2 num">
                  +91 {formatPhone(user.phone)}
                  {user.email ? ` · ${user.email}` : ''}
                </div>
              </div>
            </div>
          </Card>

          {/* Language two-option segmented control */}
          <Section title={t('language')}>
            <div
              role="group"
              aria-label={t('language')}
              className="grid grid-cols-2 gap-1 rounded-full border border-line bg-card p-1"
            >
              {(['en', 'hi'] as const).map(code => {
                const active = lang === code;
                return (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setLang(code)}
                    className={`min-h-[48px] rounded-full t-label font-semibold transition-colors duration-fast ease-token ${
                      active ? 'bg-navy text-white' : 'text-ink-2 active:bg-fill'
                    }`}
                  >
                    {code === 'en' ? t('english') : t('hindi')}
                  </button>
                );
              })}
            </div>
          </Section>

          <Section title={t('links')}>
            <Card flush>
              {user.team === 'ops' || user.team === 'admin' ? (
                <ListRow
                  leading={<Icon name="history" size={20} className="text-ink-2" />}
                  title={t('auditLog')}
                  onClick={() => nav('/activity')}
                  chevron
                />
              ) : null}
              {user.team === 'admin' ? (
                <>
                  <ListRow
                    leading={<Icon name="chart" size={20} className="text-ink-2" />}
                    title={t('reports')}
                    onClick={() => nav('/reports')}
                    chevron
                  />
                  <ListRow
                    leading={<Icon name="user-cog" size={20} className="text-ink-2" />}
                    title={t('users')}
                    onClick={() => nav('/users')}
                    chevron
                  />
                  <ListRow
                    leading={<Icon name="settings" size={20} className="text-ink-2" />}
                    title={t('settings')}
                    onClick={() => nav('/settings')}
                    chevron
                  />
                </>
              ) : null}
              <ListRow
                leading={<Icon name="shield" size={20} className="text-ink-2" />}
                title={t('gateCheckLink')}
                onClick={() => nav('/gate')}
                chevron
              />
            </Card>
          </Section>

          <div className="mt-6 text-center t-caption text-ink-2">{t('appVersion')} 1.0.0</div>
        </div>
      </main>

      <BottomActionBar solo>
        <Button
          variant="destructive"
          icon="logout"
          label={t('signOut')}
          block
          onClick={() => setConfirmOut(true)}
        />
      </BottomActionBar>

      <Rail active="me" />

      <BottomSheet
        open={confirmOut}
        title={t('signOutConfirm')}
        onClose={() => setConfirmOut(false)}
        actions={
          <>
            <Button
              variant="destructive-fill"
              label={t('signOut')}
              block
              onClick={() => {
                logout();
                nav('/login', { replace: true });
              }}
            />
            <Button variant="text" label={t('goBack')} block onClick={() => setConfirmOut(false)} />
          </>
        }
      />
    </>
  );
}
