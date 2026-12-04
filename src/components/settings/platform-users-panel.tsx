'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Loader2, RefreshCw, Search, Users } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SettingsPanelHead } from './settings-panel-head';

interface PlatformUserRow {
  userId: string;
  fullName: string;
  email: string;
  role: string;
  accountId: string | null;
  workspaceName: string;
  planId: string;
  subscriptionStatus: string;
  whatsappConnected: boolean;
  isSuperAdmin: boolean;
  createdAt: string;
}

/**
 * Super-admin only: list of every registered user on the platform.
 * Lives under Settings → Users (moved out of the Billing page so that
 * `/billing` shows plans only).
 */
export function PlatformUsersPanel() {
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<PlatformUserRow[]>([]);
  const [query, setQuery] = useState('');

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/billing/admin', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to load users');
      setUsers(data.users ?? []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchUsers();
  }, [fetchUsers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.workspaceName.toLowerCase().includes(q),
    );
  }, [users, query]);

  return (
    <div className="space-y-6">
      <SettingsPanelHead
        title="Users"
        description="All registered users on the platform (visible to Super Admin only)."
      />

      <Card className="border-border bg-card">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-4 w-4 text-primary" />
              All Users ({users.length})
            </CardTitle>
            <CardDescription>Search by name, email or workspace.</CardDescription>
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search name, email, workspace..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="h-8 pl-8 text-xs"
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              className="h-8"
              onClick={() => void fetchUsers()}
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading && users.length === 0 ? (
            <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading users...
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3">User</th>
                    <th className="py-2 pr-3">Email</th>
                    <th className="py-2 pr-3">Role</th>
                    <th className="py-2 pr-3">Workspace &amp; Plan</th>
                    <th className="py-2 pr-3">WhatsApp</th>
                    <th className="py-2">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-4 text-center text-muted-foreground">
                        No matching users found.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((u) => (
                      <tr key={u.userId}>
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-1.5 font-medium">
                            <span>{u.fullName || '—'}</span>
                            {u.isSuperAdmin && (
                              <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-400">
                                Super Admin
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 text-muted-foreground">{u.email}</td>
                        <td className="py-2.5 pr-3 capitalize">{u.role}</td>
                        <td className="py-2.5 pr-3">
                          <span className="font-medium">{u.workspaceName}</span>
                          <span className="ml-1.5 text-[11px] text-muted-foreground capitalize">
                            ({u.planId})
                          </span>
                        </td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={
                              u.whatsappConnected
                                ? 'rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-400'
                                : 'rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground'
                            }
                          >
                            {u.whatsappConnected ? 'Connected' : 'Not connected'}
                          </span>
                        </td>
                        <td className="py-2.5 text-muted-foreground">
                          {new Date(u.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
