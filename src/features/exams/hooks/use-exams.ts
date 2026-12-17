"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as examService from "@/features/exams/services/exam-service";

export const onlineExamKeys = {
  all: ["online-exams"] as const,
  list: (filters: examService.ExamFilters) => ["online-exams", "list", filters] as const,
  exam: (id: string) => ["online-exams", "exam", id] as const,
  attempts: (id: string) => ["online-exams", "attempts", id] as const,
  attempt: (id: string) => ["online-exams", "attempt", id] as const,
};

export function useOnlineExams(filters: examService.ExamFilters) {
  return useQuery({
    queryKey: onlineExamKeys.list(filters),
    queryFn: () => examService.listOnlineExams(filters),
    placeholderData: (previous) => previous,
  });
}

export function useOnlineExam(id: string) {
  return useQuery({
    queryKey: onlineExamKeys.exam(id),
    queryFn: () => examService.getOnlineExam(id),
    enabled: Boolean(id),
  });
}

function useExamMutation<TInput, TOutput>(mutationFn: (input: TInput) => Promise<TOutput>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: onlineExamKeys.all }),
        client.invalidateQueries({ queryKey: ["analytics", "grade-report"] }),
        client.invalidateQueries({ queryKey: ["online-exams", "attempts"] }),
        client.invalidateQueries({ queryKey: ["online-exams", "exam"] }),
      ]);
    },
  });
}

export function useSaveOnlineExam() {
  return useExamMutation(
    ({ id, input }: { id?: string; input: Parameters<typeof examService.saveOnlineExam>[1] }) =>
      examService.saveOnlineExam(id, input),
  );
}

export function usePublishOnlineExam() {
  return useExamMutation(examService.publishOnlineExam);
}

export function usePublishOnlineExamResults() {
  return useExamMutation(examService.publishOnlineExamResults);
}

export function useOnlineExamAttempts(id: string) {
  return useQuery({
    queryKey: onlineExamKeys.attempts(id),
    queryFn: () => examService.listOnlineExamAttempts(id),
    enabled: Boolean(id),
  });
}

export function useStartOnlineExam() {
  return useExamMutation(examService.startOnlineExam);
}

export function useOnlineExamAttempt(id: string) {
  return useQuery({
    queryKey: onlineExamKeys.attempt(id),
    queryFn: () => examService.getOnlineExamAttempt(id),
    enabled: Boolean(id),
    refetchOnWindowFocus: true,
  });
}

export function useSubmitOnlineExamAttempt(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<typeof examService.submitOnlineExamAttempt>[1]) =>
      examService.submitOnlineExamAttempt(id, input),
    onSuccess: async (attempt) => {
      client.setQueryData(onlineExamKeys.attempt(id), attempt);
      await Promise.all([
        client.invalidateQueries({ queryKey: onlineExamKeys.all }),
        client.invalidateQueries({ queryKey: ["analytics", "grade-report"] }),
      ]);
    },
  });
}
