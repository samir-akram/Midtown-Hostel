import { useAuth } from '../../hooks/useAuth.tsx';

/**
 * The reason the last sign-in attempt failed, shown where the button is.
 * Renders nothing when there is no error.
 */
export function SignInError({ locale }: { locale: 'en' | 'ar' }) {
  const { signInError } = useAuth();
  if (!signInError) return null;
  return (
    <p role="alert" className="text-sm text-red-700 dark:text-red-400 max-w-sm mx-auto">
      {locale === 'ar' ? signInError.ar : signInError.en}
    </p>
  );
}
