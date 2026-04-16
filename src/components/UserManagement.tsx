"use client";

import { useAllUsersWithRoles, useUpdateUserRole, useAddUserToProject, useRemoveUserFromProject, AppRole, UserWithProfile, AvailableUser } from '@/hooks/useUserRole';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Users, Shield, Eye, Loader2, Mail, UserPlus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { format, parseISO } from 'date-fns';
import { useState } from 'react';

export function UserManagement() {
  const { user } = useAuth();
  const { data, isLoading } = useAllUsersWithRoles();
  const updateRole = useUpdateUserRole();
  const addUser = useAddUserToProject();
  const removeUser = useRemoveUserFromProject();
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [selectedRole, setSelectedRole] = useState<AppRole>("marketer");

  const users = data?.users ?? [];
  const available = data?.available ?? [];

  const handleRoleChange = async (userId: string, newRole: AppRole) => {
    try {
      await updateRole.mutateAsync({ userId, newRole });
      toast.success('User role updated successfully');
    } catch (error) {
      toast.error('Failed to update user role');
      console.error('Error updating role:', error);
    }
  };

  const handleRemoveUser = async (userId: string, email: string) => {
    if (!confirm(`Remove ${email} from this project?`)) return;
    try {
      await removeUser.mutateAsync(userId);
      toast.success(`${email} removed from project`);
    } catch (error) {
      toast.error('Failed to remove user');
      console.error('Error removing user:', error);
    }
  };

  const handleAddUser = async () => {
    if (!selectedUserId) return;
    try {
      await addUser.mutateAsync({ userId: selectedUserId, role: selectedRole });
      toast.success('User added to project');
      setSelectedUserId("");
      setSelectedRole("marketer");
    } catch (error) {
      toast.error('Failed to add user');
      console.error('Error adding user:', error);
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5" />
            User Management
          </CardTitle>
        </CardHeader>
        <CardContent className="flex justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="w-5 h-5" />
          User Management
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Add user to project */}
        {available.length > 0 && (
          <div className="p-4 rounded-lg border border-dashed border-border/50 space-y-3">
            <p className="text-sm font-medium flex items-center gap-2">
              <UserPlus className="w-4 h-4" />
              Add User to Project
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                <SelectTrigger className="flex-1">
                  <SelectValue placeholder="Select user..." />
                </SelectTrigger>
                <SelectContent>
                  {available.map((u: AvailableUser) => (
                    <SelectItem key={u.user_id} value={u.user_id}>
                      {u.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={selectedRole} onValueChange={(v: AppRole) => setSelectedRole(v)}>
                <SelectTrigger className="w-[130px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="marketer">Marketer</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
              <Button
                onClick={handleAddUser}
                disabled={!selectedUserId || addUser.isPending}
                size="sm"
              >
                {addUser.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <UserPlus className="w-4 h-4" />
                )}
                Add
              </Button>
            </div>
          </div>
        )}

        {/* Existing members */}
        <div className="space-y-1">
          {users.length === 0 ? (
            <p className="text-center text-muted-foreground py-4">No users found</p>
          ) : (
            <div className="divide-y divide-border">
              {users.map((member: UserWithProfile) => (
                <div key={member.user_id} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
                      {member.role === 'admin' ? (
                        <Shield className="w-5 h-5 text-primary" />
                      ) : (
                        <Eye className="w-5 h-5 text-muted-foreground" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <Mail className="w-3 h-3 text-muted-foreground" />
                        <p className="text-sm font-medium truncate max-w-[250px]">
                          {member.email}
                        </p>
                      </div>
                      {member.created_at && (
                        <p className="text-xs text-muted-foreground">
                          Joined {format(parseISO(member.created_at), 'MMM d, yyyy')}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Select
                      value={member.role}
                      onValueChange={(value: AppRole) => handleRoleChange(member.user_id, value)}
                      disabled={updateRole.isPending}
                    >
                      <SelectTrigger className="w-[130px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="admin">
                          <div className="flex items-center gap-2">
                            <Shield className="w-3 h-3" />
                            Admin
                          </div>
                        </SelectItem>
                        <SelectItem value="marketer">
                          <div className="flex items-center gap-2">
                            <Eye className="w-3 h-3" />
                            Marketer
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    {member.user_id !== user?.id && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => handleRemoveUser(member.user_id, member.email)}
                        disabled={removeUser.isPending}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
