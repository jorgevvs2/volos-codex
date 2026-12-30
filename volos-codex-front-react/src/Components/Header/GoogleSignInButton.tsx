import React, { useEffect, useRef } from 'react';
import { Box } from '@mui/material';
import { CredentialResponse } from '@react-oauth/google';
import { Lang } from '../../i18n/translations';

// We load Google Identity Services ourselves because the button language is only reliably set by the
// `hl` parameter of the script URL, and <GoogleOAuthProvider> does not let us change that URL.

interface GoogleIdentity {
  initialize: (config: { client_id: string; callback: (response: CredentialResponse) => void }) => void;
  renderButton: (parent: HTMLElement, options: Record<string, string>) => void;
  prompt: () => void;
  cancel: () => void;
}

const getGoogleIdentity = (): GoogleIdentity | undefined => (window as any).google?.accounts?.id;

let script: Promise<void> | null = null;

// The script can only be loaded once per page, which is why changing language reloads the page.
const loadScript = (lang: Lang) => {
  if (!script) {
    script = new Promise<void>((resolve, reject) => {
      const tag = document.createElement('script');
      tag.src = `https://accounts.google.com/gsi/client?hl=${lang === 'pt' ? 'pt-BR' : 'en'}`;
      tag.async = true;
      tag.onload = () => resolve();
      tag.onerror = () => {
        script = null;
        tag.remove();
        reject(new Error('Failed to load Google Identity Services'));
      };
      document.body.appendChild(tag);
    });
  }
  return script;
};

interface Props {
  clientId: string;
  lang: Lang;
  type: 'standard' | 'icon';
  theme: 'outline' | 'filled_black';
  onSuccess: (response: CredentialResponse) => void;
  onError: () => void;
}

const GoogleSignInButton: React.FC<Props> = ({ clientId, lang, type, theme, onSuccess, onError }) => {
  const container = useRef<HTMLDivElement>(null);
  // Kept in a ref so that new callback identities do not redraw the button.
  const callbacks = useRef({ onSuccess, onError });
  callbacks.current = { onSuccess, onError };

  useEffect(() => {
    let cancelled = false;

    loadScript(lang)
      .then(() => {
        const google = getGoogleIdentity();
        if (cancelled || !google || !container.current) return;

        google.initialize({
          client_id: clientId,
          callback: (response) =>
            response.credential ? callbacks.current.onSuccess(response) : callbacks.current.onError(),
        });
        google.renderButton(container.current, { type, theme, size: 'large', shape: 'pill' });
        google.prompt(); // One Tap
      })
      .catch(() => callbacks.current.onError());

    return () => {
      cancelled = true;
      getGoogleIdentity()?.cancel();
    };
  }, [clientId, lang, type, theme]);

  return <Box ref={container} sx={{ height: 40 }} />;
};

export default GoogleSignInButton;
