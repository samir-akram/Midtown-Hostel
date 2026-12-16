import { beforeEach, describe, expect, mock, test } from 'bun:test';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { describeSignInError } from '../src/lib/authErrors.ts';

/**
 * A sign-in that fails must say why. The old code let the Firebase error escape to the
 * console, so the button looked dead: on production the real failure was
 * auth/unauthorized-domain and the page showed nothing at all.
 */

/**
 * The component reads the reason from the auth context, so the context is mocked here and
 * the assertion is on what a guest actually sees: a sentence naming the cause, in the
 * language the site is set to, and nothing at all when the last attempt succeeded.
 */
let authError: { en: string; ar: string } | null = null;
mock.module('../src/hooks/useAuth.tsx', () => ({
  useAuth: () => ({ signInError: authError }),
}));

const { SignInError } = await import('../src/components/ui/sign-in-error.tsx');

describe('why a sign-in failed, in words', () => {
  test('the production failure names the domain problem', () => {
    const text = describeSignInError({ code: 'auth/unauthorized-domain' });
    expect(text.en).toContain('Firebase');
    expect(text.ar).toContain('Firebase');
  });

  test('a blocked popup is not reported as a dead button', () => {
    expect(describeSignInError({ code: 'auth/popup-blocked' }).en).toContain('pop-ups');
  });

  test('an account that is not allowed says so', () => {
    expect(describeSignInError(new Error('access_denied')).en).toContain('not allowed');
  });

  test('an unknown failure still says something', () => {
    const text = describeSignInError(new Error('boom'));
    expect(text.en).toBe('Sign-in did not complete. Please try again.');
    expect(text.ar.length).toBeGreaterThan(10);
  });
});

describe('the failure reaches the page', () => {
  beforeEach(() => {
    cleanup();
    authError = describeSignInError({ code: 'auth/unauthorized-domain' });
  });

  test('a rejected sign-in shows the reason instead of nothing', () => {
    render(<SignInError locale="en" />);
    expect(screen.getByRole('alert').textContent).toContain('Firebase');
  });

  test('the same failure reads in Arabic when the site is in Arabic', () => {
    render(<SignInError locale="ar" />);
    const text = screen.getByRole('alert').textContent ?? '';
    expect(text).toContain('Firebase');
    expect(text).not.toContain('Sign-in is not available');
  });

  test('no error means no message on the page', () => {
    authError = null;
    render(<SignInError locale="en" />);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
