"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as materialService from "@/features/materials/services/material-service";
import type { MaterialRecord } from "@/features/materials/types/material";

export const materialKeys = {
  all: ["materials"] as const,
  list: (filters: materialService.MaterialFilters) => ["materials", "list", filters] as const,
};

export function useMaterials(filters: materialService.MaterialFilters) {
  return useQuery({
    queryKey: materialKeys.list(filters),
    queryFn: () => materialService.listMaterials(filters),
    placeholderData: (previous) => previous,
  });
}

export function useSaveMaterial() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: materialService.WriteMaterialInput }) =>
      id ? materialService.updateMaterial(id, input) : materialService.createMaterial(input),
    onSuccess: async () => client.invalidateQueries({ queryKey: materialKeys.all }),
  });
}

export function useUploadMaterialAttachment() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ materialId, file }: { materialId: string; file: File }) =>
      materialService.uploadMaterialAttachment(materialId, file),
    onSuccess: async () => client.invalidateQueries({ queryKey: materialKeys.all }),
  });
}

export function useDeleteMaterialAttachment() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ materialId, attachmentId }: { materialId: string; attachmentId: string }) =>
      materialService.deleteMaterialAttachment(materialId, attachmentId),
    onSuccess: async () => client.invalidateQueries({ queryKey: materialKeys.all }),
  });
}

export function usePublishMaterial() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: materialService.publishMaterial,
    onSuccess: async () => client.invalidateQueries({ queryKey: materialKeys.all }),
  });
}

export function useCompleteMaterial() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: materialService.completeMaterial,
    onSuccess: async () => client.invalidateQueries({ queryKey: materialKeys.all }),
  });
}

export function getMaterialErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export type { MaterialRecord };
