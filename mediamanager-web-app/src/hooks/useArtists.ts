import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    createArtist,
    createMember,
    createYouTubeChannel,
    deleteArtist,
    deleteMember,
    deleteYouTubeChannel,
    fetchArtists,
    updateArtist,
    updateMember,
    updateYouTubeChannel,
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

export function useCreateYouTubeChannel() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: createYouTubeChannel,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: artistsQueryKey }),
    });
}

export function useUpdateYouTubeChannel() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: updateYouTubeChannel,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: artistsQueryKey }),
    });
}

export function useDeleteYouTubeChannel() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: deleteYouTubeChannel,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: artistsQueryKey }),
    });
}
