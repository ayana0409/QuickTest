package com.quicktest.core.ratelimit.util;

import jakarta.servlet.http.HttpServletRequest;

import java.util.regex.Pattern;

/**
 * Utility resolving validated client IP addresses.
 * Relies on Spring's ForwardedHeaderFilter (server.forward-headers-strategy=framework)
 * for trusted reverse proxies (Traefik / cloudflared tunnel) rather than trusting
 * arbitrary client-supplied forwarding headers.
 */
public final class ClientIpResolver {

    private static final int MAX_IP_LENGTH = 45;
    private static final Pattern IPV4_PATTERN = Pattern.compile(
            "^((25[0-5]|2[0-4]\\d|[01]?\\d\\d?)\\.){3}(25[0-5]|2[0-4]\\d|[01]?\\d\\d?)$");
    private static final Pattern IPV6_PATTERN = Pattern.compile(
            "^[0-9a-fA-F:]+(%[0-9a-zA-Z._-]+)?$");

    private ClientIpResolver() {
    }

    /**
     * Resolve and validate the originating client IP address from request.getRemoteAddr().
     */
    public static String getClientIp(HttpServletRequest request) {
        if (request == null) {
            return "unknown";
        }
        String remoteAddr = request.getRemoteAddr();
        if (remoteAddr == null || remoteAddr.isBlank()) {
            return "unknown";
        }
        String trimmed = remoteAddr.trim();
        if (trimmed.length() > MAX_IP_LENGTH) {
            return "unknown";
        }
        if (isValidIpFormat(trimmed)) {
            return trimmed;
        }
        return "unknown";
    }

    public static boolean isValidIpFormat(String ip) {
        if (ip == null || ip.isBlank() || ip.length() > MAX_IP_LENGTH) {
            return false;
        }
        if (IPV4_PATTERN.matcher(ip).matches()) {
            return true;
        }
        return ip.contains(":") && IPV6_PATTERN.matcher(ip).matches();
    }
}
