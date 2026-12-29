/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        page: 'var(--page)',
        card: 'var(--card)',
        fill: 'var(--fill)',
        ink: {
          DEFAULT: 'var(--text)',
          2: 'var(--text-2)',
          3: 'var(--text-3)',
          inv: 'var(--inv)'
        },
        line: {
          DEFAULT: 'var(--border)',
          strong: 'var(--border-strong)'
        },
        navy: {
          DEFAULT: 'var(--navy)',
          pressed: 'var(--navy-pressed)'
        },
        blue: {
          DEFAULT: 'var(--blue)',
          text: 'var(--blue-text)',
          tint: 'var(--blue-tint)',
          tint2: 'var(--blue-tint-2)'
        },
        green: {
          DEFAULT: 'var(--green)',
          text: 'var(--green-text)',
          tint: 'var(--green-tint)'
        },
        warn: {
          text: 'var(--warn-text)',
          tint: 'var(--warn-tint)'
        },
        danger: {
          DEFAULT: 'var(--danger)',
          tint: 'var(--danger-tint)'
        },
        grey: {
          text: 'var(--grey-text)',
          tint: 'var(--grey-tint)'
        }
      },
      fontFamily: {
        sans: ['"Mukta"', '"Noto Sans"', '"Noto Sans Devanagari"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif']
      },
      fontSize: {
        display: ['38px', { lineHeight: '44px', letterSpacing: '-0.025em', fontWeight: '700' }],
        title: ['26px', { lineHeight: '34px', letterSpacing: '-0.015em', fontWeight: '700' }],
        section: ['17px', { lineHeight: '24px', fontWeight: '600' }],
        body: ['14.5px', { lineHeight: '21px', fontWeight: '400' }],
        label: ['14px', { lineHeight: '20px', fontWeight: '500' }],
        caption: ['13px', { lineHeight: '18px', fontWeight: '400' }],
        btn: ['16px', { lineHeight: '20px', letterSpacing: '0.01em', fontWeight: '600' }]
      },
      spacing: {
        1: '4px',
        2: '8px',
        3: '12px',
        4: '16px',
        6: '24px',
        8: '32px'
      },
      borderRadius: {
        hero: '20px',
        card: '16px',
        sheet: '20px',
        field: '12px'
      },
      boxShadow: {
        hero: 'var(--shadow-hero)',
        sheet: 'var(--shadow-sheet)',
        toast: 'var(--shadow-toast)',
        fab: 'var(--shadow-fab)'
      },
      transitionTimingFunction: {
        token: 'cubic-bezier(.2,0,0,1)'
      },
      transitionDuration: {
        fast: '150ms',
        base: '200ms',
        slow: '240ms'
      }
    }
  },
  plugins: []
};
