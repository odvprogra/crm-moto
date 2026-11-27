package com.motoflow.notification.api;

import com.motoflow.notification.application.Ports.CurrentUser;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtIssuerValidator;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.web.SecurityFilterChain;

/**
 * Valida el JWT que firma Identity (RS256). La clave pública sale de su JWKS, igual que en los
 * servicios .NET: emisor "motoflow-identity", audiencia "motoflow-api" y un minuto de tolerancia.
 */
@Configuration
@EnableMethodSecurity
public class SecurityConfiguration {

    @Bean
    SecurityFilterChain security(HttpSecurity http) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/health", "/openapi/**", "/swagger-ui/**", "/swagger-ui.html", "/error").permitAll()
                        .anyRequest().authenticated())
                .oauth2ResourceServer(oauth -> oauth
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(authenticationConverter()))
                        .authenticationEntryPoint((request, response, failure) -> Problems.write(
                                request, response, HttpStatus.UNAUTHORIZED, "unauthorized",
                                "Tu sesión no es válida o ya expiró. Vuelve a iniciar sesión."))
                        .accessDeniedHandler((request, response, denied) -> Problems.write(
                                request, response, HttpStatus.FORBIDDEN, "forbidden", "No tienes permiso para realizar esta acción.")))
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint((request, response, failure) -> Problems.write(
                                request, response, HttpStatus.UNAUTHORIZED, "unauthorized",
                                "Tu sesión no es válida o ya expiró. Vuelve a iniciar sesión."))
                        .accessDeniedHandler((request, response, denied) -> Problems.write(
                                request, response, HttpStatus.FORBIDDEN, "forbidden", "No tienes permiso para realizar esta acción.")));
        return http.build();
    }

    @Bean
    JwtDecoder jwtDecoder(
            @Value("${motoflow.jwt.authority}") String authority,
            @Value("${motoflow.jwt.issuer}") String issuer,
            @Value("${motoflow.jwt.audience}") String audience) {
        var decoder = NimbusJwtDecoder.withJwkSetUri(authority.replaceAll("/+$", "") + "/.well-known/jwks.json").build();
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
                new JwtTimestampValidator(Duration.ofMinutes(1)),
                new JwtIssuerValidator(issuer),
                token -> token.getAudience() != null && token.getAudience().contains(audience)
                        ? OAuth2TokenValidatorResult.success()
                        : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", "The token audience is not valid.", null))));
        return decoder;
    }

    private static JwtAuthenticationConverter authenticationConverter() {
        var converter = new JwtAuthenticationConverter();
        converter.setPrincipalClaimName("sub");
        converter.setJwtGrantedAuthoritiesConverter(SecurityConfiguration::roles);
        return converter;
    }

    /** El claim "role" puede venir como texto (un rol) o como lista (varios). */
    private static Collection<GrantedAuthority> roles(Jwt jwt) {
        Object claim = jwt.getClaim("role");
        List<GrantedAuthority> authorities = new ArrayList<>();
        if (claim instanceof String role) {
            authorities.add(new SimpleGrantedAuthority("ROLE_" + role));
        } else if (claim instanceof Collection<?> roles) {
            roles.forEach(role -> authorities.add(new SimpleGrantedAuthority("ROLE_" + role)));
        }
        return authorities;
    }

    /** Usuario actual a partir del token ya validado. */
    public static CurrentUser currentUser(JwtAuthenticationToken authentication) {
        Jwt jwt = authentication.getToken();
        UUID userId;
        try {
            userId = UUID.fromString(jwt.getSubject());
        } catch (RuntimeException invalid) {
            userId = new UUID(0, 0);
        }
        String name = jwt.getClaimAsString("name");
        List<String> roles = authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .filter(authority -> authority.startsWith("ROLE_"))
                .map(authority -> authority.substring("ROLE_".length()))
                .toList();
        return new CurrentUser(userId, name == null ? "Sistema" : name, roles);
    }
}
