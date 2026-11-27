package com.motoflow.notification.application;

import java.util.List;

/** Paginación con las mismas reglas que el resto de MotoFlow: página desde 0, tamaño 1–100 (20 por defecto). */
public final class Paging {
    public static final int DEFAULT_SIZE = 20;
    public static final int MAX_SIZE = 100;

    private Paging() {
    }

    public record PageRequest(int page, int size) {
        public static PageRequest of(Integer page, Integer size) {
            int safePage = Math.max(0, page == null ? 0 : page);
            int safeSize = Math.clamp(size == null ? DEFAULT_SIZE : size, 1, MAX_SIZE);
            return new PageRequest(safePage, safeSize);
        }

        public int offset() {
            return page * size;
        }
    }

    public record PagedList<T>(List<T> items, int page, int size, int totalItems, int totalPages) {
        public static <T> PagedList<T> create(List<T> items, PageRequest request, int totalItems) {
            int totalPages = (int) Math.ceil(totalItems / (double) request.size());
            return new PagedList<>(items, request.page(), request.size(), totalItems, totalPages);
        }
    }
}
