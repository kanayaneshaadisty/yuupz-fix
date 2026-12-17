"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as assignmentService from "@/features/assignments/services/assignment-service";

export const assignmentKeys = {
  all: ["assignments"] as const,
  list: (filters: assignmentService.AssignmentFilters) =>
    ["assignments", "list", filters] as const,
  submissions: (assignmentId: string, filters: assignmentService.SubmissionFilters) =>
    ["assignments", assignmentId, "submissions", filters] as const,
};

export function useAssignments(filters: assignmentService.AssignmentFilters) {
  return useQuery({
    queryKey: assignmentKeys.list(filters),
    queryFn: () => assignmentService.listAssignments(filters),
    placeholderData: (previous, previousQuery) => {
      const previousFilters = previousQuery?.queryKey[2] as
        assignmentService.AssignmentFilters | undefined;
      return previousFilters?.courseId === filters.courseId ? previous : undefined;
    },
  });
}

export function useSaveAssignment() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id?: string;
      input: assignmentService.WriteAssignmentInput;
    }) =>
      id
        ? assignmentService.updateAssignment(id, input)
        : assignmentService.createAssignment(input),
    onSuccess: async () => client.invalidateQueries({ queryKey: assignmentKeys.all }),
  });
}

export function usePublishAssignment() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: assignmentService.publishAssignment,
    onSuccess: async () => client.invalidateQueries({ queryKey: assignmentKeys.all }),
  });
}

export function useSubmitAssignment() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: assignmentService.SubmissionInput }) =>
      assignmentService.submitAssignment(id, input),
    onSuccess: async () => client.invalidateQueries({ queryKey: assignmentKeys.all }),
  });
}

export function useSubmissions(
  assignmentId: string,
  filters: assignmentService.SubmissionFilters,
) {
  return useQuery({
    queryKey: assignmentKeys.submissions(assignmentId, filters),
    queryFn: () => assignmentService.listSubmissions(assignmentId, filters),
    enabled: Boolean(assignmentId),
    placeholderData: (previous, previousQuery) => {
      const previousAssignmentId = previousQuery?.queryKey[1];
      const previousFilters = previousQuery?.queryKey[3] as
        assignmentService.SubmissionFilters | undefined;
      return previousAssignmentId === assignmentId &&
        previousFilters?.submission_id === filters.submission_id &&
        previousFilters?.search === filters.search
        ? previous
        : undefined;
    },
  });
}

export function useGradeSubmission(assignmentId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: assignmentService.GradeInput }) =>
      assignmentService.gradeSubmission(id, input),
    onSuccess: async () => {
      await client.invalidateQueries({
        queryKey: ["assignments", assignmentId, "submissions"],
      });
      await client.invalidateQueries({ queryKey: assignmentKeys.all });
    },
  });
}

export function useReturnSubmission(assignmentId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: assignmentService.ReturnInput }) =>
      assignmentService.returnSubmission(id, input),
    onSuccess: async () => {
      await client.invalidateQueries({
        queryKey: ["assignments", assignmentId, "submissions"],
      });
      await client.invalidateQueries({ queryKey: assignmentKeys.all });
    },
  });
}
