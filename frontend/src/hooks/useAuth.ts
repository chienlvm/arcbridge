import { useAccount, useSignMessage } from 'wagmi';
import { useCallback, useEffect } from 'react';
import { authService } from '../services/api';

const TOKEN_KEY = 'arc_bridge_token';

/**
 * SIWE (Sign-In with Ethereum) authentication hook.
 *
 * Flow:
 *  1. GET /auth/nonce?wallet=0x... → receive nonce
 *  2. Build EIP-4361 message and ask wallet to sign
 *  3. POST /auth/verify { message, signature } → receive JWT
 *  4. Store JWT in localStorage for api.ts interceptor
 */
export function useAuth() {
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();

  const getStoredToken = () => localStorage.getItem(TOKEN_KEY);
  const clearToken = () => localStorage.removeItem(TOKEN_KEY);

  /** Return true if a JWT is already stored */
  const isAuthenticated = (): boolean => !!getStoredToken();

  /** Full SIWE sign-in flow */
  const signIn = useCallback(async (): Promise<boolean> => {
    if (!address) return false;

    try {
      // Step 1: Fetch nonce
      const nonceRes = await authService.getNonce(address);
      const { nonce } = nonceRes.data;

      // Step 2: Build EIP-4361 message
      const domain = window.location.host;
      const origin = window.location.origin;
      const issuedAt = new Date().toISOString();
      const message = [
        `${domain} wants you to sign in with your Ethereum account:`,
        address,
        '',
        'Sign in to Arc Bridge.',
        '',
        `URI: ${origin}`,
        'Version: 1',
        `Chain ID: 1`,
        `Nonce: ${nonce}`,
        `Issued At: ${issuedAt}`,
      ].join('\n');

      // Step 3: Sign
      const signature = await signMessageAsync({ message });

      // Step 4: Verify → JWT
      const verifyRes = await authService.verify(message, signature);
      localStorage.setItem(TOKEN_KEY, verifyRes.data.token);

      return true;
    } catch (err) {
      console.error('[Auth] SIWE sign-in failed:', err);
      return false;
    }
  }, [address, signMessageAsync]);

  /** Sign out — clear token */
  const signOut = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // Best-effort
    } finally {
      clearToken();
    }
  }, []);

  /** Auto sign-in when wallet connects and no token exists */
  useEffect(() => {
    if (isConnected && address && !isAuthenticated()) {
      signIn().catch(() => {});
    }
    // Clear token on disconnect
    if (!isConnected) {
      clearToken();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConnected, address]);

  return { signIn, signOut, isAuthenticated };
}
