package com.quicktest.core.ratelimit.util;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import static org.junit.jupiter.api.Assertions.*;

class ClientIpResolverTest {

    @Test
    @DisplayName("Should ignore arbitrary X-Forwarded-For headers and return validated remoteAddr")
    void shouldUseRemoteAddrInsteadOfSpoofedHeaders() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setRemoteAddr("198.51.100.42");
        request.addHeader("X-Forwarded-For", "1.2.3.4, 5.6.7.8");
        request.addHeader("X-Real-IP", "9.9.9.9");

        assertEquals("198.51.100.42", ClientIpResolver.getClientIp(request));
    }

    @Test
    @DisplayName("Should reject malformed or oversized IP addresses (> 45 chars)")
    void shouldRejectOversizedOrInvalidRemoteAddr() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setRemoteAddr("1234567890".repeat(5));

        assertEquals("unknown", ClientIpResolver.getClientIp(request));
        assertTrue(ClientIpResolver.isValidIpFormat("2001:db8::1"));
        assertFalse(ClientIpResolver.isValidIpFormat("invalid-ip-string"));
    }
}
