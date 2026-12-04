import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Keyboard } from '@capacitor/keyboard';
import { Share } from '@capacitor/share';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

export const OAUTH_REDIRECT_URL = 'com.mindflow.study://auth/callback';

export const isNativePlatform = () => Capacitor.isNativePlatform();

const arrayBufferToBase64 = (buffer) => {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
};

export const initNativeBridge = async () => {
  if (!isNativePlatform()) return;

  document.documentElement.classList.add('mf-native-app');

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => regs.forEach((reg) => reg.unregister()))
      .catch(() => {});
  }

  try {
    await StatusBar.setStyle({ style: Style.Light });
    await StatusBar.setBackgroundColor({ color: '#F7F8FA' });
  } catch {
    // StatusBar background APIs are no-ops on Android 15+ edge-to-edge
  }

  try {
    await SplashScreen.hide();
  } catch {
    // Ignore if already hidden
  }

  try {
    Keyboard.addListener('keyboardWillShow', () => {
      document.body.classList.add('mf-keyboard-open');
    });
    Keyboard.addListener('keyboardDidShow', () => {
      document.body.classList.add('mf-keyboard-open');
    });
    Keyboard.addListener('keyboardWillHide', () => {
      document.body.classList.remove('mf-keyboard-open');
    });
    Keyboard.addListener('keyboardDidHide', () => {
      document.body.classList.remove('mf-keyboard-open');
    });
  } catch {
    // Ignore if keyboard listener unsupported
  }

  try {
    App.addListener('backButton', ({ canGoBack }) => {
      const openDialog = document.querySelector('[role="dialog"]');
      if (openDialog) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        return;
      }

      const path = window.location.pathname;
      if (canGoBack && path !== '/' && path !== '/dashboard') {
        window.history.back();
        return;
      }

      App.exitApp();
    });
  } catch {
    // Ignore outside Android runtime
  }
};

export const openExternalUrl = async (url) => {
  if (!url) return;
  if (isNativePlatform()) {
    await Browser.open({ url, toolbarColor: '#F7F8FA' });
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
};

export const openPdfAsset = async (resolvedUrl, title = 'DSU PYQ Paper') => {
  if (!resolvedUrl || resolvedUrl === '#') {
    throw new Error('PDF file URL is unavailable.');
  }

  if (!isNativePlatform()) {
    window.open(resolvedUrl, '_blank', 'noopener,noreferrer');
    return;
  }

  if (resolvedUrl.startsWith('http://') || resolvedUrl.startsWith('https://')) {
    await Browser.open({ url: resolvedUrl, toolbarColor: '#F7F8FA' });
    return;
  }

  const response = await fetch(resolvedUrl);
  if (!response.ok) {
    throw new Error('Could not load this bundled PDF file.');
  }

  const buffer = await response.arrayBuffer();
  const base64Data = arrayBufferToBase64(buffer);
  const rawName = resolvedUrl.split('/').pop() || 'mindflow-pyq.pdf';
  const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, '_');

  await Filesystem.writeFile({
    path: safeName,
    data: base64Data,
    directory: Directory.Cache,
  });

  const { uri } = await Filesystem.getUri({
    path: safeName,
    directory: Directory.Cache,
  });

  await Share.share({
    title,
    text: title,
    url: uri,
    dialogTitle: 'Open or save PDF',
  });
};
