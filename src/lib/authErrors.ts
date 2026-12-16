/**
 * Why a sign-in failed, in words the guest can act on.
 *
 * Firebase throws a code and nothing else, and the old code let it escape to the console,
 * which is why a button that could never work looked simply dead. The codes below are the
 * ones this app can actually hit; anything else falls back to a plain sentence.
 */
export interface SignInErrorText {
  en: string;
  ar: string;
}

export function describeSignInError(error: unknown): SignInErrorText {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  const code = (error as { code?: string } | null)?.code ?? '';

  if (code === 'auth/unauthorized-domain' || raw.includes('auth/unauthorized-domain')) {
    return {
      en: 'Sign-in is not available on this address yet. The site owner has to add this domain in Firebase.',
      ar: 'تسجيل الدخول غير متاح على هذا العنوان بعد. لازم مالك الموقع يضيف الدومين ده في Firebase.',
    };
  }
  if (code === 'auth/popup-blocked' || raw.includes('auth/popup-blocked')) {
    return {
      en: 'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.',
      ar: 'المتصفح منع نافذة تسجيل الدخول. اسمح بالنوافذ المنبثقة للموقع وجرب تاني.',
    };
  }
  if (code === 'auth/popup-closed-by-user' || raw.includes('auth/popup-closed-by-user')) {
    return {
      en: 'The sign-in window closed before it finished. Try again.',
      ar: 'نافذة تسجيل الدخول اتقفلت قبل ما تخلص. جرب تاني.',
    };
  }
  if (code === 'auth/cancelled-popup-request' || raw.includes('auth/cancelled-popup-request')) {
    return {
      en: 'Another sign-in attempt was already open. Close it and try again.',
      ar: 'فيه محاولة تسجيل دخول مفتوحة بالفعل. اقفلها وجرب تاني.',
    };
  }
  if (
    code === 'auth/access-denied' ||
    raw.includes('access_denied') ||
    raw.includes('auth/operation-not-allowed')
  ) {
    return {
      en: 'This Google account is not allowed to sign in to the site yet. Ask the owner to add it.',
      ar: 'حساب جوجل ده مش مسموح له بتسجيل الدخول للموقع بعد. اطلب من المالك يضيفه.',
    };
  }
  if (code === 'auth/network-request-failed' || raw.includes('auth/network-request-failed')) {
    return {
      en: 'The network dropped during sign-in. Check your connection and try again.',
      ar: 'الشبكة قطعت أثناء تسجيل الدخول. اتأكد من الاتصال وجرب تاني.',
    };
  }
  return {
    en: 'Sign-in did not complete. Please try again.',
    ar: 'تسجيل الدخول لم يكتمل. جرب تاني.',
  };
}
