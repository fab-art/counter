import { env } from '@/lib/env';

export interface EdgeUser {
  id: string;
  email: string;
}

export const edgeAuthService = {
  /**
   * Verifies the given auth token with Supabase and returns user info if valid.
   * Utilizes standard Edge-compatible fetch API instead of the full Supabase JS client.
   */
  async getUser(authToken: string): Promise<EdgeUser | null> {
    const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !anonKey) {
      console.warn('Edge Auth: Missing Supabase environment variables');
      return null;
    }

    try {
      const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'apikey': anonKey,
          'Authorization': `Bearer ${authToken}`,
        },
      });

      if (!response.ok) {
        return null;
      }

      const userData = await response.json();
      if (userData && userData.id) {
        return {
          id: userData.id,
          email: userData.email || '',
        };
      }
      return null;
    } catch (error) {
      console.error('Edge Auth: Error getting user:', error);
      return null;
    }
  },

  /**
   * Retrieves the RBAC role for the specified user from the database.
   * Utilizes standard Edge-compatible fetch API.
   */
  async getUserRole(userId: string, authToken: string): Promise<string | null> {
    const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !anonKey) {
      return null;
    }

    try {
      const response = await fetch(
        `${supabaseUrl}/rest/v1/user_roles?select=roles(name)&user_id=eq.${userId}`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'apikey': anonKey,
            'Authorization': `Bearer ${authToken}`,
          },
        }
      );

      if (!response.ok) {
        return null;
      }

      const data = await response.json();
      if (Array.isArray(data) && data.length > 0) {
        const firstRow = data[0];
        const roleName = firstRow?.roles?.name;
        return roleName || null;
      }
      return null;
    } catch (error) {
      console.error('Edge Auth: Error getting user role:', error);
      return null;
    }
  },
};
