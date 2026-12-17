"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as userService from "@/features/users/services/user-service";

export const userKeys = {
  all: ["users"] as const,
  directory: (filters: userService.UserListFilters) => ["users", "directory", filters] as const,
};

export function useUsers(filters: userService.UserListFilters) {
  return useQuery({
    queryKey: userKeys.directory(filters),
    queryFn: () => userService.listUsers(filters),
    placeholderData: (previous) => previous,
  });
}

export function useCreateUser() {
  return useUserMutation(userService.createUser);
}

export function useUpdateUser() {
  return useUserMutation(
    ({ id, input }: { id: string; input: userService.UpdateManagedUserInput }) =>
      userService.updateUser(id, input),
  );
}

export function useResetUserCredential() {
  return useUserMutation(({ id, password }: { id: string; password: string }) =>
    userService.resetUserCredential(id, password),
  );
}

function useUserMutation<TInput, TOutput>(mutationFn: (input: TInput) => Promise<TOutput>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: userKeys.all });
    },
  });
}
