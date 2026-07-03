import { describe, it, expect, vi, beforeEach } from 'vitest';

const authMocks = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  getUser: vi.fn(),
  resetPasswordForEmail: vi.fn(),
}));

vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      signInWithPassword: authMocks.signInWithPassword,
      signOut: authMocks.signOut,
      getUser: authMocks.getUser,
      resetPasswordForEmail: authMocks.resetPasswordForEmail,
    },
  },
}));

import { authService } from '../auth';

// Mock document.cookie
const mockCookie = {
  value: '',
};

if (typeof document !== 'undefined') {
  Object.defineProperty(document, 'cookie', {
    get: () => mockCookie.value,
    set: (val: string) => {
      if (val.includes('expires=Thu, 01 Jan 1970')) {
        mockCookie.value = '';
      } else {
        mockCookie.value = val;
      }
    },
    configurable: true
  });
}

describe('authService', () => {
  beforeEach(() => {
    mockCookie.value = '';
    vi.clearAllMocks();
  });

  it('should login successfully with valid credentials', async () => {
    authMocks.signInWithPassword.mockResolvedValueOnce({
      data: {
        user: { id: '1', email: 'test@example.com' },
        session: { access_token: 'valid-token', expires_in: 3600 }
      },
      error: null
    });
    const result = await authService.login('test@example.com', 'password123');
    expect(result.success).toBe(true);
    if (typeof document !== 'undefined') {
      expect(document.cookie).toContain('sb-access-token=valid-token');
    }
  });

  it('should fail with incorrect credentials', async () => {
    authMocks.signInWithPassword.mockResolvedValueOnce({ data: { user: null, session: null }, error: new Error('Invalid credentials') });
    const result = await authService.login('test@example.com', 'wrong');
    expect(result.success).toBe(false);
    expect(authMocks.signInWithPassword).toHaveBeenCalledWith({
      email: 'test@example.com',
      password: 'wrong',
    });
  });

  it('should clear cookie on logout', async () => {
    authMocks.signOut.mockResolvedValueOnce({ error: null });
    mockCookie.value = 'sb-access-token=mock-token';
    await authService.logout();
    if (typeof document !== 'undefined') {
      expect(document.cookie).toBe('');
    }
  });
});
