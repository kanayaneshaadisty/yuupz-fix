"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as practiceService from "@/features/practice/services/practice-service";

export const practiceKeys = {
  all: ["practice-quizzes"] as const,
  list: (filters: practiceService.PracticeFilters) =>
    ["practice-quizzes", "list", filters] as const,
  quiz: (id: string) => ["practice-quizzes", "quiz", id] as const,
  attempt: (id: string) => ["practice-quizzes", "attempt", id] as const,
};

export function usePracticeQuizzes(filters: practiceService.PracticeFilters) {
  return useQuery({
    queryKey: practiceKeys.list(filters),
    queryFn: () => practiceService.listPracticeQuizzes(filters),
    placeholderData: (previous) => previous,
  });
}

export function usePracticeQuiz(id: string) {
  return useQuery({
    queryKey: practiceKeys.quiz(id),
    queryFn: () => practiceService.getPracticeQuiz(id),
    enabled: Boolean(id),
  });
}

export function useSavePracticeQuiz() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: practiceService.PracticeWriteInput }) =>
      practiceService.savePracticeQuiz(id, input),
    onSuccess: async () => client.invalidateQueries({ queryKey: practiceKeys.all }),
  });
}

export function usePublishPracticeQuiz() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: practiceService.publishPracticeQuiz,
    onSuccess: async () => client.invalidateQueries({ queryKey: practiceKeys.all }),
  });
}

export function useStartPracticeAttempt() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: practiceService.startPracticeAttempt,
    onSuccess: async () => client.invalidateQueries({ queryKey: practiceKeys.all }),
  });
}

export function usePracticeAttempt(id: string) {
  return useQuery({
    queryKey: practiceKeys.attempt(id),
    queryFn: () => practiceService.getPracticeAttempt(id),
    enabled: Boolean(id),
  });
}

export function useSubmitPracticeAttempt(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: practiceService.PracticeSubmitInput) =>
      practiceService.submitPracticeAttempt(id, input),
    onSuccess: async (attempt) => {
      client.setQueryData(practiceKeys.attempt(id), attempt);
      await Promise.all([
        client.invalidateQueries({ queryKey: practiceKeys.all }),
        client.invalidateQueries({ queryKey: practiceKeys.attempt(id) }),
      ]);
    },
  });
}
