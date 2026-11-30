import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    createArtist,
    createMember,
    deleteArtist,
    deleteMember,
    fetchArtists,
    updateArtist,
    updateMember,
} from "@/api/artists";

const artistsQueryKey = ["artists"];

export function useArtists() {
    return useQuery({
        queryKey: artistsQueryKey,
        queryFn: fetchArtists,
        staleTime: Infinity,
    });
}

export function useCreateArtist() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: createArtist,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: artistsQueryKey }),
    });
}

export function useUpdateArtist() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: updateArtist,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: artistsQueryKey }),
    });
}

export function useDeleteArtist() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: deleteArtist,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: artistsQueryKey }),
    });
}

export function useCreateMember() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: createMember,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: artistsQueryKey }),
    });
}

export function useUpdateMember() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: updateMember,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: artistsQueryKey }),
    });
}

export function useDeleteMember() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: deleteMember,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: artistsQueryKey }),
    });
}
