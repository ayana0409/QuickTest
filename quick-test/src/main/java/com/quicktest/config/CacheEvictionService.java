package com.quicktest.config;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Shared helper component for safe programmatic cache eviction across modules
 * without duplicating CacheManager null-check and error-handling logic.
 */
@Slf4j
@Component
public class CacheEvictionService {

    private final CacheManager cacheManager;

    public CacheEvictionService(@Autowired(required = false) CacheManager cacheManager) {
        this.cacheManager = cacheManager;
    }

    /**
     * Evicts the cached student dashboard entry for the given student user ID.
     */
    public void evictStudentDashboard(UUID userId) {
        evictKey(CacheConfig.CACHE_STUDENT_DASHBOARD, userId);
    }

    /**
     * Evicts the cached teacher dashboard entry for the given teacher user ID.
     */
    public void evictTeacherDashboard(UUID teacherId) {
        evictKey(CacheConfig.CACHE_TEACHER_DASHBOARD, teacherId);
    }

    /**
     * Evicts the global admin dashboard cache entry.
     */
    public void evictAdminDashboard() {
        evictKey(CacheConfig.CACHE_ADMIN_DASHBOARD, "global");
    }

    /**
     * Clears all cached grading statistics entries.
     */
    public void clearGradingStats() {
        if (cacheManager == null) {
            return;
        }
        try {
            Cache cache = cacheManager.getCache(CacheConfig.CACHE_GRADING_STATS);
            if (cache != null) {
                cache.clear();
            }
        } catch (Exception ex) {
            log.warn("Failed to clear cache '{}': {}", CacheConfig.CACHE_GRADING_STATS, ex.getMessage());
        }
    }

    private void evictKey(String cacheName, Object key) {
        if (cacheManager == null || key == null) {
            return;
        }
        try {
            Cache cache = cacheManager.getCache(cacheName);
            if (cache != null) {
                cache.evict(key);
            }
        } catch (Exception ex) {
            log.warn("Failed to evict key '{}' from cache '{}': {}", key, cacheName, ex.getMessage());
        }
    }
}
