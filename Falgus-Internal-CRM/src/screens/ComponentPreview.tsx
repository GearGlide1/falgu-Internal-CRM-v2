import { useState } from 'react';
import { useSession } from '../lib/session';
import { rs } from '../lib/format';
import {
  Avatar,
  BottomSheet,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  FilterChips,
  Hero,
  ListRow,
  MoneyLine,
  SearchField,
  Section,
  Skeleton,
  Toast,
  useToast
} from '../components/ui';
import { BottomActionBar, TopBar } from '../components/shell';
import { PaymentIndicator, StatusChip, StatusIndicator } from '../components/indicators';
import { Icon } from '../components/icons';

export default function ComponentPreview() {
  const { lang, setLang, t } = useSession();
  const [filter, setFilter] = useState<'all' | 'requested' | 'approved' | 'picked'>('all');
  const [query, setQuery] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const toast = useToast();

  const isHi = lang === 'hi';

  return (
    <div className="min-h-dvh bg-page">
      <TopBar
        title={isHi ? 'डिज़ाइन प्रीव्यू' : 'Design Preview'}
        sub={isHi ? 'टोकन और साझा कॉम्पोनेंट्स' : 'Tokens & Shared Components'}
        actions={
          <button
            type="button"
            onClick={() => setLang(isHi ? 'en' : 'hi')}
            className="inline-flex min-h-[48px] items-center gap-1.5 rounded-full border border-line bg-card px-3.5 t-label font-semibold text-navy active:bg-fill"
          >
            <Icon name="globe" size={18} />
            <span>{isHi ? 'EN' : 'हिन्दी'}</span>
          </button>
        }
      />

      <main className="wrap !pb-8">
        <Hero
          label={isHi ? 'आज की कुल वसूली बाकी' : 'Total balance due'}
          value={rs(150000)}
          sub={isHi ? '12 किसानों के 18 ऑर्डर · अपडेट अभी' : '18 orders across 12 farmers · Updated now'}
          badge={<StatusChip icon="clock" label={isHi ? 'बाकी' : 'Due'} tone="amber" />}
        />

        <Section title={isHi ? 'रंग और टाइपोग्राफी (Mukta)' : 'Tokens & Typography (Mukta)'}>
          <Card>
            <div className="grid grid-cols-5 gap-2">
              {[
                { name: 'Navy', hex: '#0B3A5C', cls: 'bg-navy text-white' },
                { name: 'Blue', hex: '#1F79C1', cls: 'bg-blue text-white' },
                { name: 'Leaf', hex: '#2E7D4F', cls: 'bg-green text-white' },
                { name: 'Amber', hex: '#FFF3D6', cls: 'bg-warn-tint text-warn-text border border-line' },
                { name: 'Red', hex: '#B3261E', cls: 'bg-danger text-white' }
              ].map(c => (
                <div key={c.name} className="text-center">
                  <div className={`grid h-12 place-items-center rounded-xl t-caption font-semibold ${c.cls}`}>Aa</div>
                  <div className="mt-1 t-caption font-semibold text-ink">{c.name}</div>
                </div>
              ))}
            </div>
            <div className="mt-4 space-y-2 border-t border-line pt-4">
              <div className="t-title text-ink">{isHi ? 'शीर्षक 26/700 मुक्ता' : 'Title 26/700 Mukta'}</div>
              <div className="t-strong text-ink">{isHi ? 'पंक्ति शीर्षक 16/600' : 'Row title 16/600'}</div>
              <div className="t-body text-ink-2">{isHi ? 'सामान्य पाठ 14/400 · ₹1,50,000 और ₹45,250' : 'Body 14/400 · ₹1,50,000 and ₹45,250'}</div>
              <div className="t-caption text-ink-3">{isHi ? 'न्यूनतम कैप्शन 13px' : 'Minimum caption 13px'}</div>
            </div>
          </Card>
        </Section>

        <Section title="StatusChip">
          <Card>
            <div className="t-caption font-semibold text-ink-2 mb-2">{isHi ? 'ऑर्डर स्थिति' : 'Order status'}</div>
            <div className="flex flex-wrap gap-2">
              <StatusIndicator status="requested" />
              <StatusIndicator status="approved" />
              <StatusIndicator status="picked" />
              <StatusIndicator status="rejected" />
              <StatusIndicator status="cancelled" />
            </div>
            <div className="t-caption font-semibold text-ink-2 mt-4 mb-2">{isHi ? 'भुगतान स्थिति' : 'Payment status'}</div>
            <div className="flex flex-wrap gap-2">
              <PaymentIndicator order={{ amount: 1000, paid: 0, refunded: 0, due: 1000 }} />
              <PaymentIndicator order={{ amount: 1000, paid: 400, refunded: 0, due: 600 }} />
              <PaymentIndicator order={{ amount: 1000, paid: 1000, refunded: 0, due: 0 }} />
            </div>
          </Card>
        </Section>

        <Section title="SearchField & FilterChips">
          <div className="space-y-3">
            <SearchField
              value={query}
              onChange={setQuery}
              placeholder={isHi ? 'किसान का नाम या ऑर्डर खोजें…' : 'Search farmer name or order…'}
              clearLabel={isHi ? 'साफ़ करें' : 'Clear'}
            />
            <FilterChips
              ariaLabel={t('orders')}
              value={filter}
              onChange={setFilter}
              options={[
                { v: 'all', label: t('st_all'), count: 18 },
                { v: 'requested', label: t('st_requested'), count: 4 },
                { v: 'approved', label: t('st_approved'), count: 6 },
                { v: 'picked', label: t('st_picked'), count: 8 }
              ]}
            />
          </div>
        </Section>

        <Section title="Avatar & ListRow">
          <Card flush>
            <ListRow
              leading={<Avatar name="Ramesh Patel" tone="blue" />}
              title={isHi ? 'रमेश पटेल' : 'Ramesh Patel'}
              sub={
                <span className="inline-flex items-center gap-2 pt-0.5">
                  <StatusIndicator status="approved" />
                  <span>{isHi ? '1,200 किग्रा' : '1,200 kg'}</span>
                </span>
              }
              value={rs(18000)}
              chevron
              onClick={() => toast.show(isHi ? 'रमेश पटेल चुना गया' : 'Selected Ramesh Patel')}
            />
            <ListRow
              leading={<Avatar name="Sita Devi" tone="green" />}
              title={isHi ? 'सीता देवी' : 'Sita Devi'}
              sub={
                <span className="inline-flex items-center gap-2 pt-0.5">
                  <StatusIndicator status="picked" />
                  <span>{isHi ? '800 किग्रा' : '800 kg'}</span>
                </span>
              }
              value={rs(12000)}
              chevron
              onClick={() => toast.show(isHi ? 'सीता देवी चुनी गईं' : 'Selected Sita Devi')}
            />
            <ListRow
              leading={<Avatar name="Mohan Lal" tone="amber" />}
              title={isHi ? 'मोहन लाल' : 'Mohan Lal'}
              sub={
                <span className="inline-flex items-center gap-2 pt-0.5">
                  <StatusIndicator status="requested" />
                  <span>{isHi ? '2,500 किग्रा' : '2,500 kg'}</span>
                </span>
              }
              value={rs(37500)}
              chevron
              onClick={() => toast.show(isHi ? 'मोहन लाल चुने गए' : 'Selected Mohan Lal')}
            />
          </Card>
        </Section>

        <Section title="ErrorBanner & EmptyState">
          <div className="space-y-3">
            <ErrorBanner
              tone="danger"
              onRetry={() => toast.show(isHi ? 'फिर से कोशिश की गई' : 'Retried')}
              retryLabel={t('tryAgain')}
            >
              {t('couldNotLoad')}
            </ErrorBanner>
            <ErrorBanner tone="warn" icon="wifi-off">
              {t('noInternet')}
            </ErrorBanner>
            <Card>
              <EmptyState
                icon="inbox"
                title={isHi ? 'कोई ऑर्डर नहीं' : 'No orders found'}
                text={t('noOrdersSales')}
                action={
                  <Button
                    label={t('newOrder')}
                    icon="plus"
                    small
                    onClick={() => setSheetOpen(true)}
                  />
                }
              />
            </Card>
          </div>
        </Section>

        <Section title="Skeleton">
          <Skeleton rows={2} hero avatar />
        </Section>

        <Section title="BottomActionBar">
          <Card flush className="overflow-hidden">
            <div className="bg-page/60 px-4 py-3 t-caption text-ink-2">
              {isHi ? 'नीचे पिन किया गया एक्शन बार' : 'Sticky bottom action bar'}
            </div>
            <div className="border-t border-line bg-card px-4 py-3 flex flex-col gap-2">
              <Button
                label={isHi ? 'बॉटम शीट खोलें' : 'Open BottomSheet'}
                variant="secondary"
                block
                onClick={() => setSheetOpen(true)}
              />
              <Button
                label={isHi ? 'टोस्ट दिखाएँ' : 'Show Toast'}
                icon="check"
                block
                onClick={() => toast.show(isHi ? 'सहेजा गया' : 'Saved successfully')}
              />
            </div>
          </Card>
        </Section>
      </main>

      <BottomActionBar solo className="hidden lg:block">
        <Button
          label={isHi ? 'बॉटम शीट खोलें' : 'Open BottomSheet'}
          variant="secondary"
          onClick={() => setSheetOpen(true)}
        />
        <Button
          label={isHi ? 'टोस्ट दिखाएँ' : 'Show Toast'}
          icon="check"
          onClick={() => toast.show(isHi ? 'सहेजा गया' : 'Saved successfully')}
        />
      </BottomActionBar>

      <BottomSheet
        open={sheetOpen}
        title={isHi ? 'भुगतान दर्ज करें' : 'Record payment'}
        onClose={() => setSheetOpen(false)}
        actions={
          <>
            <Button
              label={isHi ? 'पुष्टि करें' : 'Confirm'}
              block
              onClick={() => {
                setSheetOpen(false);
                toast.show(isHi ? 'भुगतान दर्ज हुआ' : 'Payment recorded');
              }}
            />
            <Button label={isHi ? 'रद्द करें' : 'Cancel'} variant="text" block onClick={() => setSheetOpen(false)} />
          </>
        }
      >
        <Card>
          <MoneyLine k={t('orderTotal')} v={rs(37500)} />
          <MoneyLine k={t('received')} v={rs(15000)} tone="ok" />
          <MoneyLine k={t('balanceDue')} v={rs(22500)} tone="due" />
        </Card>
      </BottomSheet>

      <Toast msg={toast.msg} solo />
    </div>
  );
}
