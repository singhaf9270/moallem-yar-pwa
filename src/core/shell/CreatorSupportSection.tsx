import React from 'react';

const ChannelLogo: React.FC<{ type: 'bale' | 'telegram' | 'youtube' | 'heart' }> = ({ type }) => {
  if (type === 'bale') {
    return (
      <svg viewBox="0 0 64 64" width="28" height="28" aria-hidden="true">
        <circle cx="32" cy="32" r="30" fill="#22A06B" />
        <path
          d="M20 33 L28 41 L46 23"
          fill="none"
          stroke="#fff"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (type === 'telegram') {
    return (
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
        <path
          fill="#229ED9"
          d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z"
        />
      </svg>
    );
  }
  if (type === 'youtube') {
    return (
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
        <path
          fill="#FF0000"
          d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8z"
        />
        <path fill="#fff" d="M9.6 8.4v7.2l6.2-3.6z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true">
      <path
        d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
};

const CHANNELS: { type: 'bale' | 'telegram' | 'youtube'; name: string; url: string }[] = [
  { type: 'bale', name: 'بله', url: 'https://ble.ir/obsidiantut' },
  { type: 'telegram', name: 'تلگرام', url: 'https://t.me/obsidiantut' },
  { type: 'youtube', name: 'یوتیوب', url: 'https://youtube.com/@obsidiantut' },
];

export const CreatorSupportSection: React.FC = () => {
  return (
    <section className="ot-support" dir="rtl" aria-label="ارتباط با ما و حمایت">
      <h3 className="ot-contact-heading">همراه ما باشید</h3>
      <p className="ot-contact-intro">
        آموزش‌ها، تازه‌ها، ابزارهای رایگان و نکته‌های کاربردی را در کانال‌های ما دنبال کنید.
      </p>

      <div className="ot-channel-grid">
        {CHANNELS.map((ch) => (
          <a
            key={ch.type}
            className="ot-channel"
            href={ch.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`عضویت در کانال ${ch.name}`}
          >
            <span className="ot-channel-logo">
              <ChannelLogo type={ch.type} />
            </span>
            <span className="ot-channel-name">{ch.name}</span>
            <span className="ot-channel-handle" dir="ltr">
              @obsidiantut
            </span>
            <span className="ot-channel-join">عضویت در کانال ↗</span>
          </a>
        ))}
      </div>

      <div className="ot-donation">
        <span className="ot-donation-symbol">
          <ChannelLogo type="heart" />
        </span>

        <div className="ot-donation-copy">
          <h4 className="ot-donation-title">با همراهی شما، ادامه می‌دهیم</h4>
          <p className="ot-donation-desc">
            اگر معلم‌یار برایتان مفید بوده، می‌توانید از ادامهٔ توسعهٔ رایگان آن حمایت کنید.
          </p>
        </div>

        <a
          className="ot-donation-button"
          href="https://reymit.ir/singhaf9270"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="حمایت مالی از سازنده در ریمیت"
        >
          حمایت مالی ↗
        </a>
      </div>
    </section>
  );
};
