import { Link, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import type { ComponentProps } from 'react';
import { Platform } from 'react-native';

const ALLOWED_EXTERNAL_PROTOCOLS = new Set(['https:', 'http:', 'mailto:']);

function isSafeExternalUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return ALLOWED_EXTERNAL_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

export function ExternalLink(props: Omit<ComponentProps<typeof Link>, 'href'> & { href: string }) {
  return (
    <Link
      target="_blank"
      {...props}
      href={props.href as Href}
      onPress={(e) => {
        props.onPress?.(e);
        if (Platform.OS !== 'web' && !e.defaultPrevented) {
          // Prevent the default behavior of linking to the default browser on native.
          e.preventDefault();
          if (!isSafeExternalUrl(props.href)) return;
          // Open the link in an in-app browser.
          WebBrowser.openBrowserAsync(props.href as string).catch(() => {});
        }
      }}
    />
  );
}
