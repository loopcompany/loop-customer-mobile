import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator, Pressable, StyleSheet, Platform, useWindowDimensions } from 'react-native';
import { useDispatch } from 'react-redux';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { setToken, setUserType } from '@slices/authSlice';
import { fetchUser } from '@slices/userSlice';
import TokenManager from '@services/TokenManager';
import CustomStatusBar from '@components/CustomStatusBar';
import { colors, themeColor0, themeColor10 } from '@theme/Color';
import { spacing } from '@theme/Spacing';
import { radius } from '@theme/Radius';
import { fontSize, getFontFamily } from '@theme/Typography';
import { Ionicons } from '@expo/vector-icons';
import { playWithSoundOrMuted, unmuteOnFirstGesture } from '@utils/autoplayWithSound';
import { fetchAddresses } from '@slices/addressSlice';
import { ImageBackground } from 'expo-image';
import { fetchRadii } from '@slices/radiusSlice';
import i18n from 'i18next';
import { setLanguage } from '@slices/languageSlice';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetchPdfDocs } from '@slices/pdfDocumentSlice';
import { fetchMinPrice } from '@slices/minPriceSlice';
import { useVideoPlayer, VideoView } from 'expo-video';
import { LinearGradient } from 'expo-linear-gradient';
import { useEvent } from 'expo';
import { getSmsHash } from '@screens/auth/OtpRetriever';
import { setHashApp } from '@slices/hashAppSlice';

// اگر ویدیوی اسپلش اصلاً شروع به پخش نکند (کدک، شبکه، autoplay) کاربر برای
// همیشه روی صفحه‌ی سیاه می‌ماند. این سقف فقط تا «شروع پخش» است.
//
// قبلاً همین ۶ ثانیه از لحظه‌ی mount شمرده می‌شد، در حالی که لوگوموشن ۸ ثانیه
// است؛ پس روی همه‌ی دستگاه‌ها ویدیو وسط پخش قطع می‌شد. حالا بعد از شروع پخش،
// سقف دوباره از روی مدت واقعی ویدیو تنظیم می‌شود (پایین‌تر، اثرِ isPlaying).
const SPLASH_START_TIMEOUT_MS = 6000;

// مدت لوگوموشن، وقتی player هنوز duration را گزارش نکرده است.
const SPLASH_VIDEO_FALLBACK_S = 8;

// حاشیه‌ی بعد از پایان ویدیو برای رسیدن رویداد playToEnd؛ فقط اگر آن رویداد
// نرسد، این تایمر ادامه می‌دهد.
const SPLASH_END_GRACE_MS = 1500;

// سقفِ مطلق: حتی اگر بررسیِ توکن هم گیر کند (شبکه‌ی کند، تایم‌اوتِ ۱۰ ثانیه‌ای
// axios)، کاربر بعد از این مدت به هر حال وارد صفحه‌ی خانه می‌شود.
const SPLASH_MAX_MS = 20000;

export default function Landing({ navigation }) {
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const [logoDone, setLogoDone] = useState(false);
  const [logoMuted, setLogoMuted] = useState(false);
  const mountedRef=React.useRef(true);
  useEffect(()=>{mountedRef.current=true;return()=>{mountedRef.current=false;};},[]);
  const [checking, setChecking] = useState(true);
  // نگهبان‌های تک‌بار-بودن: هم playToEnd و هم تایم‌اوت می‌توانند مسیر را ادامه دهند.
  const startedRef = React.useRef(false);
  const settledRef = React.useRef(false);
  const fallbackTimerRef = React.useRef(null);
  const playbackArmedRef = React.useRef(false);
  // لوگوموشن با صدا پخش می‌شود. روی اندروید/iOS مستقیم؛ روی وب پخش را
  // utils/autoplayWithSound.js شروع می‌کند (پایین‌تر)، چون مرورگر ممکن است پخش
  // صدادار را تا اولین لمس کاربر مسدود کند.
  // لوگوموشن رسمی لوپ، ساخته‌شده از مستر ۴K خود کارفرما: کل کادر با فضای
  // ستاره‌دارِ متحرکِ همان کلیپ پر است و خودِ کلیپ (لوگو و یوزپلنگ) کامل و بی‌برش
  // در وسط می‌نشیند. نسبت کادر ۹:۲۱ است تا روی گوشی‌های کشیده هم `cover` فقط از
  // لبه‌های ستاره‌دار ببرد و نوار لوگو هرگز بریده نشود.
  //
  // فایل عمودی است؛ روی وبِ افقی (پنجره‌ی رایانه) `contain` نمایش داده می‌شود تا
  // لوگو بریده نشود — نسخه‌ی ویندوز فایل افقی خودش را در override دارد.
  const { width, height } = useWindowDimensions();
  const landscapeWeb = Platform.OS === 'web' && width > height;
  const player = useVideoPlayer(require('@assets/video/logo-motion-portrait.mp4'), player => {
    player.muted = false;
    player.volume = 1;
    // صدای لوگوموشن باید واضح باشد؛ پخش‌کننده‌های دیگر را وادار به سکوت می‌کند.
    player.audioMixingMode = 'doNotMix';
    if (Platform.OS !== 'web') player.play();
  });
  const toggleLogoSound = () => {
    player.muted = !player.muted;
    setLogoMuted(player.muted);
  };
  // ریشه‌ی صفحه؛ روی وب همان div است و تگ <video> داخلش پیدا می‌شود.
  const rootRef = React.useRef(null);
  // روی وب: مرورگر صدا را مسدود کرد و ویدیو بی‌صدا پخش می‌شود تا کاربر لمس کند.
  const [soundBlocked, setSoundBlocked] = useState(false);
  // Check authentication on component mount
  useEffect(() => {

    dispatch(fetchRadii())
    dispatch(fetchPdfDocs())
    dispatch(fetchMinPrice())

  }, []);
  
  useEffect(() => {
    if (Platform.OS !== 'android') return;

    // getSmsHash() resolves to [] where the native module isn't linked
    // (Expo Go) instead of throwing, so no guard is needed here.
    getSmsHash().then(hashes => {
      dispatch(setHashApp(hashes))
      console.log('SMS hashes:', hashes);
    });
  }, []);

  const checkAuthenticationStatus = async () => {
    // هم رویداد پایان ویدیو و هم تایم‌اوت می‌توانند این را صدا بزنند؛ فقط یک بار اجرا شود.
    if (startedRef.current) return;
    startedRef.current = true;
    setLogoDone(true);
    try {
      // Use TokenManager to check authentication
      const authStatus = await TokenManager.isAuthenticated();

      if (!mountedRef.current) return;
      if (!authStatus.authenticated) {navigateToWelcome(); return;}
      dispatch(setToken(authStatus.token));
      dispatch(fetchAddresses(authStatus.token));
      const result=await dispatch(fetchUser(authStatus.token));
      if (!mountedRef.current) return;
      // Temporary network failures preserve an existing session. An actual 401
      // removes the token through the shared interceptor/TokenManager.
      if ((await TokenManager.getToken()) !== authStatus.token) {navigateToWelcome(); return;}
      const profile = fetchUser.fulfilled.match(result) ? result.payload : authStatus.user;
      const storedType = await AsyncStorage.getItem('userType');
      navigateToMainApp(profile?.account_type, storedType);

    } catch (error) {
      navigateToWelcome();
    }
  };

  // مقصد بعد از اسپلش. هر دو مسیر از این می‌گذرند تا فقط یک بار جابه‌جایی رخ دهد.
  //
  // Both auth branches funnel through here so the "settle once" guard covers
  // them equally — `playToEnd` and either timeout can all reach this point.
  const settle = (routeName) => {
    if (settledRef.current || !mountedRef.current) return;
    settledRef.current = true;
    setChecking(false);
    navigation.replace(routeName);
  };

  // Signed-in sessions open the dashboard; guests retain both sign-in paths.
  const navigateToMainApp = (accountType, storedType) => {
    if (settledRef.current || !mountedRef.current) return;
    const userType = accountType
      ? (['individual', 'indiviual'].includes(accountType) ? 'individual' : 'organization')
      : (storedType === 'organization' ? 'organization' : 'individual');
    dispatch(setUserType(userType));
    settle(userType === 'organization' ? 'List' : 'FolderScreen');
  };
  const navigateToWelcome = () => settle('Welcome');


  useEffect(() => {
    const subscription = player.addListener('playToEnd', () => {
      // ۲. بعد از اتمام ویدیو به صفحه بعد بروید
      checkAuthenticationStatus();
    });

    return () => {
      subscription.remove();
    };
  }, [player]);

  // Fallback: never let a video that refuses to play (or never emits
  // `playToEnd`) strand the user on the splash screen.
  const armFallback = (ms) => {
    clearTimeout(fallbackTimerRef.current);
    fallbackTimerRef.current = setTimeout(() => {
      if (!settledRef.current) {
        console.warn('[Landing] splash video did not finish in time — continuing');
        checkAuthenticationStatus();
      }
    }, ms);
  };

  useEffect(() => {
    armFallback(SPLASH_START_TIMEOUT_MS);

    // اگر بررسیِ توکن هم طول بکشد، مقصد را از روی *وجودِ* توکن انتخاب می‌کنیم،
    // نه از روی نتیجه‌ی تأییدِ آن؛ کاربری که توکن دارد نباید به‌خاطر کندیِ شبکه
    // دوباره به صفحه‌ی ورود فرستاده شود.
    //
    // If the auth check itself overruns, pick the destination from whether a
    // token *exists*, not from whether it was verified. A user who has a stored
    // token is signed in as far as this screen is concerned: bouncing them to
    // the login page because the network was slow is exactly the regression
    // this splash screen must not cause. Entering the app is safe here because
    // nothing downstream trusts this decision — `RequireAuth` still gates every
    // guarded route, and the 401 interceptor still raises the session-expiry
    // sheet the moment a real request proves the token is dead.
    //
    // settle() با settledRef محافظت شده، پس اگر بررسیِ توکن زودتر تمام شود این
    // فراخوانی بی‌اثر است.
    const hardTimer = setTimeout(async () => {
      if (settledRef.current) return;

      const storedToken = await TokenManager.getToken();
      console.warn(
        `[Landing] auth check exceeded budget — continuing as ${storedToken ? 'signed in' : 'guest'}`
      );

      if (storedToken) {
        const [profile, storedType] = await Promise.all([
          TokenManager.getUserData(),
          AsyncStorage.getItem('userType'),
        ]);
        if ((await TokenManager.getToken()) === storedToken) {
          navigateToMainApp(profile?.account_type, storedType);
        } else {
          navigateToWelcome();
        }
      } else {
        navigateToWelcome();
      }
    }, SPLASH_MAX_MS);

    return () => {
      clearTimeout(fallbackTimerRef.current);
      clearTimeout(hardTimer);
    };
  }, []);

  useEffect(() => {
    const subscription = player.addListener('statusChange', ({ status, error }) => {

      if (status === 'error') setLogoDone(true);
      console.log('Player status changed: ', error);
    });

    return () => {
      subscription.remove();
    };
  }, []);
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });

  // به محض شروع پخش، سقف «شروع نشد» را با «باقی‌مانده‌ی ویدیو + حاشیه» عوض
  // می‌کنیم تا لوگوموشن کامل پخش شود و فقط اگر playToEnd نرسید، ادامه دهیم.
  useEffect(() => {
    if (!isPlaying || playbackArmedRef.current || settledRef.current) return;
    playbackArmedRef.current = true;
    const duration = player.duration > 0 ? player.duration : SPLASH_VIDEO_FALLBACK_S;
    const remaining = Math.max(0, duration - (player.currentTime || 0));
    armFallback(remaining * 1000 + SPLASH_END_GRACE_MS);
  }, [isPlaying, player]);


  // وب: اول با صدا، اگر مرورگر اجازه نداد بی‌صدا + روشن شدن صدا با اولین لمس.
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    let cancelled = false;
    let retryTimer = null;
    let removeUnlock = () => {};
    const start = async () => {
      const video = rootRef.current?.querySelector?.('video');
      if (!video) {
        // VideoView هنوز تگ را نساخته است.
        retryTimer = setTimeout(start, 50);
        return;
      }
      const result = await playWithSoundOrMuted(video);
      if (cancelled || result !== 'muted') return;
      setSoundBlocked(true);
      removeUnlock = unmuteOnFirstGesture(window, video, () => setSoundBlocked(false));
    };
    start();
    return () => {
      cancelled = true;
      clearTimeout(retryTimer);
      removeUnlock();
    };
  }, [player]);

  return (
    <View ref={rootRef} style={styles.root}>
      <CustomStatusBar />
      <LinearGradient colors={SPLASH_GRADIENT} style={StyleSheet.absoluteFill} />

      {/* کادر ویدیو دقیقاً هم‌اندازه‌ی صفحه است و `cover` خودش تصویر را وسط
          نگه می‌دارد — پس روی هر نسبت‌تصویری تمام‌صفحه و بدون نوار سیاه است.
          اندازه از `useWindowDimensions` حساب نمی‌شود: آن عدد روی اندروید
          (edge-to-edge، نوار وضعیت/ناوبری، حالت چندپنجره‌ای) با اندازه‌ی واقعی
          این کادر یکی نیست و همان اختلاف بود که ویدیو را روی بعضی گوشی‌ها از
          بالا و پایین می‌برید.

          The box is the screen, and `cover` does the centring itself, so the
          video fills any aspect ratio with nothing letterboxed. Deriving a size
          from `useWindowDimensions` is what cropped it on some devices: on
          Android that number does not always match this view's real height
          (edge-to-edge insets, split screen), so the computed box overflowed. */}
      <VideoView
        style={styles.video}
        nativeControls={false}
        player={player}
        contentFit={landscapeWeb ? 'contain' : 'cover'}
      />
      {Platform.OS === 'android' && !logoDone && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={logoMuted ? 'پخش صدای لوگوموشن' : 'قطع صدای لوگوموشن'}
          onPress={toggleLogoSound}
          style={[styles.logoSoundButton, { bottom: insets.bottom + 16 }]}
        >
          <Ionicons name={logoMuted ? 'volume-mute' : 'volume-high'} size={22} color="#fff" />
        </Pressable>
      )}
      {soundBlocked ? (
        <View pointerEvents="none" style={styles.soundHint}>
          <Ionicons name="volume-high" size={18} color={colors.white.color} />
          <Text style={styles.soundHintText}>{i18n.t('Tap the screen to turn on the sound')}</Text>
        </View>
      ) : null}
    </View>
  );
}

// رنگ‌های اختصاصی اسپلش (در پالت theme/Color.js معادل ندارند).
const SPLASH_GRADIENT = ['#1c2833', '#0b0d11', '#0b0d11'];

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: SPLASH_GRADIENT[1],
    // اسپلش هیچ‌وقت نباید اسکرول شود؛ این هر سرریزِ احتمالی را می‌برد.
    overflow: 'hidden',
  },
  // عرض/ارتفاعِ صریح، نه فقط `StyleSheet.absoluteFill`.
  //
  // روی وب این استایل مستقیم روی خودِ تگ `<video>` می‌نشیند، و `<video>` یک
  // replaced element است: طبق CSS، وقتی `width`/`height` برابر `auto` باشند
  // (چیزی که absoluteFill تنها با top/left/right/bottom باقی می‌گذارد) مرورگر
  // ابعادِ ذاتیِ فایل را به کار می‌برد — یعنی ۷۲۰×۱۲۸۰ پیکسل. روی پنجره‌ی
  // کوچکِ موبایل این از صفحه بیرون می‌زد و `#root` (که `overflow: auto` دارد)
  // اسکرول افقی و عمودی نشان می‌داد. با `100%` این اتفاق نمی‌افتد و روی نیتیو
  // هم دقیقاً همان absoluteFill است.
  // راهنمای «برای صدا لمس کنید» (فقط وب، وقتی مرورگر صدا را مسدود کرده).
  logoSoundButton: {
    position: 'absolute',
    right: 24,
    padding: 12,
    backgroundColor: '#17334f',
    borderRadius: 12,
  },
  soundHint: {
    position: 'absolute',
    bottom: spacing.huge,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.black.bgColor(0.55),
  },
  soundHintText: {
    color: colors.white.color,
    fontFamily: getFontFamily('bold', 'fa'),
    fontSize: fontSize.sm,
  },
  video: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  background: {
    flex: 1,
    resizeMode: 'cover',
  },
  container: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 80,
    paddingHorizontal: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 15,
  },
  spinner: {
    marginBottom: 10,
  },
  loadingText: {
    color: '#ffffff',
    fontSize: 16,
    fontFamily: 'VazirBold',
    textAlign: 'center',
  },
  subText: {
    color: themeColor10.bgColor(0.8),
    fontSize: 14,
    fontFamily: 'VazirLight',
    textAlign: 'center',
  },
  infoContainer: {
    alignItems: 'center',
    gap: 5,
    marginBottom: 40,
  },
  appName: {
    color: '#ffffff',
    fontSize: 24,
    fontFamily: 'VazirBold',
    textAlign: 'center',
  },
  appTagline: {
    color: themeColor10.bgColor(0.9),
    fontSize: 14,
    fontFamily: 'VazirLight',
    textAlign: 'center',
  },
});