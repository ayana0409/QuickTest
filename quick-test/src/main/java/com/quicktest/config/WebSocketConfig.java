package com.quicktest.config;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

import java.util.ArrayList;
import java.util.List;

/**
 * Spring WebSocket STOMP configuration for real-time exam proctoring and
 * telemetry.
 */
@Configuration
@EnableWebSocketMessageBroker
@RequiredArgsConstructor
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    private final WebSocketAuthInterceptor authInterceptor;
    private final WebSocketCookieHandshakeInterceptor cookieHandshakeInterceptor;

    @Value("${app.cors.allowed-origins:http://localhost:3000,http://localhost:5173,http://localhost:4173,http://127.0.0.1:3000,http://127.0.0.1:5173}")
    private List<String> allowedOrigins;

    @Value("${app.cors.allowed-origin-patterns:}")
    private List<String> allowedOriginPatterns;

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        String[] patterns = resolveAllowedOriginPatterns();

        // Standard pure WebSocket endpoint for mobile / native / modern browser clients
        registry.addEndpoint("/ws-exam")
                .addInterceptors(cookieHandshakeInterceptor)
                .setAllowedOriginPatterns(patterns);

        // SockJS fallback endpoint for legacy browsers
        registry.addEndpoint("/ws-exam")
                .addInterceptors(cookieHandshakeInterceptor)
                .setAllowedOriginPatterns(patterns)
                .withSockJS();
    }

    private String[] resolveAllowedOriginPatterns() {
        List<String> patterns = new ArrayList<>();
        if (allowedOrigins != null) {
            allowedOrigins.stream()
                    .filter(o -> o != null && !o.isBlank())
                    .map(String::trim)
                    .forEach(patterns::add);
        }
        if (allowedOriginPatterns != null) {
            allowedOriginPatterns.stream()
                    .filter(p -> p != null && !p.isBlank())
                    .map(String::trim)
                    .forEach(patterns::add);
        }
        if (patterns.isEmpty()) {
            patterns.add("http://localhost:3000");
        }
        return patterns.toArray(new String[0]);
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        // Outbound prefixes: /topic for broadcast (e.g. rooms), /queue for
        // point-to-point (e.g. alerts)
        registry.enableSimpleBroker("/topic", "/queue");

        // Inbound prefix for message mappings (@MessageMapping)
        registry.setApplicationDestinationPrefixes("/app");

        // User destination prefix for point-to-point messaging (@SendToUser)
        registry.setUserDestinationPrefix("/user");
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(authInterceptor);
    }
}
