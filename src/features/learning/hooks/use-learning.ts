"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as learningService from "@/features/learning/services/learning-service";

export const learningKeys = {
  announcements: ["learning", "announcements"] as const,
  announcementList: (filters: learningService.AnnouncementFilters) =>
    ["learning", "announcements", "list", filters] as const,
  calendar: (from: string, to: string) => ["learning", "calendar", from, to] as const,
};

export function useAnnouncements(filters: learningService.AnnouncementFilters) {
  return useQuery({
    queryKey: learningKeys.announcementList(filters),
    queryFn: () => learningService.listAnnouncements(filters),
    placeholderData: (previous) => previous,
  });
}

export function useSaveAnnouncement() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id?: string;
      input: learningService.AnnouncementWriteInput;
    }) => learningService.saveAnnouncement(id, input),
    onSuccess: async () => client.invalidateQueries({ queryKey: learningKeys.announcements }),
  });
}

export function usePublishAnnouncement() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: learningService.publishAnnouncement,
    onSuccess: async () => client.invalidateQueries({ queryKey: learningKeys.announcements }),
  });
}

export function useLearningCalendar(from: string, to: string) {
  return useQuery({
    queryKey: learningKeys.calendar(from, to),
    queryFn: () => learningService.listLearningCalendar(from, to),
    enabled: Boolean(from && to),
  });
}
