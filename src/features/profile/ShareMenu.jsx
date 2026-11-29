import RippleButton from '../../components/ui/RippleButton';
import React, { useEffect, useRef, useState } from 'react';
import { Copy, MessageCircle, Share2 } from 'lucide-react';
import Button from '../../components/ui/Button';
import Toast from '../../components/ui/Toast';
import styles from './ProfilePage.module.css';
import { downloadShareCard } from './shareCard';

const LINKEDIN_SHARE_URL = 'https://www.linkedin.com/sharing/blank/?url=';
const WHATSAPP_SHARE_URL = 'https://wa.me/?text=';

/**
 * ShareMenu — copy / LinkedIn / WhatsApp share actions for a profile URL.
 */
export default function ShareMenu({ url, label = 'Share', cardData }) {
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const containerRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    menuRef.current?.querySelector('button')?.focus();
    const handlePointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        containerRef.current?.querySelector('button')?.focus();
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleMenuKeyDown = (event) => {
    const items = [...(menuRef.current?.querySelectorAll('[role="menuitem"]') ?? [])];
    const currentIndex = items.indexOf(document.activeElement);
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const direction = event.key === 'ArrowDown' ? 1 : -1;
    items[(currentIndex + direction + items.length) % items.length]?.focus();
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setToast({ tone: 'success', title: 'Profile link copied', message: url });
    } catch {
      setToast({ tone: 'error', title: 'Could not copy link', message: 'Check browser clipboard permissions and try again.' });
    }
    setOpen(false);
  };

  const shareToLinkedIn = () => {
    window.open(`${LINKEDIN_SHARE_URL}${encodeURIComponent(url)}`, '_blank', 'noopener,noreferrer');
    setOpen(false);
  };

  const shareToWhatsApp = () => {
    window.open(`${WHATSAPP_SHARE_URL}${encodeURIComponent(url)}`, '_blank', 'noopener,noreferrer');
    setOpen(false);
  };

  const downloadCard = async () => {
    try {
      await downloadShareCard(cardData ?? {});
      setToast({ tone: 'success', title: 'Achievement card downloaded', message: 'Your Tux Tutor card is ready to share.' });
    } catch (error) {
      setToast({ tone: 'error', title: 'Could not create the card', message: error.message });
    }
    setOpen(false);
  };

  return (
    <div className={styles.share} ref={containerRef}>
      <Button
        variant="secondary"
        size="sm"
        onClick={() => setOpen((open) => !open)}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Share2 size={14} />
        {label}
      </Button>

      {open ? (
        <div className={styles.shareMenu} role="menu" ref={menuRef} onKeyDown={handleMenuKeyDown}>
          <RippleButton type="button" role="menuitem" className={styles.shareMenuItem} onClick={downloadCard}>
            <Share2 size={14} aria-hidden="true" />
            Download image
          </RippleButton>
          <RippleButton type="button" role="menuitem" className={styles.shareMenuItem} onClick={copyLink}>
            <Copy size={14} aria-hidden="true" />
            Copy link
          </RippleButton>
          <RippleButton type="button" role="menuitem" className={styles.shareMenuItem} onClick={shareToLinkedIn}>
            <Share2 size={14} aria-hidden="true" />
            Share on LinkedIn
          </RippleButton>
          <RippleButton type="button" role="menuitem" className={styles.shareMenuItem} onClick={shareToWhatsApp}>
            <MessageCircle size={14} aria-hidden="true" />
            Share on WhatsApp
          </RippleButton>
        </div>
      ) : null}

      {toast ? (
        <Toast tone={toast.tone} title={toast.title} onDismiss={() => setToast(null)}>
          {toast.message}
        </Toast>
      ) : null}
    </div>
  );
}
