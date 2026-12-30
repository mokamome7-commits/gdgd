// Ready-to-use Capacitor configuration for packaging dist/ into native iOS (.ipa) and Android (.apk).
// Usage locally:
//   npm install -D @capacitor/cli && npm install @capacitor/core @capacitor/ios @capacitor/android
//   npm run build && npx cap add ios && npx cap add android && npx cap sync
//   npx cap open ios      (Xcode -> Archive -> .ipa)
//   npx cap open android  (Android Studio -> Build APK -> .apk)

export interface CapacitorConfigShape {
  appId: string;
  appName: string;
  webDir: string;
  backgroundColor: string;
  ios: {
    contentInset: 'always' | 'never' | 'automatic';
    preferredContentMode: 'mobile' | 'desktop';
  };
  android: {
    allowMixedContent: boolean;
    backgroundColor: string;
  };
}

const config: CapacitorConfigShape = {
  appId: 'jp.deadair.escape',
  appName: 'DEAD AIR',
  webDir: 'dist',
  backgroundColor: '#16191c',
  ios: {
    contentInset: 'never',
    preferredContentMode: 'mobile',
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#16191c',
  },
};

export default config;
